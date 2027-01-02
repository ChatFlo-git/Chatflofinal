import { adminGuard } from "@/lib/server/auth";
import { answerJob, askOwnerFromAdmin, cancelRequest, setAlertNumber } from "@/lib/server/jobs";

export const runtime = "nodejs";

/** Customer requests: ask an owner, enter the answer an owner gave by phone, cancel, or set the number that gets the owners to call. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const clientId = Number((await ctx.params).id);
  const b = (await request.json()) as { action?: string; requestId?: number; machineId?: number; offerId?: number; number?: string };
  const bad = (error: string, status = 400) => Response.json({ error }, { status });
  if (!Number.isInteger(clientId)) return bad("Bad request");
  try {
    if (b.action === "ask" && Number.isInteger(b.requestId) && Number.isInteger(b.machineId)) {
      const problem = await askOwnerFromAdmin(clientId, b.requestId as number, b.machineId as number);
      return Response.json({ ok: true, problem });
    }
    if ((b.action === "yes" || b.action === "no") && Number.isInteger(b.offerId)) {
      const r = await answerJob(clientId, b.offerId as number, b.action === "yes", null);
      if (!r) return bad("Not found", 404);
      const problem = await r.update();
      return r.outcome === "closed" ? bad("This request is closed, or the machine has another job that day.") : Response.json({ ok: true, problem });
    }
    if (b.action === "alert" && typeof b.number === "string") {
      return (await setAlertNumber(clientId, b.number)) ? Response.json({ ok: true }) : bad("Please enter a 10-digit mobile number.");
    }
    if (b.action === "cancel" && Number.isInteger(b.requestId)) {
      return (await cancelRequest(clientId, b.requestId as number)) ? Response.json({ ok: true }) : bad("Not found", 404);
    }
  } catch (e) {
    return bad((e as Error).message);
  }
  return bad("Bad request");
}
