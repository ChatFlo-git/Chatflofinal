import { assignUserToWaba, clientWabaIds, getMe, getWaba, grantedTargets, myBusinessIds, ownedWabaIds } from "@/lib/server/graph";
import { sql } from "@/lib/server/db";
import { decrypt } from "@/lib/server/crypto";
import { connectWaba, switchToPartnerToken } from "@/lib/server/tenants";

export interface OnboardHints {
  wabaId?: string;
  phoneNumberId?: string;
  businessId?: string;
  companyName?: string;
}

export interface OnboardResult {
  accounts: { name: string; numbers: number; registered: number; issues: number }[];
}

export class NoUsableAccountError extends Error {}

/**
 * Connects every WhatsApp Business Account a fresh signup token was granted.
 * Only IDs that the token was actually granted are trusted; hints from the
 * browser just decide which one is tried first.
 *
 * Meta's newer account model gives each signup a "WhatsApp account" ID and a
 * "Messaging account" ID (the old WABA ID). Only the Messaging account works
 * with our calls, and either may appear here, so try each and keep the ones
 * that work.
 */
export async function onboardFromToken(token: string, hints: OnboardHints = {}): Promise<OnboardResult> {
  const granted = await grantedTargets(token);
  console.log("[signup] token scopes", { scopes: granted.scopes, wabaIds: granted.wabaIds.length, businessIds: granted.businessIds.length });
  const preferred = hints.wabaId && granted.wabaIds.includes(hints.wabaId) ? [hints.wabaId] : [];
  const businessId = hints.businessId && granted.businessIds.includes(hints.businessId) ? hints.businessId : undefined;
  const tried = new Set<string>();
  const results: Awaited<ReturnType<typeof connectWaba>>[] = [];
  const failures: string[] = [];
  const fallbackNotes: string[] = [];

  const attempt = async (wabaId: string, useToken = token) => {
    if (tried.has(wabaId)) return;
    tried.add(wabaId);
    try {
      results.push(
        await connectWaba({
          token: useToken,
          wabaId,
          name: hints.companyName?.slice(0, 120) || undefined,
          businessId,
          source: "embedded_signup",
          onboardedBy: granted.userId,
          phoneNumberId: hints.phoneNumberId,
          registerNumbers: true,
        }),
      );
    } catch (e) {
      failures.push(`${wabaId}: ${(e as Error).message}`);
    }
  };

  for (const id of [...preferred, ...granted.wabaIds]) await attempt(id);

  // Fallback: ask the shared business portfolio(s) for their Messaging accounts.
  if (results.length === 0) {
    for (const biz of granted.businessIds) {
      const owned = await ownedWabaIds(biz, token).catch(() => [] as string[]);
      for (const id of owned) await attempt(id);
    }
  }

  // Some signups return a token whose scopes list no account IDs. Then look for
  // accounts this signup could have created, never touching accounts that are
  // already connected or that belong to ChatFlo's own business.
  if (results.length === 0) {
    const known = new Set((await sql<{ waba_id: string }[]>`SELECT waba_id FROM clients`).map((r) => r.waba_id));
    const partner = await partnerAccount();
    const fresh = (ids: string[]) => ids.filter((id) => !known.has(id));

    // (a) Business portfolios the signing-in user manages, except ChatFlo's.
    const businesses = await myBusinessIds(token).catch((e) => {
      fallbackNotes.push(`me/businesses: ${(e as Error).message}`);
      return [] as string[];
    });
    for (const biz of businesses) {
      if (biz === partner?.businessId) continue;
      const owned = await ownedWabaIds(biz, token).catch(() => [] as string[]);
      for (const id of fresh(owned)) await attempt(id);
    }

    // (b) Accounts shared with ChatFlo as partner during the signup.
    if (results.length === 0 && partner?.businessId) {
      const shared = await clientWabaIds(partner.businessId, partner.token).catch((e) => {
        fallbackNotes.push(`client_whatsapp_business_accounts: ${(e as Error).message}`);
        return [] as string[];
      });
      for (const id of fresh(shared)) await attempt(id, partner.token);
    }
    console.warn("[signup] scopes had no account IDs; fallback", {
      businesses: businesses.length,
      partnerBusiness: !!partner?.businessId,
      connected: results.length,
      notes: fallbackNotes,
    });
  }

  if (results.length === 0) {
    console.error("[signup] no usable account", { granted, failures });
    throw new NoUsableAccountError("No usable WhatsApp Business Account was shared.");
  }
  if (failures.length) console.warn("[signup] skipped ids", failures);

  // Signup tokens expire after 60 days: move each client onto ChatFlo's
  // never-expiring system user. If this fails, the client still works on its
  // own token and the dashboard shows a "Switch" button to retry.
  for (const r of results) {
    try {
      await switchToPartnerToken(r.clientId);
    } catch (e) {
      console.error("[signup] partner token switch failed", r.clientId, (e as Error).message);
    }
  }

  console.log("[signup] connected", results.map((r) => ({ clientId: r.clientId, registered: r.registered, errors: r.registerErrors })));
  return {
    accounts: results.map((r) => ({ name: r.name, numbers: r.numbers, registered: r.registered.length, issues: r.registerErrors.length })),
  };
}

