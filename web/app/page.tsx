import { TopBar } from "./_ui/TopBar.tsx";
import { requireUser } from "./_ui/session.ts";
import { Leads } from "./_ui/Leads.tsx";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireUser();
  return (
    <>
      <TopBar active="/" name={user.name} role={user.role} />
      <main className="page">
        <Leads canAdd={user.role !== "viewer"} />
      </main>
    </>
  );
}
