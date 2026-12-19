import { exchangeCodeForToken } from "@/lib/server/graph";
import { NoUsableAccountError, connectSharedWaba, onboardFromToken } from "@/lib/server/onboarding";

export const runtime = "nodejs";

/**
 * Popup flow (default on /connect): called after a business finishes Meta's
 * Embedded Signup in the JavaScript SDK popup. The default flow is the redirect
 * When the code can't be exchanged, the account the popup reported is connected
 * with ChatFlo's System User token instead.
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
  if (!b.code && !b.wabaId) return Response.json({ error: "Missing code" }, { status: 400 });

  let token: string | null = null;
  if (b.code) {
    try {
      token = await exchangeCodeForToken(b.code, redirectCandidates(request, b.pageUrl));
    } catch (e) {
      console.error("[signup] code exchange failed; trying the shared account instead", (e as Error).message);
    }
  }

  // Without a token, connect the account the popup reported, with ChatFlo's
  // System User token. That only works if the business really shared this
  // account with ChatFlo, so a made-up ID gets nowhere. If it isn't visible
  // yet, the account_update webhook (or /admin) finishes the job.
  if (!token) {
    if (!b.wabaId || !/^\d+$/.test(b.wabaId)) {
      return Response.json({ error: "Could not complete the connection with Meta. Please try again." }, { status: 400 });
    }
    try {
      const r = await connectSharedWaba(b.wabaId, b.businessId && /^\d+$/.test(b.businessId) ? b.businessId : undefined, {
        requireShared: true,
      });
      console.log("[signup] connected shared account from popup", { wabaId: b.wabaId, clientId: r.clientId, already: r.alreadyConnected });
      return Response.json({ ok: true });
    } catch (e) {
      console.warn("[signup] shared account not connectable yet", { wabaId: b.wabaId, error: (e as Error).message });
      return Response.json({ ok: true, pending: true });
    }
  }

  try {
    const r = await onboardFromToken(token, b);
    return Response.json({ ok: true, accounts: r.accounts });
  } catch (e) {
    if (e instanceof NoUsableAccountError) {
      return Response.json(
        { error: "No usable WhatsApp Business Account was shared. Please run the signup again, or contact us." },
        { status: 400 },
      );
    }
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
