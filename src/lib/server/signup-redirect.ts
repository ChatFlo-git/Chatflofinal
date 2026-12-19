import { GRAPH_VERSION } from "@/lib/server/graph";

export const STATE_COOKIE = "cf_es_state";
export const NAME_COOKIE = "cf_es_name";
export const COOKIE_PATH = "/api/onboarding";

/** The address Meta sends the user back to. Must be listed in Valid OAuth Redirect URIs. */
export function callbackUrl(request: Request): string {
  return new URL("/api/onboarding/callback", request.url).toString();
}

/** Meta's sign-in dialog for our Facebook Login for Business (Embedded Signup) configuration. */
export function dialogUrl(opts: { appId: string; configId: string; redirectUri: string; state: string }): string {
  const u = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`);
  u.searchParams.set("client_id", opts.appId);
  u.searchParams.set("config_id", opts.configId);
  u.searchParams.set("redirect_uri", opts.redirectUri);
  u.searchParams.set("state", opts.state);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("override_default_response_type", "true");
  u.searchParams.set("extras", JSON.stringify({ setup: {}, sessionInfoVersion: "3" }));
  return u.toString();
}
