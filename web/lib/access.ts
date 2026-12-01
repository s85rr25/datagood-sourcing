import type { User } from "./auth.ts";
import { getLead, UserError, type Lead } from "./store.ts";

/** A lead as the dashboard shows it, with what's blocking it from Gmail. */
export function leadView(l: Lead, problems: string[]) {
  const { _row: _r, ...rest } = l;
  return { ...rest, status: l.status || "Added", problems };
}

/** PMs change their own leads; admins can change anyone's. */
export async function ownLead(user: User, id: string): Promise<Lead> {
  const lead = await getLead(id);
  if (!lead) throw new UserError("That lead isn't in the sheet anymore");
  if (lead.sourced_by.toLowerCase() !== user.email && user.role !== "admin") {
    throw new UserError(`Only ${lead.sourced_by_name || lead.sourced_by} or an admin can change this lead`);
  }
  return lead;
}
