"use client";
import { DEMO, DEMO_STORAGE_KEY } from "@/lib/demo.ts";

export function SignOut() {
  if (DEMO) {
    return (
      <button
        className="link small"
        title="Start over with the original sample data"
        onClick={() => {
          localStorage.removeItem(DEMO_STORAGE_KEY);
          window.location.reload();
        }}
      >
        reset demo
      </button>
    );
  }
  return (
    <button
      className="link small"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/login";
      }}
    >
      sign out
    </button>
  );
}
