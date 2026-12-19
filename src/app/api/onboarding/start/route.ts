import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { COOKIE_PATH, NAME_COOKIE, STATE_COOKIE, callbackUrl, dialogUrl } from "@/lib/server/signup-redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Starts WhatsApp signup by sending the browser to Meta's sign-in dialog.
 * Meta sends it back to /api/onboarding/callback, an address we control, so the
 * code exchange always uses a matching redirect_uri.
 */
export async function GET(request: Request) {
  const appId = process.env.META_APP_ID || process.env.NEXT_PUBLIC_META_APP_ID;
  const configId = process.env.NEXT_PUBLIC_META_ES_CONFIG_ID;
  if (!appId || !configId) {
    return Response.redirect(new URL("/connect?status=error&reason=config", request.url), 303);
  }

  const state = randomBytes(24).toString("base64url");
  const name = (new URL(request.url).searchParams.get("name") ?? "").trim().slice(0, 120);
  const jar = await cookies();
  const opts = { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax" as const, path: COOKIE_PATH, maxAge: 30 * 60 };
  jar.set(STATE_COOKIE, state, opts);
  if (name) jar.set(NAME_COOKIE, name, opts);
  else jar.delete({ name: NAME_COOKIE, path: COOKIE_PATH });

  const redirectUri = callbackUrl(request);
  console.log("[signup] start", { redirect_uri: redirectUri });
  return new Response(null, {
    status: 303,
    headers: { Location: dialogUrl({ appId, configId, redirectUri, state }), "Cache-Control": "no-store" },
  });
}
