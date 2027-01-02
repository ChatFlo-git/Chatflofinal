import { sql } from "./db";
import type { NewTemplate } from "./graph";
import { dayIn } from "./days";
import { openNumber } from "./form-link";
import { send } from "./messaging";
import { nextOwnerQuestion } from "./owner-setup";
import {
  LANGS, MAX_MACHINES, OLDEST_YEAR, OTHER, TRAVEL, districts, indianMobile, isLang, machines, strings, type Lang,
} from "@/content/yanthram/owner-form";
import { chat } from "@/content/yanthram/chat";

// Machine owners who register through a client's public web form.
// Anyone can open that form and type any number, so nothing here is trusted:
// owners stay 'pending' until checked in /admin, and a repeat registration only
// adds machines, never changes the saved name, place, language or status.

const MAX_MACHINES_PER_OWNER = 60;
const MAX_MACHINES_PER_HOUR = 300; // per client; a brake on bots

export class FormError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

interface MachineInput {
  typeCode: string; typeOther: string | null; company: string | null; model: string | null; year: number | null;
  rateHour: number | null; rateDay: number | null; rateTrip: number | null; operator: boolean; travel: string; transportCharge: string | null;
  /** Chosen on the map in the form, if they did. */
  place: { lat: number; lng: number } | null;
}
export interface OwnerInput {
  submissionId: string; name: string; waId: string; /** The number came sealed from the chat, not typed. */ fromChat: boolean; altPhone: string | null; district: string; place: string; language: Lang; machines: MachineInput[];
}

const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
function text(v: unknown, field: string, max: number): string {
  const t = optional(v, field, max);
  if (!t) throw new FormError(`Missing: ${field}`);
  return t;
}
function optional(v: unknown, field: string, max: number): string | null {
  if (v == null) return null;
  if (typeof v !== "string") throw new FormError(`Bad value: ${field}`);
  const t = v.replace(/\s+/g, " ").trim();
  if (t.length > max) throw new FormError(`Too long: ${field}`);
  return t || null;
}
function oneOf<T extends string>(v: unknown, list: readonly T[], field: string): T {
  if (!list.includes(v as T)) throw new FormError(`Bad value: ${field}`);
  return v as T;
}

/** A point in or near India, or nothing. */
function parsePlace(v: unknown): { lat: number; lng: number } | null {
  if (v == null) return null;
  const { lat, lng } = obj(v);
  if (typeof lat !== "number" || typeof lng !== "number" || !(lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98)) throw new FormError("Bad value: place");
  return { lat, lng };
}

/** Checks one machine of a form. */
export function parseMachine(raw: unknown): MachineInput {
  const m = obj(raw);
  const typeCode = oneOf(m.typeCode, [OTHER, ...machines.map((x) => x.code)], "typeCode");
  const asksCompany = Boolean(machines.find((x) => x.code === typeCode)?.companies);
  const year = m.year == null ? null : Number(m.year);
  if (year !== null && (!Number.isInteger(year) || year < OLDEST_YEAR || year > new Date().getFullYear() + 1)) throw new FormError("Bad value: year");
  const [rateHour, rateDay, rateTrip] = [m.rateHour, m.rateDay, m.rateTrip].map((v) => {
    if (v == null) return null;
    if (typeof v !== "number" || !(v >= 1 && v <= 1_000_000)) throw new FormError("Bad value: rate");
    return v;
  });
  if (rateHour === null && rateDay === null && rateTrip === null) throw new FormError("Missing: rate");
  if (typeof m.operator !== "boolean") throw new FormError("Bad value: operator");
  return {
    typeCode,
    typeOther: typeCode === OTHER ? text(m.typeOther, "typeOther", 80) : null,
    company: asksCompany ? text(m.company, "company", 60) : null,
    model: asksCompany ? text(m.model, "model", 60) : null,
    year,
    rateHour,
    rateDay,
    rateTrip,
    operator: m.operator,
    travel: oneOf(m.travel, TRAVEL, "travel"),
    transportCharge: optional(m.transportCharge, "transportCharge", 80),
    place: parsePlace(m.place),
  };
}

