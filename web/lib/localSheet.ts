// Local mode's stand-in for the club Google Sheet: the same tabs and rows, in one JSON file
// (web/data/sheet.json, gitignored). Only used on a laptop without Google credentials.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DEMO, DEMO_STORAGE_KEY } from "./demo.ts";
import { TABS } from "./sheet.ts";

type Data = { connected: boolean; tabs: Record<string, string[][]> };
const FILE = join(process.cwd(), "data", "sheet.json");

function load(): Data {
  if (DEMO) {
    if (typeof localStorage === "undefined") return { connected: true, tabs: {} };
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Data) : { connected: false, tabs: {} };
  }
  if (!existsSync(FILE)) return { connected: false, tabs: {} };
  return JSON.parse(readFileSync(FILE, "utf8")) as Data;
}

function save(d: Data) {
  if (DEMO) return localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(d));
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(d, null, 1));
}

export function activeSheetId(): string | null {
  return load().connected ? "local" : null;
}

export function connectSheet(tabs: string[]): { id: string; title: string } {
  const d = load();
  for (const t of tabs) {
    const header = d.tabs[t]?.[0] ?? [];
    const need = (TABS as Record<string, readonly string[]>)[t].filter((c) => !header.includes(c));
    d.tabs[t] = [[...header, ...need], ...(d.tabs[t]?.slice(1) ?? [])];
  }
  d.connected = true;
  save(d);
  return { id: "local", title: "Local test sheet" };
}

export function values(tab: string): string[][] {
  return load().tabs[tab] ?? [];
}

export function append(tab: string, rows: string[][]) {
  const d = load();
  d.tabs[tab] = [...(d.tabs[tab] ?? []), ...rows];
  save(d);
}

export function replace(tab: string, rows: string[][]) {
  const d = load();
  d.tabs[tab] = rows;
  save(d);
}

export function remove(tab: string, keyColumn: string, key: string): boolean {
  const d = load();
  const [header = [], ...rows] = d.tabs[tab] ?? [];
  const i = header.indexOf(keyColumn);
  const j = rows.findIndex((r) => r[i] === key);
  if (i < 0 || j < 0) return false;
  rows.splice(j, 1);
  d.tabs[tab] = [header, ...rows];
  save(d);
  return true;
}
