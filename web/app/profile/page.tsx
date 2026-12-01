import { headers } from "next/headers";
import { TopBar } from "../_ui/TopBar.tsx";
import { requireUser } from "../_ui/session.ts";
import { Profile } from "./Profile.tsx";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return (
    <>
      <TopBar active="/profile" name={user.name} role={user.role} />
      <main className="page" style={{ maxWidth: 900 }}>
        <Profile
          serverUrl={`${proto}://${host}`}
          picker={{
            clientId: process.env.GOOGLE_CLIENT_ID ?? "",
            apiKey: process.env.GOOGLE_PICKER_API_KEY ?? "",
            appId: process.env.GOOGLE_PROJECT_NUMBER ?? "",
          }}
        />
      </main>
    </>
  );
}
