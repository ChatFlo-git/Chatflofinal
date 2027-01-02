import { sql } from "./db";
import { nearbyMachines, nearbyMessages, type BookingRequest } from "./booking";
import { dayIn, showDay } from "./days";
import type { NewTemplate } from "./graph";
import { send, type OutgoingMessage } from "./messaging";
import { machineLabel, orNothing } from "./owner-setup";
import { chat } from "@/content/yanthram/chat";
import { fillJob, jobs } from "@/content/yanthram/jobs";
import { isLang, type Lang } from "@/content/yanthram/owner-form";

// The customer picks a machine → its owner is asked → "yes" keeps the machine for that day.
// The first yes wins; the database allows one confirmed job per machine and day.

const TEMPLATE = "job_request";
const AVAILABLE = "machine_available";
const NOT_FREE = "machine_not_free";
const MAX_ASKS_PER_DAY = 10; // owners asked for one customer in 24 hours

/** For owners and customers who last wrote more than 24 hours ago. Meta must approve them first. */
export const jobTemplates: NewTemplate[] = (Object.keys(jobs) as Lang[]).flatMap((language) => {
  const t = jobs[language];
  const body = (text: string, example: string[]) => ({ type: "BODY" as const, text: fillJob(text, { machine: "{{1}}", date: "{{2}}", km: "{{3}}" }), example: { body_text: [example] } });
  return [
    {
      name: TEMPLATE,
      language,
      category: "UTILITY" as const,
      components: [
        body(t.ask, ["JCB 3DX", "5 Jan", "12"]),
        { type: "BUTTONS" as const, buttons: [{ type: "QUICK_REPLY", text: t.yes }, { type: "QUICK_REPLY", text: t.no }] },
      ],
    },
    { name: AVAILABLE, language, category: "UTILITY" as const, components: [body(t.availableTemplate, ["JCB 3DX", "5 Jan"])] },
    { name: NOT_FREE, language, category: "UTILITY" as const, components: [body(t.notFreeTemplate, ["JCB 3DX", "5 Jan"])] },
  ];
});

interface Job {
  offer_id: number;
  offer_status: string;
  request_id: number;
  request_status: string;
  contact_id: number;
  customer_wa: string;
  owner_wa: string;
  machine_id: number;
  type_code: string;
  company: string | null;
  model: string | null;
  needed_on: string;
  km: number;
}

const jobsWhere = (clientId: number, which: { offer: number } | { ownerWa: string }) => sql<Job[]>`
  SELECT f.id AS offer_id, f.status AS offer_status, r.id AS request_id, r.status AS request_status, r.contact_id, c.wa_id AS customer_wa, o.wa_id AS owner_wa,
         m.id AS machine_id, m.type_code, m.company, m.model, r.needed_on::text,
         2 * 6371 * asin(least(1, sqrt(power(sin(radians(m.lat - r.lat) / 2), 2) + cos(radians(r.lat)) * cos(radians(m.lat)) * power(sin(radians(m.lng - r.lng) / 2), 2)))) AS km
  FROM rental.offers f JOIN rental.requests r ON r.id = f.request_id JOIN contacts c ON c.id = r.contact_id
  JOIN rental.owner_machines m ON m.id = f.machine_id JOIN rental.machine_owners o ON o.id = m.owner_id
  WHERE r.client_id = ${clientId} AND ${"offer" in which
    ? sql`f.id = ${which.offer}`
    : sql`o.wa_id = ${which.ownerWa} AND f.status = 'asked' AND r.status = 'new' AND r.needed_on >= ${dayIn(0)}::date`}
  ORDER BY f.asked_at DESC LIMIT 1`;

const words = (j: Job, lang: Lang) => ({ machine: machineLabel(j, lang), date: showDay(j.needed_on, lang), km: String(Math.max(1, Math.round(j.km))) });

function question(j: Job, lang: Lang): OutgoingMessage {
  const t = jobs[lang];
  const text = fillJob(t.ask, words(j, lang));
  return {
    type: "interactive",
    summary: `${text}\n[${t.yes}] [${t.no}]`,
    interactive: {
      type: "button",
      body: { text },
      action: { buttons: [["yes", t.yes], ["no", t.no]].map(([a, title]) => ({ type: "reply", reply: { id: `job:${a}-${j.offer_id}`, title } })) },
    },
  };
}

