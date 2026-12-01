export type LeadView = {
  id: string;
  name: string;
  first_name: string;
  position: string;
  company: string;
  company_key: string;
  location: string;
  linkedin_url: string;
  email: string;
  email_source: string;
  status: string;
  sourced_by: string;
  sourced_by_name: string;
  added_at: string;
  subject: string;
  body: string;
  edited: string;
  queued_at: string;
  drafted_at: string;
  sent_at: string;
  replied_at: string;
  bounced_at: string;
  error: string;
  notes: string;
  problems: string[];
};

export type Me = {
  user: { email: string; name: string; role: "admin" | "pm" | "viewer" };
  sheetConnected: boolean;
  profile?: {
    name: string; title: string; majors: string; phone: string; linkedin: string;
    deckFileId: string; deckName: string; deckUpdatedAt: string; subject: string; body: string;
    hasKey: boolean; scriptSeenAt: string;
  } | null;
  gaps?: string[];
  week?: { start: string; added: number; drafted: number; sent: number; replied: number };
  goals?: { weekly: number; projects: number };
  club?: { subject: string; body: string };
};

export const MANUAL_STATUSES = ["Added", "Sent", "Replied", "Meeting", "Proposal", "Signed", "Not interested", "No reply", "Bounced"];

export function statusClass(s: string): string {
  if (["Signed", "Meeting", "Proposal", "Replied"].includes(s)) return "pill ok";
  if (["Bounced", "Not interested"].includes(s)) return "pill bad";
  if (["Queued", "Drafted"].includes(s)) return "pill coral";
  if (s === "Sent") return "pill warn";
  return "pill";
}
