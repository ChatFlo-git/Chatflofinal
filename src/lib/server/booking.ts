import { sql } from "./db";
import type { OutgoingMessage } from "./messaging";
import { machineLabel, orNothing } from "./owner-setup";
import { booking, findMachines, matchRows, plainName, popularRows, RADIUS_KM } from "@/content/yanthram/booking";
import { machines, OTHER, type Lang, type Machine } from "@/content/yanthram/owner-form";

// A customer books on WhatsApp: machine → date → site, then sees what is free nearby.
// The open question is always the first thing still empty in their draft.

interface Draft {
  id: number;
  type_code: string | null;
  machine_text: string | null;
  needed_on: string | null;
  lat: number | null;
  lng: number | null;
}
export interface BookingInput {
  tap: string;
  value: string;
  pin: { latitude: number; longitude: number } | null;
  /** As typed, not lower-cased. */
  text: string;
}
/** `moved` is false when we only ask the same question again. */
type Answer = { message: OutgoingMessage; moved: boolean };

const draftOf = async (contactId: number): Promise<Draft | null> => {
  const [d] = await sql<Draft[]>`
    SELECT id, type_code, machine_text, needed_on::text, lat, lng FROM rental.requests
    WHERE contact_id = ${contactId} AND status = 'draft' AND updated_at > now() - interval '24 hours'`;
  return d ?? null;
};

/** Starts again with an empty request, or with the machine they already named. Null when the database is not ready. */
export const startBooking = (clientId: number, contactId: number, asked: Machine[] = [], typed = "") =>
  orNothing(
    sql`
      INSERT INTO rental.requests (client_id, contact_id, type_code, machine_text)
      VALUES (${clientId}, ${contactId}, ${asked.length === 1 ? asked[0].code : null}, ${asked.length > 1 ? typed.slice(0, 80) : null})
      ON CONFLICT (contact_id) WHERE status = 'draft' DO UPDATE SET
        type_code = EXCLUDED.type_code, machine_text = EXCLUDED.machine_text, needed_on = NULL, lat = NULL, lng = NULL, created_at = now(), updated_at = now()
      RETURNING id`.then(() => true),
  );

/** The question that is open now, or null without a booking in progress. */
export async function openBookingQuestion(contactId: number, lang: Lang): Promise<OutgoingMessage | null> {
  const d = await orNothing(draftOf(contactId));
  return d ? question(d, lang) : null;
}

/** Uses one message of a customer. Null when it has nothing to do with a booking. */
export const bookingStep = (clientId: number, contactId: number, lang: Lang, i: BookingInput) => orNothing(step(clientId, contactId, lang, i));

async function step(clientId: number, contactId: number, lang: Lang, i: BookingInput): Promise<Answer | null> {
  let d = await draftOf(contactId);
  const begin = async () => {
    await startBooking(clientId, contactId);
    return (await draftOf(contactId))!;
  };
  const save = async (x: Draft): Promise<Answer> => {
    await sql`
      UPDATE rental.requests SET type_code = ${x.type_code}, machine_text = ${x.machine_text}, needed_on = ${x.needed_on}::date, lat = ${x.lat}, lng = ${x.lng}, updated_at = now()
      WHERE id = ${x.id} AND status = 'draft'`;
    const open = question(x, lang);
    return { message: open ?? (await finish(clientId, x, lang)), moved: true };
  };

  if (i.tap === "mc") {
    if (i.value === "asis") {
      return d?.machine_text ? save({ ...d, type_code: OTHER }) : null;
    }
    if (i.value !== OTHER && !machines.some((m) => m.code === i.value)) return null;
    d ??= await begin();
    return save({ ...d, type_code: i.value, machine_text: null });
  }
  if (i.tap === "day") {
    if (!d) return null;
    return usableDay(i.value) ? save({ ...d, needed_on: i.value }) : again(d, lang);
  }
  if (i.pin) {
    const { latitude: lat, longitude: lng } = i.pin;
    if (!d) return null;
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? save({ ...d, lat, lng }) : again(d, lang);
  }

  const typed = i.text.trim();
  const needsMachine = !d || !d.type_code || (d.type_code === OTHER && !d.machine_text);
  if (typed && needsMachine) {
    const found = findMachines(typed);
    // Without a booking in progress only a short text that names a machine starts one.
    if (!d && (!found.length || typed.length > 40)) return null;
    d ??= await begin();
    if (found.length === 1) return save({ ...d, type_code: found[0].code, machine_text: null });
    if (found.length > 1) return save({ ...d, type_code: null, machine_text: typed.slice(0, 80) });
    if (d.type_code === OTHER && typed.length > 1) return save({ ...d, machine_text: typed.slice(0, 80) });
    return again(d, lang);
  }
  if (!d) return null;
  if (typed && !d.needed_on) {
    const day = typedDay(typed);
    if (day) return save({ ...d, needed_on: day });
  }
  return again(d, lang);
}

