// Thin client for Meta's Graph API / WhatsApp Cloud API.
// Every call takes the token of the client it acts for (multi-tenant).

export const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v26.0";
// META_GRAPH_BASE_URL is only for local testing against a mock server.
const BASE = `${process.env.META_GRAPH_BASE_URL || "https://graph.facebook.com"}/${GRAPH_VERSION}`;

export class GraphError extends Error {
  constructor(
    message: string,
    public status: number,
    public detail: unknown,
  ) {
    super(message);
  }
  /** Meta's numeric error code, if any (e.g. 131047 = outside 24h window). */
  get code(): number | undefined {
    return (this.detail as { error?: { code?: number } })?.error?.code;
  }
}

type Query = Record<string, string | number | undefined>;

async function call<T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  { token, query, body }: { token?: string; query?: Query; body?: unknown } = {},
): Promise<T> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));

  const res = await fetch(url, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; error_user_msg?: string } };
  if (!res.ok || data?.error) {
    const msg = data?.error?.error_user_msg || data?.error?.message || `Graph API error ${res.status}`;
    throw new GraphError(msg, res.status, data);
  }
  return data;
}

function appCredentials() {
  const id = process.env.META_APP_ID;
  const secret = process.env.META_APP_SECRET;
  if (!id || !secret) throw new Error("META_APP_ID and META_APP_SECRET must be set.");
  return { id, secret };
}

// ---------- Embedded Signup / onboarding ----------

/**
 * Exchange the Embedded Signup `code` (valid ~30s) for a business integration token.
 * Some apps' login popups bind the code to a redirect URI (error 100 / subcode
 * 36008 "redirect_uri is identical…"): then retry with each candidate URI.
 * A failed validation does not use up the code.
 */
export async function exchangeCodeForToken(code: string, redirectCandidates: string[] = []): Promise<string> {
  const { id, secret } = appCredentials();
  // undefined = no redirect_uri; "" = empty redirect_uri, which is what Meta's own
  // server SDKs send for codes that came from the JavaScript SDK popup.
  const attempts: (string | undefined)[] = [undefined, "", ...redirectCandidates];
  let lastError: unknown;
  for (const redirect_uri of attempts) {
    const label = redirect_uri === undefined ? "(none)" : redirect_uri === "" ? "(empty)" : redirect_uri;
    try {
      const data = await call<{ access_token: string }>("GET", "oauth/access_token", {
        query: { client_id: id, client_secret: secret, code, redirect_uri },
      });
      console.log("[signup] code exchanged with redirect_uri", label);
      return data.access_token;
    } catch (e) {
      lastError = e;
      const err = ((e as GraphError).detail as { error?: { code?: number; error_subcode?: number } } | undefined)?.error;
      console.warn("[signup] exchange attempt failed", { redirect_uri: label, code: err?.code, subcode: err?.error_subcode });
      // Retry only redirect_uri problems: mismatch (100/36008) or domain not allowed (191).
      if (err?.error_subcode !== 36008 && err?.code !== 191) throw e;
    }
  }
  throw lastError;
}

/**
 * Exchanges a code from the redirect sign-in flow. The redirect_uri must be the
 * exact address the sign-in dialog sent the user back to.
 */
export async function exchangeRedirectCode(code: string, redirectUri: string): Promise<string> {
  const { id, secret } = appCredentials();
  const data = await call<{ access_token: string }>("GET", "oauth/access_token", {
    query: { client_id: id, client_secret: secret, code, redirect_uri: redirectUri },
  });
  return data.access_token;
}

/** Finds the WABA IDs (and business IDs) a token was granted, from its granular scopes. */
export async function grantedTargets(
  token: string,
): Promise<{ wabaIds: string[]; businessIds: string[]; userId?: string; scopes: string[] }> {
  const { id, secret } = appCredentials();
  const data = await call<{
    data: {
      user_id?: string;
      scopes?: string[];
      granular_scopes?: { scope: string; target_ids?: string[] }[];
    };
  }>("GET", "debug_token", { query: { input_token: token, access_token: `${id}|${secret}` } });
  const granular = data.data.granular_scopes ?? [];
  const ids = (s: string) => granular.find((x) => x.scope === s)?.target_ids ?? [];
  return {
    wabaIds: ids("whatsapp_business_management"),
    businessIds: ids("business_management"),
    userId: data.data.user_id,
    // For logs: each scope with how many targets it names ("all" = no target list).
    scopes: (data.data.scopes ?? []).map((s) => {
      const g = granular.find((x) => x.scope === s);
      return `${s}:${g?.target_ids ? g.target_ids.length : "all"}`;
    }),
  };
}

export async function getWaba(wabaId: string, token: string) {
  type Waba = { id: string; name?: string; owner_business_info?: { id: string; name: string } };
  try {
    return await call<Waba>("GET", wabaId, { token, query: { fields: "id,name,owner_business_info" } });
  } catch {
    // Some accounts don't expose owner_business_info: fall back to the basics.
    return call<Waba>("GET", wabaId, { token, query: { fields: "id,name" } });
  }
}

/** The user (or system user) a token belongs to. */
export function getMe(token: string) {
  return call<{ id: string; name?: string }>("GET", "me", { token, query: { fields: "id,name" } });
}

