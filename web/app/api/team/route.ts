import { currentUser } from "@/lib/auth.ts";
import { json, route } from "@/lib/http.ts";
import { getSettings, listLeads, listMembers, stats } from "@/lib/store.ts";
import { weekStart } from "@/lib/week.ts";

export const runtime = "nodejs";

// GET [?week=YYYY-MM-DD] -> each person's numbers for that week and overall, and the club's signed projects.
export const GET = route(async (req) => {
  await currentUser(req);
  const w = new URL(req.url).searchParams.get("week");
  const start = w && /^\d{4}-\d{2}-\d{2}$/.test(w) ? weekStart(new Date(`${w}T20:00:00Z`)) : weekStart();
  const [leads, members, settings] = await Promise.all([listLeads(), listMembers(), getSettings()]);
  const s = stats(leads, members, start);
  return json({ week: start, goals: { weekly: settings.weeklyGoal, projects: settings.projectGoal }, ...s });
});
