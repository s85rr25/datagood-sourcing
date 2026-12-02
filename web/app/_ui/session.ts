import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { emailFromSession, SESSION_COOKIE, userFor, type User } from "@/lib/auth.ts";
import { DEMO, DEMO_EMAIL } from "@/lib/demo.ts";
import { activeSheetId } from "@/lib/sheet.ts";

/** The signed-in user, or a redirect to /login. Admins go to /admin until a sheet is connected. */
export async function requireUser(opts: { admin?: boolean; allowNoSheet?: boolean } = {}): Promise<User> {
  // Demo pages are built ahead of time; the browser holds the data, so there is nobody to look up.
  if (DEMO) return { email: DEMO_EMAIL, name: "Sherry", role: "admin", member: null };
  const email = emailFromSession((await cookies()).get(SESSION_COOKIE)?.value);
  const user = email ? await userFor(email) : null;
  if (!user) redirect("/login");
  if (opts.admin && user.role !== "admin") redirect("/");
  if (!opts.allowNoSheet) {
    const sheet = await activeSheetId().catch(() => null);
    if (!sheet) redirect(user.role === "admin" ? "/admin" : "/login?nosheet=1");
  }
  return user;
}
