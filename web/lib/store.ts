// Everything the app keeps, on top of the club sheet's tabs.
import { createHash, randomBytes } from "node:crypto";
import { buildEmail, cleanDomain, emailProblems, normalizeEmail, patternFor } from "./emailFormat.ts";
import { cleanDisplayName, nameKey, splitName } from "./names.ts";
import { canonicalLinkedin, companyKey, linkedinSlug } from "./parse.ts";
import { appendRows, deleteRow, readTable, updateRows, type Row } from "./sheet.ts";
import { companyLine, DEFAULT_BODY, DEFAULT_SUBJECT, fill } from "./template.ts";
import { inWeek, weekStart } from "./week.ts";

export type Lead = Row<"Leads">;
export type Company = Row<"Companies">;
export type Member = Row<"Members">;
export type Role = "admin" | "pm" | "viewer";

export const STATUSES = [
  "Added", // in the sheet with an email ready, not yet sent to Gmail
  "Queued", // PM pressed "Create Gmail draft"; their Apps Script picks it up within 5 minutes
  "Drafted", // in the PM's Gmail drafts
  "Sent",
  "Replied",
  "Meeting",
  "Proposal",
  "Signed",
  "Not interested",
  "No reply",
  "Bounced",
] as const;
export type Status = (typeof STATUSES)[number];
/** Statuses a PM can pick by hand. The rest are set by the Gmail script. */
export const MANUAL_STATUSES: Status[] = ["Added", "Sent", "Replied", "Meeting", "Proposal", "Signed", "Not interested", "No reply", "Bounced"];
const EDITABLE: Status[] = ["Added"];

// ---------- Settings ----------

export type ClubSettings = { weeklyGoal: number; projectGoal: number; subject: string; body: string };

export async function getSettings(): Promise<ClubSettings> {
  const rows = await readTable("Settings");
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? "";
  const num = (k: string, d: number) => {
    const n = Number(get(k));
    return Number.isFinite(n) && n > 0 ? n : d;
  };
  return {
    weeklyGoal: num("weekly_goal", 100),
    projectGoal: num("project_goal", 4),
    subject: get("subject") || DEFAULT_SUBJECT,
    body: get("body") || DEFAULT_BODY,
  };
}

export async function saveSettings(change: Partial<ClubSettings>): Promise<void> {
  const rows = await readTable("Settings");
  const map: Record<string, string | undefined> = {
    weekly_goal: change.weeklyGoal?.toString(),
    project_goal: change.projectGoal?.toString(),
    subject: change.subject,
    body: change.body,
  };
  const updates: { key: string; set: { value: string } }[] = [];
  const adds: { key: string; value: string }[] = [];
  for (const [key, value] of Object.entries(map)) {
    if (value === undefined) continue;
    if (rows.some((r) => r.key === key)) updates.push({ key, set: { value } });
    else adds.push({ key, value });
  }
  await updateRows("Settings", "key", updates);
  await appendRows("Settings", adds);
}

// ---------- Members ----------

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "datagood@berkeley.edu")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function roleOf(email: string, member: Member | null): Role | null {
  if (adminEmails().includes(email.toLowerCase())) return "admin";
  const r = member?.role?.toLowerCase();
  return r === "admin" || r === "pm" || r === "viewer" ? r : null;
}

let memberCache: { at: number; rows: Member[] } | null = null;
export async function listMembers(fresh = false): Promise<Member[]> {
  if (!fresh && memberCache && Date.now() - memberCache.at < 20_000) return memberCache.rows;
  const rows = await readTable("Members");
  memberCache = { at: Date.now(), rows };
  return rows;
}

export async function getMember(email: string): Promise<Member | null> {
  const e = email.toLowerCase();
  return (await listMembers()).find((m) => m.email.toLowerCase() === e) ?? null;
}

export async function upsertMember(email: string, set: Partial<Member>): Promise<void> {
  const e = email.toLowerCase();
  const existing = (await listMembers(true)).find((m) => m.email.toLowerCase() === e);
  if (existing) await updateRows("Members", "email", [{ key: existing.email, set }]);
  else await appendRows("Members", [{ role: "pm", title: "project manager", ...set, email: e, added_at: new Date().toISOString() }]);
  memberCache = null;
}

