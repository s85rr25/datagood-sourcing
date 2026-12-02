// Demo build only: the dashboard's API, run in the browser. Each call goes to the real route
// handler (copied to app/_api by scripts/build-demo.sh), which reads and writes the sample
// sheet in localStorage instead of Google Sheets.
import * as adminMembers from "../app/_api/admin/members/route.ts";
import * as adminSettings from "../app/_api/admin/settings/route.ts";
import * as adminSheet from "../app/_api/admin/sheet/route.ts";
import * as companies from "../app/_api/companies/route.ts";
import * as gmailReport from "../app/_api/gmail/report/route.ts";
import * as leadReset from "../app/_api/leads/[id]/reset/route.ts";
import * as leadOne from "../app/_api/leads/[id]/route.ts";
import * as queue from "../app/_api/leads/queue/route.ts";
import * as leads from "../app/_api/leads/route.ts";
import * as meKey from "../app/_api/me/key/route.ts";
import * as me from "../app/_api/me/route.ts";
import * as parse from "../app/_api/parse/route.ts";
import * as team from "../app/_api/team/route.ts";
import { DEMO_EMAIL } from "@/lib/demo.ts";
import { listLeads } from "@/lib/store.ts";
import { ensureSeeded } from "./seed.ts";

type Handler = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
type Mod = Partial<Record<string, Handler>>;

const ROUTES: [RegExp, Mod][] = [
  [/^\/api\/leads\/queue$/, queue as Mod],
  [/^\/api\/leads\/([^/]+)\/reset$/, leadReset as Mod],
  [/^\/api\/leads\/([^/]+)$/, leadOne as Mod],
  [/^\/api\/leads$/, leads as Mod],
  [/^\/api\/me\/key$/, meKey as Mod],
  [/^\/api\/me$/, me as Mod],
  [/^\/api\/team$/, team as Mod],
  [/^\/api\/companies$/, companies as Mod],
  [/^\/api\/admin\/settings$/, adminSettings as Mod],
  [/^\/api\/admin\/members$/, adminMembers as Mod],
  [/^\/api\/admin\/sheet$/, adminSheet as Mod],
  [/^\/api\/parse$/, parse as Mod],
];

const notHere = (status = 404) => Response.json({ error: "That isn't part of the demo." }, { status });

export async function demoFetch(path: string, init: RequestInit): Promise<Response> {
  await ensureSeeded();
  const url = new URL(path, "https://demo.datagood.local");
  for (const [re, mod] of ROUTES) {
    const m = re.exec(url.pathname);
    if (!m) continue;
    const handler = mod[(init.method ?? "GET").toUpperCase()];
    if (!handler) return notHere(405);
    const res = await handler(new Request(url, init), { params: Promise.resolve({ id: decodeURIComponent(m[1] ?? "") }) });
    if (url.pathname === "/api/leads/queue" && res.ok) await draftInGmail();
    return res;
  }
  return notHere();
}

/** Stands in for the PM's Gmail script, which turns queued emails into Gmail drafts every few minutes. */
async function draftInGmail() {
  const queued = (await listLeads()).filter((l) => l.status === "Queued" && l.sourced_by === DEMO_EMAIL);
  if (!queued.length) return;
  await gmailReport.POST(
    new Request("https://demo.datagood.local/api/gmail/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ created: queued.map((l) => ({ id: l.id, draftId: `demo-${l.id}` })) }),
    }),
  );
}
