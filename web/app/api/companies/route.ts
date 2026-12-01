import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, preflight, route } from "@/lib/http.ts";
import { companyKey } from "@/lib/parse.ts";
import { listCompanies, listLeads, refreshLeads, saveCompany, UserError } from "@/lib/store.ts";

export const runtime = "nodejs";
export const OPTIONS = preflight;

// GET [?name=] -> every company (or one) with who has emailed people there.
export const GET = route(async (req) => {
  await currentUser(req);
  const name = new URL(req.url).searchParams.get("name");
  const [companies, leads] = await Promise.all([listCompanies(), listLeads()]);
  const key = name !== null ? companyKey(name) : null;
  const rows = companies
    .filter((c) => key === null || c.key === key)
    .map((c) => {
      const at = leads.filter((l) => l.company_key === c.key);
      return {
        key: c.key, name: c.name, domain: c.domain, format: c.format, formatStatus: c.format_status || "unknown",
        mission: c.mission, setBy: c.set_by, updatedAt: c.updated_at, bounces: Number(c.bounces) || 0, notes: c.notes,
        people: at.length,
        by: [...new Set(at.map((l) => l.sourced_by_name || l.sourced_by))],
        statuses: [...new Set(at.map((l) => l.status || "Added"))],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  // Companies people were added under that have no row yet.
  const missing = [...new Map(leads.filter((l) => l.company_key && !companies.some((c) => c.key === l.company_key)).map((l) => [l.company_key, l.company])).values()];
  return json({ companies: rows, withoutFormat: key === null ? missing.sort() : [] });
});

const Put = z.object({
  name: z.string().min(1).max(200),
  domain: z.string().max(300).optional(),
  format: z.string().max(100).optional(),
  mission: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
});

// PUT -> save a company's domain, email format or mission, then update its leads that
// haven't gone to Gmail yet.
export const PUT = route(async (req) => {
  const user = await currentUser(req);
  if (user.role === "viewer") throw new UserError("Viewers can't change companies");
  const input = Put.parse(await body(req));
  const key = await saveCompany(input, user.name || user.email);
  const updated = await refreshLeads((l) => l.company_key === key);
  return json({ ok: true, key, updated });
});