/** Where to write to this number, in which language, and whether an ordinary message is allowed now (24-hour rule). */
export async function reach(clientId: number, waId: string) {
  const [r] = await sql<{ phone_number_id: string | null; open: boolean; language: string | null }[]>`
    SELECT COALESCE(
             (SELECT m.phone_number_id FROM messages m JOIN contacts c ON c.id = m.contact_id WHERE c.client_id = ${clientId} AND c.wa_id = ${waId} AND m.direction = 'in' ORDER BY m.created_at DESC LIMIT 1),
             (SELECT phone_number_id FROM phone_numbers WHERE client_id = ${clientId} ORDER BY id LIMIT 1)) AS phone_number_id,
           EXISTS (SELECT 1 FROM contacts WHERE client_id = ${clientId} AND wa_id = ${waId} AND last_inbound_at > now() - interval '24 hours') AS open,
           COALESCE((SELECT s.language FROM rental.chat_state s JOIN contacts c ON c.id = s.contact_id WHERE c.client_id = ${clientId} AND c.wa_id = ${waId}),
                    (SELECT language FROM rental.machine_owners WHERE client_id = ${clientId} AND wa_id = ${waId})) AS language`;
  if (!r?.phone_number_id) throw new Error("No WhatsApp number is connected.");
  return { phoneNumberId: r.phone_number_id, open: r.open, lang: (isLang(r.language) ? r.language : "ml") as Lang };
}

/** Asks the owner. Returns why it could not be sent, or null. */
async function askOwner(clientId: number, requestId: number, machineId: number): Promise<string | null> {
  const offerId = await sql.begin(async (tx) => {
    await tx`UPDATE rental.offers SET status = 'replaced', answered_at = now() WHERE request_id = ${requestId} AND machine_id <> ${machineId} AND status = 'asked'`;
    const [f] = await tx<{ id: number }[]>`
      INSERT INTO rental.offers (request_id, machine_id) VALUES (${requestId}, ${machineId})
      ON CONFLICT (request_id, machine_id) DO UPDATE SET status = 'asked', problem = NULL, asked_at = now(), answered_at = NULL RETURNING id`;
    return f.id;
  });
  const [j] = await jobsWhere(clientId, { offer: offerId });
  let problem: string | null = null;
  try {
    const to = await reach(clientId, j.owner_wa);
    const w = words(j, to.lang);
    await send({
      clientId, phoneNumberId: to.phoneNumberId, to: j.owner_wa, sentBy: "auto_reply",
      message: to.open
        ? question(j, to.lang)
        : { type: "template", templateName: TEMPLATE, language: to.lang, bodyParams: [w.machine, w.date, w.km], buttonPayloads: [`job:yes-${offerId}`, `job:no-${offerId}`] },
    });
  } catch (e) {
    const m = (e as Error).message;
    problem = /132001/.test(m) ? "The owner last wrote more than 24 hours ago and the job template is not ready. Please call the owner." : `The owner was not asked: ${m}`;
    await sql`UPDATE rental.offers SET problem = ${problem} WHERE id = ${offerId}`;
  }
  return problem;
}

const requestOf = async (clientId: number, id: number): Promise<(BookingRequest & { status: string; contact_id: number }) | null> => {
  const [r] = await sql<(BookingRequest & { status: string; contact_id: number })[]>`
    SELECT id, status, contact_id, type_code, machine_text, needed_on::text, lat, lng FROM rental.requests WHERE id = ${id} AND client_id = ${clientId} AND status <> 'draft'`;
  return r ?? null;
};

/** The customer tapped a machine in the list. Returns what to tell them. */
export const pickMachine = (clientId: number, contactId: number, requestId: number, machineId: number, lang: Lang) =>
  orNothing(
    (async (): Promise<OutgoingMessage[] | null> => {
      const r = await requestOf(clientId, requestId);
      if (!r || r.contact_id !== contactId) return null;
      const t = jobs[lang];
      if (r.status !== "new" || r.needed_on < dayIn(0)) return [{ type: "text", text: t.customerClosed }];
      const near = await nearbyMachines(clientId, r);
      const m = near.find((x) => x.id === machineId);
      // Gone since the list was shown: show what is left.
      if (!m) return nearbyMessages(r, near, lang);
      const [asked] = await sql<{ today: number; already: boolean }[]>`
        SELECT count(*)::int AS today, COALESCE(bool_or(f.request_id = ${requestId} AND f.machine_id = ${machineId} AND f.status = 'asked'), false) AS already
        FROM rental.offers f JOIN rental.requests q ON q.id = f.request_id WHERE q.contact_id = ${contactId} AND f.asked_at > now() - interval '24 hours'`;
      if (!asked.already) {
        if (asked.today >= MAX_ASKS_PER_DAY) return [{ type: "text", text: chat[lang].customerReceived }];
        await askOwner(clientId, requestId, machineId);
      }
      return [{ type: "text", text: fillJob(t.customerAsked, { machine: machineLabel(m, lang), date: showDay(r.needed_on, lang) }) }];
    })(),
  );

/** /admin asks an owner for a request. Returns why it could not be sent, or null. */
export async function askOwnerFromAdmin(clientId: number, requestId: number, machineId: number) {
  const r = await requestOf(clientId, requestId);
  if (!r || r.status !== "new" || r.needed_on < dayIn(0)) throw new Error("This request is closed.");
  if (!(await nearbyMachines(clientId, r)).some((m) => m.id === machineId)) throw new Error("This machine is not free any more.");
  return askOwner(clientId, requestId, machineId);
}

