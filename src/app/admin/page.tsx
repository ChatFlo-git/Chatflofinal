import Link from "next/link";
import { requireAdminPage } from "@/lib/server/auth";
import { listClients } from "@/lib/server/tenants";
import { sql } from "@/lib/server/db";
import { pendingSharedWabas } from "@/lib/server/onboarding";
import { AddClientForm, ConnectSharedButton, LogoutButton } from "./ui";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  await requireAdminPage();
  const clients = await listClients();
  const counts = await sql<{ client_id: number; numbers: number; msgs_today: number }[]>`
    SELECT c.id AS client_id,
      (SELECT count(*)::int FROM phone_numbers p WHERE p.client_id = c.id) AS numbers,
      (SELECT count(*)::int FROM messages m WHERE m.client_id = c.id AND m.created_at > now() - interval '24 hours') AS msgs_today
    FROM clients c`;
  const byId = new Map(counts.map((c) => [c.client_id, c]));
  let shared: Awaited<ReturnType<typeof pendingSharedWabas>> = [];
  let sharedError: string | null = null;
  try {
    shared = await pendingSharedWabas();
  } catch (e) {
    sharedError = (e as Error).message;
  }

  return (
    <div className="space-y-10">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-ink-900">Clients</h1>
        <LogoutButton />
      </header>

      <table className="w-full text-left text-sm">
        <thead className="border-b border-ink-200 text-ink-500">
          <tr>
            <th className="py-2">Name</th>
            <th>WABA ID</th>
            <th>Numbers</th>
            <th>Messages (24h)</th>
            <th>Source</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => (
            <tr key={c.id} className="border-b border-ink-100">
              <td className="py-2">
                <Link href={`/admin/clients/${c.id}`} className="font-semibold text-brand-700 hover:underline">
                  {c.name}
                </Link>
              </td>
              <td className="font-mono text-xs">{c.waba_id}</td>
              <td>{byId.get(c.id)?.numbers ?? 0}</td>
              <td>{byId.get(c.id)?.msgs_today ?? 0}</td>
              <td>{c.token_source === "manual" ? "Manual" : c.token_source === "hosted_signup" ? "Hosted Signup" : "Embedded Signup"}</td>
              <td>{c.status}</td>
            </tr>
          ))}
          {clients.length === 0 && (
            <tr>
              <td colSpan={6} className="py-6 text-ink-500">
                No clients yet. Clients appear here after they use <Link className="underline" href="/connect">/connect</Link>, or add your own account below.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <section className="rounded-2xl border border-ink-200 p-6">
        <h2 className="text-xl font-bold text-ink-900">Shared with ChatFlo, not connected yet</h2>
        <p className="mt-1 text-sm text-ink-600">
          Accounts businesses shared with ChatFlo through signup. They connect automatically when Meta&apos;s
          webhook arrives; use Connect if one is still listed here.
        </p>
        {sharedError ? (
          <p className="mt-3 text-sm text-red-700">Could not load shared accounts: {sharedError}</p>
        ) : shared.length === 0 ? (
          <p className="mt-3 text-sm text-ink-500">None.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {shared.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{w.business ?? w.name}</span>
                <span className="font-mono text-xs text-ink-500">{w.id}</span>
                <ConnectSharedButton wabaId={w.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-ink-200 p-6">
        <h2 className="text-xl font-bold text-ink-900">Add an existing WhatsApp Business Account</h2>
        <p className="mt-1 text-sm text-ink-600">
          For ChatFlo&apos;s own number: paste a System User token from Meta Business Settings. It is sent over HTTPS
          and stored encrypted; it is never shown again.
        </p>
        <AddClientForm />
      </section>
    </div>
  );
}
