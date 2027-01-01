import { adminGuard } from "@/lib/server/auth";
import { setBusy } from "@/lib/server/owner-setup";
import { setOwnerStatus, tellOwnerApproved } from "@/lib/server/owners";

export const runtime = "nodejs";

/**
 * Approve, reject or reopen a machine owner; a newly approved owner is told on WhatsApp.
 * Or { machineId, busyUntil } with a day, "open" (no end date) or null (free).
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const clientId = Number((await ctx.params).id);
  const b = (await request.json()) as { ownerId?: number; status?: string; machineId?: number; busyUntil?: string | null };
  if (Number.isInteger(clientId) && Number.isInteger(b.machineId) && (b.busyUntil === null || typeof b.busyUntil === "string")) {
    const ok = await setBusy(clientId, null, b.machineId as number, b.busyUntil);
    return ok ? Response.json({ ok: true }) : Response.json({ error: "Choose a day from today on." }, { status: 400 });
  }
  if (!Number.isInteger(clientId) || !Number.isInteger(b.ownerId)) return Response.json({ error: "Bad request" }, { status: 400 });
  if (b.status !== "pending" && b.status !== "approved" && b.status !== "rejected") return Response.json({ error: "Bad status" }, { status: 400 });
  const owner = await setOwnerStatus(clientId, b.ownerId as number, b.status);
  if (!owner) return Response.json({ error: "Owner not found" }, { status: 404 });
  if (b.status !== "approved" || !owner.changed) return Response.json({ ok: true });
  try {
    await tellOwnerApproved(clientId, owner.wa_id, owner.language);
    return Response.json({ ok: true, told: true });
  } catch (e) {
    return Response.json({ ok: true, told: false, reason: (e as Error).message });
  }
}
