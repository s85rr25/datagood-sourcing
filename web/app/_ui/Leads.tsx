"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toHtml, toPlain } from "@/lib/template.ts";
import { api, errText, when } from "./api.ts";
import { MANUAL_STATUSES, statusClass, type LeadView, type Me } from "./types.ts";

type Filter = { week: "this" | "all"; status: string; q: string };

export function Leads({ canAdd }: { canAdd: boolean }) {
  const [me, setMe] = useState<Me | null>(null);
  const [leads, setLeads] = useState<LeadView[] | null>(null);
  const [filter, setFilter] = useState<Filter>({ week: "this", status: "", q: "" });
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "bad" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [m, l] = await Promise.all([api<Me>("/api/me"), api<{ leads: LeadView[] }>(`/api/leads?scope=mine&week=${filter.week}`)]);
      setMe(m);
      setLeads(l.leads);
    } catch (e) {
      setNotice({ kind: "bad", text: errText(e) });
    }
  }, [filter.week]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);

  const shown = useMemo(() => {
    const q = filter.q.trim().toLowerCase();
    return (leads ?? []).filter(
      (l) => (!filter.status || l.status === filter.status) && (!q || `${l.name} ${l.company} ${l.position} ${l.email}`.toLowerCase().includes(q)),
    );
  }, [leads, filter]);

  const ready = (leads ?? []).filter((l) => l.status === "Added" && l.problems.length === 0);
  const blocked = (leads ?? []).filter((l) => l.status === "Added" && l.problems.length > 0);

  const queue = async (ids: string[]) => {
    setBusy(true);
    setNotice(null);
    try {
      const r = await api<{ queued: number; skipped: { name: string; reason: string }[] }>("/api/leads/queue", { body: { ids } });
      const skipped = r.skipped.length ? ` Skipped ${r.skipped.length}: ${r.skipped.slice(0, 3).map((s) => `${s.name} (${s.reason})`).join("; ")}` : "";
      setNotice({
        kind: r.queued ? "ok" : "warn",
        text: r.queued
          ? `${r.queued} email${r.queued === 1 ? "" : "s"} queued. They'll be in your Gmail drafts within 5 minutes.${skipped}`
          : `Nothing queued.${skipped}`,
      });
      await load();
    } catch (e) {
      setNotice({ kind: "bad", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const week = me?.week;
  const goal = me?.goals?.weekly ?? 100;
  const scriptOk = Boolean(me?.profile?.scriptSeenAt) && Date.now() - new Date(me!.profile!.scriptSeenAt).getTime() < 24 * 3600_000;

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 18 }}>
        <h1 style={{ margin: 0 }}>my leads.</h1>
        {canAdd && (
          <button onClick={() => setAdding((a) => !a)}>{adding ? "Close" : "+ Add someone by hand"}</button>
        )}
      </div>

      <div className="card soft">
        <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 16 }}>
          <div>
            <div className="stat">
              {week?.sent ?? "…"} <span className="muted" style={{ fontSize: 18 }}>/ {goal}</span>
            </div>
            <div className="small muted">emails sent this week</div>
          </div>
          <div>
            <div className="stat">{week?.added ?? "…"}</div>
            <div className="small muted">people added</div>
          </div>
          <div>
            <div className="stat">{week?.drafted ?? "…"}</div>
            <div className="small muted">drafts made</div>
          </div>
          <div>
            <div className="stat">{week?.replied ?? "…"}</div>
            <div className="small muted">replies</div>
          </div>
        </div>
        <div className="progress" style={{ marginTop: 14 }}>
          <div style={{ width: `${Math.min(100, ((week?.sent ?? 0) / goal) * 100)}%` }} />
        </div>
      </div>

      {me?.gaps && me.gaps.length > 0 && (
        <div className="notice warn">
          Before your emails can go out, add {me.gaps.join(", ")} on <Link href="/profile">your profile</Link>.
        </div>
      )}
      {me && !scriptOk && me.user.role !== "viewer" && (
        <div className="notice info">
          Your Gmail script hasn&apos;t checked in today, so queued emails won&apos;t turn into drafts.{" "}
          <Link href="/profile#gmail">Set it up</Link> (5 minutes, once), or use <b>Open in Gmail</b> on each email.
        </div>
      )}
      {notice && <div className={`notice ${notice.kind}`}>{notice.text}</div>}

      {adding && (
        <AddForm
          onAdded={async (name) => {
            setNotice({ kind: "ok", text: `${name} added.` });
            await load();
          }}
        />
      )}

      <div className="row" style={{ margin: "18px 0 14px" }}>
        <button className="primary" disabled={busy || ready.length === 0} onClick={() => queue(ready.map((l) => l.id))}>
          Create Gmail drafts for {ready.length} ready
        </button>
        {blocked.length > 0 && <span className="small muted">{blocked.length} need a fix first (open them to see why)</span>}
        <div style={{ flex: 1 }} />
        <select style={{ width: "auto" }} value={filter.week} onChange={(e) => setFilter({ ...filter, week: e.target.value as Filter["week"] })}>
          <option value="this">This week (and anything not sent yet)</option>
          <option value="all">All time</option>
        </select>
        <select style={{ width: "auto" }} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
          <option value="">Every status</option>
          {["Added", "Queued", "Drafted", ...MANUAL_STATUSES.filter((s) => s !== "Added")].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input style={{ width: 200 }} placeholder="Search" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
      </div>

      {leads === null && <p className="muted">Loading…</p>}
      {leads && shown.length === 0 && (
        <div className="card soft" style={{ textAlign: "center" }}>
          <p style={{ margin: 0 }}>No one here yet. Open a LinkedIn profile with the extension&apos;s side panel and press <b>Add</b>.</p>
        </div>
      )}
      {shown.map((l) => (
        <LeadCard key={l.id} lead={l} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)} onChanged={load} onQueue={() => queue([l.id])} />
      ))}
    </>
  );
}

