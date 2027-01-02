import { ownerForms } from "@/content/yanthram/owner-form";
import { openNumber } from "@/lib/server/form-link";
import { saveCalendar, saveMachine } from "@/lib/server/owner-menu";
import { FormError, formClient } from "@/lib/server/owners";

export const runtime = "nodejs";

/** Saves the calendar and edit pages. The sealed number from the chat says whose machines may be changed. */
export async function POST(request: Request, ctx: { params: Promise<{ client: string }> }) {
  const slug = (await ctx.params).client;
  const form = Object.hasOwn(ownerForms, slug) ? ownerForms[slug] : null;
  if (!form) return Response.json({ error: "Not found" }, { status: 404 });
  let b: { sealed?: unknown; action?: unknown; machineId?: unknown; allBusy?: unknown; busy?: unknown; machine?: unknown };
  try {
    const raw = await request.text();
    if (raw.length > 20_000) return Response.json({ error: "Too large" }, { status: 413 });
    b = JSON.parse(raw) ?? {};
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  try {
    const clientId = await formClient(form.wabaId);
    // A page left open can still be saved for a day after it was opened.
    const waId = clientId ? openNumber(clientId, b.sealed, 48 * 3600 * 1000, "owner-manage") : null;
    if (!clientId || !waId) return Response.json({ error: "This link is no longer valid." }, { status: 403 });
    if (!Number.isInteger(b.machineId)) return Response.json({ error: "Bad request" }, { status: 400 });
    const id = b.machineId as number;
    if (b.action === "calendar" && typeof b.allBusy === "boolean" && Array.isArray(b.busy)) {
      return (await saveCalendar(clientId, waId, id, b.allBusy, b.busy)) ? Response.json({ ok: true }) : Response.json({ error: "Not found" }, { status: 404 });
    }
    if (b.action === "edit") {
      return (await saveMachine(clientId, waId, id, b.machine)) ? Response.json({ ok: true }) : Response.json({ error: "Not found" }, { status: 404 });
    }
    return Response.json({ error: "Bad request" }, { status: 400 });
  } catch (e) {
    if (e instanceof FormError) return Response.json({ error: e.message }, { status: e.status });
    console.error("[owner-manage] failed", (e as Error).message);
    return Response.json({ error: "Could not save" }, { status: 500 });
  }
}
