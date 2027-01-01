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
}

/** "JCB / backhoe loader (JCB 3DX)". The form is public, so only names from our own list are shown, never typed ones. */
export function machineLabel(m: { type_code: string; company: string | null; model: string | null }, lang: Lang) {
  const type = machines.find((x) => x.code === m.type_code);
  const made = madeBy(m);
  return `${type?.name[lang] ?? strings[lang].otherMachine}${made ? ` (${made})` : ""}`;
}
function madeBy(m: { type_code: string; company: string | null; model: string | null }) {
  const company = machines.find((x) => x.code === m.type_code)?.companies?.find((c) => c.name === m.company);
  return company && [company.name, company.models.find((x) => x === m.model)].filter(Boolean).join(" ");
}

const list = (clientId: number, waId: string) => sql<Kept[]>`
  SELECT m.id, m.type_code, m.company, m.model, m.located_at
  FROM rental.owner_machines m JOIN rental.machine_owners o ON o.id = m.owner_id
  WHERE o.client_id = ${clientId} AND o.wa_id = ${waId} AND o.status <> 'rejected' ORDER BY m.created_at, m.position, m.id`;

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

/** The next question for this owner, or null when nothing is missing (or they have not registered). */
export async function nextOwnerQuestion(clientId: number, waId: string, lang: Lang, askForPin = false): Promise<OutgoingMessage | null> {
  const all = await orNothing(list(clientId, waId));
  const missing = all?.find((m) => !m.located_at);
  if (!all || !missing) return null;
  const t = setup[lang];

  if (!askForPin && all.some((m) => m.located_at)) {
    const text = t.whereOthers.replace("{machines}", `• ${machineLabel(missing, lang)}`);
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
  const text = t.whereOne.replace("{machines}", `• ${machineLabel(missing, lang)}`);
  return { type: "interactive", summary: text, interactive: { type: "location_request_message", body: { text }, action: { name: "send_location" } } };
}

/** A pin, or a tap on "same place" / "different place". Returns what to answer, or null when it was not about a machine. */
export async function ownerPlace(clientId: number, waId: string, lang: Lang, pin: { latitude: number; longitude: number } | null, tap: string | null): Promise<OutgoingMessage | null> {
  const all = await orNothing(list(clientId, waId));
  const missing = all?.find((m) => !m.located_at);
  if (!all || !missing) return null;

  if (pin) {
    const { latitude: lat, longitude: lng } = pin;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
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
  return (await nextOwnerQuestion(clientId, waId, lang)) ?? { type: "text", text: setup[lang].located };
}

/** The owner's machines with a switch for each one, or null when they have none. WhatsApp shows 10 rows, so the newest 9. */
export async function myMachines(clientId: number, waId: string, lang: Lang): Promise<OutgoingMessage | null> {
  const rows = await orNothing(sql<(Kept & { available: boolean })[]>`
    SELECT m.id, m.type_code, m.company, m.model, m.located_at, m.available
    FROM rental.owner_machines m JOIN rental.machine_owners o ON o.id = m.owner_id
    WHERE o.client_id = ${clientId} AND o.wa_id = ${waId} AND o.status <> 'rejected' ORDER BY m.created_at DESC, m.position, m.id LIMIT 9`);
  if (!rows?.length) return null;
  const t = setup[lang];
  const cut = (s: string) => (s.length <= 24 ? s : `${s.slice(0, 23)}…`);
  return {
    type: "interactive",
    summary: `${t.mine}\n${rows.map((m) => `${m.available ? "✅" : "⛔"} ${machineLabel(m, lang)}`).join("\n")}`,
    interactive: {
      type: "list",
      body: { text: `${t.mine}\n\n${rows.map((m) => `${m.available ? "✅" : "⛔"} ${machineLabel(m, lang)}`).join("\n")}` },
      action: {
        button: t.mineButton,
        sections: [{
          title: t.mineButton,
          rows: [
            ...rows.map((m) => ({ id: `${m.available ? "busy" : "free"}:${m.id}`, title: cut(madeBy(m) || machineLabel(m, lang)), description: m.available ? t.free : t.busy })),
            { id: "form:add", title: t.add },
          ],
        }],
      },
    },
  };
}

/** Only ever changes a machine of the number that tapped. */
export const setAvailable = (clientId: number, waId: string, machineId: number, available: boolean) =>
  orNothing(sql`
    UPDATE rental.owner_machines m SET available = ${available} FROM rental.machine_owners o
    WHERE o.id = m.owner_id AND m.id = ${machineId} AND o.client_id = ${clientId} AND o.wa_id = ${waId}`);
