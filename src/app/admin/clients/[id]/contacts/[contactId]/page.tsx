import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/server/auth";
import { listPhoneNumbers } from "@/lib/server/tenants";
import { sql } from "@/lib/server/db";
import { SendForm } from "../../../../ui";

export const dynamic = "force-dynamic";

export default async function ConversationPage({ params }: { params: Promise<{ id: string; contactId: string }> }) {
  await requireAdminPage();
  const p = await params;
  const clientId = Number(p.id);
  const contactId = Number(p.contactId);
  const [contact] = await sql<{ wa_id: string; name: string | null; window_open: boolean }[]>`
    SELECT wa_id, name, COALESCE(last_inbound_at > now() - interval '24 hours', false) AS window_open FROM contacts WHERE id = ${contactId} AND client_id = ${clientId}`;
  if (!contact) notFound();

  const [messages, numbers] = await Promise.all([
    sql<{ id: number; direction: string; type: string; body: string | null; template_name: string | null; status: string; created_at: Date; sent_by: string | null; error: unknown }[]>`
      SELECT id, direction, type, body, template_name, status, created_at, sent_by, error FROM messages
      WHERE contact_id = ${contactId} ORDER BY created_at DESC LIMIT 100`,
    listPhoneNumbers(clientId),
  ]);
  const windowOpen = contact.window_open;

  return (
    <div className="space-y-6">
      <Link href={`/admin/clients/${clientId}`} className="text-sm text-brand-700 hover:underline">← Back to client</Link>
      <h1 className="text-2xl font-bold text-ink-900">{contact.name ?? "+" + contact.wa_id} <span className="text-sm font-normal text-ink-500">+{contact.wa_id}</span></h1>
      <p className="text-sm text-ink-600">
        {windowOpen ? "Customer service window open: free-form replies allowed." : "No message from this customer in the last 24h: only approved templates can be sent."}
      </p>

      <div className="flex flex-col-reverse gap-2 rounded-2xl bg-whatsapp-bg/40 p-4">
        {messages.map((m) => (
          <div key={m.id} className={`max-w-[75%] rounded-xl px-3 py-2 text-sm shadow-sm ${m.direction === "out" ? "self-end bg-whatsapp-bubble" : "self-start bg-white"}`}>
            {m.template_name && <div className="text-xs font-semibold text-ink-500">Template: {m.template_name}</div>}
            <div className="whitespace-pre-wrap">{m.body ?? `[${m.type}]`}</div>
            <div className="mt-1 text-right text-[11px] text-ink-500">
              {m.created_at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
              {m.direction === "out" && ` · ${m.status}${m.sent_by === "auto_reply" ? " · auto" : ""}`}
            </div>
            {m.status === "failed" && m.error ? <div className="text-xs text-red-700">{JSON.stringify(m.error).slice(0, 200)}</div> : null}
          </div>
        ))}
      </div>

      <SendForm clientId={clientId} fixedTo={contact.wa_id} numbers={numbers.map((n) => ({ id: n.phone_number_id, label: n.display_phone_number ?? n.phone_number_id }))} />
    </div>
  );
}
