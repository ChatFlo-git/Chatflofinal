import { exchangeCodeForToken } from "@/lib/server/graph";
import { NoUsableAccountError, onboardFromToken } from "@/lib/server/onboarding";

export const runtime = "nodejs";

/**
 * Popup variant (/connect?mode=popup): called after a business finishes Meta's
 * Embedded Signup in the JavaScript SDK popup. The default flow is the redirect
 * one in /api/onboarding/start and /api/onboarding/callback.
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
