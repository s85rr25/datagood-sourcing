import { sessionCookie, userFor } from "@/lib/auth.ts";
import { body, json, route } from "@/lib/http.ts";
import { LOCAL } from "@/lib/sheet.ts";

export const runtime = "nodejs";

// Local mode only: sign in as any admin or listed member without Google, to try the tool.
export const POST = route(async (req) => {
  if (!LOCAL) return json({ error: "Not available" }, 404);
  const { email } = await body<{ email?: string }>(req);
  const user = email ? await userFor(email) : null;
  if (!user) return json({ error: `${email} isn't an admin or on the member list` }, 403);
  return Response.json({ ok: true }, { headers: { "set-cookie": sessionCookie(user.email, false) } });
});
