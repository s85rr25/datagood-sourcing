"use client";
import { demoFetch } from "@demo-router";

/** Calls the app's own API with the session cookie. Throws with the server's message. */
export async function api<T = { ok: boolean }>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const init: RequestInit = {
    method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
    headers: opts.body === undefined ? undefined : { "content-type": "application/json" },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    cache: "no-store",
  };
  // In the demo build the API runs in the browser on sample data.
  const res = demoFetch ? await demoFetch(path, init) : await fetch(path, init);
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Signed out");
  }
  if (!res.ok) throw new Error(data.error ?? `Server error ${res.status}`);
  return data as T;
}

export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function when(iso: string | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
