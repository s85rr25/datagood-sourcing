import { TopBar } from "../_ui/TopBar.tsx";
import { requireUser } from "../_ui/session.ts";
import { Companies } from "./Companies.tsx";

export const dynamic = "force-dynamic";

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const user = await requireUser();
  const { c } = await searchParams;
  return (
    <>
      <TopBar active="/companies" name={user.name} role={user.role} />
      <main className="page">
        <Companies focus={c ?? ""} canEdit={user.role !== "viewer"} />
      </main>
    </>
  );
}
