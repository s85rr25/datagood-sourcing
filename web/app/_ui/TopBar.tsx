import Link from "next/link";
import type { Role } from "@/lib/store.ts";
import { Heart } from "./Heart.tsx";
import { SignOut } from "./SignOut.tsx";

const LINKS = [
  { href: "/", label: "my leads" },
  { href: "/team", label: "team" },
  { href: "/companies", label: "companies" },
  { href: "/profile", label: "profile" },
];

export function TopBar({ active, name, role }: { active: string; name: string; role: Role }) {
  const links = role === "admin" ? [...LINKS, { href: "/admin", label: "admin" }] : LINKS;
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        <Heart />
        <b>datagood</b>
        <span>sourcing</span>
      </Link>
      <nav className="nav">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={active === l.href ? "on" : ""}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="right small muted">
        {name}
        <SignOut />
      </div>
    </header>
  );
}
