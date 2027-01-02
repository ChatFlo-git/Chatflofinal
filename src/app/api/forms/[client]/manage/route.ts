import { after } from "next/server";
import { ownerForms } from "@/content/yanthram/owner-form";
import { openNumber } from "@/lib/server/form-link";
import { saveCalendar, saveMachine, tellSaved, type CalendarChange } from "@/lib/server/owner-menu";
import { FormError, formClient } from "@/lib/server/owners";

export const runtime = "nodejs";

const isChange = (v: unknown): v is CalendarChange => {
  const m = (v ?? {}) as Partial<CalendarChange>;
  return Number.isInteger(m.id) && typeof m.allBusy === "boolean" && Array.isArray(m.busy);
};

/** Saves the calendar and edit pages. The sealed number from the chat says whose machines may be changed. */
export async function POST(request: Request, ctx: { params: Promise<{ client: string }> }) {
  const slug = (await ctx.params).client;
  const form = Object.hasOwn(ownerForms, slug) ? ownerForms[slug] : null;
  if (!form) return Response.json({ error: "Not found" }, { status: 404 });
  let b: { sealed?: unknown; action?: unknown; machines?: unknown; machineId?: unknown; machine?: unknown };
  try {
    const raw = await request.text();
    if (raw.length > 200_000) return Response.json({ error: "Too large" }, { status: 413 });
    b = JSON.parse(raw) ?? {};
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  try {
    const clientId = await formClient(form.wabaId);
    // A page left open can still be saved for a day after it was opened.
    const waId = clientId ? openNumber(clientId, b.sealed, 48 * 3600 * 1000, "owner-manage") : null;
    if (!clientId || !waId) return Response.json({ error: "This link is no longer valid." }, { status: 403 });
    const done = (ok: boolean, what: "calendar" | "details", ids: number[]) => {
      if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
      // It is saved by now; a message that cannot be sent must not show as a failed page.
      after(() => tellSaved(clientId, waId, what, ids).catch((e) => console.error("[owner-manage] message not sent", (e as Error).message)));
      return Response.json({ ok: true });
    };
    if (b.action === "calendar" && Array.isArray(b.machines) && b.machines.length >= 1 && b.machines.length <= 60 && b.machines.every(isChange)) {
      return done(await saveCalendar(clientId, waId, b.machines), "calendar", b.machines.map((m) => m.id));
    }
    if (b.action === "edit" && Number.isInteger(b.machineId)) {
      const id = b.machineId as number;
      return done(await saveMachine(clientId, waId, id, b.machine), "details", [id]);
    }
    return Response.json({ error: "Bad request" }, { status: 400 });
  } catch (e) {
    if (e instanceof FormError) return Response.json({ error: e.message }, { status: e.status });
    console.error("[owner-manage] failed", (e as Error).message);
    return Response.json({ error: "Could not save" }, { status: 500 });
  }
}
