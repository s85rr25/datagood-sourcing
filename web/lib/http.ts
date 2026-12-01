import { ZodError } from "zod";
import { AuthError } from "./auth.ts";
import { SetupError } from "./sheet.ts";
import { UserError } from "./store.ts";

// The extension (chrome-extension:// origin) and the Gmail script call the API with the
// x-api-token header; the dashboard uses its session cookie on the same origin.
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, x-api-token",
};

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof AuthError) return json({ error: err.message }, err.status);
  if (err instanceof UserError) return json({ error: err.message }, 400);
  if (err instanceof SetupError) return json({ error: err.message, setup: true }, 503);
  if (err instanceof ZodError) return json({ error: err.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ") }, 400);
  console.error(err);
  return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
}

/** Runs a route handler, turning thrown errors into JSON responses. */
export function route<A extends unknown[]>(fn: (req: Request, ...rest: A) => Promise<Response>) {
  return async (req: Request, ...rest: A): Promise<Response> => {
    try {
      return await fn(req, ...rest);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export async function body<T>(req: Request): Promise<T> {
  return ((await req.json().catch(() => ({}))) ?? {}) as T;
}
