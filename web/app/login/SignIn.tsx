"use client";

import Script from "next/script";
import { useRef, useState } from "react";

type GoogleId = {
  accounts: {
    id: {
      initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
    };
  };
};

export function SignIn({ clientId }: { clientId: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onLoad = () => {
    const google = (window as unknown as { google?: GoogleId }).google;
    if (!google || !box.current) return;
    google.accounts.id.initialize({
      client_id: clientId,
      callback: async ({ credential }) => {
        setBusy(true);
        setError(null);
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ credential }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setError(data.error ?? "Couldn't sign in");
          setBusy(false);
          return;
        }
        window.location.href = "/";
      },
    });
    google.accounts.id.renderButton(box.current, { theme: "outline", size: "large", shape: "pill", text: "signin_with" });
  };

  return (
    <div>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onLoad={onLoad} />
      <div ref={box} />
      {busy && <p className="muted small">Signing in…</p>}
      {error && <div className="notice bad" style={{ marginTop: 14 }}>{error}</div>}
    </div>
  );
}

/** Local mode only: sign in by typing an email, no Google. */
export function DevSignIn() {
  const [email, setEmail] = useState("datagood@berkeley.edu");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="card soft" style={{ marginTop: 24, textAlign: "left" }}>
      <h3>local test mode.</h3>
      <p className="small muted">No Google setup found, so data is kept in web/data/sheet.json and you can sign in as anyone listed.</p>
      <div className="row">
        <input style={{ flex: 1 }} value={email} onChange={(e) => setEmail(e.target.value)} />
        <button
          className="primary"
          onClick={async () => {
            const res = await fetch("/api/auth/dev", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
            const data = (await res.json().catch(() => ({}))) as { error?: string };
            if (res.ok) window.location.href = "/";
            else setError(data.error ?? "Couldn't sign in");
          }}
        >
          Sign in
        </button>
      </div>
      {error && <div className="notice bad" style={{ marginTop: 10 }}>{error}</div>}
    </div>
  );
}
