import { connectSharedWaba } from "./onboarding";
import { sql } from "./db";
import { findByPhoneNumberId } from "./tenants";
import { send, upsertContact } from "./messaging";
import { handleRentalChat } from "./rental-chat";

// ---- Payload shapes (only the parts we read) ----
interface WaMessage {
  from: string;
  id: string;
  timestamp?: string;
  type: string;
  text?: { body: string };
  button?: { text?: string; payload?: string };
  interactive?: { button_reply?: { id?: string; title?: string }; list_reply?: { id?: string; title?: string } };
  image?: { caption?: string };
  video?: { caption?: string };
  document?: { caption?: string; filename?: string };
  location?: { latitude: number; longitude: number; name?: string };
}
interface WaStatus {
  id: string;
  status: "sent" | "delivered" | "read" | "failed" | string;
  recipient_id: string;
  errors?: unknown[];
  pricing?: { billable?: boolean; category?: string };
}
interface Change {
  field?: string;
  value?: {
    metadata?: { phone_number_id?: string; display_phone_number?: string };
    contacts?: { wa_id: string; profile?: { name?: string } }[];
    messages?: WaMessage[];
    statuses?: WaStatus[];
    [k: string]: unknown;
  };
}
export interface WebhookBody {
  object?: string;
  entry?: { id?: string; changes?: Change[] }[];
}

