import { z } from "zod";
import { currentUser } from "@/lib/auth.ts";
import { body, json, route } from "@/lib/http.ts";
import { connectSheet } from "@/lib/sheet.ts";
import { upsertMember } from "@/lib/store.ts";

export const runtime = "nodejs";

// POST { link } -> connect the club spreadsheet (creates the tabs it needs).
export const POST = route(async (req) => {
  const user = await currentUser(req, { role: ["admin"] });
  const { link } = z.object({ link: z.string().min(10).max(500) }).parse(await body(req));
  const sheet = await connectSheet(link);
  await upsertMember(user.email, { role: "admin", ...(user.member ? {} : { name: user.name === user.email ? "" : user.name }) });
  return json({ ok: true, sheet });
});
