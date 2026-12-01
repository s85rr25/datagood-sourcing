import { TopBar } from "../_ui/TopBar.tsx";
import { requireUser } from "../_ui/session.ts";
import { Team } from "./Team.tsx";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const user = await requireUser();
  return (
    <>
      <TopBar active="/team" name={user.name} role={user.role} />
      <main className="page">
        <Team />
      </main>
    </>
  );
}