const again = (d: Draft, lang: Lang): Answer => ({ message: question(d, lang)!, moved: false });

function question(d: Draft, lang: Lang): OutgoingMessage | null {
  const t = booking[lang];
  if (!d.type_code) {
    const found = d.machine_text ? findMachines(d.machine_text) : [];
    return found.length ? list(t.didYouMean, t.machineButton, matchRows(found, lang)) : list(t.whichMachine, t.machineButton, popularRows(lang));
  }
  if (d.type_code === OTHER && !d.machine_text) return { type: "text", text: t.typeName };
  if (!d.needed_on) return list(t.when, t.dateButton, dayRows(lang));
  if (d.lat === null || d.lng === null) {
    return { type: "interactive", summary: t.where, interactive: { type: "location_request_message", body: { text: t.where }, action: { name: "send_location" } } };
  }
  return null;
}

function list(text: string, button: string, rows: { id: string; title: string; description?: string }[]): OutgoingMessage {
  return {
    type: "interactive",
    summary: `${text}\n[${button}]`,
    interactive: { type: "list", body: { text }, action: { button, sections: [{ title: button, rows }] } },
  };
}

// ---- Dates: always the day in India, as YYYY-MM-DD ----

const DAY = 24 * 3600 * 1000;
const dayIn = (days: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.now() + days * DAY);

/** A real day, not in the past and not more than a year ahead. */
function usableDay(v: string) {
  const d = new Date(`${v}T00:00:00Z`);
  return /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && v >= dayIn(0) && v <= dayIn(365);
}

