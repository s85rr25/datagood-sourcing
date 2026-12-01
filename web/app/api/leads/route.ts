import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, preflight, route } from "@/lib/http.ts";
import { addLead, getMember, leadProblems, listLeads, listMembers, UserError, type Lead } from "@/lib/store.ts";
import { leadView as view } from "@/lib/access.ts";
import { inWeek, weekStart } from "@/lib/week.ts";

export const runtime = "nodejs";
export const OPTIONS = preflight;

// GET ?scope=mine|all&week=this|all -> leads, newest first.
export const GET = route(async (req) => {
  const user = await currentUser(req);
  const url = new URL(req.url);
  const scope = url.searchParams.get("scope") === "all" ? "all" : "mine";
  const week = url.searchParams.get("week") === "all" ? "all" : "this";
  const [leads, members] = await Promise.all([listLeads(), listMembers()]);
  const start = weekStart();
  const rows = leads
    .filter((l) => scope === "all" || l.sourced_by.toLowerCase() === user.email)
    .filter((l) => week === "all" || inWeek(l.added_at, start) || ["Added", "Queued"].includes(l.status || "Added"))
    .sort((a, b) => b.added_at.localeCompare(a.added_at));
  const sender = (l: Lead) => members.find((m) => m.email.toLowerCase() === l.sourced_by.toLowerCase()) ?? null;
  return json({ leads: rows.map((l) => view(l, leadProblems(l, sender(l)))) });
});

const NewLead = z.object({
  name: z.string().min(1).max(120),
  firstName: z.string().max(60).optional(),
  position: z.string().max(200).default(""),
  company: z.string().min(1).max(200),
  location: z.string().max(200).optional(),
  linkedinUrl: z.string().max(500).optional(),
  email: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
});

// POST -> add a person (from the extension or the dashboard's manual form).
export const POST = route(async (req) => {
  const user = await currentUser(req);
  if (user.role === "viewer") throw new UserError("Viewers can't add people. Ask an admin to make you a PM.");
  const input = NewLead.parse(await body(req));
  const member = (await getMember(user.email)) ?? (() => { throw new UserError("Set up your profile on the dashboard first"); })();
  const lead = await addLead(input, member);
  const mineThisWeek = (await listLeads()).filter((l) => l.sourced_by.toLowerCase() === user.email && inWeek(l.added_at)).length;
  return json({ lead: view(lead, leadProblems(lead, member)), week: { added: Math.max(mineThisWeek, 1) } });
});
