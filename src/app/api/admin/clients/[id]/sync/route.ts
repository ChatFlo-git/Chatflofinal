import { adminGuard } from "@/lib/server/auth";
import { getClient, getClientToken, registerNumber, syncPhoneNumbers } from "@/lib/server/tenants";
import { subscribeApp } from "@/lib/server/graph";

export const runtime = "nodejs";

/** Re-subscribe webhooks and refresh numbers; optionally register one number. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const client = await getClient(Number((await ctx.params).id));
  if (!client) return Response.json({ error: "Client not found" }, { status: 404 });

  const { registerPhoneNumberId } = (await request.json().catch(() => ({}))) as { registerPhoneNumberId?: string };
  try {
    const token = await getClientToken(client.id);
    await subscribeApp(client.waba_id, token);
    if (registerPhoneNumberId) await registerNumber(client.id, registerPhoneNumberId, token);
    const numbers = await syncPhoneNumbers(client.id, client.waba_id, token);
    return Response.json({ ok: true, numbers: numbers.length });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
