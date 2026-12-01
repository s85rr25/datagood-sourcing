import { TopBar } from "../_ui/TopBar.tsx";
import { requireUser } from "../_ui/session.ts";
import { Admin } from "./Admin.tsx";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireUser({ admin: true, allowNoSheet: true });
  return (
    <>
      <TopBar active="/admin" name={user.name} role={user.role} />
      <main className="page" style={{ maxWidth: 960 }}>
        <Admin me={user.email} />
      </main>
    </>
  );
}
