// The club Google Sheet is the database. A Google service account reads and writes it; an
// admin shares the sheet with the service account's email and connects it on the Admin page.
//
// Which sheet is connected is remembered on the sheet's own Drive file (a private app
// property), so switching sheets needs no redeploy and no other database. SHEET_ID in the
// environment is used only if no sheet has been connected yet.
import { GoogleAuth } from "google-auth-library";
import { DEMO } from "./demo.ts";
import * as local from "./localSheet.ts";

/**
 * Local mode, for trying the tool on a laptop with no Google setup: no service account in the
 * environment and not in production. Data goes to web/data/sheet.json instead of a Google Sheet.
 */
export const LOCAL = DEMO || (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_SERVICE_ACCOUNT_FILE && process.env.NODE_ENV !== "production");

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/drive"];
const ACTIVE_PROP = "datagoodSourcingActive";

/** Each tab the tool uses, with its columns in order. Admins can add columns of their own at the end. */
export const TABS = {
  Leads: [
    "id", "name", "first_name", "position", "company", "company_key", "location", "linkedin_url", "email", "email_source",
    "status", "sourced_by", "sourced_by_name", "added_at", "subject", "body", "edited", "queued_at", "drafted_at",
    "draft_id", "thread_id", "sent_at", "replied_at", "bounced_at", "error", "notes",
  ],
  Companies: [
    "key", "name", "domain", "format", "format_status", "mission", "set_by", "updated_at", "bounces", "notes",
  ],
  Members: [
    "email", "name", "role", "title", "majors", "phone", "linkedin", "deck_file_id", "deck_name", "deck_updated_at",
    "subject", "body", "key_hash", "script_seen_at", "added_at",
  ],
  Settings: ["key", "value"],
} as const;
export type TabName = keyof typeof TABS;
export type Row<T extends TabName> = { [K in (typeof TABS)[T][number]]: string } & { _row: number };

let authClient: GoogleAuth | null = null;
function auth(): GoogleAuth {
  if (authClient) return authClient;
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const file = process.env.GOOGLE_SERVICE_ACCOUNT_FILE;
  if (!json && !file) throw new SetupError("The server has no Google service account. Set GOOGLE_SERVICE_ACCOUNT_JSON.");
  authClient = json
    ? new GoogleAuth({ credentials: JSON.parse(json), scopes: SCOPES })
    : new GoogleAuth({ keyFile: file, scopes: SCOPES });
  return authClient;
}

/** Problems an admin has to fix in setup, shown as-is. */
export class SetupError extends Error {}

export function serviceAccountEmail(): string | null {
  try {
    const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
    if (json) return (JSON.parse(json) as { client_email?: string }).client_email ?? null;
  } catch {
    return null;
  }
  return null;
}

async function google<T>(url: string, opts: { method?: "GET" | "POST" | "PUT" | "PATCH"; data?: unknown } = {}): Promise<T> {
  const client = await auth().getClient();
  try {
    const res = await client.request<T>({ url, method: opts.method ?? "GET", data: opts.data });
    return res.data;
  } catch (e) {
    const err = e as { response?: { status?: number; data?: { error?: { message?: string } } }; message?: string };
    const status = err.response?.status;
    const msg = err.response?.data?.error?.message ?? err.message ?? "Google API error";
    if (status === 403 || status === 404) {
      throw new SetupError(`Google says: ${msg}. Check the sheet is shared with ${serviceAccountEmail() ?? "the service account"} as Editor.`);
    }
    throw new Error(`Google API error${status ? ` ${status}` : ""}: ${msg}`);
  }
}

// ---------- Which sheet ----------

let active: { id: string | null; at: number } | null = null;

/** The connected sheet's id, or null if none. Cached for a minute per server instance. */
export async function activeSheetId(): Promise<string | null> {
  if (LOCAL) return local.activeSheetId();
  if (active && Date.now() - active.at < 60_000) return active.id;
  let id: string | null = null;
  try {
    const q = `mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and appProperties has { key='${ACTIVE_PROP}' and value='true' }`;
    const res = await google<{ files?: { id: string }[] }>(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=5&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    );
    id = res.files?.[0]?.id ?? null;
  } catch (e) {
    if (e instanceof SetupError && !process.env.SHEET_ID) throw e;
  }
  id = id ?? process.env.SHEET_ID ?? null;
  active = { id, at: Date.now() };
  return id;
}

