import { booking } from "@/content/yanthram/booking";
import { iconButton, ownerMenu as words } from "@/content/yanthram/owner-menu";
import { machines, OTHER, strings, type Lang } from "@/content/yanthram/owner-form";
import { site } from "@/content/site";
import { dayIn, showDay, usableDay } from "./days";
import { sql } from "./db";
import { sealNumber } from "./form-link";
import { answerJob, reach } from "./jobs";
import { send, type OutgoingMessage } from "./messaging";
import { askForPlace, machineLabel, madeBy, orNothing } from "./owner-setup";
import { parseMachine } from "./owners";

// What a registered owner can do from the chat: calendar, machines, dashboard.
// Every query takes the WhatsApp number, so nobody can reach another owner's machine.

export interface OwnedMachine {
  id: number;
  type_code: string;
  type_other: string | null;
  company: string | null;
  model: string | null;
  year: number | null;
  rate_hour: string | null;
  rate_day: string | null;
  rate_trip: string | null;
  operator: boolean;
  travel: string;
  transport_charge: string | null;
  located: boolean;
  lat: number | null;
  lng: number | null;
  available: boolean;
  busy: string[];
  booked: string[];
}

/** All machines of this number, oldest first. */
export const ownedMachines = (clientId: number, waId: string) => sql<OwnedMachine[]>`
  SELECT m.id, m.type_code, m.type_other, m.company, m.model, m.year, m.rate_hour, m.rate_day, m.rate_trip, m.operator, m.travel, m.transport_charge, m.located_at IS NOT NULL AS located, m.lat, m.lng, m.available,
         COALESCE((SELECT array_agg(d.day::text ORDER BY d.day) FROM rental.busy_days d WHERE d.machine_id = m.id AND d.day >= ${dayIn(0)}::date), '{}') AS busy,
         COALESCE((SELECT array_agg(r.needed_on::text ORDER BY r.needed_on) FROM rental.requests r WHERE r.machine_id = m.id AND r.status = 'confirmed' AND r.needed_on >= ${dayIn(0)}::date), '{}') AS booked
  FROM rental.owner_machines m JOIN rental.machine_owners o ON o.id = m.owner_id
  WHERE o.client_id = ${clientId} AND o.wa_id = ${waId} AND o.status <> 'rejected' AND m.deleted_at IS NULL ORDER BY m.created_at, m.position, m.id`;

interface Who {
  clientId: number;
  contactId: number;
  waId: string;
  slug: string;
  lang: Lang;
}

const button = (id: string, title: string) => ({ type: "reply", reply: { id, title } });
const buttons = (text: string, list: ReturnType<typeof button>[]): OutgoingMessage => ({
  type: "interactive",
  summary: `${text}\n${list.map((b) => `[${b.reply.title}]`).join(" ")}`,
  interactive: { type: "button", body: { text }, action: { buttons: list } },
});
const link = (text: string, title: string, url: string): OutgoingMessage => ({
  type: "interactive",
  summary: `${text}\n[${title}]`,
  interactive: { type: "cta_url", body: { text }, action: { name: "cta_url", parameters: { display_text: title, url } } },
});
const text = (t: string): OutgoingMessage => ({ type: "text", text: t });
const cut = (s: string, max = 24) => (s.length <= max ? s : `${s.slice(0, max - 1)}…`);
const shortName = (m: OwnedMachine, lang: Lang) => madeBy(m) || machineLabel(m, lang);
const days = (list: string[], lang: Lang, max = 6) => list.slice(0, max).map((d) => showDay(d, lang, false)).join(" · ") + (list.length > max ? " …" : "");

function rates(m: OwnedMachine, lang: Lang) {
  const t = booking[lang];
  return ([[m.rate_hour, t.perHour], [m.rate_day, t.perDay], [m.rate_trip, t.perTrip]] as const)
    .filter(([v]) => v !== null)
    .map(([v, unit]) => `₹${Number(v).toLocaleString("en-IN")} ${unit}`);
}

/** A link only this owner gets, for 24 hours. Also used by /admin. */
export const manageLink = (page: "calendar" | "machine", slug: string, clientId: number, waId: string, lang: Lang, machineId?: number) =>
  `${site.url}/forms/${slug}/${page}?lang=${lang}${machineId ? `&m=${machineId}` : ""}&n=${encodeURIComponent(sealNumber(clientId, waId, "owner-manage"))}`;

