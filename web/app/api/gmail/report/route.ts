import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, route } from "@/lib/http.ts";
import { updateRows } from "@/lib/sheet.ts";
import { listCompanies, listLeads, type Company, type Lead } from "@/lib/store.ts";

export const runtime = "nodejs";

const Report = z.object({
  created: z
    .array(z.object({ id: z.string(), draftId: z.string().optional(), threadId: z.string().optional(), error: z.string().max(500).optional() }))
    .default([]),
  threads: z
    .array(
      z.object({
        id: z.string(),
        threadId: z.string().optional(),
        sentAt: z.string().optional(),
        repliedAt: z.string().optional(),
        bounced: z.boolean().optional(),
      }),
    )
    .default([]),
});

const CONFIRM_AFTER_MS = 3 * 86400_000;

// POST from a PM's Gmail script -> what it created and what it saw in Gmail.
export const POST = route(async (req) => {
  const user = await currentUser(req);
  const r = Report.parse(await body(req));
  const [leads, companies] = await Promise.all([listLeads(), listCompanies()]);
  const mine = new Map(leads.filter((l) => l.sourced_by.toLowerCase() === user.email).map((l) => [l.id, l]));
  const now = new Date().toISOString();
  const leadChanges = new Map<string, Partial<Lead>>();
  const set = (id: string, s: Partial<Lead>) => leadChanges.set(id, { ...leadChanges.get(id), ...s });
  const companyChanges = new Map<string, Partial<Company>>();
  const bounceCount = new Map<string, number>();

  for (const c of r.created) {
    if (!mine.has(c.id)) continue;
    if (c.error) set(c.id, { status: "Added", error: `Gmail: ${c.error}` });
    else set(c.id, { status: "Drafted", drafted_at: now, draft_id: c.draftId ?? "", thread_id: c.threadId ?? "", error: "" });
  }

  for (const t of r.threads) {
    const l = mine.get(t.id);
    if (!l) continue;
    if (t.threadId && t.threadId !== l.thread_id) set(l.id, { thread_id: t.threadId });
    const company = companies.find((c) => c.key === l.company_key);
    if (t.bounced && l.status !== "Bounced") {
      set(l.id, { status: "Bounced", bounced_at: now });
      if (company && l.email_source === "format") {
        const n = (bounceCount.get(company.key) ?? (Number(company.bounces) || 0)) + 1;
        bounceCount.set(company.key, n);
        companyChanges.set(company.key, {
          bounces: String(n),
          ...(company.format_status !== "confirmed" && n >= 2 ? { format_status: "probably wrong" } : {}),
        });
      }
      continue;
    }
    if (t.repliedAt && ["Drafted", "Sent", "No reply"].includes(l.status)) {
      set(l.id, { status: "Replied", replied_at: t.repliedAt, ...(l.sent_at ? {} : { sent_at: t.sentAt ?? "" }) });
    } else if (t.sentAt && l.status === "Drafted") {
      set(l.id, { status: "Sent", sent_at: t.sentAt });
    }
    // Sent a few days ago with no bounce: the company's format works.
    const sentAt = t.sentAt || l.sent_at;
    if (company && l.email_source === "format" && company.format_status !== "confirmed" && sentAt && !t.bounced && Date.now() - new Date(sentAt).getTime() > CONFIRM_AFTER_MS) {
      companyChanges.set(company.key, { ...companyChanges.get(company.key), format_status: "confirmed" });
    }
  }

  await updateRows("Leads", "id", [...leadChanges].map(([key, s]) => ({ key, set: s })));
  await updateRows("Companies", "key", [...companyChanges].map(([key, s]) => ({ key, set: s })));
  return json({ ok: true, leads: leadChanges.size, companies: companyChanges.size });
});