/** Checks a submitted form. Throws FormError on anything unexpected. */
/** `clientId` opens the sealed number of a form that was opened from the chat. */
export function parseOwnerForm(body: unknown, clientId: number): OwnerInput {
  const b = obj(body);
  if (b.consent !== true) throw new FormError("Permission is required.");
  if (typeof b.submissionId !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.submissionId)) throw new FormError("Bad value: submissionId");
  // Two days here, one day when the page opens: a form left open overnight can still be sent.
  const waId = b.sealed ? openNumber(clientId, b.sealed, 48 * 3600 * 1000) : indianMobile(b.whatsapp);
  if (!waId) throw new FormError("Bad value: whatsapp");
  const alt = optional(b.altPhone, "altPhone", 20);
  const altPhone = alt ? indianMobile(alt) : null;
  if (alt && !altPhone) throw new FormError("Bad value: altPhone");
  if (!isLang(b.language)) throw new FormError("Bad value: language");
  if (!Array.isArray(b.machines) || b.machines.length < 1 || b.machines.length > MAX_MACHINES) throw new FormError("Bad value: machines");

  return {
    submissionId: b.submissionId,
    name: text(b.name, "name", 80),
    waId,
    fromChat: Boolean(b.sealed),
    altPhone,
    district: oneOf(b.district, districts.map((d) => d.id), "district"),
    place: text(b.place, "place", 80),
    language: b.language,
    machines: b.machines.map(parseMachine),
  };
}

/** The client a form belongs to. */
export async function formClient(wabaId: string): Promise<number | null> {
  const [client] = await sql<{ id: number }[]>`SELECT id FROM clients WHERE waba_id = ${wabaId} AND status = 'active'`;
  return client?.id ?? null;
}

/** Returns whether anything new was saved (a retry of the same form saves nothing). */
export async function saveOwner(clientId: number, o: OwnerInput) {
  const client = { id: clientId };
  let added = 0;
  await sql.begin(async (tx) => {
    // Take the owner's row first: two forms for one number then wait for each other.
    const [owner] = await tx<{ id: number; is_new: boolean }[]>`
      INSERT INTO rental.machine_owners (client_id, wa_id, name, alt_phone, district, place, language, consent_at)
      VALUES (${client.id}, ${o.waId}, ${o.name}, ${o.altPhone}, ${o.district}, ${o.place}, ${o.language}, now())
      ON CONFLICT (client_id, wa_id) DO UPDATE SET updated_at = now()
      RETURNING id, xmax = 0 AS is_new`;
    const [{ mine, recent }] = await tx<{ mine: number; recent: number }[]>`
      SELECT count(*) FILTER (WHERE m.owner_id = ${owner.id})::int AS mine,
             count(*) FILTER (WHERE m.created_at > now() - interval '1 hour')::int AS recent
      FROM rental.owner_machines m JOIN rental.machine_owners w ON w.id = m.owner_id WHERE w.client_id = ${client.id}`;
    if (mine + o.machines.length > MAX_MACHINES_PER_OWNER || recent + o.machines.length > MAX_MACHINES_PER_HOUR) {
      throw new FormError("Too many registrations. Please message us on WhatsApp.", 429);
    }
    for (const [i, m] of o.machines.entries()) {
      // Customers see machines with a place. With a typed number it could be someone else adding to an owner's
      // list, so then the place is not taken and the owner is asked in the chat.
      const place = o.fromChat || owner.is_new ? m.place : null;
      const rows = await tx`
        INSERT INTO rental.owner_machines (owner_id, submission_id, position, submitted_name, type_code, type_other, company, model, year, rate_hour, rate_day, rate_trip, operator, travel, transport_charge, lat, lng, located_at)
        VALUES (${owner.id}, ${o.submissionId}, ${i}, ${o.name}, ${m.typeCode}, ${m.typeOther}, ${m.company}, ${m.model}, ${m.year}, ${m.rateHour}, ${m.rateDay}, ${m.rateTrip}, ${m.operator}, ${m.travel}, ${m.transportCharge}, ${place?.lat ?? null}, ${place?.lng ?? null}, ${place ? new Date() : null})
        ON CONFLICT (submission_id, position) DO NOTHING RETURNING id`;
      added += rows.length;
    }
  });
  return { isNew: added > 0 };
}

