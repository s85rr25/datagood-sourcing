"use client";

export function SignOut() {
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
