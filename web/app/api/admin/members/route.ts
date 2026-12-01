import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, route } from "@/lib/http.ts";
import { adminEmails, listMembers, removeMember, upsertMember, UserError } from "@/lib/store.ts";

export const runtime = "nodejs";

export const GET = route(async (req) => {
  await currentUser(req, { role: ["admin"] });
  const members = await listMembers(true);
  return json({
    members: members.map((m) => ({ email: m.email, name: m.name, role: m.role, addedAt: m.added_at, scriptSeenAt: m.script_seen_at, deck: Boolean(m.deck_file_id) })),
    fixedAdmins: adminEmails(),
  });
});

const Member = z.object({
  email: z.string().email().max(200),
  role: z.enum(["admin", "pm", "viewer"]),
  name: z.string().max(80).optional(),
});

// POST -> add someone or change their role.
export const POST = route(async (req) => {
  await currentUser(req, { role: ["admin"] });
  const m = Member.parse(await body(req));
  await upsertMember(m.email, { role: m.role, ...(m.name ? { name: m.name } : {}) });
  return json({ ok: true });
});

export const DELETE = route(async (req) => {
  const user = await currentUser(req, { role: ["admin"] });
  const { email } = z.object({ email: z.string().email() }).parse(await body(req));
  if (email.toLowerCase() === user.email) throw new UserError("You can't remove yourself");
  await removeMember(email);
  return json({ ok: true });
});
