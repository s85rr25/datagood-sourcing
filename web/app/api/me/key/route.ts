import { currentUser } from "@/lib/auth.ts";
import { json, route } from "@/lib/http.ts";
import { newMemberKey } from "@/lib/store.ts";

export const runtime = "nodejs";

// POST -> a new personal key for the extension and the Gmail script. The old one stops working.
export const POST = route(async (req) => {
  const user = await currentUser(req);
  if (req.headers.get("x-api-token")) return json({ error: "Make a new key from the dashboard" }, 403);
  return json({ key: await newMemberKey(user.email) });
});
