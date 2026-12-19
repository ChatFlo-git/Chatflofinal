import { adminGuard } from "@/lib/server/auth";
import { connectSharedWaba } from "@/lib/server/onboarding";

export const runtime = "nodejs";

/** Connect an account shared with ChatFlo (backup for a missed account_update webhook). */
export async function POST(request: Request) {
  const denied = await adminGuard();
  if (denied) return denied;
  const { wabaId } = (await request.json().catch(() => ({}))) as { wabaId?: string };
  if (!wabaId || !/^\d+$/.test(wabaId)) return Response.json({ error: "Account ID (digits) is required." }, { status: 400 });
  try {
    const r = await connectSharedWaba(wabaId);
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
