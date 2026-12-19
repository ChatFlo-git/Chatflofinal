import { exchangeCodeForToken, grantedTargets, ownedWabaIds } from "@/lib/server/graph";
import { connectWaba, switchToPartnerToken } from "@/lib/server/tenants";

export const runtime = "nodejs";

/**
 * Called by /connect after a business finishes Meta's Embedded Signup.
 * Body: { code, wabaId?, phoneNumberId?, businessId?, companyName? }
 * The code is single-use and expires in ~30 seconds, so this runs at once.
 */
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as {
    code?: string;
    pageUrl?: string;
    wabaId?: string;
    phoneNumberId?: string;
    businessId?: string;
    companyName?: string;
  };
  if (!b.code) return Response.json({ error: "Missing code" }, { status: 400 });

  let token: string;
  try {
    token = await exchangeCodeForToken(b.code, redirectCandidates(request, b.pageUrl));
  } catch (e) {
    console.error("[signup] code exchange failed", e);
    return Response.json({ error: "Could not complete the connection with Meta. Please try again." }, { status: 400 });
  }

  try {
    // Trust only accounts the token was actually granted. The browser-reported
    // wabaId is only used to try that one first.
    // Meta's newer account model gives each signup a "WhatsApp account" ID and a
    // "Messaging account" ID (the old WABA ID). Only the Messaging account works
    // with our calls, and either may appear here, so try each and keep the ones
    // that work.
    const granted = await grantedTargets(token);
    const preferred = b.wabaId && granted.wabaIds.includes(b.wabaId) ? [b.wabaId] : [];
    const tried = new Set<string>();
    const results: Awaited<ReturnType<typeof connectWaba>>[] = [];
    const failures: string[] = [];
    const businessId = b.businessId && granted.businessIds.includes(b.businessId) ? b.businessId : undefined;

    const attempt = async (wabaId: string) => {
      if (tried.has(wabaId)) return;
      tried.add(wabaId);
      try {
        results.push(
          await connectWaba({
            token,
            wabaId,
            name: b.companyName?.slice(0, 120),
            businessId,
            source: "embedded_signup",
            onboardedBy: granted.userId,
            phoneNumberId: b.phoneNumberId,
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
      return Response.json(
        { error: "No usable WhatsApp Business Account was shared. Please run the signup again, or contact us." },
        { status: 400 },
      );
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
    return Response.json({
      ok: true,
      accounts: results.map((r) => ({ name: r.name, numbers: r.numbers, registered: r.registered.length, issues: r.registerErrors.length })),
    });
  } catch (e) {
    console.error("[signup] onboarding failed", e);
    return Response.json({ error: "Connected to Meta, but setup did not finish. Our team has been notified." }, { status: 500 });
  }
}

/**
 * Redirect URIs the login popup may have bound the code to: the page it was
 * opened from, and the site root. Only our own origin is accepted.
 */
function redirectCandidates(request: Request, pageUrl?: string): string[] {
  const origin = new URL(request.url).origin;
  const out = new Set<string>();
  if (pageUrl) {
    try {
      const u = new URL(pageUrl);
      if (u.origin === origin) {
        const path = u.origin + u.pathname;
        out.add(path);
        out.add(path.endsWith("/") ? path.slice(0, -1) : path + "/");
      }
    } catch {
      /* ignore a malformed pageUrl */
    }
  }
  out.add(origin + "/");
  out.add(origin);
  return [...out];
}