/** ChatFlo's own (partner) account: its token and business portfolio ID. */
export async function partnerAccount(): Promise<{ token: string; businessId?: string } | null> {
  const [row] = await sql<{ access_token_enc: string; meta_business_id: string | null; waba_id: string }[]>`
    SELECT access_token_enc, meta_business_id, waba_id FROM clients WHERE is_partner LIMIT 1`;
  if (!row) return null;
  const token = decrypt(row.access_token_enc);
  const businessId =
    row.meta_business_id ?? (await getWaba(row.waba_id, token).catch(() => null))?.owner_business_info?.id ?? undefined;
  return { token, businessId };
}

/**
 * Connects a Messaging account that a business shared with ChatFlo as partner
 * (Hosted Embedded Signup, or sharing in Business Settings). Uses ChatFlo's
 * never-expiring System User token; no token from the business is needed.
 * Accounts already connected are left as they are.
 */
export async function connectSharedWaba(wabaId: string, businessId?: string, opts: { requireShared?: boolean } = {}) {
  if (!/^\d+$/.test(wabaId)) throw new Error("Invalid account ID");
  const [existing] = await sql<{ id: number }[]>`SELECT id FROM clients WHERE waba_id = ${wabaId}`;
  if (existing) return { clientId: existing.id, alreadyConnected: true as const };

  const partner = await partnerAccount();
  if (!partner) throw new Error("No partner account set. On ChatFlo's own client page, click “Use as ChatFlo partner account”.");

  // For IDs that came from a browser: only accounts another business shared with ChatFlo.
  if (opts.requireShared) {
    if (!partner.businessId) throw new Error("ChatFlo's business portfolio ID is unknown.");
    const shared = await clientWabaIds(partner.businessId, partner.token);
    if (!shared.includes(wabaId)) throw new Error(`Account ${wabaId} is not shared with ChatFlo (yet).`);
  }

  // Give ChatFlo's system user access to the shared account (fine if it already has it).
  const me = await getMe(partner.token);
  try {
    await assignUserToWaba(wabaId, partner.token, me.id);
  } catch (e) {
    console.warn("[shared] assign system user failed (continuing)", wabaId, (e as Error).message);
  }

  const r = await connectWaba({
    token: partner.token,
    wabaId,
    businessId,
    source: "hosted_signup",
    registerNumbers: true,
  });
  await sql`UPDATE clients SET uses_partner_token = true, updated_at = now() WHERE id = ${r.clientId}`;
  console.log("[shared] connected", { clientId: r.clientId, numbers: r.numbers, registered: r.registered, errors: r.registerErrors, warnings: r.warnings });
  return { ...r, alreadyConnected: false as const };
}

/** Accounts shared with ChatFlo that are not connected yet (for the admin list). */
export async function pendingSharedWabas(): Promise<{ id: string; name: string; business?: string }[]> {
  const partner = await partnerAccount();
  if (!partner?.businessId) return [];
  const known = new Set((await sql<{ waba_id: string }[]>`SELECT waba_id FROM clients`).map((r) => r.waba_id));
  const ids = (await clientWabaIds(partner.businessId, partner.token)).filter((id) => !known.has(id));
  return Promise.all(
    ids.map(async (id) => {
      const w = await getWaba(id, partner.token).catch(() => null);
      return { id, name: w?.name ?? `Account ${id}`, business: w?.owner_business_info?.name };
    }),
  );
}
