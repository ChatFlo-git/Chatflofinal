import { after } from "next/server";
import { ownerForms } from "@/content/yanthram/owner-form";
import { confirmRegistration, FormError, formClient, isMissingTable, parseOwnerForm, saveOwner } from "@/lib/server/owners";

export const runtime = "nodejs";

/** Wakes the function and the database just before the form is sent. Says nothing about the client. */
export async function GET(_: Request, ctx: { params: Promise<{ client: string }> }) {
  const { client } = await ctx.params;
  if (Object.hasOwn(ownerForms, client)) await formClient(ownerForms[client].wabaId).catch(() => null);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/** Public: a machine owner sends the registration form. */
export async function POST(request: Request, ctx: { params: Promise<{ client: string }> }) {
  const { client } = await ctx.params;
  const form = Object.hasOwn(ownerForms, client) ? ownerForms[client] : null;
  if (!form) return Response.json({ error: "Unknown form" }, { status: 404 });

  const raw = await request.text();
  if (raw.length > 30_000) return Response.json({ error: "Too large" }, { status: 413 });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  // Honeypot: people never see this field. Pretend success, save nothing.
  if (body?.website) return Response.json({ ok: true });

  try {
    const clientId = await formClient(form.wabaId);
    if (!clientId) throw new FormError("This form is not connected yet.", 503);
    const owner = parseOwnerForm(body, clientId);
    const saved = await saveOwner(clientId, owner);
    // The registration is safe by now; a message that cannot be sent must not show as a failed form.
    if (saved.isNew) after(() => confirmRegistration(clientId, owner).catch((e) => console.error("[owner-form] confirmation not sent", (e as Error).message)));
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof FormError) return Response.json({ error: e.message }, { status: e.status });
    console.error("[owner-form] save failed", isMissingTable(e) ? "database tables missing: run db/schema.sql" : (e as Error).message);
    return Response.json({ error: "Could not save" }, { status: 500 });
  }
}
