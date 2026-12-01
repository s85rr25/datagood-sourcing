import { useCallback, useEffect, useRef, useState } from "react";
import { buildEmail, cleanDomain, emailProblems, FORMATS, localPart, patternFor, validPattern } from "../../web/lib/emailFormat.ts";
import { addLead, ApiError, me as fetchMe, parse, saveCompany } from "./api";
import { captureProfile } from "./extract";
import { DEFAULT_SETTINGS, getSettings, linkedinSlug, saveSettings } from "./storage";
import type { Capture, Me, ParseResponse, Settings } from "./types";

type View = "add" | "settings";
type ActiveTab = { id: number; url?: string };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function App() {
  const [view, setView] = useState<View>("add");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [me, setMe] = useState<Me | null>(null);
  const [tab, setTab] = useState<ActiveTab | null>(null);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      if (!s.apiToken) setView("settings");
    });
  }, []);

  const refreshMe = useCallback(async () => {
    if (!settings.apiToken) return;
    try {
      setMe(await fetchMe(settings));
    } catch {
      setMe(null);
    }
  }, [settings]);
  useEffect(() => void refreshMe(), [refreshMe]);

  // Follow whichever tab is active, including LinkedIn's in-page navigation between profiles.
  useEffect(() => {
    const refresh = async () => {
      const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (t?.id !== undefined) setTab({ id: t.id, url: t.url });
    };
    const onActivated = () => void refresh();
    const onUpdated = (_id: number, info: { url?: string; status?: string }) => {
      if (info.url || info.status === "complete") void refresh();
    };
    void refresh();
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    return () => {
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, []);

  const openDashboard = () => void chrome.tabs.create({ url: settings.serverUrl });
  const goal = me?.goals?.weekly ?? 100;

  return (
    <div className="app">
      <header className="top">
        <span className="brand">
          <Heart /> datagood
        </span>
        <nav className="tabs">
          <button className={view === "add" ? "on" : ""} onClick={() => setView("add")}>
            Add
          </button>
          <button className={view === "settings" ? "on" : ""} onClick={() => setView("settings")}>
            Settings
          </button>
        </nav>
      </header>
      {me?.week && (
        <div className="week">
          <span>
            <b>{me.week.sent}</b> / {goal} sent this week · <b>{me.week.added}</b> added
          </span>
          <div className="progress">
            <div style={{ width: `${Math.min(100, (me.week.sent / goal) * 100)}%` }} />
          </div>
        </div>
      )}
      {me?.gaps && me.gaps.length > 0 && (
        <div className="notice warn small">
          Add {me.gaps.join(", ")} on your{" "}
          <button className="link" onClick={() => chrome.tabs.create({ url: new URL("/profile", settings.serverUrl).href })}>
            profile
          </button>{" "}
          before emails can go out.
        </div>
      )}
      {view === "add" && <AddView settings={settings} tab={tab} onAdded={refreshMe} onOpenDashboard={openDashboard} />}
      {view === "settings" && (
        <SettingsView
          settings={settings}
          onSave={async (s) => {
            await saveSettings(s);
            setSettings(s);
          }}
        />
      )}
    </div>
  );
}

function Heart() {
  return (
    <svg width="20" height="20" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 56 C12 40 6 30 6 21 C6 13 12 8 19 8 C25 8 29 11 32 16 Z" fill="#ffa69e" />
      <path d="M32 16 L40 10 L49 12 L57 22 L54 34 L32 56" fill="none" stroke="#37474f" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

type Form = { name: string; firstName: string; position: string; company: string; email: string; domain: string; format: string };

function AddView(props: { settings: Settings; tab: ActiveTab | null; onAdded: () => Promise<void>; onOpenDashboard: () => void }) {
  const { settings, tab } = props;
  const slug = linkedinSlug(tab?.url);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [result, setResult] = useState<ParseResponse | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<{ name: string; email: string; problems: string[]; week: number } | null>(null);
  const current = useRef<string | null>(null);
  current.current = slug;

  const apply = (r: ParseResponse, keepForm?: Form) => {
    setResult(r);
    const c = r.company;
    setForm({
      name: keepForm?.name ?? r.person.name,
      firstName: keepForm?.firstName ?? r.person.firstName,
      position: keepForm?.position ?? r.person.position,
      company: keepForm?.company ?? r.person.company,
      email: r.email.address,
      domain: c?.domain ?? "",
      format: c?.format ?? "",
    });
    setEmailTouched(false);
  };

  const read = useCallback(async () => {
    if (!tab || !slug) return;
    const mine = slug;
    setError(null);
    setAdded(null);
    setResult(null);
    setForm(null);
    setBusy("Reading the profile…");
    try {
      const cap = await captureProfile(tab.id, { onStatus: (m) => current.current === mine && setBusy(m), cancelled: () => current.current !== mine });
      if (current.current !== mine) return;
      setCapture(cap);
      setBusy("Checking the club sheet…");
      const r = await parse(settings, cap);
      if (current.current === mine) apply(r);
    } catch (e) {
      if (current.current === mine) setError(message(e));
    } finally {
      if (current.current === mine) setBusy(null);
    }
  }, [tab, slug, settings]);

  useEffect(() => {
    setCapture(null);
    setResult(null);
    setForm(null);
    setAdded(null);
    setError(null);
    if (slug && settings.autoRead && settings.apiToken) void read();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, settings.apiToken]);

  /** Company changed by hand: look up that company's saved format. */
  const recheckCompany = async () => {
    if (!capture || !form || !result || form.company === result.person.company) return;
    try {
      const r = await parse(settings, capture, form.company);
      apply(r, form);
    } catch (e) {
      setError(message(e));
    }
  };

  if (!slug) {
    return (
      <div className="empty">
        <p>Open someone&apos;s LinkedIn profile and they&apos;ll show up here.</p>
        <button onClick={props.onOpenDashboard}>Open the dashboard</button>
      </div>
    );
  }
  if (!settings.apiToken) return <div className="notice warn">Add your server address and key in Settings first.</div>;

  // The address the panel would use: typed by hand > listed on the profile > the format being picked.
  const parts = result?.nameParts;
  const fromFormat = form && parts && form.format && form.domain && validPattern(patternFor(form.format) ?? "") ? buildEmail(parts, form.format, form.domain) : null;
  const companyChanged = Boolean(form && result && (form.domain !== (result.company?.domain ?? "") || form.format !== (result.company?.format ?? "")));
  const email = !form ? "" : emailTouched ? form.email : result?.email.source === "profile" ? result.email.address : (fromFormat ?? "");
  const problems = email ? emailProblems(email) : [];
  const blocked = result?.duplicate.status === "contacted";

  const add = async () => {
    if (!form || !result) return;
    setBusy("Adding…");
    setError(null);
    try {
      if (companyChanged && form.company.trim()) {
        if (form.domain && !cleanDomain(form.domain)) throw new Error("The domain doesn't look right (like clay.com)");
        await saveCompany(settings, { name: form.company, domain: form.domain, format: form.format });
      }
      const useTyped = emailTouched || result.email.source === "profile";
      const r = await addLead(settings, {
        name: form.name,
        firstName: form.firstName,
        position: form.position,
        company: form.company,
        location: result.person.location,
        linkedinUrl: result.person.linkedinUrl,
        email: useTyped ? email : undefined,
      });
      setAdded({ name: form.name, email: r.lead.email, problems: r.lead.problems, week: r.week.added });
      await props.onAdded();
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      {busy && <div className="busy">{busy}</div>}
      {error && (
        <div className="notice bad">
          {error}
          <div>
            <button className="small" onClick={() => void read()}>
              Read again
            </button>
          </div>
        </div>
      )}
      {!form && !busy && !error && (
        <button className="primary wide" onClick={() => void read()}>
          Read this profile
        </button>
      )}

      {added && (
        <div className="notice ok">
          <b>{added.name}</b> added{added.email ? ` (${added.email})` : ""}. That&apos;s {added.week} this week.
          {added.problems.length > 0 && <div className="small">Before it can go out: {added.problems.join("; ")}</div>}
          <div style={{ marginTop: 6 }}>
            <button className="small" onClick={props.onOpenDashboard}>
              See it on the dashboard
            </button>
          </div>
        </div>
      )}

      {form && result && !added && (
        <>
          {result.duplicate.status !== "new" && (
            <div className={`notice ${blocked ? "bad" : "warn"}`}>
              {result.duplicate.reasons.map((r) => (
                <div key={r}>{r}</div>
              ))}
            </div>
          )}
          <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
          {result.nameProblem && <div className="hint bad">{result.nameProblem}</div>}
          <Field label="Greeting name" value={form.firstName} onChange={(v) => setForm({ ...form, firstName: v })} hint={`“Hi ${form.firstName || "…"}!”`} />
          <Field label="Position" value={form.position} onChange={(v) => setForm({ ...form, position: v })} warn={!form.position} />
          <Field label="Company" value={form.company} onChange={(v) => setForm({ ...form, company: v })} onBlur={recheckCompany} warn={!form.company} />
          {result.person.source !== "experience" && (
            <div className="hint">{result.person.source === "headline" ? "Taken from the headline. Check position and company." : "Couldn't find the current job. Type it in."}</div>
          )}

          <div className="box">
            <div className="row-between">
              <b className="small">Email format at {form.company || "this company"}</b>
              {result.company?.formatStatus && <span className={`pill ${result.company.formatStatus === "confirmed" ? "ok" : result.company.formatStatus === "probably wrong" ? "bad" : ""}`}>{result.company.formatStatus}</span>}
            </div>
            {result.company?.format && !companyChanged ? (
              <div className="small muted">
                {result.company.format.replace(/[{}]/g, "")}@{result.company.domain}, set by {result.company.setBy}.{" "}
                <button className="link" onClick={() => setForm({ ...form, format: "" })}>
                  change
                </button>
              </div>
            ) : (
              <>
                <Field label="Website domain" value={form.domain} placeholder="clay.com" onChange={(v) => setForm({ ...form, domain: v })} />
                <label>Format</label>
                <select value={FORMATS.some((f) => f.pattern === patternFor(form.format)) ? patternFor(form.format)! : form.format ? "custom" : ""} onChange={(e) => setForm({ ...form, format: e.target.value === "custom" ? "{first}.{last}" : e.target.value })}>
                  <option value="">Pick a format…</option>
                  {FORMATS.map((f) => (
                    <option key={f.id} value={f.pattern}>
                      {localPart(parts ?? { first: "jane", last: "doe" }, f.pattern)}@{cleanDomain(form.domain) ?? "company.com"}
                    </option>
                  ))}
                  <option value="custom">Custom…</option>
                </select>
                {form.format && !FORMATS.some((f) => f.pattern === patternFor(form.format)) && (
                  <Field label="Custom pattern" value={form.format} onChange={(v) => setForm({ ...form, format: v })} hint="{first} {last} {f} {l} with . _ -" />
                )}
                <div className="hint">Saved for everyone at {form.company || "this company"} when you add.</div>
              </>
            )}
          </div>

          <Field
            label={`Email${result.email.source === "profile" ? " (listed on their profile)" : ""}`}
            value={email}
            onChange={(v) => {
              setEmailTouched(true);
              setForm({ ...form, email: v.trim().toLowerCase() });
            }}
            warn={problems.length > 0}
          />
          {problems.length > 0 && email && <div className="hint bad">{problems.join("; ")}</div>}
          {!email && <div className="hint">{parts ? "Pick the company's format above, or type an address." : "Type an address, or fix the name above."}</div>}

          <button className="primary wide" disabled={Boolean(busy) || blocked || !form.name || !form.company} onClick={add}>
            {blocked ? "Already contacted" : `Add ${form.firstName || form.name}`}
          </button>
          <p className="hint" style={{ textAlign: "center" }}>
            The email is filled in from your template. Review or edit it on the dashboard.
          </p>
        </>
      )}
    </div>
  );
}

function Field(props: { label: string; value: string; onChange: (v: string) => void; onBlur?: () => void; placeholder?: string; hint?: string; warn?: boolean }) {
  return (
    <div className="field">
      <label>{props.label}</label>
      <input className={props.warn ? "warn" : ""} value={props.value} placeholder={props.placeholder} onChange={(e) => props.onChange(e.target.value)} onBlur={props.onBlur} />
      {props.hint && <div className="hint">{props.hint}</div>}
    </div>
  );
}

function SettingsView({ settings, onSave }: { settings: Settings; onSave: (s: Settings) => Promise<void> }) {
  const [s, setS] = useState(settings);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setS(settings), [settings]);

  const save = async () => {
    setStatus(null);
    let url: URL;
    try {
      url = new URL(s.serverUrl.trim());
    } catch {
      setStatus({ ok: false, text: "The server address should look like https://your-site.vercel.app" });
      return;
    }
    const next = { ...s, serverUrl: url.origin, apiToken: s.apiToken.trim() };
    // Chrome asks once to let the extension talk to the dashboard's address.
    if (url.hostname !== "localhost") {
      const granted = await chrome.permissions.request({ origins: [`${url.origin}/*`] }).catch(() => false);
      if (!granted) {
        setStatus({ ok: false, text: "Chrome needs permission to reach the dashboard. Press Save again and allow it." });
        return;
      }
    }
    await onSave(next);
    try {
      const m = await fetchMe(next);
      setStatus({ ok: true, text: `Connected as ${m.user.name} (${m.user.role}).${m.sheetConnected ? "" : " The club sheet isn't connected yet."}` });
    } catch (e) {
      setStatus({ ok: false, text: message(e) });
    }
  };

  return (
    <div>
      <div className="field">
        <label>Dashboard address</label>
        <input value={s.serverUrl} onChange={(e) => setS({ ...s, serverUrl: e.target.value })} placeholder="https://datagood-sourcing.vercel.app" />
      </div>
      <div className="field">
        <label>Your key</label>
        <input type="password" value={s.apiToken} onChange={(e) => setS({ ...s, apiToken: e.target.value })} placeholder="dg_…" />
        <div className="hint">Make it on the dashboard: Profile → Your key.</div>
      </div>
      <label className="check">
        <input type="checkbox" checked={s.autoRead} onChange={(e) => setS({ ...s, autoRead: e.target.checked })} /> Read each profile as soon as I open it
      </label>
      <button className="primary wide" onClick={save}>
        Save and test
      </button>
      {status && <div className={`notice ${status.ok ? "ok" : "bad"}`}>{status.text}</div>}
    </div>
  );
}
