"use client";

import Script from "next/script";
import { useState } from "react";

export type PickerConfig = { clientId: string; apiKey: string; appId: string };
type Picked = { id: string; name: string };

/* Minimal types for Google's Picker and token client. */
type PickerBuilder = {
  addView(v: unknown): PickerBuilder;
  setOAuthToken(t: string): PickerBuilder;
  setDeveloperKey(k: string): PickerBuilder;
  setAppId(id: string): PickerBuilder;
  setCallback(cb: (d: { action: string; docs?: { id: string; name: string }[] }) => void): PickerBuilder;
  setTitle(t: string): PickerBuilder;
  build(): { setVisible(v: boolean): void };
};
type GoogleNS = {
  picker: {
    PickerBuilder: new () => PickerBuilder;
    DocsView: new (viewId?: unknown) => { setMimeTypes(m: string): unknown; setIncludeFolders(b: boolean): unknown };
    DocsUploadView: new () => unknown;
    ViewId: { DOCS: unknown };
    Action: { PICKED: string };
  };
  accounts: { oauth2: { initTokenClient(o: { client_id: string; scope: string; callback: (r: { access_token?: string; error?: string }) => void }): { requestAccessToken(): void } } };
};
type Gapi = { load(name: string, cb: () => void): void };

const MIME = "application/pdf,application/vnd.google-apps.presentation,application/vnd.openxmlformats-officedocument.presentationml.presentation";

/** "https://drive.google.com/file/d/<id>/view" or ".../presentation/d/<id>/edit" -> "<id>" */
export function driveIdFromLink(link: string): string | null {
  const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(link) ?? /[?&]id=([a-zA-Z0-9_-]{20,})/.exec(link) ?? /^([a-zA-Z0-9_-]{25,})$/.exec(link.trim());
  return m ? m[1] : null;
}

/**
 * Upload a deck or pick one from Google Drive with Google's own Picker (free). The file stays
 * in the PM's Drive; their Gmail script attaches it as a PDF. Without a Picker API key on the
 * server, falls back to pasting a Drive link.
 */
export function DeckPicker({ config, onPicked }: { config: PickerConfig; onPicked: (p: Picked) => void }) {
  const [loaded, setLoaded] = useState({ gapi: false, gis: false });
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pickerReady = Boolean(config.apiKey && config.clientId) && loaded.gapi && loaded.gis;

  const open = () => {
    const w = window as unknown as { google: GoogleNS };
    const token = w.google.accounts.oauth2.initTokenClient({
      client_id: config.clientId,
      scope: "https://www.googleapis.com/auth/drive.file",
      callback: (r) => {
        if (!r.access_token) {
          setError(r.error ?? "Google didn't give access");
          return;
        }
        const P = w.google.picker;
        const docs = new P.DocsView(P.ViewId.DOCS);
        docs.setMimeTypes(MIME);
        docs.setIncludeFolders(true);
        let b = new P.PickerBuilder().setTitle("Choose or upload your DataGood deck").addView(docs).addView(new P.DocsUploadView()).setOAuthToken(r.access_token).setDeveloperKey(config.apiKey);
        if (config.appId) b = b.setAppId(config.appId);
        b.setCallback((d) => {
          if (d.action === P.Action.PICKED && d.docs?.[0]) onPicked({ id: d.docs[0].id, name: d.docs[0].name });
        })
          .build()
          .setVisible(true);
      },
    });
    token.requestAccessToken();
  };

  return (
    <div>
      {config.apiKey && config.clientId && (
        <>
          <Script
            src="https://apis.google.com/js/api.js"
            onLoad={() => (window as unknown as { gapi: Gapi }).gapi.load("picker", () => setLoaded((l) => ({ ...l, gapi: true })))}
          />
          <Script src="https://accounts.google.com/gsi/client" onLoad={() => setLoaded((l) => ({ ...l, gis: true }))} />
          <button className="primary" disabled={!pickerReady} onClick={open}>
            Upload or choose from Drive
          </button>
          <span className="small muted" style={{ marginLeft: 10 }}>or paste a Drive link:</span>
        </>
      )}
      <div className="row" style={{ marginTop: 8 }}>
        <input style={{ flex: 1, minWidth: 220 }} placeholder="https://drive.google.com/file/d/…" value={link} onChange={(e) => setLink(e.target.value)} />
        <button
          disabled={!link}
          onClick={() => {
            const id = driveIdFromLink(link);
            if (!id) {
              setError("That isn't a Google Drive file link");
              return;
            }
            setError(null);
            onPicked({ id, name: "Deck from a Drive link" });
            setLink("");
          }}
        >
          Use this link
        </button>
      </div>
      {error && <div className="notice bad" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );
}