/** The job question this owner has not answered yet, if any. */
export async function openJobQuestion(clientId: number, ownerWa: string, lang: Lang): Promise<OutgoingMessage | null> {
  const rows = await orNothing(jobsWhere(clientId, { ownerWa }));
  return rows?.[0] ? question(rows[0], lang) : null;
}

/**
 * Yes or no from the owner (`ownerWa`), or from /admin on the phone with them (null).
 * Tells the customer. Null when there is no such job for this owner.
 */
export const answerJob = (clientId: number, offerId: number, yes: boolean, ownerWa: string | null) =>
  orNothing(
    (async (): Promise<{ message: OutgoingMessage; lang: Lang; outcome: "yes" | "no" | "closed"; problem: string | null } | null> => {
      const [j] = await jobsWhere(clientId, { offer: offerId });
      if (!j || (ownerWa !== null && j.owner_wa !== ownerWa)) return null;
      const { lang } = await reach(clientId, j.owner_wa);
      const t = jobs[lang];
      const reply = (outcome: "yes" | "no" | "closed", problem: string | null = null) => ({
        message: { type: "text" as const, text: fillJob(outcome === "yes" ? t.ownerYes : outcome === "no" ? t.ownerNo : t.closed, words(j, lang)) },
        lang, outcome, problem,
      });
      if (j.offer_status === "yes" && yes && j.request_status === "confirmed") return reply("yes"); // tapped twice
      if (j.needed_on < dayIn(0)) return reply("closed");

      const done = await sql
        .begin(async (tx) => {
          // Lock the request first, so two answers for it are handled one after the other.
          const [r] = await tx`SELECT 1 FROM rental.requests WHERE id = ${j.request_id} AND status = 'new' FOR UPDATE`;
          if (!r) return false;
          const [f] = await tx`UPDATE rental.offers SET status = ${yes ? "yes" : "no"}, problem = NULL, answered_at = now() WHERE id = ${offerId} AND status = 'asked' RETURNING id`;
          if (!f) return false;
          if (yes) {
            await tx`UPDATE rental.requests SET status = 'confirmed', machine_id = ${j.machine_id}, updated_at = now() WHERE id = ${j.request_id}`;
            await tx`UPDATE rental.offers SET status = 'replaced', answered_at = now() WHERE request_id = ${j.request_id} AND id <> ${offerId} AND status = 'asked'`;
          }
          return true;
        })
        .catch((e: { code?: string }) => {
          if (e.code === "23505") return "taken" as const; // another job has this machine on that day
          throw e;
        });
      if (done === "taken") await sql`UPDATE rental.offers SET status = 'no', answered_at = now() WHERE id = ${offerId}`;
      if (!done) return reply("closed");
      const kept = yes && done === true;
      const problem = await tellCustomer(clientId, j, kept);
      if (problem) await sql`UPDATE rental.offers SET problem = ${problem} WHERE id = ${offerId}`;
      return reply(done === "taken" ? "closed" : kept ? "yes" : "no", problem);
    })(),
  );

async function tellCustomer(clientId: number, j: Job, yes: boolean): Promise<string | null> {
  try {
    const to = await reach(clientId, j.customer_wa);
    if (!to.open) {
      const w = words(j, to.lang);
      await send({
        clientId, phoneNumberId: to.phoneNumberId, to: j.customer_wa, sentBy: "auto_reply",
        message: { type: "template", templateName: yes ? AVAILABLE : NOT_FREE, language: to.lang, bodyParams: [w.machine, w.date] },
      });
      return null;
    }
    const t = jobs[to.lang];
    const messages: OutgoingMessage[] = [{ type: "text", text: fillJob(yes ? t.customerYes : t.customerNo, words(j, to.lang)) }];
    if (!yes) {
      const r = (await requestOf(clientId, j.request_id))!;
      messages.push(...nearbyMessages(r, await nearbyMachines(clientId, r), to.lang));
    }
    for (const message of messages) await send({ clientId, phoneNumberId: to.phoneNumberId, to: j.customer_wa, message, sentBy: "auto_reply" });
    return null;
  } catch (e) {
    const m = (e as Error).message;
    return /132001/.test(m) ? "The customer was not told: they last wrote more than 24 hours ago and the template is not ready. Please call them." : `The customer was not told: ${m}`;
  }
}

/** Closes a request; a machine kept for it is free again. Nobody is messaged. */
export async function cancelRequest(clientId: number, requestId: number) {
  const rows = await sql`UPDATE rental.requests SET status = 'cancelled', updated_at = now() WHERE id = ${requestId} AND client_id = ${clientId} AND status IN ('new', 'confirmed') RETURNING id`;
  return rows.length > 0;
}