export async function removeMember(email: string): Promise<void> {
  await deleteRow("Members", "email", email.toLowerCase());
  memberCache = null;
}

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** A new personal key for the extension and the Gmail script. Only its hash is stored. */
export async function newMemberKey(email: string): Promise<string> {
  const key = `dg_${randomBytes(24).toString("hex")}`;
  await upsertMember(email, { key_hash: hashKey(key) });
  return key;
}

export async function memberByKey(key: string): Promise<Member | null> {
  if (!key.startsWith("dg_")) return null;
  const h = hashKey(key);
  const find = (rows: Member[]) => rows.find((m) => m.key_hash && m.key_hash === h) ?? null;
  return find(await listMembers()) ?? find(await listMembers(true));
}

/** What the profile page needs filled in before emails can be drafted. */
export function profileGaps(m: Member | null): string[] {
  if (!m) return ["Your profile"];
  const gaps: string[] = [];
  if (!m.name.trim()) gaps.push("your name");
  if (!m.majors.trim()) gaps.push("your majors");
  if (!m.linkedin.trim()) gaps.push("your LinkedIn URL");
  if (!m.deck_file_id.trim()) gaps.push("your deck");
  return gaps;
}

// ---------- Companies ----------

export async function listCompanies(): Promise<Company[]> {
  return readTable("Companies");
}

export async function findCompany(name: string): Promise<Company | null> {
  const key = companyKey(name);
  if (!key) return null;
  return (await listCompanies()).find((c) => c.key === key) ?? null;
}

export type CompanyInput = { name: string; domain?: string; format?: string; mission?: string; notes?: string };

/** Saves a company's domain, format or mission. Returns the saved row's key. */
export async function saveCompany(input: CompanyInput, by: string): Promise<string> {
  const key = companyKey(input.name);
  if (!key) throw new UserError("Company name is empty");
  const set: Partial<Company> = { name: input.name.trim(), updated_at: new Date().toISOString(), set_by: by };
  if (input.domain !== undefined) {
    const d = input.domain.trim() ? cleanDomain(input.domain) : "";
    if (d === null) throw new UserError(`"${input.domain}" doesn't look like a website domain (like clay.com)`);
    set.domain = d;
  }
  if (input.format !== undefined) {
    const p = input.format.trim() ? patternFor(input.format) : "";
    if (p === null) throw new UserError("That email format isn't valid. Use {first}, {last}, {f}, {l} and . _ -");
    set.format = p;
  }
  if (input.mission !== undefined) set.mission = input.mission.trim();
  if (input.notes !== undefined) set.notes = input.notes;
  const existing = (await listCompanies()).find((c) => c.key === key);
  if (existing) {
    const formatChanged = (set.format !== undefined && set.format !== existing.format) || (set.domain !== undefined && set.domain !== existing.domain);
    if (formatChanged) {
      set.format_status = "unknown";
      set.bounces = "0";
    }
    await updateRows("Companies", "key", [{ key, set }]);
  } else {
    await appendRows("Companies", [{ key, format_status: "unknown", bounces: "0", ...set }]);
  }
  return key;
}

// ---------- Leads ----------

export class UserError extends Error {}

export async function listLeads(): Promise<Lead[]> {
  return readTable("Leads");
}

export type DuplicateCheck = { status: "contacted" | "possible" | "new"; reasons: string[] };

const when = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" }) : "";

/** Has anyone in the club already added this person? Checked by LinkedIn URL, email and name. */
export function checkDuplicate(leads: Lead[], person: { linkedinUrl?: string; email?: string; name?: string }, ignoreId?: string): DuplicateCheck {
  const slug = person.linkedinUrl ? linkedinSlug(person.linkedinUrl) : null;
  const email = person.email ? normalizeEmail(person.email) : "";
  const nk = person.name ? nameKey(person.name) : null;
  const others = leads.filter((l) => l.id !== ignoreId);
  const by = (l: Lead) => `${l.sourced_by_name || l.sourced_by} added them on ${when(l.added_at)} (${l.status || "Added"})`;
  const exact = others.find((l) => (slug && linkedinSlug(l.linkedin_url) === slug) || (email && normalizeEmail(l.email) === email));
  if (exact) return { status: "contacted", reasons: [`Already in the sheet: ${by(exact)}`] };
  const named = nk ? others.find((l) => nameKey(l.name) === nk) : undefined;
  if (named) return { status: "possible", reasons: [`Someone named ${named.name} at ${named.company || "an unknown company"} is in the sheet: ${by(named)}. Check it's not the same person.`] };
  return { status: "new", reasons: [] };
}

