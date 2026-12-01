import { currentUser } from "@/lib/auth.ts";
import { json, route } from "@/lib/http.ts";
import { refreshLeads, updateLead, UserError } from "@/lib/store.ts";
import { ownLead } from "@/lib/access.ts";

export const runtime = "nodejs";

// POST -> throw away hand edits and fill in the template again.
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await currentUser(req);
  const { id } = await ctx.params;
  const lead = await ownLead(user, id);
  if ((lead.status || "Added") !== "Added") throw new UserError("This email already went to Gmail");
  await updateLead(id, { edited: "" });
  await refreshLeads((l) => l.id === id);
  return json({ ok: true });
});
