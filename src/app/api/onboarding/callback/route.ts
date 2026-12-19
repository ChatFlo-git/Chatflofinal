import { cookies } from "next/headers";
import { exchangeRedirectCode, GraphError } from "@/lib/server/graph";
import { NoUsableAccountError, onboardFromToken } from "@/lib/server/onboarding";
import { safeEqual } from "@/lib/server/crypto";
import { COOKIE_PATH, NAME_COOKIE, STATE_COOKIE, callbackUrl } from "@/lib/server/signup-redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Meta sends the browser here after WhatsApp signup, with ?code&state (or ?error). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  const companyName = jar.get(NAME_COOKIE)?.value;
  jar.delete({ name: STATE_COOKIE, path: COOKIE_PATH });
  jar.delete({ name: NAME_COOKIE, path: COOKIE_PATH });

  const back = (params: Record<string, string>) =>
    new Response(null, {
      status: 303,
      headers: { Location: new URL(`/connect?${new URLSearchParams(params)}`, request.url).toString(), "Cache-Control": "no-store" },
    });

  if (url.searchParams.get("error")) {
    console.warn("[signup] dialog returned error", {
      error: url.searchParams.get("error"),
      reason: url.searchParams.get("error_reason"),
      description: url.searchParams.get("error_description"),
    });
    return back({ status: "error", reason: "cancelled" });
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !expected || !safeEqual(state, expected)) {
    console.warn("[signup] bad or missing state", { hasCode: !!code, hasState: !!state, hasCookie: !!expected });
    return back({ status: "error", reason: "state" });
  }

  const redirectUri = callbackUrl(request);
  let token: string;
  try {
    token = await exchangeRedirectCode(code, redirectUri);
    console.log("[signup] code exchanged", { redirect_uri: redirectUri });
  } catch (e) {
    const err = ((e as GraphError).detail as { error?: { code?: number; error_subcode?: number; message?: string } } | undefined)?.error;
    console.error("[signup] code exchange failed", { redirect_uri: redirectUri, code: err?.code, subcode: err?.error_subcode, message: err?.message ?? (e as Error).message });
    return back({ status: "error", reason: "exchange" });
  }

  try {
    const r = await onboardFromToken(token, { companyName });
    const numbers = r.accounts.reduce((n, a) => n + a.numbers, 0);
    return back({ status: "ok", numbers: String(numbers) });
  } catch (e) {
    if (e instanceof NoUsableAccountError) return back({ status: "error", reason: "no_account" });
    console.error("[signup] onboarding failed", e);
    return back({ status: "error", reason: "setup" });
  }
}
