import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, preflight, route } from "@/lib/http.ts";
import { splitName } from "@/lib/names.ts";
import { companyKey, parseProfile } from "@/lib/parse.ts";
import { checkDuplicate, emailFromFormat, listCompanies, listLeads } from "@/lib/store.ts";
import { inWeek } from "@/lib/week.ts";

export const runtime = "nodejs";
export const OPTIONS = preflight;

const Capture = z.object({
  url: z.string().max(1000),
  name: z.string().max(200),
  headline: z.string().max(500).optional(),
  location: z.string().max(200).optional(),
  experience: z.array(z.string().max(500)).max(200).optional(),
  text: z.string().max(60000).optional(),
});

// POST { capture } from the extension -> the person's details, whether the club already has
// them, and their email from the company's format (if the company has one).
export const POST = route(async (req) => {
  const user = await currentUser(req);
  const { capture, company: override } = z.object({ capture: Capture, company: z.string().max(200).optional() }).parse(await body(req));
  const person = parseProfile(capture);
  if (override !== undefined) person.company = override;
  const [leads, companies] = await Promise.all([listLeads(), listCompanies()]);
  const company = companies.find((c) => c.key === companyKey(person.company)) ?? null;
  const name = splitName(person.name);
  const fromFormat = emailFromFormat(person.name, company);
  const email = person.emailOnProfile
    ? { address: person.emailOnProfile, source: "profile" }
    : fromFormat.email
      ? { address: fromFormat.email, source: "format" }
      : { address: "", source: "", reason: fromFormat.reason };
  return json({
    person: { ...person, firstName: name.ok ? name.parts.displayFirst : "" },
    nameParts: name.ok ? { first: name.parts.first, last: name.parts.last } : null,
    nameProblem: name.ok ? null : name.reason,
    duplicate: checkDuplicate(leads, { linkedinUrl: person.linkedinUrl, email: email.address, name: person.name }),
    company: company && { name: company.name, domain: company.domain, format: company.format, formatStatus: company.format_status, setBy: company.set_by },
    email,
    week: { added: leads.filter((l) => l.sourced_by.toLowerCase() === user.email && inWeek(l.added_at)).length },
  });
});
