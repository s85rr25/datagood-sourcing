import { clearCookie } from "@/lib/auth.ts";

export const POST = async () => Response.json({ ok: true }, { headers: { "set-cookie": clearCookie() } });
