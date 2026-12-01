import type { Capture, Me, ParseResponse, Settings } from "./types";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(s: Settings, path: string, body?: unknown, method?: string): Promise<T> {
  if (!s.apiToken) throw new ApiError("Add your key in Settings first", 0);
  let res: Response;
  try {
    res = await fetch(new URL(path, s.serverUrl), {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: { "content-type": "application/json", "x-api-token": s.apiToken },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(`Can't reach ${s.serverUrl}. Check the server address in Settings.`, 0);
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? `Server error ${res.status}`, res.status);
  return data as T;
}

export const me = (s: Settings) => call<Me>(s, "/api/me");

export const parse = (s: Settings, capture: Capture, company?: string) => call<ParseResponse>(s, "/api/parse", { capture, company });

export const saveCompany = (s: Settings, c: { name: string; domain: string; format: string }) =>
  call<{ ok: boolean; updated: number }>(s, "/api/companies", c, "PUT");

export type NewLead = { name: string; firstName: string; position: string; company: string; location: string; linkedinUrl: string; email?: string };
export const addLead = (s: Settings, lead: NewLead) => call<{ lead: { id: string; email: string; problems: string[] }; week: { added: number } }>(s, "/api/leads", lead);