export async function requireSheet(): Promise<string> {
  const id = await activeSheetId();
  if (!id) throw new SetupError("No club spreadsheet is connected yet. An admin connects one on the Admin page.");
  return id;
}

/** "https://docs.google.com/spreadsheets/d/<id>/edit#gid=0" -> "<id>" */
export function sheetIdFromLink(link: string): string | null {
  const m = /\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/.exec(link) ?? /^([a-zA-Z0-9_-]{30,})$/.exec(link.trim());
  return m ? m[1] : null;
}

/** Checks access, creates any missing tabs, and makes this the connected sheet. */
export async function connectSheet(link: string): Promise<{ id: string; title: string }> {
  if (LOCAL) return local.connectSheet(Object.keys(TABS));
  const id = sheetIdFromLink(link);
  if (!id) throw new SetupError("That doesn't look like a Google Sheets link.");
  const meta = await sheetMeta(id);
  await ensureTabs(id, meta);
  const previous = await activeSheetId().catch(() => null);
  await google(`https://www.googleapis.com/drive/v3/files/${id}?supportsAllDrives=true`, {
    method: "PATCH",
    data: { appProperties: { [ACTIVE_PROP]: "true" } },
  });
  if (previous && previous !== id) {
    await google(`https://www.googleapis.com/drive/v3/files/${previous}?supportsAllDrives=true`, {
      method: "PATCH",
      data: { appProperties: { [ACTIVE_PROP]: "false" } },
    }).catch(() => undefined);
  }
  active = { id, at: Date.now() };
  return { id, title: meta.title };
}

type Meta = { title: string; tabs: Map<string, number> };
async function sheetMeta(id: string): Promise<Meta> {
  const res = await google<{ properties: { title: string }; sheets: { properties: { title: string; sheetId: number } }[] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=properties(title),sheets(properties(title,sheetId))`,
  );
  return { title: res.properties.title, tabs: new Map(res.sheets.map((s) => [s.properties.title, s.properties.sheetId])) };
}

async function ensureTabs(id: string, meta: Meta): Promise<void> {
  const missing = (Object.keys(TABS) as TabName[]).filter((t) => !meta.tabs.has(t));
  if (missing.length) {
    await google(`https://sheets.googleapis.com/v4/spreadsheets/${id}:batchUpdate`, {
      method: "POST",
      data: {
        requests: missing.map((title) => ({
          addSheet: { properties: { title, gridProperties: { frozenRowCount: 1, columnCount: Math.max(26, TABS[title].length) } } },
        })),
      },
    });
  }
  // Make sure every tab's header row has every column the tool needs.
  for (const tab of Object.keys(TABS) as TabName[]) {
    const header = await readHeader(id, tab);
    const need = TABS[tab].filter((c) => !header.includes(c));
    if (need.length) await writeRange(id, `${q(tab)}!${col(header.length)}1`, [need]);
  }
}

// ---------- Reading and writing rows ----------

const q = (tab: string) => `'${tab.replace(/'/g, "''")}'`;

/** 0 -> A, 25 -> Z, 26 -> AA */
function col(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

async function readHeader(id: string, tab: string): Promise<string[]> {
  const res = await google<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(`${q(tab)}!1:1`)}`,
  );
  return (res.values?.[0] ?? []).map((h) => String(h).trim());
}

async function writeRange(id: string, range: string, values: string[][]): Promise<void> {
  // RAW: nothing typed by a user is ever read as a formula or reformatted as a date.
  await google(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
    method: "PUT",
    data: { range, majorDimension: "ROWS", values },
  });
}

/** Every row of a tab as objects keyed by the header row. _row is the sheet row number. */
export async function readTable<T extends TabName>(tab: T): Promise<Row<T>[]> {
  if (LOCAL) return toRows(tab, local.values(tab));
  const id = await requireSheet();
  const res = await google<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(q(tab))}?valueRenderOption=FORMATTED_VALUE`,
  );
  return toRows(tab, res.values ?? []);
}

function toRows<T extends TabName>(tab: T, values: string[][]): Row<T>[] {
  const [header = [], ...rows] = values;
  const keys = header.map((h) => String(h).trim());
  return rows
    .map((r, i) => {
      const obj: Record<string, string | number> = { _row: i + 2 };
      for (const k of TABS[tab]) obj[k] = "";
      keys.forEach((k, j) => {
        if (k) obj[k] = String(r[j] ?? "");
      });
      return obj as Row<T>;
    })
    .filter((r) => TABS[tab].some((k) => (r as Record<string, unknown>)[k] !== ""));
}