export type Sender = Member;

function templateFor(member: Sender, settings: ClubSettings) {
  return { subject: member.subject.trim() || settings.subject, body: member.body.trim() || settings.body };
}

export function renderEmail(
  lead: Pick<Lead, "first_name" | "company" | "position">,
  member: Sender,
  company: Company | null,
  settings: ClubSettings,
): { subject: string; body: string; missing: string[]; unknown: string[] } {
  const t = templateFor(member, settings);
  const values: Record<string, string> = {
    first_name: lead.first_name,
    company: lead.company,
    position: lead.position,
    company_line: lead.company ? companyLine(lead.company, company?.mission ?? "") : "",
    my_name: member.name,
    my_role: member.title || "project manager",
    my_majors: member.majors,
    my_phone: member.phone,
    my_email: member.email,
    my_linkedin: member.linkedin,
  };
  const s = fill(t.subject, values);
  const b = fill(t.body, values);
  return {
    subject: s.text.replace(/\s*\n\s*/g, " ").trim(),
    body: b.text,
    missing: [...new Set([...s.missing, ...b.missing])],
    unknown: [...new Set([...s.unknown, ...b.unknown])],
  };
}

/** The address from the company's format, or null with the reason. */
export function emailFromFormat(name: string, company: Company | null): { email: string | null; reason?: string } {
  if (!company?.domain) return { email: null, reason: "Company has no domain yet" };
  if (!company.format) return { email: null, reason: "Company has no email format yet" };
  const parts = splitName(name);
  if (!parts.ok) return { email: null, reason: parts.reason };
  const email = buildEmail(parts.parts, company.format, company.domain);
  return email ? { email } : { email: null, reason: "Couldn't build an address from this format" };
}

export type NewLead = {
  name: string;
  firstName?: string;
  position: string;
  company: string;
  location?: string;
  linkedinUrl?: string;
  /** Typed by the PM or listed on the profile. When empty, the company's format is used. */
  email?: string;
  notes?: string;
};

export async function addLead(input: NewLead, member: Sender): Promise<Lead> {
  const name = cleanDisplayName(input.name);
  if (!name) throw new UserError("Name is required");
  if (!input.company.trim()) throw new UserError("Company is required");
  const leads = await listLeads();
  const dup = checkDuplicate(leads, { linkedinUrl: input.linkedinUrl, email: input.email, name });
  if (dup.status === "contacted") throw new UserError(dup.reasons[0]);

  const company = await findCompany(input.company);
  const parts = splitName(name);
  const firstName = input.firstName?.trim() || (parts.ok ? parts.parts.displayFirst : "");
  let email = input.email ? normalizeEmail(input.email) : "";
  let source = email ? "manual" : "";
  if (!email) {
    const f = emailFromFormat(name, company);
    if (f.email) {
      email = f.email;
      source = "format";
    }
  }
  const settings = await getSettings();
  const lead = {
    id: `L${Date.now().toString(36)}${randomBytes(3).toString("hex")}`,
    name,
    first_name: firstName,
    position: input.position.trim(),
    company: company?.name || input.company.trim(),
    company_key: companyKey(input.company),
    location: input.location?.trim() ?? "",
    linkedin_url: input.linkedinUrl ? canonicalLinkedin(input.linkedinUrl) : "",
    email,
    email_source: source,
    status: "Added",
    sourced_by: member.email,
    sourced_by_name: member.name || member.email,
    added_at: new Date().toISOString(),
    edited: "",
    notes: input.notes ?? "",
  } as Partial<Lead>;
  const r = renderEmail(lead as Lead, member, company, settings);
  lead.subject = r.subject;
  lead.body = r.body;
  await appendRows("Leads", [lead]);
  return { ...(lead as Lead), _row: 0 };
}

export async function getLead(id: string): Promise<Lead | null> {
  return (await listLeads()).find((l) => l.id === id) ?? null;
}

export async function updateLead(id: string, set: Partial<Lead>): Promise<void> {
  const n = await updateRows("Leads", "id", [{ key: id, set }]);
  if (!n) throw new UserError("That lead isn't in the sheet anymore");
}

export async function deleteLead(id: string): Promise<void> {
  await deleteRow("Leads", "id", id);
}

/**
 * Re-applies the company format and the template to leads that haven't gone to Gmail yet and
 * weren't edited by hand. Run after a company, template or profile change.
 */
