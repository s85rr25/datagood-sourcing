import { LOCAL } from "@/lib/sheet.ts";
import { Heart } from "../_ui/Heart.tsx";
import { DevSignIn, SignIn } from "./SignIn.tsx";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ nosheet?: string }> }) {
  const { nosheet } = await searchParams;
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  return (
    <main className="page" style={{ maxWidth: 520, textAlign: "center", paddingTop: 80 }}>
      <Heart size={84} />
      <h1 style={{ marginTop: 16 }}>data science + social good.</h1>
      <p className="serif">DataGood client sourcing. Sign in with your Berkeley Google account.</p>
      {nosheet && <div className="notice warn">The club spreadsheet isn&apos;t connected yet. An admin needs to connect it first.</div>}
      <div style={{ display: "flex", justifyContent: "center", marginTop: 28 }}>
        {clientId ? <SignIn clientId={clientId} /> : !LOCAL && <div className="notice bad">GOOGLE_CLIENT_ID isn&apos;t set on the server. See the README.</div>}
      </div>
      {LOCAL && <DevSignIn />}
      <p className="footer-note">
        Questions? <a href="mailto:datagood@berkeley.edu">datagood@berkeley.edu</a>
      </p>
    </main>
  );
}