/** "Welcome back" for an owner with at least one machine, or null for everyone else. */
export async function ownerMenu({ clientId, waId, lang }: Who): Promise<OutgoingMessage | null> {
  const rows = await orNothing(sql<{ name: string; status: string; n: number }[]>`
    SELECT o.name, o.status, (SELECT count(*)::int FROM rental.owner_machines m WHERE m.owner_id = o.id AND m.deleted_at IS NULL) AS n
    FROM rental.machine_owners o WHERE o.client_id = ${clientId} AND o.wa_id = ${waId} AND o.status <> 'rejected'`);
  const o = rows?.[0];
  if (!o?.n) return null;
  const t = words[lang];
  // The name comes from a public form, so it is shown only after someone checked the owner.
  const name = o.status === "approved" ? o.name.replace(/[*_~`]/g, "").trim().slice(0, 40) : "";
  const body = [
    [`👋 *${t.welcome}${name ? `, ${name}` : ""}*`, `🚜 ${t.count.replace("{n}", String(o.n))}`, ...(o.status === "approved" ? [] : [`⏳ ${t.checking}`])].join("\n"),
    `📅 *${t.calendar}*\n${t.calendarHint}`,
    `🛠️ *${t.machines}*\n${t.machinesHint}`,
    `📊 *${t.dashboard}*\n${t.dashboardHint}`,
    `_${t.alsoBook}_\n_${t.alsoLanguage}_`,
  ].join("\n\n");
  return buttons(body, [button("own:calendar", iconButton(lang, "calendar")), button("own:machines", iconButton(lang, "machines")), button("own:dashboard", iconButton(lang, "dashboard"))]);
}

/** A tap in the owner's menus. Null when it is not theirs (any more). */
export async function ownerAction(who: Who, value: string): Promise<OutgoingMessage[] | null> {
  const { clientId, contactId, waId, slug, lang } = who;
  const all = await orNothing(ownedMachines(clientId, waId));
  if (!all?.length) return null;
  const t = words[lang];
  const [action, id] = value.split("-");
  await sql`UPDATE rental.chat_state SET role = 'owner', moving_machine_id = NULL, updated_at = now() WHERE contact_id = ${contactId}`;

  if (action === "calendar") return [link(t.calendarText, t.openCalendar, manageLink("calendar", slug, clientId, waId, lang))];
  if (action === "machines") return [machineList(all, lang)];
  if (action === "dashboard") return [text(await dashboard(who, all))];

  const m = all.find((x) => x.id === Number(id));
  if (!m) return [machineList(all, lang)];
  const label = machineLabel(m, lang);
  const fill = (s: string) => s.replace("{machine}", () => label).replace("{days}", () => days(m.booked, lang));
  if (action === "edit") return [link(fill(t.editText), t.openForm, manageLink("machine", slug, clientId, waId, lang, m.id))];
  if (action === "move") {
    await sql`UPDATE rental.chat_state SET moving_machine_id = ${m.id} WHERE contact_id = ${contactId}`;
    return [askForPlace(m, all, lang)];
  }
  if (action === "delete") {
    if (m.booked.length) return [text(fill(t.hasBooking))];
    return [buttons(fill(t.deleteText), [button(`own:deleteyes-${m.id}`, t.deleteYes), button(`own:machine-${m.id}`, t.deleteNo)])];
  }
  if (action === "deleteyes") {
    if (!(await deleteMachine(clientId, waId, m.id))) return [text(fill(t.hasBooking))];
    const left = all.filter((x) => x.id !== m.id);
    return [text(fill(t.deleted)), ...(left.length ? [machineList(left, lang)] : [])];
  }
  return [machineCard(m, lang)];
}

/** WhatsApp shows 10 rows, the last one is "add": the newest 9. */
function machineList(all: OwnedMachine[], lang: Lang): OutgoingMessage {
  const t = words[lang];
  const shown = all.slice(-9);
  const lines = shown.map((m, n) => `*${n + 1}. ${shortName(m, lang)}*\n💰 ${rates(m, lang)[0]}\n${m.located ? `📍 ${t.hasPlace}` : `⚠️ ${t.noPlace}`}`);
  const body = [`🛠️ *${t.yourMachines}*`, ...lines, t.chooseOne].join("\n\n");
  return {
    type: "interactive",
    summary: `${body}\n[${t.choose}]`,
    interactive: {
      type: "list",
      body: { text: body },
      action: {
        button: t.choose,
        sections: [{ title: cut(t.yourMachines), rows: [...shown.map((m, n) => ({ id: `own:machine-${m.id}`, title: cut(`${n + 1}. ${shortName(m, lang)}`), description: rates(m, lang).join(" · ").slice(0, 72) })), { id: "form:add", title: t.add }] }],
      },
    },
  };
}

function machineCard(m: OwnedMachine, lang: Lang): OutgoingMessage {
  const t = words[lang];
  const b = booking[lang];
  const body = [
    `🚜 *${machineLabel(m, lang)}${m.year ? `, ${m.year}` : ""}*`,
    `💰 ${rates(m, lang).join(" · ")}`,
    `👷 ${m.operator ? b.withOperator : b.withoutOperator}`,
    m.located ? `📍 ${t.hasPlace}` : `⚠️ ${t.noPlace}`,
    ...(m.booked.length ? [`📅 ${t.booked.replace("{days}", days(m.booked, lang))}`] : []),
    ...(!m.available ? [`⛔ ${t.allBusy}`] : m.busy.length ? [`⛔ ${t.busyDays.replace("{days}", days(m.busy, lang))}`] : []),
  ].join("\n");
  return buttons(body, [button(`own:edit-${m.id}`, iconButton(lang, "edit")), button(`own:move-${m.id}`, iconButton(lang, "move")), button(`own:delete-${m.id}`, iconButton(lang, "remove"))]);
}

/** False when it has a confirmed booking ahead. It is no longer offered for open requests. */
async function deleteMachine(clientId: number, waId: string, machineId: number) {
  const rows = await sql`
    UPDATE rental.owner_machines m SET deleted_at = now() FROM rental.machine_owners o
    WHERE m.id = ${machineId} AND o.id = m.owner_id AND o.client_id = ${clientId} AND o.wa_id = ${waId} AND m.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM rental.requests r WHERE r.machine_id = m.id AND r.status = 'confirmed' AND r.needed_on >= ${dayIn(0)}::date) RETURNING m.id`;
  if (!rows.length) return false;
  const open = await sql<{ id: number }[]>`
    SELECT f.id FROM rental.offers f JOIN rental.requests r ON r.id = f.request_id WHERE f.machine_id = ${machineId} AND f.status IN ('asked', 'yes') AND r.status = 'new'`;
  for (const f of open) await (await answerJob(clientId, f.id, false, waId))?.update();
  return true;
}

/** A short summary until the dashboard page exists. */
async function dashboard({ clientId, waId, lang }: Who, all: OwnedMachine[]) {
  const t = words[lang];
  const [{ n }] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM rental.offers f JOIN rental.requests r ON r.id = f.request_id JOIN rental.owner_machines m ON m.id = f.machine_id JOIN rental.machine_owners o ON o.id = m.owner_id
    WHERE o.client_id = ${clientId} AND o.wa_id = ${waId} AND f.status = 'asked' AND r.status = 'new' AND r.needed_on >= ${dayIn(0)}::date`;
  const jobs = all.flatMap((m) => m.booked.map((day) => ({ day, m }))).sort((a, b) => a.day.localeCompare(b.day));
  return [
    `📊 *${t.dashboard}*`,
    [
      `🚜 ${t.count.replace("{n}", String(all.length))}`,
      `⏳ ${t.waiting.replace("{n}", String(n))}`,
      `📅 ${t.upcoming.replace("{n}", String(jobs.length))}`,
      ...jobs.slice(0, 10).map((j) => `   • ${showDay(j.day, lang)}: ${shortName(j.m, lang)}`),
    ].join("\n"),
    `_${t.soon}_`,
  ].join("\n\n");
}

// ---- The calendar and edit pages ----

export interface CalendarMachine {
  id: number;
  label: Record<Lang, string>;
  allBusy: boolean;
  busy: string[];
  booked: string[];
}
const inAll = (m: OwnedMachine) => Object.fromEntries((Object.keys(words) as Lang[]).map((l) => [l, machineLabel(m, l)])) as Record<Lang, string>;
export const calendarMachines = async (clientId: number, waId: string): Promise<CalendarMachine[]> =>
  (await ownedMachines(clientId, waId)).map((m) => ({ id: m.id, label: inAll(m), allBusy: !m.available, busy: m.busy, booked: m.booked }));

export interface CalendarChange {
  id: number;
  allBusy: boolean;
  busy: unknown[];
}

/** Replaces the busy days of these machines, all or none. False when one is not theirs. */
export async function saveCalendar(clientId: number, waId: string, changes: CalendarChange[]) {
  return sql
    .begin(async (tx) => {
      for (const { id, allBusy, busy } of changes) {
        // A day that passed since the page was opened is left out, not an error.
        const good = [...new Set(busy.filter((d): d is string => typeof d === "string" && usableDay(d)))];
        const rows = await tx`
          UPDATE rental.owner_machines m SET available = ${!allBusy} FROM rental.machine_owners o
          WHERE m.id = ${id} AND o.id = m.owner_id AND o.client_id = ${clientId} AND o.wa_id = ${waId} AND o.status <> 'rejected' AND m.deleted_at IS NULL RETURNING m.id`;
        if (!rows.length) throw new NotTheirs();
        await tx`DELETE FROM rental.busy_days WHERE machine_id = ${id}`;
        if (good.length) await tx`INSERT INTO rental.busy_days ${tx(good.map((day) => ({ machine_id: id, day })))}`;
      }
      return true;
    })
    .catch((e) => {
      if (e instanceof NotTheirs) return false;
      throw e;
    });
}
class NotTheirs extends Error {}

/** After the calendar or edit page is saved: what changed, in the chat. Only within 24 hours of their last message (WhatsApp rule). */
export async function tellSaved(clientId: number, waId: string, what: "calendar" | "details", ids: number[]) {
  const to = await reach(clientId, waId);
  if (!to.open) return;
  const t = words[to.lang];
  const changed = (await ownedMachines(clientId, waId)).filter((m) => ids.includes(m.id)).slice(0, 10);
  if (!changed.length) return;
  const body =
    what === "details"
      ? [
          `✅ *${t.detailsDone}*`,
          changed.map((m) => [`🚜 ${machineLabel(m, to.lang)}${m.year ? `, ${m.year}` : ""}`, `💰 ${rates(m, to.lang).join(" · ")}`, `👷 ${m.operator ? booking[to.lang].withOperator : booking[to.lang].withoutOperator}`].join("\n")).join("\n\n"),
          t.nowSeen,
        ]
      : [
          `✅ *${t.calendarDone}*`,
          ...changed.map((m) =>
            [
              `🚜 ${shortName(m, to.lang)}`,
              ...(m.booked.length ? [`📅 ${t.booked.replace("{days}", days(m.booked, to.lang, 15))}`] : []),
              !m.available ? `⛔ ${t.busyUntilYou}` : m.busy.length ? `⛔ ${t.busyDays.replace("{days}", days(m.busy, to.lang, 15))}` : `🟢 ${m.booked.length ? t.freeOther : t.freeAll}`,
            ].join("\n"),
          ),
          ...(changed.some((m) => m.available && m.busy.length) ? [changed.length > 1 ? t.hiddenMany : t.hiddenOne] : []),
        ];
  await send({ clientId, phoneNumberId: to.phoneNumberId, to: waId, sentBy: "auto_reply", message: text(body.join("\n\n")) });
}

/** Saves the edit form. The type stays as it was checked: another type is a new machine. */
export async function saveMachine(clientId: number, waId: string, machineId: number, raw: unknown) {
  const m = (await ownedMachines(clientId, waId)).find((x) => x.id === machineId);
  if (!m) return false;
  const n = parseMachine({ ...(raw && typeof raw === "object" ? raw : {}), typeCode: m.type_code, typeOther: m.type_other ?? strings.en.otherMachine });
  const rows = await sql`
    UPDATE rental.owner_machines SET company = ${n.company}, model = ${n.model}, year = ${n.year}, rate_hour = ${n.rateHour}, rate_day = ${n.rateDay}, rate_trip = ${n.rateTrip},
           operator = ${n.operator}, travel = ${n.travel}, transport_charge = ${n.transportCharge},
           lat = COALESCE(${n.place?.lat ?? null}, lat), lng = COALESCE(${n.place?.lng ?? null}, lng), located_at = COALESCE(${n.place ? new Date() : null}, located_at)
    WHERE id = ${m.id} AND deleted_at IS NULL RETURNING id`;
  return rows.length > 0;
}

/** What the edit form starts with. */
export async function editableMachine(clientId: number, waId: string, machineId: number) {
  const m = (await ownedMachines(clientId, waId)).find((x) => x.id === machineId);
  if (!m) return null;
  const company = machines.find((x) => x.code === m.type_code)?.companies?.find((c) => c.name === m.company);
  const model = company?.models.includes(m.model ?? "");
  const money = (v: string | null) => (v === null ? "" : String(Number(v)));
  return {
    id: m.id,
    state: {
      key: 0, category: "", typeCode: m.type_code, typeOther: m.type_other ?? "",
      company: company ? company.name : m.company ? OTHER : "", companyOther: company ? "" : m.company ?? "",
      model: model ? m.model! : company?.models.length && m.model ? OTHER : "", modelOther: model ? "" : m.model ?? "",
      year: m.year ? String(m.year) : "unknown", rateHour: money(m.rate_hour), rateDay: money(m.rate_day), rateTrip: money(m.rate_trip),
      operator: m.operator ? "yes" : "no", travel: m.travel, transportCharge: m.transport_charge ?? "",
      place: m.located && m.lat !== null && m.lng !== null ? { lat: m.lat, lng: m.lng } : null, samePlace: false,
    },
  };
}
