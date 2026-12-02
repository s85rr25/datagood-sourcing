// Demo build only: fills the in-browser sample sheet the first time the demo opens.
// Every person and organization here is made up. Dates are relative to today so the
// dashboard always shows a busy current week.
import { DEMO_EMAIL } from "@/lib/demo.ts";
import { weekStart } from "@/lib/week.ts";
import { activeSheetId, connectSheet } from "@/lib/localSheet.ts";
import { TABS } from "@/lib/sheet.ts";
import { addLead, listMembers, saveCompany, saveSettings, updateLead, upsertMember, type Lead } from "@/lib/store.ts";

const D = "demo.datagood.org";
const TEAM = [
  { email: DEMO_EMAIL, name: "Sherry", role: "admin", title: "project manager", majors: "Data Science & Economics" },
  { email: `adrian@${D}`, name: "Adrian", role: "admin", title: "project manager", majors: "Computer Science" },
  { email: `paco@${D}`, name: "Paco", role: "pm", title: "project manager", majors: "Data Science" },
  { email: `sophia@${D}`, name: "Sophia", role: "pm", title: "project manager", majors: "Statistics & Public Policy" },
  { email: `madhav@${D}`, name: "Madhav", role: "pm", title: "project manager", majors: "EECS" },
  { email: `julina@${D}`, name: "Julina", role: "pm", title: "project manager", majors: "Data Science & Cognitive Science" },
  { email: `lochan@${D}`, name: "Lochan", role: "pm", title: "project manager", majors: "Computer Science & Business" },
];

const COMPANIES = [
  { name: "Bay Area Food Rescue Network", domain: "bayfoodrescue.org", format: "first.last", mission: "recovering surplus food for families across the Bay Area" },
  { name: "Open Shelter Alliance", domain: "openshelteralliance.org", format: "flast", mission: "helping people move from shelters into stable housing" },
  { name: "Riverbend Health Clinics", domain: "riverbendhealth.org", format: "first.last", mission: "bringing primary care to rural communities" },
  { name: "GreenRoots Collective", domain: "greenrootscollective.org", format: "first", mission: "planting urban forests in neighborhoods with little shade" },
  { name: "Lumen Learning Labs", domain: "lumenlearninglabs.org", format: "firstlast", mission: "free after-school STEM programs for middle schoolers" },
  { name: "Coastal Watershed Trust", domain: "coastalwatershed.org", format: "f.last", mission: "protecting California's creeks and coastline" },
  { name: "Northstar Refugee Services", domain: "northstarrefugee.org", format: "first.last", mission: "resettling refugee families and helping them find work" },
  { name: "BrightPath Youth Mentoring", domain: "brightpathmentors.org", format: "flast", mission: "pairing first-generation students with mentors" },
  { name: "Tidewater Climate Fund", domain: "tidewaterclimate.org", format: "first.last", mission: "funding community-led climate resilience projects" },
  { name: "Mosaic Arts Foundation", domain: "mosaicarts.org", format: "first", mission: "arts education in under-resourced public schools" },
  { name: "Clearwater Energy Co-op", domain: "clearwatercoop.com", format: "firstl", mission: "community solar for low-income households" },
  { name: "Harborlight Literacy Project", domain: "", format: "", mission: "adult literacy classes in public libraries" },
];

const POSITIONS = [
  "Executive Director", "Director of Programs", "Head of Data & Impact", "Chief Technology Officer", "Operations Manager",
  "Director of Partnerships", "Program Manager", "VP of Strategy", "Development Director", "Impact Analyst",
];
const FIRST = [
  "Maya", "Daniel", "Priya", "Marcus", "Elena", "Jordan", "Aisha", "Kevin", "Sofia", "Tomás", "Grace", "Hannah", "Omar", "Lauren",
  "Ravi", "Natalie", "Ethan", "Camila", "Isaac", "Mei", "Andre", "Fatima", "Lucas", "Nora", "Samuel", "Yuki", "Gabriel", "Rachel",
  "Theo", "Leila", "Victor", "Chloe", "Arjun", "Emma", "Diego", "Zoe", "Malik", "Ingrid", "Jonah", "Amara",
];
const LAST = [
  "Okafor", "Reyes", "Nakamura", "Bennett", "Castillo", "Hughes", "Rahman", "Lindqvist", "Moreau", "Patel", "Whitaker", "Alvarez",
  "Brennan", "Chowdhury", "Delgado", "Fischer", "Gallagher", "Haddad", "Iverson", "Jimenez", "Kowalski", "Larsen", "Mensah", "Novak",
  "Ortega", "Pham", "Quinn", "Rosales", "Sato", "Thornton", "Underwood", "Valdez", "Wexler", "Yilmaz", "Zamora", "Abernathy",
  "Brooks", "Carver", "Dubois", "Ellison",
];
const CITIES = ["San Francisco, CA", "Oakland, CA", "San Jose, CA", "Sacramento, CA", "Los Angeles, CA", "Seattle, WA", "Portland, OR", "New York, NY", "Chicago, IL", "Remote"];

