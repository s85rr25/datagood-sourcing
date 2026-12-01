import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEmail, cleanDomain, emailProblems, FORMATS, localPart, validPattern } from "./emailFormat.ts";
import { cleanDisplayName, nameKey, splitName } from "./names.ts";
import { companyKey, fromHeadline, firstExperience, parseProfile } from "./parse.ts";
import { companyLine, DEFAULT_BODY, DEFAULT_SUBJECT, fill, toHtml, toPlain } from "./template.ts";
import { weekStart } from "./week.ts";

const parts = (name: string) => {
  const r = splitName(name);
  assert.ok(r.ok, `${name}: ${!r.ok ? r.reason : ""}`);
  return r.parts;
};

test("splitName handles common LinkedIn names", () => {
  assert.deepEqual(parts("Jane Doe"), { displayFirst: "Jane", first: "jane", last: "doe" });
  assert.deepEqual(parts("Dr. José García-López, PhD"), { displayFirst: "José", first: "jose", last: "garcia-lopez" });
  assert.deepEqual(parts('Robert "Bobby" Smith Jr.'), { displayFirst: "Robert", first: "robert", last: "smith" });
  assert.deepEqual(parts("Mary Ann O'Neil"), { displayFirst: "Mary", first: "mary", last: "oneil" });
  assert.deepEqual(parts("Shriya Patel (She/Her)"), { displayFirst: "Shriya", first: "shriya", last: "patel" });
  assert.deepEqual(parts("JANE DOE MBA"), { displayFirst: "Jane", first: "jane", last: "doe" });
  assert.deepEqual(parts("Wei Ma"), { displayFirst: "Wei", first: "wei", last: "ma" });
  assert.deepEqual(parts("Jane Doe 🚀"), { displayFirst: "Jane", first: "jane", last: "doe" });
  assert.deepEqual(parts("Jane Doe | Founder"), { displayFirst: "Jane", first: "jane", last: "doe" });
  assert.deepEqual(parts("Søren Åberg"), { displayFirst: "Søren", first: "soren", last: "aberg" });
});

test("splitName refuses names it can't turn into an address", () => {
  for (const n of ["LinkedIn Member", "Jane D.", "Jane", "王伟", ""]) assert.equal(splitName(n).ok, false, n);
});

test("display names lose pronouns and emojis", () => {
  assert.equal(cleanDisplayName("Shriya Patel (She/Her) 🚀"), "Shriya Patel");
  assert.equal(cleanDisplayName("Jane Doe | Founder"), "Jane Doe");
  assert.equal(cleanDisplayName("Jane Doe, PhD"), "Jane Doe, PhD");
});

test("hyphen can be dropped", () => {
  const r = splitName("Ana Ruiz-Diaz", { keepHyphen: false });
  assert.ok(r.ok && r.parts.last === "ruizdiaz");
  assert.equal(nameKey("Dr. Jane Doe, PhD"), "jane doe");
});

test("every format produces the expected address", () => {
  const p = { first: "jane", last: "doe" };
  const expected: Record<string, string> = {
    "first.last": "jane.doe", flast: "jdoe", first: "jane", firstlast: "janedoe", firstl: "janed",
    "f.last": "j.doe", first_last: "jane_doe", "first-last": "jane-doe", "last.first": "doe.jane",
    lastfirst: "doejane", lastf: "doej", last: "doe", fl: "jd", "first.l": "jane.d",
  };
  for (const f of FORMATS) assert.equal(localPart(p, f.id), expected[f.id], f.id);
  assert.equal(localPart({ first: "ana", last: "ruiz-diaz" }, "flast"), "aruiz-diaz");
  assert.equal(localPart({ first: "ana", last: "ruiz-diaz" }, "{last}{l}"), "ruiz-diazr");
  assert.equal(buildEmail(p, "first.last", "https://www.Clay.com/about"), "jane.doe@clay.com");
});

test("custom patterns are checked", () => {
  assert.ok(validPattern("{first}.{l}"));
  assert.ok(!validPattern("{first}..{last}"));
  assert.ok(!validPattern("{name}"));
  assert.ok(!validPattern("hello"));
  assert.ok(!validPattern(".{first}"));
});

test("domains and addresses are validated", () => {
  assert.equal(cleanDomain("clay.com"), "clay.com");
  assert.equal(cleanDomain("jane@nationalgeographic.org"), "nationalgeographic.org");
  assert.equal(cleanDomain("not a domain"), null);
  assert.deepEqual(emailProblems("jane.doe@clay.com"), []);
  assert.ok(emailProblems("Jane.Doe@clay.com").length > 0);
  assert.ok(emailProblems("jane..doe@clay.com").length > 0);
  assert.ok(emailProblems("jane@clay").length > 0);
  assert.ok(emailProblems("").length > 0);
});

