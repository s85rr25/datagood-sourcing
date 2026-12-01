// Company email formats ("jane.doe@", "jdoe@", ...) and address validation.
// Pure functions, imported by the extension too.
import type { NameParts } from "./names.ts";

export type FormatDef = { id: string; pattern: string };

/** The formats offered in the picker, most common first. Each is also valid as a custom pattern. */
export const FORMATS: FormatDef[] = [
  { id: "first.last", pattern: "{first}.{last}" },
  { id: "flast", pattern: "{f}{last}" },
  { id: "first", pattern: "{first}" },
  { id: "firstlast", pattern: "{first}{last}" },
  { id: "firstl", pattern: "{first}{l}" },
  { id: "f.last", pattern: "{f}.{last}" },
  { id: "first_last", pattern: "{first}_{last}" },
  { id: "first-last", pattern: "{first}-{last}" },
  { id: "last.first", pattern: "{last}.{first}" },
  { id: "lastfirst", pattern: "{last}{first}" },
  { id: "lastf", pattern: "{last}{f}" },
  { id: "last", pattern: "{last}" },
  { id: "fl", pattern: "{f}{l}" },
  { id: "first.l", pattern: "{first}.{l}" },
];

const TOKEN_RE = /\{(first|last|f|l)\}/g;

/** A pattern is valid if it uses only {first} {last} {f} {l} and . _ - between them. */
export function validPattern(pattern: string): boolean {
  const p = pattern.trim();
  if (!p || !/\{(first|last|f|l)\}/.test(p)) return false;
  const rest = p.replace(TOKEN_RE, "");
  return /^[._-]*$/.test(rest) && !/^[._-]|[._-]$/.test(p) && !/[._-]{2}/.test(p.replace(TOKEN_RE, "x"));
}

/** Accepts a format id ("first.last") or a pattern ("{first}.{last}") and returns the pattern. */
export function patternFor(format: string): string | null {
  const f = format.trim();
  const known = FORMATS.find((d) => d.id === f || d.pattern === f);
  if (known) return known.pattern;
  return validPattern(f) ? f : null;
}

/** "Jane Doe" + "{f}{last}" -> "jdoe". Hyphens are dropped next to dots/underscores. */
export function localPart(parts: Pick<NameParts, "first" | "last">, format: string): string | null {
  const pattern = patternFor(format);
  if (!pattern) return null;
  const values: Record<string, string> = {
    first: parts.first,
    last: parts.last,
    f: parts.first.charAt(0),
    l: parts.last.replace(/-/g, "").charAt(0),
  };
  const out = pattern.replace(TOKEN_RE, (_m, k: string) => values[k] ?? "");
  return out.replace(/[._-]{2,}/g, (m) => m[0]).replace(/^[._-]+|[._-]+$/g, "") || null;
}

/** "https://www.Clay.com/about" -> "clay.com". Returns null if it isn't a plausible domain. */
export function cleanDomain(input: string): string | null {
  let d = (input ?? "").trim().toLowerCase();
  if (!d) return null;
  d = d.replace(/^mailto:/, "").replace(/^.*@/, "");
  d = d.replace(/^[a-z]+:\/\//, "").split(/[/?#:]/)[0].replace(/^www\./, "").replace(/\.$/, "");
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d) ? d : null;
}

export function buildEmail(parts: Pick<NameParts, "first" | "last">, format: string, domain: string): string | null {
  const local = localPart(parts, format);
  const d = cleanDomain(domain);
  return local && d ? `${local}@${d}` : null;
}

/** Problems with an address, empty if it's fine to draft to. */
export function emailProblems(address: string): string[] {
  const a = (address ?? "").trim();
  if (!a) return ["No email address"];
  const problems: string[] = [];
  if (a !== a.toLowerCase()) problems.push("Use lowercase");
  const at = a.split("@");
  if (at.length !== 2) return [...problems, "Needs exactly one @"];
  const [local, domain] = at;
  if (!local) problems.push("Nothing before the @");
  else {
    if (!/^[a-z0-9._+-]+$/i.test(local)) problems.push("Only letters, numbers and . _ - + before the @");
    if (/^\.|\.$/.test(local)) problems.push("Can't start or end with a dot");
    if (/\.\./.test(local)) problems.push("Two dots in a row");
  }
  if (!cleanDomain(domain) || cleanDomain(domain) !== domain.toLowerCase()) problems.push("Domain doesn't look right");
  return problems;
}

/** Lowercases and trims an address someone typed. */
export function normalizeEmail(address: string): string {
  return (address ?? "").trim().replace(/^mailto:/i, "").toLowerCase();
}