const MAX_CELL = 49_000; // Sheets' limit is 50,000 characters per cell

function toValues(header: string[], obj: Record<string, unknown>, old: string[] = []): string[] {
  return header.map((k, j) => {
    if (!k || !(k in obj) || k === "_row") return old[j] ?? "";
    const v = obj[k];
    return v === undefined || v === null ? (old[j] ?? "") : String(v).slice(0, MAX_CELL);
  });
}

export async function appendRows<T extends TabName>(tab: T, rows: Partial<Row<T>>[]): Promise<void> {
  if (!rows.length) return;
  if (LOCAL) {
    const header = local.values(tab)[0] ?? [];
    local.append(tab, rows.map((r) => toValues(header, r as Record<string, unknown>)));
    return;
  }
  const id = await requireSheet();
  const header = await readHeader(id, tab);
  const values = rows.map((r) => toValues(header, r as Record<string, unknown>));
  await google(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(`${q(tab)}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method: "POST", data: { majorDimension: "ROWS", values } },
  );
}

/**
 * Updates rows found by a key column (never by remembered row numbers, since people can sort
 * or delete rows in the sheet). Only the fields given are changed; other columns are kept.
 */
export async function updateRows<T extends TabName>(
  tab: T,
  keyColumn: (typeof TABS)[T][number],
  changes: { key: string; set: Partial<Row<T>> }[],
): Promise<number> {
  if (!changes.length) return 0;
  const id = LOCAL ? "local" : await requireSheet();
  const res = LOCAL
    ? { values: local.values(tab) }
    : await google<{ values?: string[][] }>(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(q(tab))}`);
  const [header = [], ...rows] = res.values ?? [];
  const keys = header.map((h) => String(h).trim());
  const keyIdx = keys.indexOf(keyColumn);
  if (keyIdx < 0) throw new SetupError(`The ${tab} tab has no "${keyColumn}" column.`);
  const data: { range: string; values: string[][] }[] = [];
  for (const c of changes) {
    const i = rows.findIndex((r) => String(r[keyIdx] ?? "") === c.key);
    if (i < 0) continue;
    const merged = toValues(keys, c.set as Record<string, unknown>, rows[i].map(String));
    rows[i] = merged;
    data.push({ range: `${q(tab)}!A${i + 2}:${col(keys.length - 1)}${i + 2}`, values: [merged] });
  }
  if (data.length && LOCAL) {
    local.replace(tab, [header, ...rows]);
  } else if (data.length) {
    await google(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchUpdate`, {
      method: "POST",
      data: { valueInputOption: "RAW", data },
    });
  }
  return data.length;
}

/** Deletes the row whose key column matches. */
export async function deleteRow<T extends TabName>(tab: T, keyColumn: (typeof TABS)[T][number], key: string): Promise<boolean> {
  if (LOCAL) return local.remove(tab, keyColumn, key);
  const id = await requireSheet();
  const meta = await sheetMeta(id);
  const sheetId = meta.tabs.get(tab);
  if (sheetId === undefined) return false;
  const res = await google<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(q(tab))}`,
  );
  const [header = [], ...rows] = res.values ?? [];
  const keyIdx = header.map((h) => String(h).trim()).indexOf(keyColumn);
  const i = rows.findIndex((r) => String(r[keyIdx] ?? "") === key);
  if (keyIdx < 0 || i < 0) return false;
  await google(`https://sheets.googleapis.com/v4/spreadsheets/${id}:batchUpdate`, {
    method: "POST",
    data: { requests: [{ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: i + 1, endIndex: i + 2 } } }] },
  });
  return true;
}

export async function sheetInfo(): Promise<{ id: string; title: string; url: string } | null> {
  if (DEMO) return { id: "local", title: "Sample sheet (demo, kept in this browser)", url: "#" };
  if (LOCAL) return local.activeSheetId() ? { id: "local", title: "Local test sheet (web/data/sheet.json)", url: "#" } : null;
  const id = await activeSheetId();
  if (!id) return null;
  const meta = await sheetMeta(id);
  return { id, title: meta.title, url: `https://docs.google.com/spreadsheets/d/${id}/edit` };
}
