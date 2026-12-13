import { adminGuard } from "@/lib/server/auth";
import { send, type OutgoingMessage } from "@/lib/server/messaging";

export const runtime = "nodejs";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const clientId = Number((await ctx.params).id);

  const b = (await request.json()) as {
    phoneNumberId?: string;
    to?: string;
    type?: "text" | "template";
    text?: string;
    templateName?: string;
    language?: string;
    bodyParams?: string[];
  };
  if (!b.phoneNumberId || !b.to) return Response.json({ error: "Phone number and recipient are required." }, { status: 400 });

  let message: OutgoingMessage;
  if (b.type === "template") {
    if (!b.templateName || !b.language) return Response.json({ error: "Choose a template." }, { status: 400 });
    message = { type: "template", templateName: b.templateName, language: b.language, bodyParams: b.bodyParams };
  } else {
    if (!b.text?.trim()) return Response.json({ error: "Message text is empty." }, { status: 400 });
    message = { type: "text", text: b.text };
  }

  try {
    const r = await send({ clientId, phoneNumberId: b.phoneNumberId, to: b.to, message, sentBy: "dashboard" });
    return Response.json({ ok: true, ...r });
  } catch (e) {
    const msg = (e as Error).message;
    const hint = /re-engagement|24 hours|131047/i.test(msg)
      ? " (More than 24h since this customer last messaged: send an approved template instead.)"
      : "";
    return Response.json({ error: msg + hint }, { status: 400 });
  }
}
