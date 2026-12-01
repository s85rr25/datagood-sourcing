import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, route } from "@/lib/http.ts";
import { getMember, leadProblems, listLeads } from "@/lib/store.ts";
import { updateRows } from "@/lib/sheet.ts";

export const runtime = "nodejs";

// POST { ids } -> marks my ready leads "Queued"; my Gmail script turns them into drafts.
export const POST = route(async (req) => {
  const user = await currentUser(req);
  const { ids } = z.object({ ids: z.array(z.string()).min(1).max(500) }).parse(await body(req));
  const member = await getMember(user.email);
  const leads = await listLeads();
  const now = new Date().toISOString();
  const skipped: { id: string; name: string; reason: string }[] = [];
  const changes: { key: string; set: { status: string; queued_at: string; error: string } }[] = [];
  for (const id of ids) {
    const l = leads.find((x) => x.id === id);
    if (!l) continue;
    if (l.sourced_by.toLowerCase() !== user.email) {
      skipped.push({ id, name: l.name, reason: "Drafts go to the Gmail of whoever added the person" });
      continue;
    }
    if ((l.status || "Added") !== "Added") {
      skipped.push({ id, name: l.name, reason: `Already ${l.status}` });
      continue;
    }
    const problems = leadProblems(l, member);
    if (problems.length) {
      skipped.push({ id, name: l.name, reason: problems[0] });
      continue;
    }
    changes.push({ key: id, set: { status: "Queued", queued_at: now, error: "" } });
  }
  await updateRows("Leads", "id", changes);
  return json({ queued: changes.length, skipped });
});
