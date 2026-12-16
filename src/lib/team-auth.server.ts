// Internal team authentication supports Supabase Google Workspace sessions,
// with the legacy shared password retained only as a fallback.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const COOKIE_NAME = "team_session";
const SALT = "acadhire-team-tool";

function legacyPasswordEnabled(): boolean {
  return (
    process.env.ALLOW_LEGACY_TEAM_PASSWORD === "true" || !process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hashBuffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function expectedToken(): Promise<string | null> {
  if (!legacyPasswordEnabled()) return null;
  const password = process.env.TEAM_ACCESS_PASSWORD;
  if (!password) return null;
  return sha256Hex(`${password}:${SALT}`);
}

export async function checkPassword(candidate: string): Promise<boolean> {
  const expected = await expectedToken();
  if (!expected) return false;
  return expected === (await sha256Hex(`${candidate}:${SALT}`));
}

export async function sessionCookieHeader(): Promise<string> {
  const token = await expectedToken();
  const maxAge = 60 * 60 * 24 * 30; // 30 days
  return `${COOKIE_NAME}=${token}; HttpOnly; Secure; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

export function clearCookieHeader(): string {
  return `${COOKIE_NAME}=; HttpOnly; Secure; Path=/; Max-Age=0; SameSite=Lax`;
}

export async function isAuthenticated(request: Request): Promise<boolean> {
  const authorization = request.headers.get("authorization") ?? "";
  if (authorization.startsWith("Bearer ")) {
    const token = authorization.slice("Bearer ".length).trim();
    if (token && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { data } = await supabaseAdmin.auth.getUser(token);
      if (data.user) {
        const email = data.user.email?.toLowerCase() ?? "";
        const allowedEmails = (process.env.INTERNAL_ALLOWED_EMAILS ?? "navya@acadhire.co.in,recruitment@acadhire.co.in").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
        if (!allowedEmails.includes(email)) return false;
        const role = email === "navya@acadhire.co.in" ? "director" : "recruiter";
        const { data: profile } = await supabaseAdmin
          .from("profiles" as never)
          .upsert({ id: data.user.id, email, role, is_active: true, updated_at: new Date().toISOString() } as never, { onConflict: "id" })
          .select("id")
          .eq("id", data.user.id)
          .eq("is_active", true)
          .maybeSingle();
        if (profile) return true;
      }
    }
  }

  const expected = await expectedToken();
  if (!expected) return false;
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  return !!match && match[1] === expected;
}