function gmailComposeUrl(l: LeadView): string {
  const p = new URLSearchParams({ view: "cm", fs: "1", to: l.email, su: l.subject, body: toPlain(l.body) });
  return `https://mail.google.com/mail/?${p.toString()}`;
}

function LeadCard({ lead, open, onToggle, onChanged, onQueue }: { lead: LeadView; open: boolean; onToggle: () => void; onChanged: () => Promise<void>; onQueue: () => void }) {
  const [d, setD] = useState({ name: lead.name, firstName: lead.first_name, position: lead.position, company: lead.company, email: lead.email, subject: lead.subject, body: lead.body, notes: lead.notes });
  const [preview, setPreview] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setD({ name: lead.name, firstName: lead.first_name, position: lead.position, company: lead.company, email: lead.email, subject: lead.subject, body: lead.body, notes: lead.notes });
  }, [lead]);

  const editable = lead.status === "Added";
  const dirty =
    d.name !== lead.name || d.firstName !== lead.first_name || d.position !== lead.position || d.company !== lead.company ||
    d.email !== lead.email || d.subject !== lead.subject || d.body !== lead.body || d.notes !== lead.notes;

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await work();
      await onChanged();
      setSaved(true);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(() => {
      const body: Record<string, string> = {};
      if (d.name !== lead.name) body.name = d.name;
      if (d.firstName !== lead.first_name) body.firstName = d.firstName;
      if (d.position !== lead.position) body.position = d.position;
      if (d.company !== lead.company) body.company = d.company;
      if (d.email !== lead.email) body.email = d.email;
      if (d.subject !== lead.subject) body.subject = d.subject;
      if (d.body !== lead.body) body.body = d.body;
      if (d.notes !== lead.notes) body.notes = d.notes;
      return api(`/api/leads/${lead.id}`, { method: "PATCH", body });
    });

  return (
    <div className="lead">
      <div className="lead-head" onClick={onToggle}>
        <div className="who">
          <b>{lead.name}</b>
          <div className="small muted">
            {lead.position || "No position"} · {lead.company}
          </div>
        </div>
        <div className="small" style={{ minWidth: 200 }}>
          {lead.email || <span className="muted">no email yet</span>}
          {lead.email_source === "format" && <span className="muted"> (from format)</span>}
        </div>
        {lead.problems.length > 0 && editable && <span className="pill warn">needs a fix</span>}
        {lead.error && <span className="pill bad">error</span>}
        <span className={statusClass(lead.status)}>{lead.status}</span>
        <span className="small muted" style={{ width: 52, textAlign: "right" }}>{when(lead.added_at)}</span>
      </div>
      {open && (
        <div className="lead-body">
          {lead.error && <div className="notice bad" style={{ marginTop: 12 }}>{lead.error}</div>}
          {editable && lead.problems.length > 0 && (
            <div className="notice warn" style={{ marginTop: 12 }}>
              {lead.problems.map((p) => (
                <div key={p}>{p}</div>
              ))}
            </div>
          )}
          <div className="grid2" style={{ marginTop: 14 }}>
            <div className="field">
              <label>Name</label>
              <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} disabled={!editable} />
            </div>
            <div className="field">
              <label>Greeting name</label>
              <input value={d.firstName} onChange={(e) => setD({ ...d, firstName: e.target.value })} disabled={!editable} />
            </div>
            <div className="field">
              <label>Position</label>
              <input value={d.position} onChange={(e) => setD({ ...d, position: e.target.value })} disabled={!editable} />
            </div>
            <div className="field">
              <label>Company</label>
              <input value={d.company} onChange={(e) => setD({ ...d, company: e.target.value })} disabled={!editable} />
            </div>
            <div className="field">
              <label>
                Email {lead.email_source === "format" && <span className="muted">(from the company&apos;s format, <Link href={`/companies?c=${encodeURIComponent(lead.company)}`}>change it</Link>)</span>}
              </label>
              <input value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} disabled={!editable && lead.status !== "Bounced"} />
              {lead.status === "Bounced" && <div className="small muted">Fix the address and save to draft it again.</div>}
            </div>
            <div className="field">
              <label>LinkedIn</label>
              <div style={{ paddingTop: 8 }}>
                {lead.linkedin_url ? (
                  <a href={lead.linkedin_url} target="_blank" rel="noreferrer">
                    open profile ↗
                  </a>
                ) : (
                  <span className="muted">none</span>
                )}
              </div>
            </div>
          </div>

          <div className="field">
            <label>Subject</label>
            <input value={d.subject} onChange={(e) => setD({ ...d, subject: e.target.value })} disabled={!editable} />
          </div>
          <div className="field">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <label>
                Email {lead.edited === "yes" && <span className="pill">edited by hand</span>}
              </label>
              {editable && (
                <button className="link small" onClick={() => setPreview(!preview)}>
                  {preview ? "edit text" : "show preview"}
                </button>
              )}
            </div>
            {preview || !editable ? (
              <div className="email-preview" dangerouslySetInnerHTML={{ __html: toHtml(d.body) }} />
            ) : (
              <>
                <textarea rows={16} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} />
                <div className="small muted">Links are written as [text](https://…). They become real links in Gmail.</div>
              </>
            )}
          </div>
          <div className="field">
            <label>Notes</label>
            <input value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} placeholder="e.g. call Thursday 2pm" />
          </div>

          {error && <div className="notice bad">{error}</div>}
          <div className="row">
            <button className="primary" disabled={busy || !dirty} onClick={save}>
              Save
            </button>
            {editable && (
              <button disabled={busy || dirty || lead.problems.length > 0} onClick={onQueue} title={lead.problems[0] ?? "Your Gmail script makes the draft within 5 minutes"}>
                Create Gmail draft
              </button>
            )}
            {lead.email && (
              <a className="btn" href={gmailComposeUrl(lead)} target="_blank" rel="noreferrer" title="Opens Gmail with this email filled in (plain text, links show as URLs)">
                Open in Gmail
              </a>
            )}
            {editable && lead.edited === "yes" && (
              <button disabled={busy} onClick={() => run(() => api(`/api/leads/${lead.id}/reset`, { method: "POST" }))}>
                Undo my edits
              </button>
            )}
            <div style={{ flex: 1 }} />
            <select
              style={{ width: "auto" }}
              value={MANUAL_STATUSES.includes(lead.status) ? lead.status : ""}
              disabled={busy}
              onChange={(e) => run(() => api(`/api/leads/${lead.id}`, { method: "PATCH", body: { status: e.target.value } }))}
            >
              {!MANUAL_STATUSES.includes(lead.status) && <option value="">{lead.status}</option>}
              {MANUAL_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button
              className="danger small"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Remove ${lead.name} from the sheet?`)) void run(() => api(`/api/leads/${lead.id}`, { method: "DELETE" }));
              }}
            >
              Remove
            </button>
          </div>
          {saved && !dirty && <p className="small muted" style={{ marginTop: 8 }}>Saved.</p>}
          <p className="small muted" style={{ marginTop: 8 }}>
            Added {when(lead.added_at)}
            {lead.drafted_at && ` · drafted ${when(lead.drafted_at)}`}
            {lead.sent_at && ` · sent ${when(lead.sent_at)}`}
            {lead.replied_at && ` · replied ${when(lead.replied_at)}`}
          </p>
        </div>
      )}
    </div>
  );
}

function AddForm({ onAdded }: { onAdded: (name: string) => Promise<void> }) {
  const empty = { name: "", position: "", company: "", email: "", linkedinUrl: "" };
  const [d, setD] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/leads", { body: { ...d, email: d.email || undefined, linkedinUrl: d.linkedinUrl || undefined } });
      await onAdded(d.name);
      setD(empty);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card">
      <h3>add someone.</h3>
      <p className="small muted">For people you found outside LinkedIn. Leave the email empty to use the company&apos;s saved format.</p>
      <div className="grid2">
        {(
          [
            ["name", "Full name", "Jane Doe"],
            ["position", "Position", "Head of Data"],
            ["company", "Company", "Clay"],
            ["email", "Email (optional)", "jane@clay.com"],
            ["linkedinUrl", "LinkedIn URL (optional)", "https://www.linkedin.com/in/…"],
          ] as const
        ).map(([k, label, ph]) => (
          <div className="field" key={k}>
            <label>{label}</label>
            <input value={d[k]} placeholder={ph} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      {error && <div className="notice bad">{error}</div>}
      <button className="primary" disabled={busy || !d.name || !d.company} onClick={submit}>
        Add
      </button>
    </div>
  );
}
