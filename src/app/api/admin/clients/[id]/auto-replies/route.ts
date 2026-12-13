import { adminGuard } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";

export const runtime = "nodejs";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const clientId = Number((await ctx.params).id);
  const b = (await request.json()) as { matchType?: string; keyword?: string; reply?: string };

  const matchType = b.matchType ?? "";
  if (!["exact", "contains", "default"].includes(matchType)) return Response.json({ error: "Bad match type" }, { status: 400 });
  const keyword = matchType === "default" ? null : (b.keyword ?? "").trim().toLowerCase();
  if (matchType !== "default" && !keyword) return Response.json({ error: "Keyword is required." }, { status: 400 });
  if (!b.reply?.trim()) return Response.json({ error: "Reply text is required." }, { status: 400 });

  const [row] = await sql`
    INSERT INTO auto_replies (client_id, match_type, keyword, reply) VALUES (${clientId}, ${matchType}, ${keyword}, ${b.reply.trim()})
    RETURNING id`;
  return Response.json(row);
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const clientId = Number((await ctx.params).id);
  const id = Number(new URL(request.url).searchParams.get("ruleId"));
  await sql`DELETE FROM auto_replies WHERE id = ${id} AND client_id = ${clientId}`;
  return Response.json({ ok: true });
}
