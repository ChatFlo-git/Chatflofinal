import { endSession } from "@/lib/server/auth";

export async function POST(request: Request) {
  await endSession();
  return Response.redirect(new URL("/admin/login", request.url), 303);
}
