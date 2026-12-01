"use client";

import { FORMATS, localPart, patternFor, validPattern } from "@/lib/emailFormat.ts";

/** Pick a company's email format, shown as real examples for one person. */
export function FormatPicker({ value, onChange, first = "jane", last = "doe", domain }: { value: string; onChange: (p: string) => void; first?: string; last?: string; domain?: string }) {
  const known = FORMATS.find((f) => f.pattern === patternFor(value));
  const custom = value && !known;
  const at = `@${domain || "company.com"}`;
  return (
    <div>
      <select
        value={known ? known.pattern : custom ? "custom" : ""}
        onChange={(e) => onChange(e.target.value === "custom" ? "{first}.{last}" : e.target.value)}
      >
        <option value="">Pick a format…</option>
        {FORMATS.map((f) => (
          <option key={f.id} value={f.pattern}>
            {localPart({ first, last }, f.pattern)}
            {at}
          </option>
        ))}
        <option value="custom">Custom pattern…</option>
      </select>
      {(custom || (!known && value)) && (
        <div style={{ marginTop: 6 }}>
          <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="{first}.{last}" />
          <div className="small muted">
            Use {"{first}"} {"{last}"} {"{f}"} {"{l}"} with . _ -{" "}
            {validPattern(value) ? (
              <>
                → <b>{localPart({ first, last }, value)}{at}</b>
              </>
            ) : (
              <span style={{ color: "var(--bad)" }}>not a valid pattern yet</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
