// Email templates: {fields} are filled in, [text](url) becomes a link. No AI anywhere.

export const DATAGOOD_URL = "https://datagood.studentorg.berkeley.edu/";

export const DEFAULT_SUBJECT = "UC Berkeley x {company}: data science project for social good";

export const DEFAULT_BODY = `Hi {first_name}!

My name is {my_name}, and I am a {my_role} at [DataGood](${DATAGOOD_URL}), a data science consulting club at UC Berkeley. At DataGood, we work with established organizations on technical projects, with past clients including National Geographic, HP, and Synopsys, among others. Our team members have backgrounds from Google, Microsoft, Databricks, Jane Street, and OpenAI, so we bring strong technical depth to the work.

Unlike most campus consulting clubs, DataGood is committed to complete SWE, PM, and ML projects for our clients to promote social good, whether that means protecting baby seabirds with National Geographic or promoting educational equity with Teach For America. {company_line}

I have attached a deck for your reference, including summaries of previous client projects we have completed. Let me know if you're interested in having a quick 15-20 minute chat about the possibility of a {company} x DataGood collaboration!

Best,

{my_name}

{my_majors}

University of California, Berkeley

{my_phone} | {my_email} | [LinkedIn]({my_linkedin})`;

/** Fields a template can use, with what each means (shown on the template editor). */
export const FIELDS: { key: string; help: string }[] = [
  { key: "first_name", help: "Their first name, e.g. Shriya" },
  { key: "company", help: "Their company, e.g. Clay" },
  { key: "company_line", help: "A sentence about the company's mission if one is saved, otherwise a general one" },
  { key: "position", help: "Their position, e.g. Head of Growth" },
  { key: "my_name", help: "Your name from your profile" },
  { key: "my_role", help: "Your role, e.g. project manager" },
  { key: "my_majors", help: "Your majors, e.g. Data Science, Economics" },
  { key: "my_phone", help: "Your phone (left out if empty)" },
  { key: "my_email", help: "Your email" },
  { key: "my_linkedin", help: "Your LinkedIn URL" },
];

const REQUIRED = new Set(["first_name", "company", "my_name"]);

export function companyLine(company: string, mission: string): string {
  const m = mission.trim().replace(/[.\s]+$/, "");
  return m
    ? `I feel like DataGood would very much align with your mission of ${m}, and we would very much love to support ${company} in its growth.`
    : `We would very much love to explore how DataGood could support ${company} in its growth.`;
}

export type FillResult = { text: string; missing: string[]; unknown: string[] };

/**
 * Fills {fields}. Missing required values are reported (and left as {field} so they're easy
 * to spot) instead of producing "Hi ,". On a line split by " | " (the signature), empty
 * parts are dropped, so no phone number means no stray separator.
 */
export function fill(template: string, values: Record<string, string>): FillResult {
  const missing = new Set<string>();
  const unknown = new Set<string>();
  const known = new Set(FIELDS.map((f) => f.key));
  const lines = template.replace(/\r\n?/g, "\n").split("\n").map((line) => {
    const fillPart = (part: string) =>
      part.replace(/\{([a-z_]+)\}/g, (m, key: string) => {
        if (!known.has(key)) {
          unknown.add(key);
          return m;
        }
        const v = (values[key] ?? "").trim();
        if (!v && REQUIRED.has(key)) {
          missing.add(key);
          return m;
        }
        return v;
      });
    if (!line.includes(" | ")) return fillPart(line);
    return line
      .split(" | ")
      .map(fillPart)
      .filter((p) => p.trim() && !/\[[^\]]*\]\(\s*\)/.test(p))
      .join(" | ");
  });
  // A link whose URL came out empty, anywhere: keep just its text.
  const text = lines.join("\n").replace(/\[([^\]]*)\]\(\s*\)/g, "$1");
  return { text, missing: [...missing], unknown: [...unknown] };
}

const LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * The email as Gmail would write it if you typed it: one <div> per line, <div><br></div>
 * for a blank line, Arial at normal size (set explicitly so Outlook doesn't show Times), and
 * real links.
 */
export function toHtml(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\s+$/, "").split("\n");
  const html = lines
    .map((l) => {
      if (!l.trim()) return "<div><br></div>";
      let out = "";
      let last = 0;
      for (const m of l.matchAll(LINK_RE)) {
        out += esc(l.slice(last, m.index));
        out += `<a href="${esc(m[2])}">${esc(m[1])}</a>`;
        last = (m.index ?? 0) + m[0].length;
      }
      out += esc(l.slice(last));
      return `<div>${out.replace(/\s+$/, "")}</div>`;
    })
    .join("");
  return `<div dir="ltr" style="font-family:Arial,Helvetica,sans-serif;font-size:small;color:#222222">${html}</div>`;
}

/** Plain text for the text/plain part and for "Open in Gmail": [DataGood](url) -> DataGood (url). */
export function toPlain(text: string): string {
  return text.replace(LINK_RE, (_m, label: string, url: string) => (label === url ? url : `${label} (${url.replace(/^mailto:/, "")})`));
}

/** Text with [links] shown as just their labels, for compact previews. */
export function toPreview(text: string): string {
  return text.replace(LINK_RE, "$1");
}
