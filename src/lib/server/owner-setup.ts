import { sql } from "./db";
import type { OutgoingMessage } from "./messaging";
import { machines, strings, type Lang } from "@/content/yanthram/owner-form";
import { setup } from "@/content/yanthram/owner-setup";

// After the web form, an owner tells us on WhatsApp where each machine is kept.
// Nothing is remembered about "which question": the next one always follows from
// what is still missing, so an owner can stop and carry on any time.

interface Kept {
  id: number;
  type_code: string;
  company: string | null;
  model: string | null;
  located_at: Date | null;
  status: string;
}

/** "JCB / backhoe loader (JCB 3DX)". The form is public, so only names from our own list are shown, never typed ones. */
export function machineLabel(m: { type_code: string; company: string | null; model: string | null }, lang: Lang) {
  const type = machines.find((x) => x.code === m.type_code);
  const made = madeBy(m);
  return `${type?.name[lang] ?? strings[lang].otherMachine}${made ? ` (${made})` : ""}`;
}
export function madeBy(m: { type_code: string; company: string | null; model: string | null }) {
  const company = machines.find((x) => x.code === m.type_code)?.companies?.find((c) => c.name === m.company);
  return company && [company.name, company.models.find((x) => x === m.model)].filter(Boolean).join(" ");
}

type Named = Pick<Kept, "id" | "type_code" | "company" | "model">;
/** The name of one machine, with "#2" when the owner has more with the same name. `all` is oldest first. */
export function nameAmong(all: Named[], m: Named, lang: Lang) {
  const name = machineLabel(m, lang);
  const same = all.filter((x) => machineLabel(x, lang) === name);
  return same.length > 1 ? `${name} #${same.findIndex((x) => x.id === m.id) + 1}` : name;
}

const list = (clientId: number, waId: string) => sql<Kept[]>`
  SELECT m.id, m.type_code, m.company, m.model, m.located_at, o.status
  FROM rental.owner_machines m JOIN rental.machine_owners o ON o.id = m.owner_id
  WHERE o.client_id = ${clientId} AND o.wa_id = ${waId} AND o.status <> 'rejected' AND m.deleted_at IS NULL ORDER BY m.created_at, m.position, m.id`;

/** A database where the newest part of db/schema.sql was not run yet: behave as if there is nothing there. */
export async function orNothing<T>(work: PromiseLike<T>): Promise<T | null> {
  try {
    return await work;
  } catch (e) {
    if ((e as { code?: string }).code !== "42703" && (e as { code?: string }).code !== "42P01") throw e;
    console.error("[rental] database not ready: run db/schema.sql");
    return null;
  }
}

/** The next question for this owner, or null when nothing is missing (or they have not registered). `before` goes on top, in the same message. */
export async function nextOwnerQuestion(clientId: number, waId: string, lang: Lang, askForPin = false, before = ""): Promise<OutgoingMessage | null> {
  const all = await orNothing(list(clientId, waId));
  const missing = all?.find((m) => !m.located_at);
  if (!all || !missing) return null;
  const t = setup[lang];

  // "Same place" copies the place that was sent last, so that machine is named.
  const last = all.filter((m) => m.located_at).sort((a, b) => b.located_at!.getTime() - a.located_at!.getTime())[0];
  if (!askForPin && last) {
    const text = before + t.whereOthers.replace("{machine}", () => nameAmong(all, missing, lang)).replace("{other}", () => nameAmong(all, last, lang));
    return {
      type: "interactive",
      summary: `${text}\n[${t.samePlace}] [${t.otherPlace}]`,
      interactive: {
        type: "button",
        body: { text },
        action: {
          buttons: [
            { type: "reply", reply: { id: `place:same-${missing.id}`, title: t.samePlace } },
            { type: "reply", reply: { id: `place:other-${missing.id}`, title: t.otherPlace } },
          ],
        },
      },
    };
  }
  return askForPlace(missing, all, lang, before);
}

/** The thank-you when every place is known. Only approved owners are sent jobs, so others are told about the check first. */
export const allSet = (status: string, lang: Lang) => setup[lang][status === "approved" ? "added" : "registered"];

/** WhatsApp's "Send location" button for one machine. */
export function askForPlace(m: Named, all: Named[], lang: Lang, before = ""): OutgoingMessage {
  const text = before + setup[lang].whereOne.replace("{machine}", () => nameAmong(all, m, lang));
  return { type: "interactive", summary: text, interactive: { type: "location_request_message", body: { text }, action: { name: "send_location" } } };
}

type Pin = { latitude: number; longitude: number };
const goodPin = ({ latitude: lat, longitude: lng }: Pin) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** The pin after "Change location": for that machine, and only once. Null when no machine was being moved. */
export async function movedPlace(clientId: number, contactId: number, waId: string, lang: Lang, pin: Pin): Promise<OutgoingMessage | null> {
  if (!goodPin(pin)) return null;
  const rows = await orNothing(sql`
    UPDATE rental.owner_machines m SET lat = ${pin.latitude}, lng = ${pin.longitude}, located_at = now()
    FROM rental.chat_state s, rental.machine_owners o
    WHERE s.contact_id = ${contactId} AND m.id = s.moving_machine_id AND o.id = m.owner_id AND o.client_id = ${clientId} AND o.wa_id = ${waId} AND m.deleted_at IS NULL
    RETURNING m.id`);
  if (!rows?.length) return null;
  await sql`UPDATE rental.chat_state SET moving_machine_id = NULL WHERE contact_id = ${contactId}`;
  return (await nextOwnerQuestion(clientId, waId, lang)) ?? { type: "text", text: setup[lang].located };
}

/** A pin, or a tap on "same place" / "different place". Returns what to answer, or null when it was not about a machine. */
export async function ownerPlace(clientId: number, waId: string, lang: Lang, pin: Pin | null, tap: string | null): Promise<OutgoingMessage | null> {
  const all = await orNothing(list(clientId, waId));
  const missing = all?.find((m) => !m.located_at);
  if (!all || !missing) return null;

  if (pin) {
    const { latitude: lat, longitude: lng } = pin;
    if (!goodPin(pin)) return null;
    await sql`UPDATE rental.owner_machines SET lat = ${lat}, lng = ${lng}, located_at = now() WHERE id = ${missing.id}`;
  } else {
    const [answer, id] = (tap ?? "").split("-");
    // An old button, tapped again after that machine was done, just shows the current question.
    if (Number(id) === Number(missing.id)) {
      if (answer === "other") return nextOwnerQuestion(clientId, waId, lang, true);
      if (answer === "same") {
        await sql`
          UPDATE rental.owner_machines SET lat = p.lat, lng = p.lng, located_at = now()
          FROM (SELECT lat, lng FROM rental.owner_machines WHERE owner_id = (SELECT owner_id FROM rental.owner_machines WHERE id = ${missing.id})
                  AND located_at IS NOT NULL ORDER BY located_at DESC LIMIT 1) p
          WHERE rental.owner_machines.id = ${missing.id}`;
      }
    }
  }
  return (await nextOwnerQuestion(clientId, waId, lang)) ?? { type: "text", text: allSet(missing.status, lang) };
}
