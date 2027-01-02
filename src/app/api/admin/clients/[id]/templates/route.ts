import { adminGuard } from "@/lib/server/auth";
import { getClient, getClientToken } from "@/lib/server/tenants";
import { createTemplate, deleteTemplate, listTemplates, type NewTemplate } from "@/lib/server/graph";
import { submitRentalTemplates } from "@/lib/server/rental-templates";
import { starterTemplates } from "@/lib/server/starter-templates";
import { ownerForms } from "@/content/yanthram/owner-form";

export const runtime = "nodejs";
export const maxDuration = 60; // 20 templates, one after the other

async function load(ctx: { params: Promise<{ id: string }> }) {
  const client = await getClient(Number((await ctx.params).id));
  if (!client) return null;
  return { client, token: await getClientToken(client.id) };
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const c = await load(ctx);
  if (!c) return Response.json({ error: "Client not found" }, { status: 404 });
  try {
    return Response.json({ templates: await listTemplates(c.client.waba_id, c.token) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}

/**
 * Body: { starter: true } to create the starter library, { rental: true } for the rental messages, or
 * { name, category, language, body, footer?, examples: string[] } for one template.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const c = await load(ctx);
  if (!c) return Response.json({ error: "Client not found" }, { status: 404 });

  const b = (await request.json()) as {
    starter?: boolean;
    rental?: boolean;
    name?: string;
    category?: NewTemplate["category"];
    language?: string;
    body?: string;
    footer?: string;
    examples?: string[];
  };

  if (b.rental) {
    if (!Object.values(ownerForms).some((f) => f.wabaId === c.client.waba_id)) return Response.json({ error: "Not for this client" }, { status: 400 });
    try {
      return Response.json({ results: await submitRentalTemplates(c.client.waba_id, c.token) });
    } catch (e) {
      return Response.json({ error: (e as Error).message }, { status: 400 });
    }
  }
  if (b.starter) {
    const results = [];
    for (const t of starterTemplates) {
      try {
        const r = await createTemplate(c.client.waba_id, c.token, t);
        results.push({ name: t.name, language: t.language, ok: true, status: r.status, category: r.category });
      } catch (e) {
        results.push({ name: t.name, language: t.language, ok: false, error: (e as Error).message });
      }
    }
    return Response.json({ results });
  }

  const name = (b.name ?? "").trim();
  if (!/^[a-z0-9_]{1,512}$/.test(name)) {
    return Response.json({ error: "Name must use lowercase letters, numbers and underscores only." }, { status: 400 });
  }
  if (!b.body?.trim()) return Response.json({ error: "Body text is required." }, { status: 400 });
  const varCount = new Set(b.body.match(/\{\{\d+\}\}/g) ?? []).size;
  const examples = (b.examples ?? []).map((x) => x.trim()).filter(Boolean);
  if (varCount > 0 && examples.length !== varCount) {
    return Response.json({ error: `Give one example value for each of the ${varCount} variables.` }, { status: 400 });
  }

  const tpl: NewTemplate = {
    name,
    language: b.language || "en",
    category: b.category ?? "UTILITY",
    components: [
      { type: "BODY", text: b.body.trim(), ...(varCount ? { example: { body_text: [examples] } } : {}) },
      ...(b.footer?.trim() ? [{ type: "FOOTER" as const, text: b.footer.trim() }] : []),
    ],
  };
  try {
    return Response.json(await createTemplate(c.client.waba_id, c.token, tpl));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard();
  if (denied) return denied;
  const c = await load(ctx);
  if (!c) return Response.json({ error: "Client not found" }, { status: 404 });
  const name = new URL(request.url).searchParams.get("name");
  if (!name) return Response.json({ error: "name is required" }, { status: 400 });
  try {
    return Response.json(await deleteTemplate(c.client.waba_id, c.token, name));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