/** For numbers typed into the public form: anyone can type any number. An owner who came from the chat has no limit. */
const MAX_CONFIRMATIONS_PER_DAY = 10;
const confirmationTitle = (lang: Lang) => `✅ *${strings[lang].doneTitle}*`;

/**
 * "Registration received" in the WhatsApp chat, then the first question about the machines. Only when that number wrote to us in the last
 * 24 hours: WhatsApp allows ordinary messages only then (later needs an approved template).
 * The form is public, so nothing typed into it is repeated here: only names from our own machine list.
 */
export async function confirmRegistration(clientId: number, o: OwnerInput) {
  const [open] = await sql<{ contact_id: number; phone_number_id: string }[]>`
    SELECT c.id AS contact_id, m.phone_number_id FROM contacts c JOIN messages m ON m.contact_id = c.id AND m.direction = 'in'
    WHERE c.client_id = ${clientId} AND c.wa_id = ${o.waId} AND NOT c.opted_out AND c.last_inbound_at > now() - interval '24 hours'
      AND (${o.fromChat} OR (SELECT count(*) FROM messages x WHERE x.contact_id = c.id AND x.direction = 'out' AND x.sent_by = 'auto_reply'
             AND split_part(x.body, E'\\n', 1) IN ${sql(LANGS.map(confirmationTitle))} AND x.created_at > now() - interval '24 hours') < ${MAX_CONFIRMATIONS_PER_DAY})
    ORDER BY m.created_at DESC LIMIT 1`;
  if (!open) return;
  const t = strings[o.language];
  const names = o.machines.map((m) => `• ${machines.find((x) => x.code === m.typeCode)?.name[o.language] ?? t.otherMachine}`);
  const say = (message: Parameters<typeof send>[0]["message"]) => send({ clientId, phoneNumberId: open.phone_number_id, to: o.waId, sentBy: "auto_reply", message });
  await say({ type: "text", text: `${confirmationTitle(o.language)}\n\n${names.join("\n")}\n\n${t.doneText}` });

  // From here their answers in the chat are an owner's, in the language they chose there (else the form's).
  const [state] = await sql<{ language: string }[]>`
    INSERT INTO rental.chat_state (contact_id, client_id, language, role) VALUES (${open.contact_id}, ${clientId}, ${o.language}, 'owner')
    ON CONFLICT (contact_id) DO UPDATE SET role = 'owner', language = COALESCE(rental.chat_state.language, EXCLUDED.language), updated_at = now()
    RETURNING language`;
  const question = await nextOwnerQuestion(clientId, o.waId, isLang(state.language) ? state.language : o.language);
  if (question) await say(question);
}

export interface OwnerRow {
  id: number; wa_id: string; name: string; alt_phone: string | null; district: string; place: string; language: Lang; status: string; created_at: Date;
  last_wrote: Date | null;
}
export interface OwnerMachineRow {
  id: number; owner_id: number; submitted_name: string; type_code: string; type_other: string | null; company: string | null; model: string | null; year: number | null;
  rate_hour: string | null; rate_day: string | null; rate_trip: string | null; operator: boolean; travel: string; transport_charge: string | null; created_at: Date;
  lat?: number | null; lng?: number | null; available?: boolean; busy_days?: string[] | null;
}

