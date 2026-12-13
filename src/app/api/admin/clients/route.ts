import { adminGuard } from "@/lib/server/auth";
import { connectWaba } from "@/lib/server/tenants";

export const runtime = "nodejs";

/**
 * Manually connect a WABA you already have access to (e.g. ChatFlo's own
 * number) using a System User token created in Meta Business Settings.
 * The token is sent from the admin form over HTTPS and stored encrypted.
 */
export async function POST(request: Request) {
  const denied = await adminGuard();
  if (denied) return denied;

  const { name, wabaId, token, register } = (await request.json()) as {
    name?: string;
    wabaId?: string;
    token?: string;
    register?: boolean;
  };
  if (!wabaId || !/^\d+$/.test(wabaId) || !token) {
    return Response.json({ error: "WABA ID (digits) and token are required." }, { status: 400 });
  }
  try {
    const result = await connectWaba({ token: token.trim(), wabaId, name, source: "manual", registerNumbers: !!register });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
