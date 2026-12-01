"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_BODY, DEFAULT_SUBJECT } from "@/lib/template.ts";
import { api, errText, when } from "../_ui/api.ts";

type Settings = { weeklyGoal: number; projectGoal: number; subject: string; body: string };
type AdminData = { serviceAccount: string | null; sheet: { id: string; title: string; url: string } | { error: string } | null; settings: Settings | null };
type Member = { email: string; name: string; role: string; addedAt: string; scriptSeenAt: string; deck: boolean };

export function Admin({ me }: { me: string }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [fixed, setFixed] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const d = await api<AdminData>("/api/admin/settings");
    setData(d);
    if (d.settings) {
      const m = await api<{ members: Member[]; fixedAdmins: string[] }>("/api/admin/members");
      setMembers(m.members);
      setFixed(m.fixedAdmins);
    }
  }, []);
  useEffect(() => {
    load().catch((e) => setNotice({ kind: "bad", text: errText(e) }));
  }, [load]);

  const act = async (work: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await work();
      setNotice({ kind: "ok", text: ok });
      await load();
    } catch (e) {
      setNotice({ kind: "bad", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const sheet = data?.sheet && !("error" in data.sheet) ? data.sheet : null;
  const sheetError = data?.sheet && "error" in data.sheet ? data.sheet.error : null;

  return (
    <>
      <h1>admin.</h1>
      <p className="serif">For the club account. Everything the tool records lives in the spreadsheet you connect here.</p>
      {notice && <div className={`notice ${notice.kind}`}>{notice.text}</div>}

      <SheetCard serviceAccount={data?.serviceAccount ?? null} sheet={sheet} error={sheetError} busy={busy} onConnect={(link) => act(() => api("/api/admin/sheet", { body: { link } }), "Spreadsheet connected. The Leads, Companies, Members and Settings tabs are ready.")} />

      {data?.settings && (
        <>
          <MembersCard me={me} members={members} fixed={fixed} busy={busy} act={act} />
          <GoalsCard settings={data.settings} busy={busy} onSave={(s) => act(() => api("/api/admin/settings", { method: "PUT", body: s }), "Saved.")} />
          <ClubEmailCard settings={data.settings} busy={busy} onSave={(s) => act(() => api("/api/admin/settings", { method: "PUT", body: s }), "Club email saved. Emails not yet in Gmail were updated, except ones edited by hand or from PMs with their own version.")} />
        </>
      )}
    </>
  );
}

function SheetCard({ serviceAccount, sheet, error, busy, onConnect }: { serviceAccount: string | null; sheet: { title: string; url: string } | null; error: string | null; busy: boolean; onConnect: (link: string) => void }) {
  const [link, setLink] = useState("");
  return (
    <div className="card">
      <h2>club spreadsheet.</h2>
      {sheet ? (
        <div className="notice ok">
          Connected to <a href={sheet.url} target="_blank" rel="noreferrer"><b>{sheet.title}</b></a>.
        </div>
      ) : (
        <div className="notice warn">No spreadsheet connected yet. Nobody else can use the tool until one is.</div>
      )}
      {error && <div className="notice bad">{error}</div>}
      <ol className="small">
        <li>Create a Google Sheet in the club account (or open an existing one). A new semester can use a new sheet.</li>
        <li>
          Click <b>Share</b> and add {serviceAccount ? <code>{serviceAccount}</code> : "the service account's email"} as <b>Editor</b>. Untick “Notify people”.
        </li>
        <li>Paste the sheet&apos;s link below. The tool adds its tabs and leaves any other tabs alone.</li>
      </ol>
      <div className="row">
        <input style={{ flex: 1, minWidth: 260 }} placeholder="https://docs.google.com/spreadsheets/d/…" value={link} onChange={(e) => setLink(e.target.value)} />
        <button className="primary" disabled={busy || !link} onClick={() => onConnect(link)}>
          {sheet ? "Switch to this sheet" : "Connect"}
        </button>
      </div>
    </div>
  );
}

function MembersCard({ me, members, fixed, busy, act }: { me: string; members: Member[]; fixed: string[]; busy: boolean; act: (w: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("pm");
  return (
    <div className="card">
      <h2>members.</h2>
      <p className="small muted">
        Only people listed here can sign in. PMs add people and send emails; viewers can only look. {fixed.join(", ")} {fixed.length === 1 ? "is" : "are"} always an admin.
      </p>
      <div className="row" style={{ marginBottom: 14 }}>
        <input style={{ flex: 1, minWidth: 220 }} placeholder="name@berkeley.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select style={{ width: "auto" }} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="pm">PM</option>
          <option value="admin">Admin</option>
          <option value="viewer">Viewer</option>
        </select>
        <button className="primary" disabled={busy || !email.includes("@")} onClick={() => act(() => api("/api/admin/members", { body: { email: email.trim(), role } }), `${email} added.`).then(() => setEmail(""))}>
          Add
        </button>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>member</th><th>role</th><th>deck</th><th>gmail script</th><th>added</th><th></th></tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.email}>
                <td>
                  {m.name || <span className="muted">no name yet</span>}
                  <div className="small muted">{m.email}</div>
                </td>
                <td>
                  <select
                    style={{ width: "auto" }}
                    value={fixed.includes(m.email.toLowerCase()) ? "admin" : m.role}
                    disabled={busy || fixed.includes(m.email.toLowerCase())}
                    onChange={(e) => act(() => api("/api/admin/members", { body: { email: m.email, role: e.target.value } }), "Role changed.")}
                  >
                    <option value="pm">PM</option>
                    <option value="admin">Admin</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </td>
                <td>{m.deck ? <span className="pill ok">yes</span> : <span className="pill">no</span>}</td>
                <td className="small">{m.scriptSeenAt ? when(m.scriptSeenAt) : <span className="muted">never</span>}</td>
                <td className="small">{when(m.addedAt)}</td>
                <td>
                  {m.email.toLowerCase() !== me && (
                    <button
                      className="danger small"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Remove ${m.email}? Their leads stay in the sheet.`)) void act(() => api("/api/admin/members", { method: "DELETE", body: { email: m.email } }), "Removed.");
                      }}
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GoalsCard({ settings, busy, onSave }: { settings: Settings; busy: boolean; onSave: (s: Partial<Settings>) => void }) {
  const [weekly, setWeekly] = useState(settings.weeklyGoal);
  const [projects, setProjects] = useState(settings.projectGoal);
  return (
    <div className="card">
      <h2>goals.</h2>
      <div className="grid2">
        <div className="field">
          <label>Emails per person per week</label>
          <input type="number" min={1} value={weekly} onChange={(e) => setWeekly(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Client projects to sign this semester</label>
          <input type="number" min={1} value={projects} onChange={(e) => setProjects(Number(e.target.value))} />
        </div>
      </div>
      <button className="primary" disabled={busy} onClick={() => onSave({ weeklyGoal: weekly, projectGoal: projects })}>Save goals</button>
    </div>
  );
}

function ClubEmailCard({ settings, busy, onSave }: { settings: Settings; busy: boolean; onSave: (s: Partial<Settings>) => void }) {
  const [subject, setSubject] = useState(settings.subject);
  const [body, setBody] = useState(settings.body);
  return (
    <div className="card">
      <h2>club email.</h2>
      <p className="small muted">The default every PM starts from. PMs can save their own version on their profile, and edit any single email.</p>
      <div className="field">
        <label>Subject</label>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <div className="field">
        <label>Email</label>
        <textarea rows={20} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>
      <div className="row">
        <button className="primary" disabled={busy} onClick={() => onSave({ subject, body })}>Save club email</button>
        <button disabled={busy} onClick={() => { setSubject(DEFAULT_SUBJECT); setBody(DEFAULT_BODY); }}>Reset to the original</button>
      </div>
    </div>
  );
}
