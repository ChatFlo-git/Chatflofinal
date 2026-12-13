import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeEqual } from "./crypto";

// Simple single-admin login for the ChatFlo operator dashboard.
// ADMIN_PASSWORD and SESSION_SECRET live only in Vercel env vars.
// (Per-client logins come later, when clients get their own dashboard.)

const COOKIE = "cf_admin";
const MAX_AGE = 60 * 60 * 12; // 12 hours

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters).");
  return s;
}

function sign(value: string): string {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

export function checkPassword(input: string): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || pw.length < 12) return false; // refuse weak/unset passwords
  // Hash both so the comparison is constant-time regardless of length.
  const h = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
  return safeEqual(h(input), h(pw));
}

export async function startSession() {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const value = `${exp}.${sign(String(exp))}`;
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [exp, sig] = value.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  try {
    return safeEqual(sig, sign(exp));
  } catch {
    return false;
  }
}

/** For pages: redirect to login when not signed in. */
export async function requireAdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** For API routes: returns a 401 Response when not signed in, else null. */
export async function adminGuard(): Promise<Response | null> {
  return (await isAdmin()) ? null : Response.json({ error: "Not signed in" }, { status: 401 });
}