export async function refreshLeads(filter: (l: Lead) => boolean): Promise<number> {
  const [leads, companies, members, settings] = await Promise.all([listLeads(), listCompanies(), listMembers(true), getSettings()]);
  const changes: { key: string; set: Partial<Lead> }[] = [];
  for (const l of leads) {
    if (!EDITABLE.includes((l.status || "Added") as Status) || !filter(l)) continue;
    const company = companies.find((c) => c.key === l.company_key) ?? null;
    const member = members.find((m) => m.email.toLowerCase() === l.sourced_by.toLowerCase());
    const set: Partial<Lead> = {};
    if (l.email_source === "format" || !l.email) {
      const f = emailFromFormat(l.name, company);
      if (f.email && f.email !== l.email) {
        set.email = f.email;
        set.email_source = "format";
      }
    }
    if (member && l.edited !== "yes") {
      const r = renderEmail(l, member, company, settings);
      if (r.subject !== l.subject) set.subject = r.subject;
      if (r.body !== l.body) set.body = r.body;
    }
    if (Object.keys(set).length) changes.push({ key: l.id, set });
  }
  await updateRows("Leads", "id", changes);
  return changes.length;
}

/** Why a lead can't be sent to Gmail yet. Empty when it's ready. */
export function leadProblems(l: Lead, sender: Member | null): string[] {
  const p: string[] = [];
  for (const e of emailProblems(l.email)) p.push(e === "No email address" ? "No email address yet: set the company's domain and format, or type one" : `Email: ${e}`);
  const placeholders = [...`${l.subject}\n${l.body}`.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]);
  if (placeholders.length) p.push(`Fill in ${[...new Set(placeholders)].map((x) => `{${x}}`).join(", ")}`);
  if (!l.subject.trim()) p.push("Subject is empty");
  if (sender && !sender.deck_file_id) p.push("Add your deck on your profile");
  return p;
}

// ---------- Progress ----------

export type MemberStats = {
  email: string;
  name: string;
  role: string;
  week: { added: number; drafted: number; sent: number; replied: number };
  total: { added: number; sent: number; replied: number; meetings: number; signed: number };
  scriptConnected: boolean;
};

const REACHED: Record<string, Status[]> = {
  sent: ["Sent", "Replied", "Meeting", "Proposal", "Signed", "Not interested", "No reply"],
  replied: ["Replied", "Meeting", "Proposal", "Signed", "Not interested"],
  meeting: ["Meeting", "Proposal", "Signed"],
};

export function stats(leads: Lead[], members: Member[], start = weekStart()): { members: MemberStats[]; signedCompanies: string[] } {
  const byEmail = new Map<string, MemberStats>();
  const ensure = (email: string, name: string, role = "") => {
    const k = email.toLowerCase();
    let s = byEmail.get(k);
    if (!s) {
      s = { email: k, name, role, week: { added: 0, drafted: 0, sent: 0, replied: 0 }, total: { added: 0, sent: 0, replied: 0, meetings: 0, signed: 0 }, scriptConnected: false };
      byEmail.set(k, s);
    }
    return s;
  };
  for (const m of members) {
    const s = ensure(m.email, m.name || m.email, m.role);
    s.scriptConnected = Boolean(m.script_seen_at) && Date.now() - new Date(m.script_seen_at).getTime() < 24 * 3600_000;
  }
  const signed = new Set<string>();
  for (const l of leads) {
    const s = ensure(l.sourced_by, l.sourced_by_name || l.sourced_by);
    const st = (l.status || "Added") as Status;
    s.total.added++;
    if (inWeek(l.added_at, start)) s.week.added++;
    if (l.drafted_at && inWeek(l.drafted_at, start)) s.week.drafted++;
    if (REACHED.sent.includes(st) || l.sent_at) {
      s.total.sent++;
      if (inWeek(l.sent_at || l.drafted_at || l.added_at, start)) s.week.sent++;
    }
    if (REACHED.replied.includes(st)) {
      s.total.replied++;
      if (inWeek(l.replied_at, start)) s.week.replied++;
    }
    if (REACHED.meeting.includes(st)) s.total.meetings++;
    if (st === "Signed") {
      s.total.signed++;
      signed.add(l.company || l.company_key);
    }
  }
  return { members: [...byEmail.values()].sort((a, b) => b.week.sent - a.week.sent || b.week.added - a.week.added), signedCompanies: [...signed] };
}