/** Newest activity first, those waiting for a check on top. Null when the tables are not there yet. */
export async function listOwners(clientId: number): Promise<{ owners: OwnerRow[]; machines: OwnerMachineRow[] } | null> {
  try {
    const owners = await sql<OwnerRow[]>`
      SELECT o.*, (SELECT c.last_inbound_at FROM contacts c WHERE c.client_id = o.client_id AND c.wa_id = o.wa_id) AS last_wrote FROM rental.machine_owners o
      WHERE client_id = ${clientId} ORDER BY (status = 'pending') DESC, updated_at DESC LIMIT 200`;
    const list = owners.length
      ? await sql<OwnerMachineRow[]>`
          SELECT m.*, (SELECT array_agg(b.day::text ORDER BY b.day) FROM rental.busy_days b WHERE b.machine_id = m.id AND b.day >= ${dayIn(0)}::date) AS busy_days
          FROM rental.owner_machines m WHERE m.owner_id IN ${sql(owners.map((o) => o.id))} AND m.deleted_at IS NULL ORDER BY m.created_at, m.position`
      : [];
    return { owners: [...owners], machines: [...list] };
  } catch (e) {
    if (isMissingTable(e)) return null;
    throw e;
  }
}

export const isMissingTable = (e: unknown) => (e as { code?: string }).code === "42P01";

export async function setOwnerStatus(clientId: number, ownerId: number, status: "pending" | "approved" | "rejected") {
  const [owner] = await sql<{ wa_id: string; language: string; changed: boolean }[]>`
    UPDATE rental.machine_owners o SET status = ${status}
    FROM (SELECT id, status FROM rental.machine_owners WHERE id = ${ownerId} AND client_id = ${clientId} FOR UPDATE) was
    WHERE o.id = was.id RETURNING o.wa_id, o.language, was.status <> ${status} AS changed`;
  return owner ?? null;
}

const APPROVED_TEMPLATE = "owner_approved";

/** One per language. Meta must approve them before they can be used. */
export const ownerTemplates: NewTemplate[] = Object.entries(chat).map(([language, t]) => ({
  name: APPROVED_TEMPLATE,
  language,
  category: "UTILITY",
  components: [{ type: "BODY", text: t.ownerApproved }],
}));

/**
 * Tells an owner they are approved, in the language they chose in the chat (the form's language if they never chatted):
 * an ordinary message within 24 hours of their last one, the template after that.
 */
export async function tellOwnerApproved(clientId: number, waId: string, formLanguage: string) {
  const [chosen] = await sql<{ language: string | null }[]>`
    SELECT s.language FROM rental.chat_state s JOIN contacts c ON c.id = s.contact_id WHERE c.client_id = ${clientId} AND c.wa_id = ${waId}`;
  const language = chosen?.language ?? formLanguage;
  const lang = isLang(language) ? language : "ml";
  const [chatOpen] = await sql<{ phone_number_id: string }[]>`
    SELECT m.phone_number_id FROM contacts c JOIN messages m ON m.contact_id = c.id AND m.direction = 'in'
    WHERE c.client_id = ${clientId} AND c.wa_id = ${waId} AND c.last_inbound_at > now() - interval '24 hours'
    ORDER BY m.created_at DESC LIMIT 1`;
  const [number] = chatOpen ? [chatOpen] : await sql<{ phone_number_id: string }[]>`SELECT phone_number_id FROM phone_numbers WHERE client_id = ${clientId} ORDER BY id LIMIT 1`;
  if (!number) throw new Error("No WhatsApp number is connected.");
  try {
    await send({
      clientId, phoneNumberId: number.phone_number_id, to: waId, sentBy: "auto_reply",
      message: chatOpen ? { type: "text", text: chat[lang].ownerApproved } : { type: "template", templateName: APPROVED_TEMPLATE, language: lang },
    });
  } catch (e) {
    const missing = /132001/.test((e as Error).message);
    throw missing
      ? new Error(`+${waId} has not written to you on WhatsApp in the last 24 hours, and the approval template is not ready yet. Check that this is the number they chat from, and ask them to send "Hi".`)
      : e;
  }
}
