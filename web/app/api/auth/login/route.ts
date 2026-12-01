import { sessionCookie, userFor, verifyGoogleToken } from "@/lib/auth.ts";
import { body, json, route } from "@/lib/http.ts";
import { upsertMember } from "@/lib/store.ts";

export const runtime = "nodejs";

// POST { credential } from Google Sign-In -> session cookie for 30 days.
export const POST = route(async (req) => {
  const { credential } = await body<{ credential?: string }>(req);
  if (!credential) return json({ error: "Missing Google credential" }, 400);
  const { email, name } = await verifyGoogleToken(credential);
  const user = await userFor(email);
  if (!user) return json({ error: `${email} isn't on the club's member list. Ask an admin to add you on the Admin page.` }, 403);
  // First sign-in: start their profile with the name Google has.
  if (!user.member?.name && name) await upsertMember(email, { name, ...(user.member ? {} : { role: user.role }) }).catch(() => undefined);
  const secure = new URL(req.url).protocol === "https:";
  return Response.json({ ok: true, role: user.role }, { headers: { "set-cookie": sessionCookie(email, secure) } });
});