/** "25/01", "25-1-27" or "25.01.2027". Without a year: the next such day. */
function typedDay(text: string): string | null {
  const m = /^(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{4}|\d{2}))?$/.exec(text);
  if (!m) return null;
  const at = (year: number) => `${year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const thisYear = Number(dayIn(0).slice(0, 4));
  const years = m[3] ? [Number(m[3].length === 2 ? `20${m[3]}` : m[3])] : [thisYear, thisYear + 1];
  return years.map(at).find(usableDay) ?? null;
}

const showDay = (day: string, lang: Lang, weekday: boolean) =>
  new Intl.DateTimeFormat(`${lang}-IN`, { timeZone: "UTC", day: "numeric", month: "short", ...(weekday ? { weekday: "short" } : {}) }).format(new Date(`${day}T00:00:00Z`));

function dayRows(lang: Lang) {
  const t = booking[lang];
  return Array.from({ length: 10 }, (_, n) => {
    const day = dayIn(n);
    const word = n === 0 ? t.today : n === 1 ? t.tomorrow : null;
    return { id: `day:${day}`, title: word ?? showDay(day, lang, true).slice(0, 24), ...(word ? { description: showDay(day, lang, true) } : {}) };
  });
}

// ---- What is free near the site ----

export interface NearbyMachine {
  id: number;
  type_code: string;
  company: string | null;
  model: string | null;
  year: number | null;
  rate_hour: string | null;
  rate_day: string | null;
  rate_trip: string | null;
  operator: boolean;
  km: number;
  owner_name: string;
  owner_wa: string;
  owner_phone: string | null;
}

/** Free machines of approved owners within the radius, nearest first. Straight-line distance: the road is longer. */
export const nearbyMachines = (clientId: number, typeCode: string, lat: number, lng: number) => sql<NearbyMachine[]>`
  SELECT * FROM (
    SELECT m.id, m.type_code, m.company, m.model, m.year, m.rate_hour, m.rate_day, m.rate_trip, m.operator,
           o.name AS owner_name, o.wa_id AS owner_wa, o.alt_phone AS owner_phone,
           2 * 6371 * asin(least(1, sqrt(power(sin(radians(m.lat - ${lat}) / 2), 2)
             + cos(radians(${lat})) * cos(radians(m.lat)) * power(sin(radians(m.lng - ${lng}) / 2), 2)))) AS km
    FROM rental.owner_machines m JOIN rental.machine_owners o ON o.id = m.owner_id
    WHERE o.client_id = ${clientId} AND o.status = 'approved' AND m.available AND m.located_at IS NOT NULL
      AND m.type_code = ${typeCode} AND m.type_code <> ${OTHER}
  ) near WHERE km <= ${RADIUS_KM} ORDER BY km, id LIMIT 10`;

/** Saves the request and shows the free machines. Never the owner's name, number or exact place. */
async function finish(clientId: number, d: Draft, lang: Lang): Promise<OutgoingMessage> {
  await sql`UPDATE rental.requests SET status = 'new', completed_at = now(), updated_at = now() WHERE id = ${d.id}`;
  const t = booking[lang];
  const found = await nearbyMachines(clientId, d.type_code!, d.lat!, d.lng!);
  const machine = machines.find((m) => m.code === d.type_code);
  const fill = (s: string) =>
    s.replace("{machine}", () => (machine ? plainName(machine, lang) : d.machine_text ?? "")).replace("{date}", showDay(d.needed_on!, lang, true)).replace("{km}", String(RADIUS_KM)).replace("{n}", String(found.length));
  if (!found.length) return { type: "text", text: fill(t.none) };

  const rows = found.map((m, n) => {
    const rates = ([[m.rate_hour, t.perHour], [m.rate_day, t.perDay], [m.rate_trip, t.perTrip]] as const)
      .filter(([v]) => v !== null)
      .map(([v, unit]) => `₹${Number(v).toLocaleString("en-IN")} ${unit}`);
    return [
      `*${n + 1}. ${machineLabel(m, lang)}${m.year ? `, ${m.year}` : ""}*`,
      `📍 ${t.away.replace("{km}", String(Math.max(1, Math.round(m.km))))}`,
      `💰 ${rates.join(" · ")}`,
      `👷 ${m.operator ? t.withOperator : t.withoutOperator}`,
    ].join("\n");
  });
  return { type: "text", text: [fill(t.found), ...rows, t.next].join("\n\n") };
}

/** True once: for the first message after the result was shown. */
export async function firstAfterResult(contactId: number) {
  const rows = await orNothing(sql`
    UPDATE rental.requests SET followed_up = true
    WHERE contact_id = ${contactId} AND status = 'new' AND NOT followed_up AND completed_at > now() - interval '24 hours' RETURNING id`);
  return !!rows?.length;
}

export interface RequestRow {
  id: number;
  type_code: string;
  machine_text: string | null;
  needed_on: string;
  lat: number;
  lng: number;
  completed_at: Date;
  contact_id: number;
  wa_id: string;
  name: string | null;
  nearby: NearbyMachine[];
}

/** Newest 50 requests with what is free near each one now. Null when the tables are not there yet. */
export const listRequests = (clientId: number) =>
  orNothing(
    (async () => {
      const rows = await sql<Omit<RequestRow, "nearby">[]>`
        SELECT r.id, r.type_code, r.machine_text, r.needed_on::text, r.lat, r.lng, r.completed_at, r.contact_id, c.wa_id, c.name
        FROM rental.requests r JOIN contacts c ON c.id = r.contact_id
        WHERE r.client_id = ${clientId} AND r.status = 'new' ORDER BY r.completed_at DESC LIMIT 50`;
      return Promise.all(rows.map(async (r) => ({ ...r, nearby: [...(await nearbyMachines(clientId, r.type_code, r.lat, r.lng))] })));
    })(),
  );
