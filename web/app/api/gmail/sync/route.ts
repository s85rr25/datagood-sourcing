import { currentUser } from "@/lib/auth.ts";
import { json, route } from "@/lib/http.ts";
import { listLeads, upsertMember } from "@/lib/store.ts";
import { toHtml, toPlain } from "@/lib/template.ts";

export const runtime = "nodejs";

const TRACK_DAYS = 60;

// POST from a PM's Gmail script (with their key) -> the drafts to create in their Gmail and
// the threads to check for sends, replies and bounces. Only that PM's own leads.
export const POST = route(async (req) => {
  const user = await currentUser(req);
  const m = user.member;
  const seen = m?.script_seen_at ? new Date(m.script_seen_at).getTime() : 0;
  if (Date.now() - seen > 30 * 60_000) await upsertMember(user.email, { script_seen_at: new Date().toISOString() });

  const mine = (await listLeads()).filter((l) => l.sourced_by.toLowerCase() === user.email);
  const cutoff = Date.now() - TRACK_DAYS * 86400_000;
  return json({
    deckFileId: m?.deck_file_id ?? "",
    drafts: mine
      .filter((l) => l.status === "Queued" && l.email)
      .map((l) => ({ id: l.id, to: l.email, subject: l.subject, text: toPlain(l.body), html: toHtml(l.body) })),
    track: mine
      .filter((l) => ["Drafted", "Sent", "No reply"].includes(l.status) && new Date(l.drafted_at || l.added_at).getTime() > cutoff)
      .map((l) => ({ id: l.id, threadId: l.thread_id, draftId: l.draft_id, email: l.email, subject: l.subject, status: l.status })),
  });
});