/** When a token expires (null = never), from debug_token. */
export async function tokenExpiry(token: string): Promise<Date | null> {
  const { id, secret } = appCredentials();
  const data = await call<{ data: { expires_at?: number } }>("GET", "debug_token", {
    query: { input_token: token, access_token: `${id}|${secret}` },
  });
  const t = data.data.expires_at;
  return t ? new Date(t * 1000) : null;
}

/** Give a (system) user full control of a WABA. */
export function assignUserToWaba(wabaId: string, token: string, userId: string) {
  return call<{ success: boolean }>("POST", `${wabaId}/assigned_users`, {
    token,
    query: { user: userId, tasks: "['MANAGE']" },
  });
}

/** Messaging account (WABA) IDs owned by a business portfolio. */
export async function ownedWabaIds(businessId: string, token: string): Promise<string[]> {
  const data = await call<{ data: { id: string }[] }>("GET", `${businessId}/owned_whatsapp_business_accounts`, {
    token,
    query: { fields: "id", limit: 50 },
  });
  return data.data.map((w) => w.id);
}

/** Subscribe our app to this WABA's webhooks (messages, statuses, template updates). */
/** Business portfolios the token's user can see. */
export async function myBusinessIds(token: string): Promise<string[]> {
  const data = await call<{ data: { id: string }[] }>("GET", "me/businesses", { token, query: { fields: "id", limit: 50 } });
  return data.data.map((b) => b.id);
}

/** Messaging accounts other businesses have shared with this (partner) business. */
export async function clientWabaIds(businessId: string, token: string): Promise<string[]> {
  const data = await call<{ data: { id: string }[] }>("GET", `${businessId}/client_whatsapp_business_accounts`, {
    token,
    query: { fields: "id", limit: 50 },
  });
  return data.data.map((w) => w.id);
}

export function subscribeApp(wabaId: string, token: string) {
  return call<{ success: boolean }>("POST", `${wabaId}/subscribed_apps`, { token });
}

export interface PhoneNumberInfo {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  platform_type?: string; // CLOUD_API when registered
  code_verification_status?: string;
  status?: string;
  messaging_limit_tier?: string;
}

export async function listPhoneNumbers(wabaId: string, token: string): Promise<PhoneNumberInfo[]> {
  const full =
    "id,display_phone_number,verified_name,quality_rating,platform_type,code_verification_status,status,messaging_limit_tier";
  try {
    return (await call<{ data: PhoneNumberInfo[] }>("GET", `${wabaId}/phone_numbers`, { token, query: { fields: full } })).data;
  } catch {
    // Retry with the basic fields only, in case one of the extra fields isn't supported.
    return (
      await call<{ data: PhoneNumberInfo[] }>("GET", `${wabaId}/phone_numbers`, {
        token,
        query: { fields: "id,display_phone_number,verified_name,quality_rating" },
      })
    ).data;
  }
}

/** Register a number for Cloud API use. `pin` becomes its two-step verification PIN. */
export function registerPhone(phoneNumberId: string, token: string, pin: string) {
  return call<{ success: boolean }>("POST", `${phoneNumberId}/register`, {
    token,
    body: { messaging_product: "whatsapp", pin },
  });
}

// ---------- Messaging ----------

export interface SendResult {
  messages?: { id: string; message_status?: string }[];
  contacts?: { input: string; wa_id: string }[];
}

export function sendMessage(phoneNumberId: string, token: string, payload: Record<string, unknown>) {
  return call<SendResult>("POST", `${phoneNumberId}/messages`, {
    token,
    body: { messaging_product: "whatsapp", recipient_type: "individual", ...payload },
  });
}

export function markAsRead(phoneNumberId: string, token: string, messageId: string) {
  return call<{ success: boolean }>("POST", `${phoneNumberId}/messages`, {
    token,
    body: { messaging_product: "whatsapp", status: "read", message_id: messageId },
  });
}

// ---------- Templates ----------

export interface TemplateComponent {
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS";
  format?: string;
  text?: string;
  example?: Record<string, unknown>;
  buttons?: Record<string, unknown>[];
}

export interface Template {
  id: string;
  name: string;
  status: string;
  category: string;
  language: string;
  components: TemplateComponent[];
  rejected_reason?: string;
}

export async function listTemplates(wabaId: string, token: string): Promise<Template[]> {
  const out: Template[] = [];
  let next: string | undefined = `${wabaId}/message_templates`;
  let query: Query | undefined = { fields: "id,name,status,category,language,components,rejected_reason", limit: 100 };
  while (next && out.length < 1000) {
    const page: { data: Template[]; paging?: { next?: string } } = await call("GET", next, { token, query });
    out.push(...page.data);
    next = page.paging?.next;
    query = undefined; // `next` already carries the query string
  }
  return out;
}

export interface NewTemplate {
  name: string; // lowercase, digits and underscores only
  language: string; // e.g. en, en_US, hi, ml
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  components: TemplateComponent[];
}

export function createTemplate(wabaId: string, token: string, t: NewTemplate) {
  return call<{ id: string; status: string; category: string }>("POST", `${wabaId}/message_templates`, {
    token,
    body: t,
  });
}

export function deleteTemplate(wabaId: string, token: string, name: string) {
  return call<{ success: boolean }>("DELETE", `${wabaId}/message_templates`, { token, query: { name } });
}
