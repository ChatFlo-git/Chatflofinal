import { sql } from "./db";
import * as graph from "./graph";
import { getClientToken } from "./tenants";

/** Normalise a phone number to WhatsApp's wa_id form: digits only, with country code. */
export function normaliseNumber(input: string, defaultCountry = "91"): string {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1); // 0XXXXXXXXXX (Indian trunk prefix)
  if (d.length === 10) d = defaultCountry + d; // bare 10-digit Indian mobile
  return d;
}

export async function upsertContact(clientId: number, waId: string, name?: string | null) {
  const [c] = await sql<{ id: number; opted_out: boolean; last_inbound_at: Date | null }[]>`
    INSERT INTO contacts (client_id, wa_id, name) VALUES (${clientId}, ${waId}, ${name ?? null})
    ON CONFLICT (client_id, wa_id) DO UPDATE SET name = COALESCE(EXCLUDED.name, contacts.name)
    RETURNING id, opted_out, last_inbound_at`;
  return c;
}

export type OutgoingMessage =
  | { type: "text"; text: string }
  /** Menus, reply buttons and link buttons. `summary` is what /admin shows for it. */
  | { type: "interactive"; interactive: Record<string, unknown>; summary: string }
  | {
      type: "template";
      templateName: string;
      language: string;
      /** Values for {{1}}, {{2}}… in the template body. */
      bodyParams?: string[];
      /** What each quick reply button sends back, in order. */
      buttonPayloads?: string[];
    };

const bodyOf = (m: OutgoingMessage) => (m.type === "text" ? m.text : m.type === "interactive" ? m.summary : (m.bodyParams ?? []).join(" | "));

export interface SendInput {
  clientId: number;
  phoneNumberId: string;
  to: string;
  message: OutgoingMessage;
  sentBy: "dashboard" | "auto_reply" | "api";
  /** Override the opt-out check (only for the STOP confirmation itself). */
  ignoreOptOut?: boolean;
}

/** Sends a message for a client through the Cloud API and records it. */
export async function send(input: SendInput) {
  const [owned] = await sql`SELECT 1 FROM phone_numbers WHERE phone_number_id = ${input.phoneNumberId} AND client_id = ${input.clientId}`;
  if (!owned) throw new Error("That phone number does not belong to this client.");

  const waId = normaliseNumber(input.to);
  const contact = await upsertContact(input.clientId, waId);
  if (contact.opted_out && !input.ignoreOptOut) {
    throw new Error("This contact has opted out (replied STOP). They must message you again to opt back in.");
  }

  const m = input.message;
  const payload: Record<string, unknown> =
    m.type === "text"
      ? { to: waId, type: "text", text: { preview_url: false, body: m.text } }
      : m.type === "interactive"
        ? { to: waId, type: "interactive", interactive: m.interactive }
        : {
          to: waId,
          type: "template",
          template: {
            name: m.templateName,
            language: { code: m.language },
            ...(m.bodyParams?.length || m.buttonPayloads?.length
              ? {
                  components: [
                    ...(m.bodyParams?.length ? [{ type: "body", parameters: m.bodyParams.map((t) => ({ type: "text", text: t })) }] : []),
                    ...(m.buttonPayloads ?? []).map((payload, i) => ({ type: "button", sub_type: "quick_reply", index: String(i), parameters: [{ type: "payload", payload }] })),
                  ],
                }
              : {}),
          },
        };

  const token = await getClientToken(input.clientId);
  let result: graph.SendResult;
  try {
    result = await graph.sendMessage(input.phoneNumberId, token, payload);
  } catch (e) {
    const err = e as graph.GraphError;
    await sql`
      INSERT INTO messages (client_id, contact_id, phone_number_id, direction, type, body, template_name, status, error, payload, sent_by)
      VALUES (${input.clientId}, ${contact.id}, ${input.phoneNumberId}, 'out', ${m.type},
              ${bodyOf(m)}, ${m.type === "template" ? m.templateName : null},
              'failed', ${sql.json((err.detail ?? { message: err.message }) as never)}, ${sql.json(payload as never)}, ${input.sentBy})`;
    throw e;
  }

  const waMessageId = result.messages?.[0]?.id ?? null;
  await sql`
    INSERT INTO messages (client_id, contact_id, phone_number_id, direction, wa_message_id, type, body, template_name, status, payload, sent_by)
    VALUES (${input.clientId}, ${contact.id}, ${input.phoneNumberId}, 'out', ${waMessageId}, ${m.type},
            ${bodyOf(m)}, ${m.type === "template" ? m.templateName : null},
            'sent', ${sql.json(payload as never)}, ${input.sentBy})
    ON CONFLICT (wa_message_id) DO NOTHING`;
  return { waMessageId, waId };
}