/** Persist the raw event quickly; returns the row id for later processing. */
export async function logEvent(body: WebhookBody): Promise<number> {
  const first = body.entry?.[0];
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO webhook_events (field, waba_id, payload)
    VALUES (${first?.changes?.[0]?.field ?? null}, ${first?.id ?? null}, ${sql.json(body as never)})
    RETURNING id`;
  return row.id;
}

export async function processEvent(eventId: number, body: WebhookBody) {
  try {
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (change.field === "messages" || change.value?.messages || change.value?.statuses) {
          await handleMessagesChange(change);
        } else if (change.field === "account_update") {
          await handleAccountUpdate(change);
        } else {
          // message_template_status_update, phone_number_quality_update, account_update…
          // are kept in webhook_events for now; surface them in the dashboard later.
          console.log("[wa] event", change.field, JSON.stringify(change.value).slice(0, 500));
        }
      }
    }
    await sql`UPDATE webhook_events SET processed = true WHERE id = ${eventId}`;
  } catch (e) {
    console.error("[wa] processing failed", e);
    await sql`UPDATE webhook_events SET error = ${String((e as Error).message)} WHERE id = ${eventId}`;
  }
}

/**
 * A business finished signup and shared its Messaging account with ChatFlo
 * (PARTNER_ADDED; PARTNER_APP_INSTALLED for app-only installs): connect it.
 */
async function handleAccountUpdate(change: Change) {
  const v = change.value as { event?: string; waba_info?: { waba_id?: string; owner_business_id?: string } } | undefined;
  console.log("[wa] account_update", v?.event, { waba: v?.waba_info?.waba_id, business: v?.waba_info?.owner_business_id });
  if (v?.event !== "PARTNER_ADDED" && v?.event !== "PARTNER_APP_INSTALLED") return;
  const wabaId = v.waba_info?.waba_id;
  if (!wabaId) return;
  const r = await connectSharedWaba(wabaId, v.waba_info?.owner_business_id);
  if (r.alreadyConnected) console.log("[wa] account_update: already connected", wabaId);
}

function textOf(m: WaMessage): string | null {
  return (
    m.text?.body ??
    m.button?.text ??
    m.interactive?.button_reply?.title ??
    m.interactive?.list_reply?.title ??
    m.image?.caption ??
    m.video?.caption ??
    m.document?.caption ??
    m.document?.filename ??
    (m.location ? `📍 ${m.location.name ?? ""} ${m.location.latitude},${m.location.longitude}`.trim() : null)
  );
}

async function handleMessagesChange(change: Change) {
  const value = change.value!;
  const phoneNumberId = value.metadata?.phone_number_id;
  if (!phoneNumberId) return;

  const owner = await findByPhoneNumberId(phoneNumberId);
  if (!owner) {
    console.warn("[wa] event for unknown phone_number_id", phoneNumberId);
    return;
  }
  const clientId = owner.client_id;

  for (const m of value.messages ?? []) {
    const profileName = value.contacts?.find((c) => c.wa_id === m.from)?.profile?.name;
    const contact = await upsertContact(clientId, m.from, profileName);
    const body = textOf(m);
    const created = m.timestamp ? new Date(Number(m.timestamp) * 1000) : new Date();

    const inserted = await sql`
      INSERT INTO messages (client_id, contact_id, phone_number_id, direction, wa_message_id, type, body, status, payload, created_at)
      VALUES (${clientId}, ${contact.id}, ${phoneNumberId}, 'in', ${m.id}, ${m.type}, ${body}, 'received', ${sql.json(m as never)}, ${created})
      ON CONFLICT (wa_message_id) DO NOTHING
      RETURNING id`;
    if (inserted.length === 0) continue; // duplicate delivery: Meta retries webhooks

    const previousInbound = contact.last_inbound_at;
    await sql`UPDATE contacts SET last_inbound_at = ${created} WHERE id = ${contact.id}`;

    if (owner.status !== "active") continue;
    await runAutomation({
      clientId, wabaId: owner.waba_id, phoneNumberId, from: m.from, type: m.type, text: body,
      replyId: m.interactive?.list_reply?.id ?? m.interactive?.button_reply?.id ?? m.button?.payload ?? null, pin: m.location ?? null,
      contactId: contact.id, optedOut: contact.opted_out, previousInbound,
    });
  }

  for (const s of value.statuses ?? []) {
    // Statuses can arrive out of order: never move read → delivered.
    await sql`
      UPDATE messages SET
        status = CASE
          WHEN ${s.status} = 'failed' THEN 'failed'
          WHEN (CASE ${s.status} WHEN 'sent' THEN 1 WHEN 'delivered' THEN 2 WHEN 'read' THEN 3 ELSE 0 END)
             > (CASE status WHEN 'sent' THEN 1 WHEN 'delivered' THEN 2 WHEN 'read' THEN 3 ELSE 0 END)
          THEN ${s.status} ELSE status END,
        pricing_category = COALESCE(${s.pricing?.category ?? null}, pricing_category),
        billable = COALESCE(${s.pricing?.billable ?? null}, billable),
        error = COALESCE(${s.errors ? sql.json(s.errors as never) : null}, error),
        status_updated_at = now()
      WHERE wa_message_id = ${s.id} AND client_id = ${clientId}`;
  }
}

const STOP_WORDS = new Set(["stop", "unsubscribe", "stop all", "opt out", "optout"]);
const START_WORDS = new Set(["start", "subscribe", "unstop"]);

async function runAutomation(a: {
  clientId: number;
  wabaId: string;
  phoneNumberId: string;
  from: string;
  type: string;
  text: string | null;
  replyId: string | null;
  pin: { latitude: number; longitude: number } | null;
  contactId: number;
  optedOut: boolean;
  previousInbound: Date | null;
}) {
  const normalised = (a.text ?? "").trim().toLowerCase();

  // Opt-out handling is built in, for every client.
  if (STOP_WORDS.has(normalised)) {
    await sql`UPDATE contacts SET opted_out = true WHERE id = ${a.contactId}`;
    await reply(a, "You have been unsubscribed and won't receive further messages. Reply START to subscribe again.", true);
    return;
  }
  if (START_WORDS.has(normalised)) {
    await sql`UPDATE contacts SET opted_out = false WHERE id = ${a.contactId}`;
    await reply(a, "You're subscribed again. Reply STOP at any time to unsubscribe.");
    return;
  }
  if (a.optedOut) {
    // A customer messaging the business again counts as opting back in to conversation.
    await sql`UPDATE contacts SET opted_out = false WHERE id = ${a.contactId}`;
  }

  if (await handleRentalChat(a)) return;

  const rules = await sql<{ match_type: string; keyword: string | null; reply: string }[]>`
    SELECT match_type, keyword, reply FROM auto_replies WHERE client_id = ${a.clientId} AND active ORDER BY id`;
  if (rules.length === 0) return;

  const hit =
    rules.find((r) => r.match_type === "exact" && r.keyword === normalised) ??
    rules.find((r) => r.match_type === "contains" && r.keyword && normalised.includes(r.keyword));
  if (hit) {
    await reply(a, hit.reply);
    return;
  }

  // Default (welcome/away) reply: only when this is the first message in 24h,
  // so customers aren't spammed with the same reply on every message.
  const fallback = rules.find((r) => r.match_type === "default");
  const firstInWindow = !a.previousInbound || Date.now() - a.previousInbound.getTime() > 24 * 3600 * 1000;
  if (fallback && firstInWindow) await reply(a, fallback.reply);
}

async function reply(a: { clientId: number; phoneNumberId: string; from: string }, text: string, ignoreOptOut = false) {
  try {
    await send({
      clientId: a.clientId,
      phoneNumberId: a.phoneNumberId,
      to: a.from,
      message: { type: "text", text },
      sentBy: "auto_reply",
      ignoreOptOut,
    });
  } catch (e) {
    console.error("[wa] auto-reply failed", (e as Error).message);
  }
}
