import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, preflight, route } from "@/lib/http.ts";
import { activeSheetId } from "@/lib/sheet.ts";
import { getSettings, listLeads, listMembers, profileGaps, refreshLeads, stats, upsertMember } from "@/lib/store.ts";
import { weekStart } from "@/lib/week.ts";

export const runtime = "nodejs";
export const OPTIONS = preflight;

// GET -> who I am, my profile, my week, and the club's goals.
export const GET = route(async (req) => {
  const user = await currentUser(req);
  const sheet = await activeSheetId().catch(() => null);
  if (!sheet) return json({ user: { email: user.email, name: user.name, role: user.role }, sheetConnected: false });
  const [settings, leads, members] = await Promise.all([getSettings(), listLeads(), listMembers()]);
  const mine = stats(leads, members, weekStart()).members.find((m) => m.email === user.email);
  const m = user.member;
  return json({
    user: { email: user.email, name: user.name, role: user.role },
    sheetConnected: true,
    profile: m && {
      name: m.name, title: m.title, majors: m.majors, phone: m.phone, linkedin: m.linkedin,
      deckFileId: m.deck_file_id, deckName: m.deck_name, deckUpdatedAt: m.deck_updated_at,
      subject: m.subject, body: m.body, hasKey: Boolean(m.key_hash), scriptSeenAt: m.script_seen_at,
    },
    gaps: profileGaps(m),
    week: { start: weekStart(), ...(mine?.week ?? { added: 0, drafted: 0, sent: 0, replied: 0 }) },
    goals: { weekly: settings.weeklyGoal, projects: settings.projectGoal },
    club: { subject: settings.subject, body: settings.body },
  });
});

const Profile = z.object({
  name: z.string().max(80).optional(),
  title: z.string().max(80).optional(),
  majors: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
  linkedin: z.string().max(300).refine((s) => !s || /^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(s), "must be a linkedin.com link").optional(),
  deckFileId: z.string().max(200).optional(),
  deckName: z.string().max(200).optional(),
  subject: z.string().max(300).optional(),
  body: z.string().max(10000).optional(),
});

// PUT -> update my profile (and redo my not-yet-drafted emails with it).
export const PUT = route(async (req) => {
  const user = await currentUser(req);
  const p = Profile.parse(await body(req));
  await upsertMember(user.email, {
    ...(p.name !== undefined && { name: p.name.trim() }),
    ...(p.title !== undefined && { title: p.title.trim() }),
    ...(p.majors !== undefined && { majors: p.majors.trim() }),
    ...(p.phone !== undefined && { phone: p.phone.trim() }),
    ...(p.linkedin !== undefined && { linkedin: p.linkedin.trim() }),
    ...(p.deckFileId !== undefined && { deck_file_id: p.deckFileId.trim(), deck_name: p.deckName ?? "", deck_updated_at: new Date().toISOString() }),
    ...(p.subject !== undefined && { subject: p.subject }),
    ...(p.body !== undefined && { body: p.body }),
  });
  const updated = await refreshLeads((l) => l.sourced_by.toLowerCase() === user.email);
  return json({ ok: true, updated });
});
