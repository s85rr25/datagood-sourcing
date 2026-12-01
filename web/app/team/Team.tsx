"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errText, when } from "../_ui/api.ts";
import { statusClass, type LeadView } from "../_ui/types.ts";

type MemberStats = {
  email: string;
  name: string;
  role: string;
  week: { added: number; drafted: number; sent: number; replied: number };
  total: { added: number; sent: number; replied: number; meetings: number; signed: number };
  scriptConnected: boolean;
};
type TeamData = { week: string; goals: { weekly: number; projects: number }; members: MemberStats[]; signedCompanies: string[] };

const shiftWeek = (day: string, by: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by * 7);
  return d.toISOString().slice(0, 10);
};

export function Team() {
  const [week, setWeek] = useState<string | null>(null);
  const [data, setData] = useState<TeamData | null>(null);
  const [leads, setLeads] = useState<LeadView[]>([]);
  const [who, setWho] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [t, l] = await Promise.all([
        api<TeamData>(`/api/team${week ? `?week=${week}` : ""}`),
        api<{ leads: LeadView[] }>("/api/leads?scope=all&week=all"),
      ]);
      setData(t);
      setLeads(l.leads);
    } catch (e) {
      setError(errText(e));
    }
  }, [week]);
  useEffect(() => void load(), [load]);

  const goal = data?.goals.weekly ?? 100;
  const signed = data?.signedCompanies.length ?? 0;
  const pms = (data?.members ?? []).filter((m) => m.total.added > 0 || m.role === "pm");
  const pipeline = leads.filter((l) => !who || l.sourced_by === who).filter((l) => !["Added", "Queued", "Drafted"].includes(l.status));

  return (
    <>
      <h1>team.</h1>
      {error && <div className="notice bad">{error}</div>}

      <div className="card soft">
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div>
            <div className="stat">
              {signed} <span className="muted" style={{ fontSize: 18 }}>/ {data?.goals.projects ?? 4}</span>
            </div>
            <div className="small muted">client projects signed</div>
          </div>
          <div className="small" style={{ flex: 1, minWidth: 200 }}>
            {data?.signedCompanies.length ? data.signedCompanies.join(", ") : <span className="muted">None yet. Mark a lead Signed when a client commits.</span>}
          </div>
        </div>
        <div className="progress" style={{ marginTop: 14 }}>
          <div style={{ width: `${Math.min(100, (signed / (data?.goals.projects ?? 4)) * 100)}%` }} />
        </div>
      </div>

      <div className="row" style={{ justifyContent: "space-between", margin: "26px 0 10px" }}>
        <h2 style={{ margin: 0 }}>this week.</h2>
        <div className="row">
          <button className="small" onClick={() => data && setWeek(shiftWeek(data.week, -1))}>← earlier</button>
          <span className="small">Week of {data ? when(`${data.week}T12:00:00Z`) : "…"}</span>
          <button className="small" onClick={() => data && setWeek(shiftWeek(data.week, 1))}>later →</button>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>who</th>
              <th style={{ width: "28%" }}>sent / {goal}</th>
              <th>added</th>
              <th>drafted</th>
              <th>replies</th>
              <th>all-time sent</th>
              <th>meetings</th>
              <th>signed</th>
              <th>gmail script</th>
            </tr>
          </thead>
          <tbody>
            {pms.map((m) => (
              <tr key={m.email}>
                <td>
                  <button className="link" onClick={() => setWho(who === m.email ? "" : m.email)}>{m.name}</button>
                  <div className="small muted">{m.role}</div>
                </td>
                <td>
                  <b>{m.week.sent}</b>
                  <div className="progress" style={{ marginTop: 6 }}>
                    <div style={{ width: `${Math.min(100, (m.week.sent / goal) * 100)}%` }} />
                  </div>
                </td>
                <td>{m.week.added}</td>
                <td>{m.week.drafted}</td>
                <td>{m.week.replied}</td>
                <td>{m.total.sent}</td>
                <td>{m.total.meetings}</td>
                <td>{m.total.signed}</td>
                <td>{m.scriptConnected ? <span className="pill ok">connected</span> : <span className="pill">not today</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="row" style={{ justifyContent: "space-between", margin: "30px 0 10px" }}>
        <h2 style={{ margin: 0 }}>pipeline.</h2>
        <select style={{ width: "auto" }} value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="">Everyone</option>
          {pms.map((m) => (
            <option key={m.email} value={m.email}>{m.name}</option>
          ))}
        </select>
      </div>
      <p className="small muted">Everyone who&apos;s been emailed, with who sourced them.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>person</th>
              <th>company</th>
              <th>status</th>
              <th>sourced by</th>
              <th>sent</th>
              <th>notes</th>
            </tr>
          </thead>
          <tbody>
            {pipeline.slice(0, 300).map((l) => (
              <tr key={l.id}>
                <td>
                  {l.linkedin_url ? <a href={l.linkedin_url} target="_blank" rel="noreferrer">{l.name}</a> : l.name}
                  <div className="small muted">{l.position}</div>
                </td>
                <td>{l.company}</td>
                <td><span className={statusClass(l.status)}>{l.status}</span></td>
                <td>{l.sourced_by_name}</td>
                <td>{when(l.sent_at)}</td>
                <td className="small">{l.notes}</td>
              </tr>
            ))}
            {pipeline.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">Nothing sent yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
