import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/server/auth";
import { getClient } from "@/lib/server/tenants";
import { listOwners, type OwnerMachineRow } from "@/lib/server/owners";
import { showDay } from "@/lib/server/days";
import { manageLink } from "@/lib/server/owner-menu";
import { LANG_NAMES, districts, machines, ownerForms, strings } from "@/content/yanthram/owner-form";
import { OwnerStatusButtons } from "../../../ui";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { pending: "To check", approved: "Approved", rejected: "Rejected" };
const TRAVEL: Record<string, string> = { district: strings.en.myDistrict, nearby: strings.en.nearby, kerala: strings.en.kerala };

function describe(m: OwnerMachineRow) {
  const type = m.type_code === "other" ? `Other: ${m.type_other}` : machines.find((x) => x.code === m.type_code)?.name.en ?? m.type_code;
  return [type, m.company, m.model, m.year ?? "year not sure"].filter(Boolean).join(" · ");
}

function rates(m: OwnerMachineRow) {
  return ([[m.rate_hour, "hour"], [m.rate_day, "day"], [m.rate_trip, "trip"]] as const)
    .filter(([v]) => v !== null)
    .map(([v, unit]) => `₹${Number(v).toLocaleString("en-IN")} per ${unit}`)
    .join(" · ");
}

/** What the owner marked in the calendar. Confirmed jobs are on the Customer requests page. */
function busyText(m: OwnerMachineRow) {
  if (m.available === false) return "Busy until they change it";
  const days = m.busy_days ?? [];
  return days.length ? `Busy: ${days.slice(0, 6).map((d) => showDay(d, "en", false)).join(", ")}${days.length > 6 ? " …" : ""}` : null;
}

export default async function OwnersPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = Number((await params).id);
  const client = Number.isInteger(id) ? await getClient(id) : null;
  const slug = client && Object.entries(ownerForms).find(([, f]) => f.wabaId === client.waba_id)?.[0];
  if (!client || !slug) notFound();
  const data = await listOwners(id);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/admin/clients/${id}`} className="text-sm text-brand-700 hover:underline">← {client.name}</Link>
        <h1 className="mt-2 text-3xl font-bold text-ink-900">Machine owners</h1>
        <p className="mt-1 text-sm text-ink-600">
          Form: <a className="text-brand-700 underline" href={`/forms/${slug}/owner`} target="_blank">/forms/{slug}/owner</a>. The WhatsApp number is what the owner typed, so call or message them before you approve.
        </p>
        <p className="mt-2 text-sm"><Link className="font-semibold text-brand-700 hover:underline" href={`/admin/clients/${id}/templates`}>Messages that need Meta&apos;s approval →</Link></p>
      </div>
      {!data && <p className="rounded-xl bg-red-50 p-4 text-red-800">The database is not ready for owners yet. Run the new part of db/schema.sql in Neon, then reload this page.</p>}
      {data?.owners.length === 0 && <p className="text-ink-500">No owners have registered yet.</p>}
      <ul className="space-y-4">
        {data?.owners.map((o) => (
          <li key={o.id} className="rounded-2xl border border-ink-200 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink-900">{o.name} <span className="ml-1 rounded-full bg-ink-100 px-2 py-0.5 text-xs font-semibold text-ink-700">{STATUS[o.status] ?? o.status}</span></h2>
                <p className="text-sm text-ink-700">
                  <a className="text-brand-700 underline" href={`https://wa.me/${o.wa_id}`} target="_blank" rel="noopener">+{o.wa_id}</a>
                  {o.alt_phone && <> · calls: <a className="underline" href={`tel:+${o.alt_phone}`}>+{o.alt_phone}</a></>}
                </p>
                <p className="text-sm text-ink-600">
                  {o.place}, {districts.find((d) => d.id === o.district)?.name.en ?? o.district} · {LANG_NAMES[o.language] ?? o.language} · {o.created_at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </p>
                <p className={`text-sm ${o.last_wrote ? "text-ink-600" : "font-semibold text-red-700"}`}>
                  {o.last_wrote
                    ? `Last wrote on WhatsApp: ${o.last_wrote.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`
                    : "This number has never written to you on WhatsApp. It may be typed wrong."}
                </p>
              </div>
              {o.status !== "rejected" && data.machines.some((m) => m.owner_id === o.id) && (
                <a className="self-center text-sm font-semibold text-brand-700 hover:underline" href={manageLink("calendar", slug, id, o.wa_id, "en").replace(/^https?:\/\/[^/]+/, "")} target="_blank" rel="noopener">📅 Open calendar</a>
              )}
              <OwnerStatusButtons clientId={id} ownerId={o.id} status={o.status} />
            </div>
            <ul className="mt-3 divide-y divide-ink-100 text-sm">
              {data.machines.filter((m) => m.owner_id === o.id).map((m) => (
                <li key={m.id} className="py-2">
                  <span className="font-semibold text-ink-900">{describe(m)}</span>
                  {busyText(m) && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{busyText(m)}</span>}
                  <span className="block text-ink-600">
                    {rates(m)} · operator: {m.operator ? "yes" : "no"} · goes to: {TRAVEL[m.travel]}
                    {m.transport_charge && ` · transport ${m.transport_charge}`}
                  </span>
                  {m.lat != null && m.lng != null
                    ? <a className="text-brand-700 underline" href={`https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lng}`} target="_blank" rel="noopener">📍 Open location on the map</a>
                    : <span className="text-red-700">No location yet</span>}
                  {m.submitted_name !== o.name && <span className="block text-red-700">Sent later under the name “{m.submitted_name}”</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
