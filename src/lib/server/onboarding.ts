import { grantedTargets, ownedWabaIds } from "@/lib/server/graph";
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
  const preferred = hints.wabaId && granted.wabaIds.includes(hints.wabaId) ? [hints.wabaId] : [];
  const businessId = hints.businessId && granted.businessIds.includes(hints.businessId) ? hints.businessId : undefined;
  const tried = new Set<string>();
  const results: Awaited<ReturnType<typeof connectWaba>>[] = [];
  const failures: string[] = [];

  const attempt = async (wabaId: string) => {
    if (tried.has(wabaId)) return;
    tried.add(wabaId);
    try {
      results.push(
        await connectWaba({
          token,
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
