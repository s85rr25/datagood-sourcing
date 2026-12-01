import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, route } from "@/lib/http.ts";
import { serviceAccountEmail, sheetInfo } from "@/lib/sheet.ts";
import { getSettings, refreshLeads, saveSettings } from "@/lib/store.ts";

export const runtime = "nodejs";

export const GET = route(async (req) => {
  await currentUser(req, { role: ["admin"] });
  const sheet = await sheetInfo().catch((e: Error) => ({ error: e.message }));
  const settings = sheet && !("error" in sheet) ? await getSettings() : null;
  return json({ serviceAccount: serviceAccountEmail(), sheet, settings });
});

const Put = z.object({
  weeklyGoal: z.number().int().min(1).max(2000).optional(),
  projectGoal: z.number().int().min(1).max(100).optional(),
  subject: z.string().min(1).max(300).optional(),
  body: z.string().min(20).max(10000).optional(),
});

export const PUT = route(async (req) => {
  await currentUser(req, { role: ["admin"] });
  const change = Put.parse(await body(req));
  await saveSettings(change);
  const updated = change.subject || change.body ? await refreshLeads(() => true) : 0;
  return json({ ok: true, updated });
});