test("first Experience entry, single and grouped roles", () => {
  assert.deepEqual(
    firstExperience(["Head of Growth", "Head of Growth", "Clay · Full-time", "Clay · Full-time", "Jan 2024 - Present · 2 yrs", "New York, NY"]),
    { position: "Head of Growth", company: "Clay" },
  );
  assert.deepEqual(
    firstExperience(["National Geographic Society", "Full-time · 5 yrs 2 mos", "Director of Data Science", "Mar 2023 - Present · 2 yrs", "Data Scientist"]),
    { position: "Director of Data Science", company: "National Geographic Society" },
  );
  assert.deepEqual(firstExperience(["Founder", "Bright Futures", "2021 - Present"]), { position: "Founder", company: "Bright Futures" });
});

test("headline fallback", () => {
  assert.deepEqual(fromHeadline("Head of Growth at Clay | ex-Google"), { position: "Head of Growth", company: "Clay" });
  assert.deepEqual(fromHeadline("Founder @ Bright Futures"), { position: "Founder", company: "Bright Futures" });
  assert.deepEqual(fromHeadline("Data person"), { position: "Data person", company: "" });
});

test("parseProfile prefers Experience and finds a listed email", () => {
  const p = parseProfile({
    url: "https://www.linkedin.com/in/Shriya-P/?trk=abc",
    name: "Shriya Patel",
    headline: "Building things at Clay",
    text: "Shriya Patel\nAbout\nReach me at shriya@clay.com\nExperience\nGTM Engineer\nClay · Full-time\nJan 2024 - Present\nEducation\nUC Berkeley",
  });
  assert.equal(p.position, "GTM Engineer");
  assert.equal(p.company, "Clay");
  assert.equal(p.emailOnProfile, "shriya@clay.com");
  assert.equal(p.linkedinUrl, "https://www.linkedin.com/in/shriya-p/");
  assert.equal(p.source, "experience");
});

test("company keys match loosely", () => {
  assert.equal(companyKey("Clay, Inc."), companyKey("clay"));
  assert.equal(companyKey("Procter & Gamble Co."), "procter and gamble");
});

const me = {
  my_name: "Sherry",
  my_role: "project manager",
  my_majors: "Data Science, Economics",
  my_phone: "",
  my_email: "sherry@berkeley.edu",
  my_linkedin: "https://www.linkedin.com/in/sherry/",
};

test("default template fills in and drops an empty phone", () => {
  const r = fill(DEFAULT_BODY, { ...me, first_name: "Shriya", company: "Clay", company_line: companyLine("Clay", "") });
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.unknown, []);
  assert.ok(r.text.startsWith("Hi Shriya!"));
  assert.ok(r.text.includes("possibility of a Clay x DataGood collaboration"));
  assert.ok(r.text.includes("explore how DataGood could support Clay"));
  assert.ok(r.text.endsWith("sherry@berkeley.edu | [LinkedIn](https://www.linkedin.com/in/sherry/)"));
  assert.equal(fill(DEFAULT_SUBJECT, { company: "Clay" }).text, "UC Berkeley x Clay: data science project for social good");
});

test("missing names are caught, not sent as 'Hi ,'", () => {
  const r = fill(DEFAULT_BODY, { ...me, first_name: "", company: "Clay", company_line: "" });
  assert.deepEqual(r.missing, ["first_name"]);
  assert.ok(r.text.startsWith("Hi {first_name}!"));
  assert.deepEqual(fill("Hi {nickname}", {}).unknown, ["nickname"]);
});

test("company line with a mission", () => {
  assert.equal(
    companyLine("Clay", "pushing companies to grow to their full potential."),
    "I feel like DataGood would very much align with your mission of pushing companies to grow to their full potential, and we would very much love to support Clay in its growth.",
  );
});

test("html and plain text", () => {
  const html = toHtml("Hi Jane!\n\nAt [DataGood](https://datagood.studentorg.berkeley.edu/) we <3 data");
  assert.ok(html.includes('<a href="https://datagood.studentorg.berkeley.edu/">DataGood</a>'));
  assert.ok(html.includes("<div><br></div>"));
  assert.ok(html.includes("we &lt;3 data"));
  assert.equal(toPlain("See [DataGood](https://x.org/)"), "See DataGood (https://x.org/)");
});

test("weeks start on Monday, Pacific time", () => {
  assert.equal(weekStart(new Date("2026-12-01T12:00:00Z")), "2026-11-30"); // Tuesday
  assert.equal(weekStart(new Date("2026-12-07T07:30:00Z")), "2026-11-30"); // Sunday 11:30pm Pacific
  assert.equal(weekStart(new Date("2026-12-07T08:30:00Z")), "2026-12-07"); // Monday 12:30am Pacific
});
