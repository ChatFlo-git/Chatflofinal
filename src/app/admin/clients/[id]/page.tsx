import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/server/auth";
import { getClient, listPhoneNumbers } from "@/lib/server/tenants";
import { sql } from "@/lib/server/db";
import { ownerForms } from "@/content/yanthram/owner-form";
import { AutoRepliesPanel, PartnerButton, SendForm, SyncButton, TemplatesPanel } from "../../ui";

export const dynamic = "force-dynamic";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = Number((await params).id);
  const client = Number.isFinite(id) ? await getClient(id) : null;
  if (!client) notFound();

  const [numbers, contacts, rules, usage] = await Promise.all([
    listPhoneNumbers(id),
    sql<{ id: number; wa_id: string; name: string | null; opted_out: boolean; last_at: Date | null; last_body: string | null }[]>`
      SELECT c.id, c.wa_id, c.name, c.opted_out, m.created_at AS last_at, m.body AS last_body
      FROM contacts c
      LEFT JOIN LATERAL (SELECT created_at, body FROM messages WHERE contact_id = c.id ORDER BY created_at DESC LIMIT 1) m ON true
      WHERE c.client_id = ${id}
      ORDER BY m.created_at DESC NULLS LAST LIMIT 50`,
    sql<{ id: number; match_type: string; keyword: string | null; reply: string }[]>`
      SELECT id, match_type, keyword, reply FROM auto_replies WHERE client_id = ${id} ORDER BY id`,
    sql<{ category: string; count: number }[]>`
      SELECT COALESCE(pricing_category, 'unknown') AS category, count(*)::int AS count
      FROM messages WHERE client_id = ${id} AND direction = 'out' AND created_at >= date_trunc('month', now())
      GROUP BY 1 ORDER BY 2 DESC`,
  ]);

  return (
    <div className="space-y-10">
      <div>
        <Link href="/admin" className="text-sm text-brand-700 hover:underline">← All clients</Link>
        <h1 className="mt-2 text-3xl font-bold text-ink-900">{client.name}</h1>
        <p className="mt-1 font-mono text-xs text-ink-500">WABA {client.waba_id}{client.meta_business_id ? ` · Business ${client.meta_business_id}` : ""}</p>
        {Object.values(ownerForms).some((f) => f.wabaId === client.waba_id) && (
          <p className="mt-3 flex flex-wrap gap-x-6 gap-y-2 font-semibold text-brand-700">
            <Link href={`/admin/clients/${id}/requests`} className="hover:underline">Customer requests →</Link>
            <Link href={`/admin/clients/${id}/owners`} className="hover:underline">Machine owners →</Link>
            <Link href={`/admin/clients/${id}/templates`} className="hover:underline">Messages for approval →</Link>
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-ink-700">
          <span className="font-semibold">Access token:</span>
          {client.is_partner ? (
            <span>ChatFlo partner account: its never-expiring System User token is used for clients.</span>
          ) : client.uses_partner_token ? (
            <span>ChatFlo&apos;s System User (never expires) ✓</span>
          ) : (
            <>
              <span className={client.token_expires_at ? "text-red-700" : ""}>
                Own token{client.token_expires_at ? `, expires ${client.token_expires_at.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}
              </span>
              {client.token_source === "manual" ? (
                <PartnerButton clientId={id} action="make_partner" label="Use as ChatFlo partner account" />
              ) : (
                <PartnerButton clientId={id} action="switch" label="Switch to ChatFlo System User" />
              )}
            </>
          )}
        </div>
      </div>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink-900">Phone numbers</h2>
          <SyncButton clientId={id} />
        </div>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="border-b border-ink-200 text-ink-500">
            <tr><th className="py-2">Number</th><th>Display name</th><th>Quality</th><th>Limit</th><th>Cloud API</th><th>Phone number ID</th></tr>
          </thead>
          <tbody>
            {numbers.map((n) => (
              <tr key={n.id} className="border-b border-ink-100">
                <td className="py-2">{n.display_phone_number}</td>
                <td>{n.verified_name}</td>
                <td>{n.quality_rating}</td>
                <td>{n.messaging_limit}</td>
                <td>{n.platform_type === "CLOUD_API" ? "Registered" : <SyncButton clientId={id} registerPhoneNumberId={n.phone_number_id} label="Register" />}</td>
                <td className="font-mono text-xs">{n.phone_number_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-2xl border border-ink-200 p-6">
        <h2 className="text-xl font-bold text-ink-900">Send a message</h2>
        <SendForm clientId={id} numbers={numbers.map((n) => ({ id: n.phone_number_id, label: `${n.display_phone_number ?? n.phone_number_id} (${n.verified_name ?? ""})` }))} />
      </section>

      <section>
        <h2 className="text-xl font-bold text-ink-900">Conversations</h2>
        <ul className="mt-3 divide-y divide-ink-100">
          {contacts.map((c) => (
            <li key={c.id} className="py-2">
              <Link href={`/admin/clients/${id}/contacts/${c.id}`} className="flex justify-between gap-4 hover:bg-ink-50">
                <span>
                  <span className="font-semibold text-ink-900">{c.name ?? c.wa_id}</span>{" "}
                  <span className="text-xs text-ink-500">+{c.wa_id}{c.opted_out ? " · opted out" : ""}</span>
                  <span className="block truncate text-sm text-ink-600">{c.last_body}</span>
                </span>
                <span className="shrink-0 text-xs text-ink-400">{c.last_at?.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
              </Link>
            </li>
          ))}
          {contacts.length === 0 && <li className="py-3 text-ink-500">No conversations yet.</li>}
        </ul>
      </section>

      <section className="rounded-2xl border border-ink-200 p-6">
        <h2 className="text-xl font-bold text-ink-900">Message templates</h2>
        <TemplatesPanel clientId={id} />
      </section>

      <section className="rounded-2xl border border-ink-200 p-6">
        <h2 className="text-xl font-bold text-ink-900">Auto-replies</h2>
        <p className="mt-1 text-sm text-ink-600">STOP / START opt-out handling is always on.</p>
        <AutoRepliesPanel clientId={id} rules={rules} />
      </section>

      <section>
        <h2 className="text-xl font-bold text-ink-900">This month&apos;s outgoing messages by Meta pricing category</h2>
        <ul className="mt-2 text-sm text-ink-700">
          {usage.map((u) => <li key={u.category}>{u.category}: {u.count}</li>)}
          {usage.length === 0 && <li className="text-ink-500">None yet.</li>}
        </ul>
      </section>
    </div>
  );
}
