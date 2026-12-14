import { adminGuard } from "@/lib/server/auth";
import { setPartnerAccount, switchToPartnerToken } from "@/lib/server/tenants";

export const runtime = "nodejs";

/** Body: { action: "make_partner" | "switch" } */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const clientId = Number((await ctx.params).id);
  const { action } = (await request.json().catch(() => ({}))) as { action?: string };
  try {
    if (action === "make_partner") await setPartnerAccount(clientId);
    else if (action === "switch") await switchToPartnerToken(clientId);
    else return Response.json({ error: "Unknown action" }, { status: 400 });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
