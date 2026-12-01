"use client";

import { useCallback, useEffect, useState } from "react";
import { companyLine, DEFAULT_BODY, DEFAULT_SUBJECT, FIELDS, fill, toHtml } from "@/lib/template.ts";
import { api, errText, when } from "../_ui/api.ts";
import type { Me } from "../_ui/types.ts";
import { DeckPicker, type PickerConfig } from "./DeckPicker.tsx";

const REPO = "https://github.com/s85rr25/datagood-sourcing";

export function Profile({ serverUrl, picker }: { serverUrl: string; picker: PickerConfig }) {
  const [me, setMe] = useState<Me | null>(null);
  const [d, setD] = useState({ name: "", title: "project manager", majors: "", phone: "", linkedin: "" });
  const [notice, setNotice] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const m = await api<Me>("/api/me");
    setMe(m);
    const p = m.profile;
    if (p) setD({ name: p.name, title: p.title || "project manager", majors: p.majors, phone: p.phone, linkedin: p.linkedin });
  }, []);
  useEffect(() => {
    load().catch((e) => setNotice({ kind: "bad", text: errText(e) }));
  }, [load]);

  const save = async (body: Record<string, string>, ok = "Saved.") => {
    setBusy(true);
    setNotice(null);
    try {
      const r = await api<{ updated: number }>("/api/me", { method: "PUT", body });
      setNotice({ kind: "ok", text: r.updated ? `${ok} ${r.updated} email${r.updated === 1 ? "" : "s"} not yet in Gmail were updated.` : ok });
      await load();
    } catch (e) {
      setNotice({ kind: "bad", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const p = me?.profile;
  const scriptOk = Boolean(p?.scriptSeenAt) && Date.now() - new Date(p!.scriptSeenAt).getTime() < 24 * 3600_000;

  return (
    <>
      <h1>profile.</h1>
      <p className="serif">Your emails are signed with these details and carry your own deck.</p>
      {notice && <div className={`notice ${notice.kind}`}>{notice.text}</div>}

      <div className="card">
        <h2>about you.</h2>
        <div className="grid2">
          <div className="field">
            <label>Name (as you sign emails)</label>
            <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Sherry" />
          </div>
          <div className="field">
            <label>Role at DataGood</label>
            <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="project manager" />
          </div>
          <div className="field">
            <label>Majors</label>
            <input value={d.majors} onChange={(e) => setD({ ...d, majors: e.target.value })} placeholder="Data Science, Economics" />
          </div>
          <div className="field">
            <label>Phone (optional, left out of the signature if empty)</label>
            <input value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} placeholder="(510) 555-0100" />
          </div>
          <div className="field">
            <label>LinkedIn URL</label>
            <input value={d.linkedin} onChange={(e) => setD({ ...d, linkedin: e.target.value })} placeholder="https://www.linkedin.com/in/you/" />
          </div>
          <div className="field">
            <label>Email</label>
            <input value={me?.user.email ?? ""} disabled />
          </div>
        </div>
        <button className="primary" disabled={busy} onClick={() => save(d)}>
          Save
        </button>
      </div>

      <div className="card" id="deck">
        <h2>your deck.</h2>
        <p className="small muted">Attached as a PDF to every draft you make. Google Slides and PowerPoint files are converted to PDF.</p>
        {p?.deckFileId ? (
          <div className="notice ok">
            <b>{p.deckName || "Your deck"}</b> · updated {when(p.deckUpdatedAt)} ·{" "}
            <a href={`https://drive.google.com/file/d/${p.deckFileId}/view`} target="_blank" rel="noreferrer">open</a>
          </div>
        ) : (
          <div className="notice warn">No deck yet. Drafts can&apos;t be made until you add one.</div>
        )}
        <DeckPicker config={picker} onPicked={(f) => save({ deckFileId: f.id, deckName: f.name }, "Deck saved.")} />
      </div>

      <div className="card" id="extension">
        <h2>your key.</h2>
        <p className="small">
          The Chrome extension and your Gmail script use this key to act as you. Making a new one stops the old one working.
        </p>
        {key ? (
          <>
            <div className="notice info">
              Copy it now, it won&apos;t be shown again:
              <div style={{ fontFamily: "monospace", wordBreak: "break-all", marginTop: 6 }}>{key}</div>
            </div>
            <button onClick={() => navigator.clipboard.writeText(key)}>Copy key</button>
          </>
        ) : (
          <button
            className={p?.hasKey ? "" : "primary"}
            disabled={busy}
            onClick={async () => {
              if (p?.hasKey && !window.confirm("Make a new key? You'll need to paste it into the extension and your Gmail script again.")) return;
              try {
                setKey((await api<{ key: string }>("/api/me/key", { method: "POST" })).key);
                await load();
              } catch (e) {
                setNotice({ kind: "bad", text: errText(e) });
              }
            }}
          >
            {p?.hasKey ? "Make a new key" : "Make my key"}
          </button>
        )}
        <p className="small muted" style={{ marginTop: 12 }}>
          In the extension&apos;s <b>Settings</b>, use server address <code>{serverUrl}</code> and this key.
        </p>
      </div>

      <div className="card" id="gmail">
        <h2>gmail drafts.</h2>
        <p className="small">
          {scriptOk ? <span className="pill ok">connected</span> : <span className="pill">not connected</span>} A small Google Apps Script in
          your own Google account turns your queued emails into Gmail drafts with your deck attached, and tells this site when they&apos;re
          sent, replied to or bounced. It never sends anything. Set it up once:
        </p>
        <ol className="small">
          <li>
            Signed in to your Berkeley Google account, open <a href="https://script.google.com" target="_blank" rel="noreferrer">script.google.com</a> and click <b>New project</b>. Name it “DataGood drafts”.
          </li>
          <li>
            Replace everything in <code>Code.gs</code> with <a href={`${REPO}/blob/main/apps-script/Code.gs`} target="_blank" rel="noreferrer">this file</a>.
          </li>
          <li>
            Gear icon (<b>Project Settings</b>) → tick <b>Show &quot;appsscript.json&quot;</b>. Replace that file with{" "}
            <a href={`${REPO}/blob/main/apps-script/appsscript.json`} target="_blank" rel="noreferrer">this one</a>.
          </li>
          <li>
            Still in Project Settings → <b>Script properties</b>: add <code>SERVER_URL</code> = <code>{serverUrl}</code> and <code>API_TOKEN</code> = your key from above.
          </li>
          <li>
            Back in the editor, choose the <code>setup</code> function and press <b>Run</b>. Allow what Google asks (Gmail drafts, reading your mail to see sends and replies, Drive for your deck). If it says the app isn&apos;t verified, choose <b>Advanced → Go to DataGood drafts</b>: it&apos;s your own script.
          </li>
        </ol>
        {p?.scriptSeenAt && <p className="small muted">Last checked in {new Date(p.scriptSeenAt).toLocaleString()}.</p>}
      </div>

      {me?.club && <TemplateEditor me={me} onSave={save} busy={busy} />}
    </>
  );
}

function TemplateEditor({ me, onSave, busy }: { me: Me; onSave: (b: Record<string, string>, ok?: string) => Promise<void>; busy: boolean }) {
  const p = me.profile;
  const club = me.club!;
  const [subject, setSubject] = useState(p?.subject || club.subject || DEFAULT_SUBJECT);
  const [body, setBody] = useState(p?.body || club.body || DEFAULT_BODY);
  const own = Boolean(p?.subject || p?.body);
  const sample = {
    first_name: "Shriya", company: "Clay", position: "Head of Growth", company_line: companyLine("Clay", ""),
    my_name: p?.name ?? "", my_role: p?.title || "project manager", my_majors: p?.majors ?? "", my_phone: p?.phone ?? "",
    my_email: me.user.email, my_linkedin: p?.linkedin ?? "",
  };
  const preview = fill(body, sample);
  const previewSubject = fill(subject, sample);
  return (
    <div className="card">
      <h2>your email.</h2>
      <p className="small">
        {own ? "You're using your own version of the email." : "You're using the club's email. Change it here to save your own version."} Every email
        can still be edited before it goes out.
      </p>
      <div className="field">
        <label>Subject</label>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="field">
          <label>Email</label>
          <textarea rows={22} value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="small muted">
            Fields: {FIELDS.map((f) => (
              <span key={f.key} title={f.help}>
                <code>{`{${f.key}}`}</code>{" "}
              </span>
            ))}
            <br />
            Links: <code>[text](https://…)</code>
          </div>
        </div>
        <div className="field">
          <label>Preview (to Shriya at Clay)</label>
          <div className="email-preview">
            <b>{previewSubject.text}</b>
            <hr style={{ border: 0, borderTop: "1px solid var(--line)" }} />
            <div dangerouslySetInnerHTML={{ __html: toHtml(preview.text) }} />
          </div>
          {preview.unknown.length > 0 && <div className="notice bad" style={{ marginTop: 8 }}>Unknown fields: {preview.unknown.map((u) => `{${u}}`).join(", ")}</div>}
        </div>
      </div>
      <div className="row">
        <button className="primary" disabled={busy} onClick={() => onSave({ subject, body }, "Your email is saved.")}>
          Save my version
        </button>
        {own && (
          <button
            disabled={busy}
            onClick={async () => {
              await onSave({ subject: "", body: "" }, "Back to the club's email.");
              setSubject(club.subject);
              setBody(club.body);
            }}
          >
            Use the club&apos;s email
          </button>
        )}
      </div>
    </div>
  );
}
