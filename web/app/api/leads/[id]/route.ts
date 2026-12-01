import { z } from "zod";
import { ownLead } from "@/lib/access.ts";
import { currentUser } from "@/lib/auth.ts";
import { normalizeEmail } from "@/lib/emailFormat.ts";
import { body, json, preflight, route } from "@/lib/http.ts";
import { companyKey } from "@/lib/parse.ts";
import { deleteLead, MANUAL_STATUSES, refreshLeads, updateLead, type Lead } from "@/lib/store.ts";

export const runtime = "nodejs";
export const OPTIONS = preflight;
type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  name: z.string().min(1).max(120).optional(),
  firstName: z.string().max(60).optional(),
  position: z.string().max(200).optional(),
  company: z.string().min(1).max(200).optional(),
  email: z.string().max(200).optional(),
  subject: z.string().max(300).optional(),
  body: z.string().max(20000).optional(),
  status: z.enum(MANUAL_STATUSES as [string, ...string[]]).optional(),
  notes: z.string().max(5000).optional(),
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const user = await currentUser(req);
  const { id } = await ctx.params;
  const lead = await ownLead(user, id);
  const p = Patch.parse(await body(req));
  const set: Partial<Lead> = {};
  if (p.name !== undefined) set.name = p.name.trim();
  if (p.firstName !== undefined) set.first_name = p.firstName.trim();
  if (p.position !== undefined) set.position = p.position.trim();
  if (p.company !== undefined) {
    set.company = p.company.trim();
    set.company_key = companyKey(p.company);
  }
  if (p.email !== undefined) {
    set.email = normalizeEmail(p.email);
    set.email_source = set.email ? "manual" : "";
    // A corrected address for a bounced email: back to Added so it can be drafted again.
    if (lead.status === "Bounced" && set.email !== lead.email) Object.assign(set, { status: "Added", error: "", draft_id: "", thread_id: "" });
  }
  if (p.subject !== undefined || p.body !== undefined) {
    if (p.subject !== undefined) set.subject = p.subject;
    if (p.body !== undefined) set.body = p.body;
    set.edited = "yes";
  }
  if (p.status !== undefined) {
    set.status = p.status;
    const now = new Date().toISOString();
    if (["Sent", "No reply"].includes(p.status) && !lead.sent_at) set.sent_at = now;
    if (p.status === "Replied" && !lead.replied_at) set.replied_at = now;
    if (p.status === "Bounced" && !lead.bounced_at) set.bounced_at = now;
  }
  if (p.notes !== undefined) set.notes = p.notes;
  await updateLead(id, set);
  // A new name or company can change the generated address and the filled-in template.
  if (set.name || set.first_name || set.company || set.position) await refreshLeads((l) => l.id === id);
  return json({ ok: true });
});

export const DELETE = route(async (req, ctx: Ctx) => {
  const user = await currentUser(req);
  const { id } = await ctx.params;
  await ownLead(user, id);
  await deleteLead(id);
  return json({ ok: true });
});
