import { json, preflight, route } from "@/lib/http.ts";
import { activeSheetId } from "@/lib/sheet.ts";

export const runtime = "nodejs";
export const OPTIONS = preflight;

// GET -> public, so the extension and the Gmail script can check the server address.
export const GET = route(async () => {
  const sheet = await activeSheetId().then(Boolean).catch(() => false);
  return json({ ok: true, app: "datagood-sourcing", sheetConnected: sheet });
});
