import crypto from "crypto";
import { after } from "next/server";
import { logEvent, processEvent, type WebhookBody } from "@/lib/server/webhook";
import { safeEqual } from "@/lib/server/crypto";

// Node.js runtime: we need crypto and the raw body for the signature check.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET: webhook verification handshake. Meta calls this when you click
 * "Verify and save" in App Dashboard → WhatsApp → Configuration.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && token && expected && safeEqual(token, expected)) {
    return new Response(challenge ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

/**
 * POST: incoming messages, delivery statuses and account events for ALL
 * clients (one app, many WABAs). Routing happens by phone_number_id.
 * We verify the signature, store the raw event, reply 200 immediately, then
 * process after the response so Meta never times out and retries.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifySignature(request.headers.get("x-hub-signature-256"), raw)) {
    return new Response("Invalid signature", { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  let eventId: number;
  try {
    eventId = await logEvent(body);
  } catch (e) {
    // Database down: return 500 so Meta retries later instead of losing the event.
    console.error("[wa] could not store webhook", e);
    return new Response("Temporarily unavailable", { status: 500 });
  }

  after(() => processEvent(eventId, body));
  return new Response("OK", { status: 200 });
}

/** HMAC-SHA256 of the raw body with the app secret, sent by Meta as X-Hub-Signature-256. */
function verifySignature(header: string | null, raw: string): boolean {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    // Refuse in production; allow only in local development.
    return process.env.NODE_ENV !== "production";
  }
  if (!header) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(raw, "utf8").digest("hex");
  return safeEqual(header, expected);
}
