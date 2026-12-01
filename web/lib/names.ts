// Turns a LinkedIn display name into the parts used for greetings and email addresses.
// Pure functions with no Node or browser APIs, so the extension imports this file too.

export type NameParts = {
  /** "José", for the greeting. */
  displayFirst: string;
  /** "jose", for addresses: lowercase a-z only (hyphens kept in last names). */
  first: string;
  last: string;
};

export type NameResult = { ok: true; parts: NameParts } | { ok: false; reason: string };

const PREFIXES = new Set(["dr", "mr", "mrs", "ms", "mx", "prof", "professor", "sir", "dame", "rev", "hon"]);
const SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v", "esq"]);
// Credentials people add after their name. Matched case-insensitively, without dots.
const CREDENTIALS = new Set([
  "phd", "md", "mba", "cfa", "cpa", "pmp", "jd", "ms", "msc", "ma", "mph", "mpa", "mpp", "edd", "dds", "rn", "pe",
  "shrm", "scp", "cp", "frm", "caia", "cfp", "lcsw", "msw", "bsc", "ba", "bs", "mfa", "dvm", "pharmd", "psyd", "llm",
]);

/** "José" -> "Jose": strips accents and other combining marks. */
export function stripAccents(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[øØ]/g, "o")
    .replace(/[łŁ]/g, "l")
    .replace(/[æÆ]/g, "ae")
    .replace(/[đĐ]/g, "d");
}

/** "mary-jane" -> "Mary-Jane", "o'neil" -> "O'Neil". Leaves "McDonald" alone if already mixed case. */
export function capitalize(word: string): string {
  if (!word) return word;
  if (word !== word.toLowerCase() && word !== word.toUpperCase()) return word;
  return word
    .toLowerCase()
    .replace(/(^|[-'\s])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

const toAddressPart = (s: string, keepHyphen: boolean) =>
  stripAccents(s)
    .toLowerCase()
    .replace(keepHyphen ? /[^a-z-]/g : /[^a-z]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Splits a display name into first and last name.
 * - Drops emojis, anything in parentheses or quotes (nicknames, pronouns, "(She/Her)"),
 *   prefixes (Dr., Prof.), suffixes (Jr., III) and credentials after a comma (", PhD, MBA").
 * - First name is the first word; last name is the last word, so "Mary Ann Smith" -> Mary / Smith.
 * - Fails (so the PM types it) for hidden names, initials-only last names and non-Latin scripts.
 */
export function splitName(raw: string, opts: { keepHyphen?: boolean } = {}): NameResult {
  const keepHyphen = opts.keepHyphen ?? true;
  let s = (raw ?? "").trim();
  if (!s) return { ok: false, reason: "No name" };
  if (/^linkedin member$/i.test(s)) return { ok: false, reason: "LinkedIn hides this person's name" };

  s = s
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/["“”][^"“”]*["“”]/g, " ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, " ")
    .replace(/\s+[|•·–—]\s+.*$/, " "); // "Jane Doe | Founder" -> "Jane Doe"

  // Credentials after the first comma: "Jane Doe, PhD, MBA"
  const [beforeComma, ...afterComma] = s.split(",");
  s = beforeComma;
  void afterComma;

  const words = s
    .split(/\s+/)
    .map((w) => w.replace(/^[.'’-]+|[.,'’]+$/g, ""))
    .filter(Boolean)
    .filter((w) => !/^(he|she|they)\/(him|her|them|they|his|hers)$/i.test(w));

  const plain = (w: string) => w.toLowerCase().replace(/\./g, "");
  while (words.length && PREFIXES.has(plain(words[0]))) words.shift();
  // A trailing credential counts only when it's written like one ("MBA", "PhD", "M.S."), so a
  // real surname like "Ma" or "Md" in normal capitalization is kept.
  const looksLikeCredential = (w: string) =>
    CREDENTIALS.has(plain(w)) && (w === w.toUpperCase() || w.includes(".") || /^[A-Z][a-z]*[A-Z]/.test(w));
  while (words.length > 2) {
    const w = words[words.length - 1];
    if (SUFFIXES.has(plain(w)) || looksLikeCredential(w)) words.pop();
    else break;
  }
  if (words.length === 2 && looksLikeCredential(words[1]) && words[1].length > 1) {
    // "Jane MBA": no real last name left.
    words.pop();
  }

  if (words.length === 0) return { ok: false, reason: "No name" };
  if (words.some((w) => /[^\p{Script=Latin}'’.\-]/u.test(w))) {
    return { ok: false, reason: "Name isn't in Latin letters. Type the address parts by hand" };
  }
  if (words.length < 2) return { ok: false, reason: "Only one name shown, so the last name is unknown" };

  const firstWord = words[0];
  const lastWord = words[words.length - 1];
  if (/^\p{L}\.?$/u.test(lastWord)) return { ok: false, reason: "LinkedIn shows only an initial for the last name" };

  const first = toAddressPart(firstWord, false);
  const last = toAddressPart(lastWord.replace(/[’']/g, ""), keepHyphen);
  if (!first || !last) return { ok: false, reason: "Couldn't read the name" };
  return { ok: true, parts: { displayFirst: capitalize(firstWord.replace(/\.$/, "")), first, last } };
}

/** Normalized "first last" for duplicate checks. */
export function nameKey(raw: string): string | null {
  const r = splitName(raw, { keepHyphen: false });
  return r.ok ? `${r.parts.first} ${r.parts.last}` : null;
}

/** "Shriya Patel (She/Her) 🚀" -> "Shriya Patel"; credentials after a comma are kept ("Jane Doe, PhD"). */
export function cleanDisplayName(raw: string): string {
  return (raw ?? "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, " ")
    .replace(/\s+[|•·–—]\s+.*$/, " ")
    .replace(/\s+/g, " ")
    .trim();
}
