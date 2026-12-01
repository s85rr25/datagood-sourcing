import type { Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = { serverUrl: "http://localhost:3000", apiToken: "", autoRead: true };

export async function getSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get("settings");
  return { ...DEFAULT_SETTINGS, ...(settings as Partial<Settings> | undefined) };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ settings });
}

/** "https://www.linkedin.com/in/jane-doe/details/" -> "jane-doe"; null if not a profile. */
export function linkedinSlug(url: string | undefined): string | null {
  const m = url ? /linkedin\.com\/in\/([^/?#\s]+)/i.exec(url) : null;
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]).toLowerCase();
  } catch {
    return m[1].toLowerCase();
  }
}
