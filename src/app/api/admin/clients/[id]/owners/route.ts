import { adminGuard } from "@/lib/server/auth";
import { setOwnerStatus } from "@/lib/server/owners";

export const runtime = "nodejs";

/** Approve, reject or reopen a machine owner. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const clientId = Number((await ctx.params).id);
  const b = (await request.json()) as { ownerId?: number; status?: string };
  if (!Number.isInteger(clientId) || !Number.isInteger(b.ownerId)) return Response.json({ error: "Bad request" }, { status: 400 });
  if (b.status !== "pending" && b.status !== "approved" && b.status !== "rejected") return Response.json({ error: "Bad status" }, { status: 400 });
  const ok = await setOwnerStatus(clientId, b.ownerId as number, b.status);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Owner not found" }, { status: 404 });
}
