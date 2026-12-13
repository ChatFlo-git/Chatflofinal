import { checkPassword, startSession } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const form = await request.formData();
  const ok = checkPassword(String(form.get("password") ?? ""));
  if (!ok) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return Response.redirect(new URL("/admin/login?error=1", request.url), 303);
  }
  await startSession();
  return Response.redirect(new URL("/admin", request.url), 303);
}
