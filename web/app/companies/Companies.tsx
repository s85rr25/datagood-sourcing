"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errText, when } from "../_ui/api.ts";
import { FormatPicker } from "../_ui/FormatPicker.tsx";
import { companyLine } from "@/lib/template.ts";

type Company = {
  key: string; name: string; domain: string; format: string; formatStatus: string; mission: string;
  setBy: string; updatedAt: string; bounces: number; notes: string; people: number; by: string[]; statuses: string[];
};

const statusPill = (s: string) => (s === "confirmed" ? "pill ok" : s === "probably wrong" ? "pill bad" : "pill");

export function Companies({ focus, canEdit }: { focus: string; canEdit: boolean }) {
  const [rows, setRows] = useState<Company[] | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(focus || null);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ companies: Company[]; withoutFormat: string[] }>("/api/companies");
      setRows(r.companies);
      setMissing(r.withoutFormat);
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => void load(), [load]);

  const shown = (rows ?? []).filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()));
  const focusKey = open?.toLowerCase();

  return (
    <>
      <h1>companies.</h1>
      <p className="serif">
        Each company&apos;s email format is shared by the whole club. Set it once and every person added at that company gets an address.
      </p>
      {error && <div className="notice bad">{error}</div>}
      {missing.length > 0 && (
        <div className="notice warn">
          People were added at these companies, which have no format yet:{" "}
          {missing.map((m, i) => (
            <span key={m}>
              {i > 0 && ", "}
              <button className="link" onClick={() => setOpen(m)}>{m}</button>
            </span>
          ))}
        </div>
      )}
      {open && !(rows ?? []).some((c) => c.name.toLowerCase() === focusKey) && canEdit && (
        <Editor company={{ name: open, domain: "", format: "", mission: "" }} onSaved={async () => { setOpen(null); await load(); }} onCancel={() => setOpen(null)} />
      )}
      <div className="row" style={{ margin: "16px 0 10px" }}>
        <input style={{ maxWidth: 280 }} placeholder="Search companies" value={q} onChange={(e) => setQ(e.target.value)} />
        {canEdit && <button onClick={() => setOpen(window.prompt("Company name") ?? null)}>+ Add a company</button>}
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>company</th>
              <th>format</th>
              <th>status</th>
              <th>people</th>
              <th>contacted by</th>
              <th>set by</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <CompanyRow key={c.key} c={c} open={c.name.toLowerCase() === focusKey} canEdit={canEdit} onOpen={() => setOpen(c.name)} onDone={async () => { setOpen(null); await load(); }} />
            ))}
            {rows && shown.length === 0 && (
              <tr><td colSpan={7} className="muted">No companies yet. They appear when someone sets a format.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function CompanyRow({ c, open, canEdit, onOpen, onDone }: { c: Company; open: boolean; canEdit: boolean; onOpen: () => void; onDone: () => Promise<void> }) {
  return (
    <>
      <tr>
        <td>
          <b>{c.name}</b>
          <div className="small muted">{c.domain || "no domain"}</div>
        </td>
        <td>{c.format && c.domain ? `${c.format.replace(/[{}]/g, "")}@${c.domain}` : <span className="muted">not set</span>}</td>
        <td>
          <span className={statusPill(c.formatStatus)}>{c.formatStatus || "unknown"}</span>
          {c.bounces > 0 && <div className="small muted">{c.bounces} bounce{c.bounces === 1 ? "" : "s"}</div>}
        </td>
        <td>{c.people}</td>
        <td className="small">{c.by.join(", ")}</td>
        <td className="small muted">
          {c.setBy}
          <div>{when(c.updatedAt)}</div>
        </td>
        <td>{canEdit && !open && <button className="small" onClick={onOpen}>Edit</button>}</td>
      </tr>
      {open && (
        <tr>
          <td colSpan={7} style={{ background: "var(--panel)" }}>
            <Editor company={c} onSaved={onDone} onCancel={onDone} />
          </td>
        </tr>
      )}
    </>
  );
}

function Editor({ company, onSaved, onCancel }: { company: { name: string; domain: string; format: string; mission: string }; onSaved: () => Promise<void>; onCancel: () => void }) {
  const [d, setD] = useState(company);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ updated: number }>("/api/companies", { method: "PUT", body: d });
      setResult(r.updated ? `Saved. Updated ${r.updated} email${r.updated === 1 ? "" : "s"} not yet in Gmail.` : "Saved.");
      await onSaved();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card" style={{ margin: "8px 0" }}>
      <h3>{company.name}</h3>
      <div className="grid2">
        <div className="field">
          <label>Website domain</label>
          <input value={d.domain} placeholder="clay.com" onChange={(e) => setD({ ...d, domain: e.target.value })} />
          <div className="small muted">
            Not sure of the format?{" "}
            <a href={`https://www.google.com/search?q=${encodeURIComponent(`"@${d.domain || company.name}" email`)}`} target="_blank" rel="noreferrer">
              search the web for addresses at this domain
            </a>
          </div>
        </div>
        <div className="field">
          <label>Email format</label>
          <FormatPicker value={d.format} onChange={(format) => setD({ ...d, format })} domain={d.domain} />
        </div>
      </div>
      <div className="field">
        <label>Mission (optional)</label>
        <input value={d.mission} placeholder="pushing companies to grow to their full potential" onChange={(e) => setD({ ...d, mission: e.target.value })} />
        <div className="small muted" style={{ marginTop: 4 }}>Used in the email: “{companyLine(company.name, d.mission)}”</div>
      </div>
      {error && <div className="notice bad">{error}</div>}
      {result && <div className="notice ok">{result}</div>}
      <div className="row">
        <button className="primary" disabled={busy} onClick={save}>Save</button>
        <button disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
