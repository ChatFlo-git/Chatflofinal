import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/server/auth";
import { listRequests, type NearbyMachine } from "@/lib/server/booking";
import { alertNumber, runDue } from "@/lib/server/jobs";
import { machineLabel } from "@/lib/server/owner-setup";
import { AlertNumber, RequestButtons } from "../../../ui";
import { getClient } from "@/lib/server/tenants";
import { RADIUS_KM } from "@/content/yanthram/booking";
import { machines, ownerForms } from "@/content/yanthram/owner-form";

export const dynamic = "force-dynamic";

const rates = (m: NearbyMachine) =>
  ([[m.rate_hour, "hour"], [m.rate_day, "day"], [m.rate_trip, "trip"]] as const)
    .filter(([v]) => v !== null)
    .map(([v, unit]) => `₹${Number(v).toLocaleString("en-IN")} per ${unit}`)
    .join(" · ");

const STATUS: Record<string, string> = { new: "Open", confirmed: "Customer chose a machine", cancelled: "Cancelled" };
const OFFER: Record<string, string> = { asked: "📞 No answer yet", yes: "✅ Available", no: "❌ Not available", replaced: "Customer chose another" };

function Owner({ m }: { m: Pick<NearbyMachine, "owner_name" | "owner_wa" | "owner_phone"> }) {
  return (
    <span className="block text-ink-700">
      {m.owner_name} · <a className="text-brand-700 underline" href={`https://wa.me/${m.owner_wa}`} target="_blank" rel="noopener">+{m.owner_wa}</a>
      {m.owner_phone && <> · calls: <a className="underline" href={`tel:+${m.owner_phone}`}>+{m.owner_phone}</a></>}
    </span>
  );
}

export default async function RequestsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = Number((await params).id);
  const client = Number.isInteger(id) ? await getClient(id) : null;
  if (!client || !Object.values(ownerForms).some((f) => f.wabaId === client.waba_id)) notFound();
  await runDue(id);
  const [requests, alertWa] = await Promise.all([listRequests(id), alertNumber(id)]);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/admin/clients/${id}`} className="text-sm text-brand-700 hover:underline">← {client.name}</Link>
        <h1 className="mt-2 text-3xl font-bold text-ink-900">Customer requests</h1>
        <p className="mt-1 text-sm text-ink-600">Newest first. All owners of free machines within {RADIUS_KM} km are asked at once. The customer gets the available ones when everyone has answered, or after 20 minutes. The machine they choose is busy on that day for everyone else. Distances are in a straight line, so the road is longer.</p>
      </div>
      {requests && <AlertNumber clientId={id} value={alertWa} />}
      {!requests && <p className="rounded-xl bg-red-50 p-4 text-red-800">The database is not ready for requests yet. Run the new part of db/schema.sql in Neon, then reload this page.</p>}
      {requests?.length === 0 && <p className="text-ink-500">No requests yet.</p>}
      <ul className="space-y-4">
        {requests?.map((r) => (
          <li key={r.id} className="rounded-2xl border border-ink-200 p-5">
            <h2 className="text-lg font-bold text-ink-900">
              {machines.find((m) => m.code === r.type_code)?.name.en ?? `Other: ${r.machine_text}`} ·{" "}
              {new Date(`${r.needed_on}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" })}{" "}
              <span className="ml-1 rounded-full bg-ink-100 px-2 py-0.5 text-xs font-semibold text-ink-700">{STATUS[r.status] ?? r.status}</span>
            </h2>
            <p className="text-sm text-ink-700">
              {r.name && `${r.name} · `}
              <Link className="text-brand-700 underline" href={`/admin/clients/${id}/contacts/${r.contact_id}`}>+{r.wa_id}</Link> ·{" "}
              <a className="text-brand-700 underline" href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`} target="_blank" rel="noopener">📍 Open site on the map</a>
            </p>
            <p className="text-sm text-ink-600">Asked on {r.completed_at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}{r.status === "new" && r.asked_at && (r.shown_at ? " · List sent to the customer" : " · Waiting for the owners")}</p>
            {r.offers.length > 0 && (
              <ul className="mt-3 divide-y divide-ink-100 text-sm">
                {r.offers.map((f) => (
                  <li key={f.offer_id} className="py-2">
                    <span className="font-semibold text-ink-900">{r.status === "confirmed" && f.id === r.machine_id ? "🎉 Chosen by the customer" : OFFER[f.status] ?? f.status} · {machineLabel(f, "en")}</span>
                    <Owner m={f} />
                    <span className="block text-ink-600">Asked on {f.asked_at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
                    {f.problem && <span className="block font-semibold text-red-700">{f.problem}</span>}
                    {f.status !== "replaced" && r.status === "new" && (
                      <RequestButtons clientId={id} buttons={[
                        ...(f.status === "yes" ? [] : [{ label: "Available", body: { action: "yes", offerId: f.offer_id } }]),
                        ...(f.status === "no" ? [] : [{ label: "Not available", body: { action: "no", offerId: f.offer_id } }]),
                      ]} />
                    )}
                  </li>
                ))}
              </ul>
            )}
            {r.status === "new" && <h3 className="mt-3 text-sm font-semibold text-ink-900">{r.nearby.length ? "Free in the calendar, not asked" : `No other machine free within ${RADIUS_KM} km on that day.`}</h3>}
            <ul className="divide-y divide-ink-100 text-sm">
              {r.nearby.map((m) => (
                <li key={m.id} className="py-2">
                  <span className="font-semibold text-ink-900">{m.km.toFixed(1)} km · {machineLabel(m, "en")}{m.year && `, ${m.year}`}</span>
                  <span className="block text-ink-600">{rates(m)} · operator: {m.operator ? "yes" : "no"}</span>
                  <Owner m={m} />
                  <RequestButtons clientId={id} buttons={[{ label: "Ask this owner", body: { action: "ask", requestId: r.id, machineId: m.id } }]} />
                </li>
              ))}
            </ul>
            {r.status !== "cancelled" && (
              <RequestButtons clientId={id} buttons={[{ label: r.status === "confirmed" ? "Cancel booking" : "Close request", body: { action: "cancel", requestId: r.id }, confirm: "Close this? Nobody is messaged, so tell the customer and the owner yourself." }]} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
