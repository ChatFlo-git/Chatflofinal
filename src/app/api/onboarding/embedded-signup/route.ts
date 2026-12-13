import { exchangeCodeForToken, grantedTargets } from "@/lib/server/graph";
import { connectWaba } from "@/lib/server/tenants";

export const runtime = "nodejs";

/**
 * Called by /connect after a business finishes Meta's Embedded Signup.
 * Body: { code, wabaId?, phoneNumberId?, businessId?, companyName? }
 * The code is single-use and expires in ~30 seconds, so this runs at once.
 */
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as {
    code?: string;
    wabaId?: string;
    phoneNumberId?: string;
    businessId?: string;
    companyName?: string;
  };
  if (!b.code) return Response.json({ error: "Missing code" }, { status: 400 });

  let token: string;
  try {
    token = await exchangeCodeForToken(b.code);
  } catch (e) {
    console.error("[signup] code exchange failed", e);
    return Response.json({ error: "Could not complete the connection with Meta. Please try again." }, { status: 400 });
  }

  try {
    // Trust only WABAs the token was actually granted. The browser-reported
    // wabaId is used to pick among them, never on its own.
    const granted = await grantedTargets(token);
    const wabaIds = b.wabaId && granted.wabaIds.includes(b.wabaId) ? [b.wabaId] : granted.wabaIds;
    if (wabaIds.length === 0) {
      return Response.json({ error: "No WhatsApp Business Account was shared. Please run the signup again." }, { status: 400 });
    }

    const results = [];
    for (const wabaId of wabaIds) {
      results.push(
        await connectWaba({
          token,
          wabaId,
          name: b.companyName?.slice(0, 120),
          businessId: b.businessId && granted.businessIds.includes(b.businessId) ? b.businessId : undefined,
          source: "embedded_signup",
          onboardedBy: granted.userId,
          phoneNumberId: b.phoneNumberId,
          registerNumbers: true,
        }),
      );
    }
    console.log("[signup] connected", results.map((r) => ({ clientId: r.clientId, registered: r.registered, errors: r.registerErrors })));
    return Response.json({
      ok: true,
      accounts: results.map((r) => ({ name: r.name, numbers: r.numbers, registered: r.registered.length, issues: r.registerErrors.length })),
    });
  } catch (e) {
    console.error("[signup] onboarding failed", e);
    return Response.json({ error: "Connected to Meta, but setup did not finish. Our team has been notified." }, { status: 500 });
  }
}
