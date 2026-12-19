import crypto from "crypto";
import { sql } from "./db";
import { decrypt, encrypt } from "./crypto";
import * as graph from "./graph";

export interface Client {
  id: number;
  name: string;
  status: string;
  meta_business_id: string | null;
  waba_id: string;
  waba_name: string | null;
  token_source: string;
  is_partner: boolean;
  uses_partner_token: boolean;
  token_expires_at: Date | null;
  created_at: Date;
}

export interface PhoneNumber {
  id: number;
  client_id: number;
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
  quality_rating: string | null;
  messaging_limit: string | null;
  platform_type: string | null;
}


export async function listClients(): Promise<Client[]> {
  return sql<Client[]>`SELECT id, name, status, meta_business_id, waba_id, waba_name, token_source, is_partner, uses_partner_token, token_expires_at, created_at FROM clients ORDER BY created_at DESC`;
}

export async function getClient(id: number): Promise<Client | null> {
  const [c] = await sql<Client[]>`SELECT id, name, status, meta_business_id, waba_id, waba_name, token_source, is_partner, uses_partner_token, token_expires_at, created_at FROM clients WHERE id = ${id}`;
  return c ?? null;
}

/**
 * The token to act for a client with: ChatFlo's never-expiring partner token
 * once our system user has access to the client's WABA, else the client's own.
 */
export async function getClientToken(clientId: number): Promise<string> {
  const [row] = await sql<{ access_token_enc: string; uses_partner_token: boolean }[]>`
    SELECT access_token_enc, uses_partner_token FROM clients WHERE id = ${clientId}`;
  if (!row) throw new Error("Client not found");
  if (row.uses_partner_token) {
    const partner = await getPartnerToken();
    if (partner) return partner;
  }
  return decrypt(row.access_token_enc);
}

/** ChatFlo's own system user token (from the client marked as the partner account). */
export async function getPartnerToken(): Promise<string | null> {
  const [row] = await sql<{ access_token_enc: string }[]>`SELECT access_token_enc FROM clients WHERE is_partner LIMIT 1`;
  return row ? decrypt(row.access_token_enc) : null;
}

/** Marks a manually connected client (ChatFlo's own) as the partner account. */
export async function setPartnerAccount(clientId: number) {
  const [c] = await sql<{ token_source: string }[]>`SELECT token_source FROM clients WHERE id = ${clientId}`;
  if (!c) throw new Error("Client not found");
  if (c.token_source !== "manual") throw new Error("Only an account added with a System User token can be the partner account.");
  const token = decrypt(
    (await sql<{ access_token_enc: string }[]>`SELECT access_token_enc FROM clients WHERE id = ${clientId}`)[0].access_token_enc,
  );
  if (await graph.tokenExpiry(token)) throw new Error("This token expires. Use a System User token set to never expire.");
  await sql.begin(async (tx) => {
    await tx`UPDATE clients SET is_partner = false WHERE is_partner`;
    await tx`UPDATE clients SET is_partner = true WHERE id = ${clientId}`;
  });
}

/**
 * Gives ChatFlo's system user full control of a client's WABA, checks it works,
 * then switches the client to the partner token. Safe to call repeatedly.
 */
export async function switchToPartnerToken(clientId: number) {
  const [c] = await sql<{ waba_id: string; access_token_enc: string; is_partner: boolean }[]>`
    SELECT waba_id, access_token_enc, is_partner FROM clients WHERE id = ${clientId}`;
  if (!c) throw new Error("Client not found");
  if (c.is_partner) return;
  const partner = await getPartnerToken();
  if (!partner) throw new Error("No partner account set. On ChatFlo's own client page, click “Use as ChatFlo partner account”.");

  const me = await graph.getMe(partner);
  const ownToken = decrypt(c.access_token_enc);
  // The client's signup token can usually assign users; fall back to the partner token.
  try {
    await graph.assignUserToWaba(c.waba_id, ownToken, me.id);
  } catch (first) {
    try {
      await graph.assignUserToWaba(c.waba_id, partner, me.id);
    } catch {
      throw new Error(`Could not give ChatFlo's system user access: ${(first as Error).message}`);
    }
  }
  // Prove the partner token now works for this WABA before relying on it.
  await graph.listPhoneNumbers(c.waba_id, partner);
  await sql`UPDATE clients SET uses_partner_token = true, updated_at = now() WHERE id = ${clientId}`;
}

export async function listPhoneNumbers(clientId: number): Promise<PhoneNumber[]> {
  return sql<PhoneNumber[]>`
    SELECT id, client_id, phone_number_id, display_phone_number, verified_name, quality_rating, messaging_limit, platform_type
    FROM phone_numbers WHERE client_id = ${clientId} ORDER BY id`;
}

/** Webhook routing: which client owns this phone_number_id? */
export async function findByPhoneNumberId(phoneNumberId: string) {
  const [row] = await sql<{ client_id: number; status: string; waba_id: string }[]>`
    SELECT p.client_id, c.status, c.waba_id FROM phone_numbers p JOIN clients c ON c.id = p.client_id
    WHERE p.phone_number_id = ${phoneNumberId}`;
  return row ?? null;
}

