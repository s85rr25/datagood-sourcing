// Who is calling:
// - the dashboard: a signed session cookie, set after Google sign-in (/api/auth/login),
// - the extension and each PM's Gmail script: that PM's personal key in the x-api-token header.
import { createHmac, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { DEMO, DEMO_EMAIL } from "./demo.ts";
import { getMember, memberByKey, roleOf, type Member, type Role } from "./store.ts";

export const SESSION_COOKIE = "dg_session";
const SESSION_DAYS = 30;

export type User = { email: string; name: string; role: Role; member: Member | null };

function secret(): string {
  const s = process.env.SESSION_SECRET || (process.env.NODE_ENV !== "production" ? "local-dev-secret-not-for-production" : "");
  if (!s || s.length < 16) throw new Error("SESSION_SECRET is not set on the server (any long random string)");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function sessionCookie(email: string, secure: boolean): string {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  const payload = Buffer.from(JSON.stringify({ e: email.toLowerCase(), x: exp })).toString("base64url");
  const value = `${payload}.${sign(payload)}`;
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? "; Secure" : ""}`;
}

export function clearCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/** The email in a valid, unexpired session cookie value. */
export function emailFromSession(value: string | undefined): string | null {
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { e, x } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { e: string; x: number };
    return typeof e === "string" && x > Date.now() ? e : null;
  } catch {
    return null;
  }
}

export function cookieFrom(req: Request, name: string): string | undefined {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

/** Turns a session email into a user, if they're an admin or listed on the Members tab. */
export async function userFor(email: string): Promise<User | null> {
  let member: Member | null = null;
  try {
    member = await getMember(email);
  } catch {
    // No sheet yet: only admins (from ADMIN_EMAILS) can sign in, to connect one.
  }
  const role = roleOf(email, member);
  if (!role) return null;
  return { email: email.toLowerCase(), name: member?.name || email, role, member };
}

export class AuthError extends Error {
  constructor(
    message: string,
    public status = 401,
  ) {
    super(message);
  }
}

/** The caller, from the API key header or the session cookie. Throws AuthError if neither works. */
export async function currentUser(req: Request, opts: { role?: Role[] } = {}): Promise<User> {
  if (DEMO) {
    const u = await userFor(DEMO_EMAIL);
    if (u) return u;
  }
  let user: User | null = null;
  const key = req.headers.get("x-api-token");
  if (key) {
    const m = await memberByKey(key.trim());
    if (!m) throw new AuthError("That key isn't valid. Copy a new one from your profile page on the dashboard.");
    user = await userFor(m.email);
  } else {
    const email = emailFromSession(cookieFrom(req, SESSION_COOKIE));
    if (!email) throw new AuthError("Not signed in");
    user = await userFor(email);
  }
  if (!user) throw new AuthError("You're not on the club's member list. Ask an admin to add you.", 403);
  if (opts.role && !opts.role.includes(user.role)) throw new AuthError("Only admins can do that", 403);
  return user;
}

let oauth: OAuth2Client | null = null;

/** Verifies a Google Sign-In ID token and returns the verified email. */
export async function verifyGoogleToken(idToken: string): Promise<{ email: string; name: string }> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not set on the server");
  oauth ??= new OAuth2Client(clientId);
  const ticket = await oauth.verifyIdToken({ idToken, audience: clientId });
  const p = ticket.getPayload();
  if (!p?.email || !p.email_verified) throw new AuthError("Google didn't confirm this email");
  return { email: p.email.toLowerCase(), name: p.name ?? "" };
}
