import { sql } from "./db";
import { nearbyMachines, nearbyMessages, type BookingRequest, type NearbyMachine } from "./booking";
import { dayIn, showDay } from "./days";
import type { NewTemplate } from "./graph";
import { normaliseNumber, send, type OutgoingMessage } from "./messaging";
import { machineLabel, orNothing } from "./owner-setup";
import { chat } from "@/content/yanthram/chat";
import { plainName } from "@/content/yanthram/booking";
import { CALL_AFTER_MINUTES, fillJob, jobs, LIST_AFTER_MINUTES, ownersToCall } from "@/content/yanthram/jobs";
import { isLang, machines, type Lang } from "@/content/yanthram/owner-form";

// A customer's request is complete → the owners of all free machines nearby are asked at once → the customer gets the
// machines whose owners said "available", when everyone has answered or after LIST_AFTER_MINUTES → picks one → it is kept for that day.
// The database allows one confirmed job per machine and day.

const ASK = "job_offer";
const CHOSEN = "machine_chosen";
const READY = "machines_ready";
const CALL = "owners_to_call";
const MAX_REQUESTS_PER_DAY = 5; // times the owners are asked for one customer in 24 hours

/** For owners and customers who last wrote more than 24 hours ago, and for the founder. Meta must approve them first. */
export const jobTemplates: NewTemplate[] = [
  ...(Object.keys(jobs) as Lang[]).flatMap((language) => {
    const t = jobs[language];
    const body = (text: string, example: string[]) => ({ type: "BODY" as const, text: fillJob(text, { machine: "{{1}}", date: "{{2}}", km: "{{3}}" }), example: { body_text: [example] } });
    const buttons = (...texts: string[]) => ({ type: "BUTTONS" as const, buttons: texts.map((text) => ({ type: "QUICK_REPLY" as const, text })) });
    return [
      { name: ASK, language, category: "UTILITY" as const, components: [body(t.ask, ["JCB 3DX", "5 Jan", "12"]), buttons(t.yes, t.no)] },
      { name: CHOSEN, language, category: "UTILITY" as const, components: [body(t.ownerChosen, ["JCB 3DX", "5 Jan"])] },
      { name: READY, language, category: "UTILITY" as const, components: [body(t.readyTemplate, ["JCB", "5 Jan"]), buttons(t.readyButton)] },
    ];
  }),
  {
    name: CALL, language: "en", category: "UTILITY",
    components: [{ type: "BODY", text: fillCall("{{1}}", "{{2}}", "{{3}}"), example: { body_text: [["JCB", "5 Jan", "Rajan +919800000000, 5 km"]] } }],
  },
];
function fillCall(machine: string, date: string, owners: string) {
  return ownersToCall.replace("{machine}", () => machine).replace("{date}", () => date).replace("{owners}", () => owners);
}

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

/** Asks one owner. Returns why it could not be sent, or null. */
async function askOwner(clientId: number, requestId: number, machineId: number): Promise<string | null> {
  const [{ id: offerId }] = await sql<{ id: number }[]>`
    INSERT INTO rental.offers (request_id, machine_id) VALUES (${requestId}, ${machineId})
    ON CONFLICT (request_id, machine_id) DO UPDATE SET status = 'asked', problem = NULL, asked_at = now(), answered_at = NULL RETURNING id`;
  const [j] = await jobsWhere(clientId, { offer: offerId });
  let problem: string | null = null;
  try {
    const to = await reach(clientId, j.owner_wa);
    const w = words(j, to.lang);
    await send({
      clientId, phoneNumberId: to.phoneNumberId, to: j.owner_wa, sentBy: "auto_reply",
      message: to.open
        ? question(j, to.lang)
        : { type: "template", templateName: ASK, language: to.lang, bodyParams: [w.machine, w.date, w.km], buttonPayloads: [`job:yes-${offerId}`, `job:no-${offerId}`] },
    });
  } catch (e) {
    const m = (e as Error).message;
    problem = /132001/.test(m) ? "The owner last wrote more than 24 hours ago and the job template is not ready. Please call the owner." : `The owner was not asked: ${m}`;
    await sql`UPDATE rental.offers SET problem = ${problem} WHERE id = ${offerId}`;
  }
  return problem;
}