/** Re-reads the WABA's numbers from Meta and stores them. */
export async function syncPhoneNumbers(clientId: number, wabaId: string, token: string) {
  const numbers = await graph.listPhoneNumbers(wabaId, token);
  for (const n of numbers) {
    await sql`
      INSERT INTO phone_numbers (client_id, phone_number_id, display_phone_number, verified_name, quality_rating, messaging_limit, platform_type)
      VALUES (${clientId}, ${n.id}, ${n.display_phone_number ?? null}, ${n.verified_name ?? null}, ${n.quality_rating ?? null},
              ${n.messaging_limit_tier ?? null}, ${n.platform_type ?? null})
      ON CONFLICT (phone_number_id) DO UPDATE SET
        client_id = EXCLUDED.client_id,
        display_phone_number = EXCLUDED.display_phone_number,
        verified_name = EXCLUDED.verified_name,
        quality_rating = EXCLUDED.quality_rating,
        messaging_limit = EXCLUDED.messaging_limit,
        platform_type = EXCLUDED.platform_type,
        updated_at = now()`;
  }
  return numbers;
}

/** Registers a number on the Cloud API with a fresh random 6-digit PIN (stored encrypted). */
export async function registerNumber(clientId: number, phoneNumberId: string, token: string) {
  const pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await graph.registerPhone(phoneNumberId, token, pin);
  await sql`
    UPDATE phone_numbers SET registration_pin_enc = ${encrypt(pin)}, platform_type = 'CLOUD_API', updated_at = now()
    WHERE phone_number_id = ${phoneNumberId} AND client_id = ${clientId}`;
}

export interface ConnectInput {
  token: string;
  wabaId: string;
  name?: string;
  businessId?: string;
  source: "embedded_signup" | "hosted_signup" | "manual";
  onboardedBy?: string;
  /** Number chosen in Embedded Signup; registered if not yet on Cloud API. */
  phoneNumberId?: string;
  registerNumbers: boolean;
}

/**
 * The shared onboarding routine used by Embedded Signup and by the admin
 * "add existing account" form: store client + token, subscribe webhooks,
 * sync and (optionally) register phone numbers.
 */
export async function connectWaba(input: ConnectInput) {
  // Each Meta call is labelled so a failure says which step went wrong.
  const step = async <T,>(label: string, fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (e) {
      throw new Error(`${label}: ${(e as Error).message}`);
    }
  };
  const warnings: string[] = [];

  const waba = await step(
    `Reading WhatsApp Business Account ${input.wabaId} (check the WABA ID, and that the token's system user has this WhatsApp account assigned)`,
    () => graph.getWaba(input.wabaId, input.token),
  );
  const name = input.name?.trim() || waba?.owner_business_info?.name || waba?.name || `WABA ${input.wabaId}`;
  const businessId = input.businessId || waba?.owner_business_info?.id || null;

  const [client] = await sql<{ id: number }[]>`
    INSERT INTO clients (name, meta_business_id, waba_id, waba_name, access_token_enc, token_source, onboarded_by)
    VALUES (${name}, ${businessId}, ${input.wabaId}, ${waba?.name ?? null}, ${encrypt(input.token)}, ${input.source}, ${input.onboardedBy ?? null})
    ON CONFLICT (waba_id) DO UPDATE SET
      access_token_enc = EXCLUDED.access_token_enc,
      token_source = EXCLUDED.token_source,
      meta_business_id = COALESCE(EXCLUDED.meta_business_id, clients.meta_business_id),
      waba_name = COALESCE(EXCLUDED.waba_name, clients.waba_name),
      status = 'active',
      updated_at = now()
    RETURNING id`;

  try {
    await graph.subscribeApp(input.wabaId, input.token);
  } catch (e) {
    // Not fatal: messages can still be sent; incoming webhooks need this fixed.
    warnings.push(`Subscribing the app to this account's webhooks failed: ${(e as Error).message}`);
    console.error("[connect] subscribed_apps failed", input.wabaId, e);
  }
  const expires = await graph.tokenExpiry(input.token).catch(() => null);
  await sql`UPDATE clients SET token_expires_at = ${expires} WHERE id = ${client.id}`;

  const numbers = await step("Listing phone numbers", () => syncPhoneNumbers(client.id, input.wabaId, input.token));

  const registered: string[] = [];
  const registerErrors: { phoneNumberId: string; error: string }[] = [];
  if (input.registerNumbers) {
    const targets = numbers.filter(
      (n) => n.platform_type !== "CLOUD_API" && (!input.phoneNumberId || n.id === input.phoneNumberId),
    );
    for (const n of targets) {
      try {
        await registerNumber(client.id, n.id, input.token);
        registered.push(n.id);
      } catch (e) {
        registerErrors.push({ phoneNumberId: n.id, error: (e as Error).message });
      }
    }
  }

  return { clientId: client.id, name, numbers: numbers.length, registered, registerErrors, warnings };
}
