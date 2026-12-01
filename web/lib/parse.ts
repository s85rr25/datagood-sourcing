// Reads a LinkedIn profile capture with plain rules (no AI): current position and company.
import { cleanDisplayName } from "./names.ts";

export type ProfileCapture = {
  url: string;
  name: string;
  headline?: string;
  location?: string;
  /** Text lines of the Experience section, top to bottom, heading excluded if possible. */
  experience?: string[];
  /** Whole visible text of the profile, used when the Experience section wasn't found. */
  text?: string;
};

export type ParsedProfile = {
  name: string;
  position: string;
  company: string;
  location: string;
  linkedinUrl: string;
  emailOnProfile: string;
  /** Where position/company came from, shown so the PM knows how much to trust it. */
  source: "experience" | "headline" | "none";
};

const DURATION = /^(?:(?:full|part)-time|self-employed|freelance|contract|internship|seasonal|apprenticeship)?\s*·?\s*(?:\d+\s+(?:yrs?|years?|mos?|months?)\s*)+$/i;
const DATE_RANGE = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\s*[-–]|\b\d{4}\s*[-–]\s*(?:present|\d{4})|\bpresent\b/i;
const EMPLOYMENT = /^(?:full-time|part-time|self-employed|freelance|contract|internship|seasonal|apprenticeship)$/i;
const NOISE = /^(?:experience|show all.*|see more|…see more|\d+ (?:endorsements?|skills?)|skills?:.*|.*\+\d+ skills?)$/i;

/** LinkedIn's text repeats lines (a visible copy and a screen-reader copy). Keep one. */
export function dedupeLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const l = raw.replace(/\s+/g, " ").trim();
    if (!l || out[out.length - 1] === l) continue;
    out.push(l);
  }
  return out;
}

/** "Clay · Full-time" -> "Clay"; "Full-time" alone -> "". */
export function companyFromLine(line: string): string {
  const first = line.split(" · ")[0].trim();
  return EMPLOYMENT.test(first) ? "" : first;
}

/**
 * The first Experience entry. LinkedIn shows two shapes:
 *   single role:   Title / Company · Full-time / Jan 2023 - Present · 2 yrs / Location
 *   several roles: Company / Full-time · 5 yrs / Title / Jan 2023 - Present / ...
 */
export function firstExperience(lines: string[]): { position: string; company: string } | null {
  const L = dedupeLines(lines).filter((l) => !NOISE.test(l));
  if (L.length < 2) return null;
  if (DURATION.test(L[1])) {
    const title = L.slice(2).find((l) => !DURATION.test(l) && !DATE_RANGE.test(l) && !EMPLOYMENT.test(l));
    return title ? { position: title, company: L[0] } : null;
  }
  if (DATE_RANGE.test(L[1])) return { position: L[0], company: "" };
  return { position: L[0], company: companyFromLine(L[1]) };
}

/** "Head of Growth at Clay | ex-Google" -> { position: "Head of Growth", company: "Clay" } */
export function fromHeadline(headline: string): { position: string; company: string } | null {
  const h = headline.split(/\s+[|•]\s+/)[0].trim();
  if (!h) return null;
  const m = /^(.*?)\s+(?:at|@)\s+(.+)$/i.exec(h) ?? /^(.*?)\s*@\s*(.+)$/.exec(h) ?? /^(.*?),\s+(.+)$/.exec(h);
  if (m && m[1].trim() && m[2].trim()) return { position: m[1].trim(), company: m[2].trim() };
  return { position: h, company: "" };
}

/** The Experience section's lines from the whole page text, when the DOM read didn't find them. */
export function experienceFromText(text: string): string[] {
  const lines = text.split("\n").map((l) => l.trim());
  const i = lines.findIndex((l) => /^experience$/i.test(l));
  if (i < 0) return [];
  const end = lines.findIndex((l, j) => j > i && /^(education|licenses & certifications|skills|volunteering|projects|honors & awards|languages|interests|recommendations|publications|courses|organizations)$/i.test(l));
  return lines.slice(i + 1, end > 0 ? end : i + 40);
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export function parseProfile(c: ProfileCapture): ParsedProfile {
  const base = {
    name: cleanDisplayName(c.name ?? ""),
    location: (c.location ?? "").trim(),
    linkedinUrl: canonicalLinkedin(c.url),
    emailOnProfile: ((c.text ?? "").match(EMAIL_RE) ?? []).find((e) => !/linkedin\.com$/i.test(e))?.toLowerCase() ?? "",
  };
  const lines = c.experience?.length ? c.experience : experienceFromText(c.text ?? "");
  const exp = firstExperience(lines);
  const head = c.headline ? fromHeadline(c.headline) : null;
  if (exp && exp.position) {
    return { ...base, position: exp.position, company: exp.company || head?.company || "", source: "experience" };
  }
  if (head) return { ...base, position: head.position, company: head.company, source: "headline" };
  return { ...base, position: "", company: "", source: "none" };
}

/** "https://www.linkedin.com/in/Jane-Doe-123/?trk=x" -> "https://www.linkedin.com/in/jane-doe-123/" */
export function canonicalLinkedin(url: string): string {
  const slug = linkedinSlug(url);
  return slug ? `https://www.linkedin.com/in/${slug}/` : (url ?? "").trim();
}

export function linkedinSlug(url: string): string | null {
  const m = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(url ?? "");
  if (!m) return null;
  let s = m[1];
  try {
    s = decodeURIComponent(s);
  } catch {
    // keep as is
  }
  return s.toLowerCase().replace(/[~/\s]+$/g, "");
}

/** Company names compared loosely: "Clay, Inc." and "clay" are the same company. */
export function companyKey(name: string): string {
  return (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(inc|llc|ltd|corp|corporation|co|company|incorporated|limited|plc|gmbh|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