// [team member index, days ago, status]. Sherry (0) has a mix, including new ones still to queue.
const PLAN: [number, number, string][] = [
  [0, 0, "Added"], [0, 0, "Added"], [0, 0, "Added"], [0, 1, "Added"], [0, 1, "Drafted"], [0, 1, "Drafted"], [0, 2, "Sent"],
  [0, 2, "Sent"], [0, 2, "Sent"], [0, 5, "Replied"], [0, 6, "Meeting"], [0, 8, "No reply"], [0, 9, "Bounced"], [0, 12, "Not interested"],
  [1, 0, "Drafted"], [1, 0, "Sent"], [1, 1, "Sent"], [1, 1, "Sent"], [1, 2, "Replied"], [1, 7, "Proposal"], [1, 14, "Signed"],
  [2, 0, "Added"], [2, 1, "Sent"], [2, 1, "Sent"], [2, 2, "Sent"], [2, 6, "No reply"], [2, 9, "Replied"],
  [3, 0, "Drafted"], [3, 1, "Sent"], [3, 1, "Sent"], [3, 2, "Sent"], [3, 2, "Replied"], [3, 8, "Meeting"],
  [4, 0, "Sent"], [4, 1, "Sent"], [4, 2, "Drafted"], [4, 7, "Sent"], [4, 10, "No reply"],
  [5, 0, "Added"], [5, 1, "Sent"], [5, 1, "Sent"], [5, 2, "Sent"], [5, 4, "Replied"], [5, 11, "Not interested"],
  [6, 0, "Sent"], [6, 1, "Sent"], [6, 2, "Drafted"], [6, 6, "Sent"], [6, 13, "Meeting"],
];

// Extra emails already sent earlier this week, per team member, so the week looks real.
const SENT_THIS_WEEK = [22, 31, 18, 26, 14, 20, 17];

let seeding: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (seeding) return seeding;
  if (activeSheetId()) return Promise.resolve();
  seeding = seed().finally(() => (seeding = null));
  return seeding;
}

async function seed() {
  connectSheet(Object.keys(TABS));
  await saveSettings({ weeklyGoal: 100, projectGoal: 4 });
  const now = Date.now();
  for (const [i, m] of TEAM.entries()) {
    await upsertMember(m.email, {
      ...m,
      phone: `(510) 555-01${String(10 + i)}`,
      linkedin: `https://www.linkedin.com/in/datagood-demo-${m.name.toLowerCase()}`,
      deck_file_id: "demo-deck",
      deck_name: "DataGood client deck.pdf",
      deck_updated_at: new Date(now - 6 * 86400_000).toISOString(),
      key_hash: "demo",
      script_seen_at: new Date(now - 20 * 60_000).toISOString(),
    });
  }
  for (const c of COMPANIES) await saveCompany(c, TEAM[(c.name.length % 6) + 1].email);
  const members = await listMembers(true);
  const day = 86400_000;
  const weekBegan = Date.parse(`${weekStart()}T09:00:00Z`) + 3600_000;
  const span = Math.max(now - 3 * 3600_000 - weekBegan, 3600_000);
  const extra: [number, number, string][] = SENT_THIS_WEEK.flatMap((count, who) =>
    Array.from({ length: count }, (_, k): [number, number, string] => [who, -(((k * 0.618 + who * 0.1) % 1) * span), k % 9 === 4 ? "Replied" : "Sent"]),
  );
  for (const [n, [who, daysAgo, planned]] of [...PLAN, ...extra].entries()) {
    const member = members.find((m) => m.email === TEAM[who].email)!;
    const company = COMPANIES[(n * 5 + who) % COMPANIES.length];
    // Nobody could have emailed a company with no email format yet.
    const status = company.domain ? planned : "Added";
    const lead = await addLead(
      {
        name: `${FIRST[n % FIRST.length]} ${LAST[(n * 7 + Math.floor(n / FIRST.length)) % LAST.length]}`,
        position: POSITIONS[(n * 3) % POSITIONS.length],
        company: company.name,
        location: CITIES[n % CITIES.length],
      },
      member,
    );
    // Negative "days ago" is an exact offset in ms after the start of this week.
    const added = daysAgo < 0 ? weekBegan - daysAgo : now - daysAgo * day - ((n * 37) % 300) * 60_000;
    const at = (h: number) => new Date(Math.max(added, Math.min(added + h * 3600_000, now - 60_000))).toISOString();
    const set: Partial<Lead> = { added_at: new Date(added).toISOString(), status };
    if (status !== "Added") Object.assign(set, { drafted_at: at(1), draft_id: `demo-${lead.id}` });
    if (!["Added", "Drafted"].includes(status)) set.sent_at = at(3);
    if (["Replied", "Meeting", "Proposal", "Signed", "Not interested"].includes(status)) set.replied_at = at(30);
    if (status === "Bounced") set.bounced_at = at(4);
    if (status === "Meeting") set.notes = "Call booked for next Tuesday, 2 PM.";
    await updateLead(lead.id, set);
  }
}