interface Req extends BookingRequest {
  status: string;
  contact_id: number;
  asked_at: Date | null;
  shown_at: Date | null;
  machine_id: number | null;
}
const requestOf = async (clientId: number, id: number): Promise<Req | null> => {
  const [r] = await sql<Req[]>`
    SELECT id, status, contact_id, asked_at, shown_at, machine_id, type_code, machine_text, needed_on::text, lat, lng FROM rental.requests WHERE id = ${id} AND client_id = ${clientId} AND status <> 'draft'`;
  return r ?? null;
};

/** The machine and day of a request, in words. */
function about(r: BookingRequest, lang: Lang) {
  const machine = machines.find((m) => m.code === r.type_code);
  return { machine: machine ? plainName(machine, lang) : r.machine_text ?? "", date: showDay(r.needed_on, lang) };
}

/**
 * A request has everything. `first` tells the customer what happens now; `ask` then asks all owners nearby and is null when there is nobody
 * to ask. Their older open request for the same machine and day is closed, so its owners are not shown to them twice.
 */
export async function openRequest(clientId: number, requestId: number, lang: Lang): Promise<{ first: OutgoingMessage[]; ask: (() => Promise<void>) | null }> {
  const r = (await requestOf(clientId, requestId))!;
  await sql`
    UPDATE rental.requests SET status = 'cancelled', updated_at = now()
    WHERE contact_id = ${r.contact_id} AND id <> ${r.id} AND status = 'new' AND type_code = ${r.type_code} AND needed_on = ${r.needed_on}::date`;
  const near = await nearbyMachines(clientId, r);
  if (!near.length) {
    await sql`UPDATE rental.requests SET shown_at = now() WHERE id = ${r.id}`;
    return { first: nearbyMessages(r, [], lang), ask: null };
  }
  const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM rental.requests WHERE contact_id = ${r.contact_id} AND asked_at > now() - interval '24 hours'`;
  if (n >= MAX_REQUESTS_PER_DAY) return { first: [{ type: "text", text: chat[lang].customerReceived }], ask: null }; // it waits in /admin
  return {
    first: [{ type: "text", text: fillJob(jobs[lang].customerWait, about(r, lang)).replace("{minutes}", String(LIST_AFTER_MINUTES)) }],
    ask: async () => {
      await sql`UPDATE rental.requests SET asked_at = now() WHERE id = ${r.id}`;
      // All rows first: a quick answer must not look like the last one.
      for (const m of near) await sql`INSERT INTO rental.offers (request_id, machine_id) VALUES (${r.id}, ${m.id}) ON CONFLICT DO NOTHING`;
      await Promise.all(near.map((m) => askOwner(clientId, r.id, m.id)));
    },
  };
}

/** Sends the customer the machines that are available now, as a list to choose from. Returns why it could not be sent, or null. */
async function sendList(clientId: number, r: Req): Promise<string | null> {
  const found = await nearbyMachines(clientId, r, "available");
  const [c] = await sql<{ wa_id: string }[]>`SELECT wa_id FROM contacts WHERE id = ${r.contact_id}`;
  try {
    const to = await reach(clientId, c.wa_id);
    const say = (message: OutgoingMessage) => send({ clientId, phoneNumberId: to.phoneNumberId, to: c.wa_id, message, sentBy: "auto_reply" });
    if (to.open) for (const message of nearbyMessages(r, found, to.lang)) await say(message);
    else if (found.length) {
      const w = about(r, to.lang);
      await say({ type: "template", templateName: READY, language: to.lang, bodyParams: [w.machine, w.date], buttonPayloads: [`list:${r.id}`] });
    }
    return null;
  } catch (e) {
    const m = (e as Error).message;
    return /132001/.test(m) ? "The customer was not told: they last wrote more than 24 hours ago and the template is not ready. Please call them." : `The customer was not told: ${m}`;
  }
}

/** The first list, once: when every owner has answered (`early`), or when the time is up. */
async function showFirst(clientId: number, requestId: number, early: boolean) {
  const [due] = await sql`
    UPDATE rental.requests SET shown_at = now(), followed_up = false
    WHERE id = ${requestId} AND client_id = ${clientId} AND status = 'new' AND shown_at IS NULL
      AND (NOT ${early} OR NOT EXISTS (SELECT 1 FROM rental.offers WHERE request_id = ${requestId} AND status = 'asked')) RETURNING id`;
  return due ? sendList(clientId, (await requestOf(clientId, requestId))!) : null;
}

/** When the time is up. */
export const showAvailable = async (clientId: number, requestId: number) => {
  const problem = await showFirst(clientId, requestId, false);
  if (problem) console.error("[jobs] list not sent", requestId, problem);
};

/** The owners who have not answered go to the founder, once, to be called. False when nobody is waiting for an answer any more. */
export async function alertFounder(clientId: number, requestId: number): Promise<boolean> {
  const [due] = await sql`
    UPDATE rental.requests SET alerted_at = now() WHERE id = ${requestId} AND client_id = ${clientId} AND status = 'new' AND shown_at IS NULL AND alerted_at IS NULL RETURNING id`;
  const r = await requestOf(clientId, requestId);
  if (!r || r.status !== "new" || r.shown_at) return false;
  const [to] = await sql<{ alert_wa: string | null }[]>`SELECT alert_wa FROM rental.settings WHERE client_id = ${clientId}`;
  if (!due || !to?.alert_wa) return true;
  const waiting = await sql<{ name: string; wa_id: string; alt_phone: string | null }[]>`
    SELECT DISTINCT o.name, o.wa_id, o.alt_phone FROM rental.offers f JOIN rental.owner_machines m ON m.id = f.machine_id JOIN rental.machine_owners o ON o.id = m.owner_id
    WHERE f.request_id = ${requestId} AND f.status = 'asked'`;
  if (!waiting.length) return true;
  const w = about(r, "en");
  // A template takes no line breaks in what is filled in, and 1024 characters in all.
  const owners = waiting.map((o) => `${o.name.replace(/\s+/g, " ").slice(0, 30)} +${o.wa_id}${o.alt_phone && o.alt_phone !== o.wa_id ? ` / +${o.alt_phone}` : ""}`).join(" · ");
  try {
    const at = await reach(clientId, to.alert_wa);
    await send({
      clientId, phoneNumberId: at.phoneNumberId, to: to.alert_wa, sentBy: "auto_reply",
      message: at.open ? { type: "text", text: fillCall(w.machine, w.date, owners) } : { type: "template", templateName: CALL, language: "en", bodyParams: [w.machine, w.date, owners] },
    });
  } catch (e) {
    console.error("[jobs] founder not told", (e as Error).message);
  }
  return true;
}

/** The number that gets the owners to call, if one is set. */
export const alertNumber = async (clientId: number) => (await orNothing(sql<{ alert_wa: string | null }[]>`SELECT alert_wa FROM rental.settings WHERE client_id = ${clientId}`))?.[0]?.alert_wa ?? null;

/** Empty turns the messages off. False when it is not an Indian mobile number. */
export async function setAlertNumber(clientId: number, typed: string) {
  const wa = typed.trim() ? normaliseNumber(typed) : null;
  if (wa && !/^91[6-9]\d{9}$/.test(wa)) return false;
  await sql`INSERT INTO rental.settings (client_id, alert_wa) VALUES (${clientId}, ${wa}) ON CONFLICT (client_id) DO UPDATE SET alert_wa = EXCLUDED.alert_wa`;
  return true;
}

/** In case a timer did not run: does what is due for this client. Cheap when nothing is. */
export async function runDue(clientId: number) {
  const due = await orNothing(sql<{ id: number; list: boolean }[]>`
    SELECT id, asked_at < now() - ${LIST_AFTER_MINUTES + 1} * interval '1 minute' AS list FROM rental.requests
    WHERE client_id = ${clientId} AND status = 'new' AND shown_at IS NULL AND asked_at > now() - interval '24 hours'
      AND (asked_at < now() - ${LIST_AFTER_MINUTES + 1} * interval '1 minute' OR (alerted_at IS NULL AND asked_at < now() - ${CALL_AFTER_MINUTES + 1} * interval '1 minute'))`);
  for (const r of due ?? []) await (r.list ? showAvailable(clientId, r.id) : alertFounder(clientId, r.id));
}

/** The list again, for the button in the message sent after 24 hours. Null when it is not their request. */
export const listAgain = (clientId: number, contactId: number, requestId: number, lang: Lang) =>
  orNothing(
    (async (): Promise<OutgoingMessage[] | null> => {
      const r = await requestOf(clientId, requestId);
      if (!r || r.contact_id !== contactId) return null;
      if (r.status !== "new" || r.needed_on < dayIn(0)) return [{ type: "text", text: jobs[lang].customerClosed }];
      return nearbyMessages(r, await nearbyMachines(clientId, r, "available"), lang);
    })(),
  );

/** The customer tapped a machine in the list: it is kept for them, and the owners are told. Returns what to tell the customer. */
export const pickMachine = (clientId: number, contactId: number, requestId: number, machineId: number, lang: Lang) =>
  orNothing(
    (async (): Promise<OutgoingMessage[] | null> => {
      const r = await requestOf(clientId, requestId);
      if (!r || r.contact_id !== contactId) return null;
      const t = jobs[lang];
      const kept = (m: Pick<NearbyMachine, "type_code" | "company" | "model">): OutgoingMessage[] => [{ type: "text", text: fillJob(t.customerYes, { machine: machineLabel(m, lang), date: showDay(r.needed_on, lang) }) }];
      if (r.status === "confirmed" && r.machine_id === machineId) { // tapped twice
        const [m] = await sql<Pick<NearbyMachine, "type_code" | "company" | "model">[]>`SELECT type_code, company, model FROM rental.owner_machines WHERE id = ${machineId}`;
        return kept(m);
      }
      if (r.status !== "new" || r.needed_on < dayIn(0)) return [{ type: "text", text: t.customerClosed }];
      const found = await nearbyMachines(clientId, r, "available");
      const m = found.find((x) => x.id === machineId);
      // Gone since the list was shown: show what is left.
      if (!m) return nearbyMessages(r, found, lang);

      const others = await sql
        .begin(async (tx) => {
          const [mine] = await tx`
            UPDATE rental.requests q SET status = 'confirmed', machine_id = ${machineId}, updated_at = now()
            WHERE q.id = ${r.id} AND q.status = 'new' AND EXISTS (SELECT 1 FROM rental.offers f WHERE f.request_id = q.id AND f.machine_id = ${machineId} AND f.status = 'yes') RETURNING q.id`;
          if (!mine) return null;
          const yes = await tx<{ id: number }[]>`SELECT id FROM rental.offers WHERE request_id = ${r.id} AND machine_id <> ${machineId} AND status = 'yes'`;
          await tx`UPDATE rental.offers SET status = 'replaced' WHERE request_id = ${r.id} AND machine_id <> ${machineId} AND status IN ('asked', 'yes')`;
          return yes.map((f) => f.id);
        })
        .catch((e: { code?: string }) => {
          if (e.code === "23505") return null; // another job has this machine on that day
          throw e;
        });
      if (!others) {
        const now = (await requestOf(clientId, requestId))!;
        return now.status === "new" ? nearbyMessages(now, (await nearbyMachines(clientId, now, "available")).filter((x) => x.id !== machineId), lang) : [{ type: "text", text: t.customerClosed }];
      }
      const [chosen] = await sql<{ id: number }[]>`SELECT id FROM rental.offers WHERE request_id = ${r.id} AND machine_id = ${machineId}`;
      await Promise.all([tellOwner(clientId, chosen.id, true), ...others.map((id) => tellOwner(clientId, id, false))]);
      return kept(m);
    })(),
  );

/** Tells an owner who said "available" whether the customer chose that machine. */
async function tellOwner(clientId: number, offerId: number, chosen: boolean) {
  try {
    const [j] = await jobsWhere(clientId, { offer: offerId });
    const to = await reach(clientId, j.owner_wa);
    const w = words(j, to.lang);
    const say = (message: OutgoingMessage) => send({ clientId, phoneNumberId: to.phoneNumberId, to: j.owner_wa, message, sentBy: "auto_reply" });
    if (to.open) await say({ type: "text", text: fillJob(chosen ? jobs[to.lang].ownerChosen : jobs[to.lang].ownerNotChosen, w) });
    else if (chosen) await say({ type: "template", templateName: CHOSEN, language: to.lang, bodyParams: [w.machine, w.date] });
  } catch (e) {
    await sql`UPDATE rental.offers SET problem = ${`The owner was not told that the customer chose ${chosen ? "this machine. Please call the owner." : "another machine."} (${(e as Error).message})`} WHERE id = ${offerId}`;
  }
}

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
 * Available or not, from the owner (`ownerWa`), or from /admin on the phone with them (null). They can change the answer until the customer chooses.
 * Null when there is no such job for this owner. `update` brings the customer's list up to date: call it after the owner has their answer.
 */
export const answerJob = (clientId: number, offerId: number, yes: boolean, ownerWa: string | null) =>
  orNothing(
    (async (): Promise<{ message: OutgoingMessage; lang: Lang; outcome: "yes" | "no" | "closed"; update: () => Promise<string | null> } | null> => {
      const [j] = await jobsWhere(clientId, { offer: offerId });
      if (!j || (ownerWa !== null && j.owner_wa !== ownerWa)) return null;
      const { lang } = await reach(clientId, j.owner_wa);
      const t = jobs[lang];
      const reply = (outcome: "yes" | "no" | "closed", update: () => Promise<string | null> = async () => null) => ({
        message: { type: "text" as const, text: fillJob(outcome === "yes" ? t.ownerYes : outcome === "no" ? t.ownerNo : t.closed, words(j, lang)) },
        lang, outcome, update,
      });
      if (j.request_status === "confirmed" && j.offer_status === "yes" && yes) return { ...reply("yes"), message: { type: "text", text: fillJob(t.ownerChosen, words(j, lang)) } }; // the old button, tapped again
      if (j.needed_on < dayIn(0)) return reply("closed");

      const done = await sql.begin(async (tx) => {
        // Lock the request first, so an answer and the customer's choice are handled one after the other.
        const [r] = await tx`SELECT 1 FROM rental.requests WHERE id = ${j.request_id} AND status = 'new' FOR UPDATE`;
        if (!r) return null;
        const [taken] = await tx`SELECT 1 FROM rental.requests WHERE machine_id = ${j.machine_id} AND needed_on = ${j.needed_on}::date AND status = 'confirmed'`;
        const [before] = await tx<{ status: string }[]>`SELECT status FROM rental.offers WHERE id = ${offerId} AND status <> 'replaced'`;
        if (!before) return null;
        await tx`UPDATE rental.offers SET status = ${yes && !taken ? "yes" : "no"}, problem = NULL, answered_at = now() WHERE id = ${offerId}`;
        return { taken: !!taken, fresh: before.status !== "yes" };
      });
      if (!done) return reply("closed");
      const available = yes && !done.taken;
      return reply(done.taken && yes ? "closed" : available ? "yes" : "no", async () => {
        const r = (await requestOf(clientId, j.request_id))!;
        // After the first list, one more machine is worth a new list; one less is noticed when they choose it.
        const problem = r.shown_at ? (available && done.fresh && r.status === "new" ? await sendList(clientId, r) : null) : await showFirst(clientId, r.id, true);
        if (problem) await sql`UPDATE rental.offers SET problem = ${problem} WHERE id = ${offerId}`;
        return problem;
      });
    })(),
  );

/** Closes a request; a machine kept for it is free again. Nobody is messaged. */
export async function cancelRequest(clientId: number, requestId: number) {
  const rows = await sql`UPDATE rental.requests SET status = 'cancelled', updated_at = now() WHERE id = ${requestId} AND client_id = ${clientId} AND status IN ('new', 'confirmed') RETURNING id`;
  return rows.length > 0;
}
