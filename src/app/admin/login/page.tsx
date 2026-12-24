import Link from "next/link";
import { redirect } from "next/navigation";
import { adminCount, getAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { login } from "@/lib/admin-actions";
import { ActionForm } from "@/components/forms";
import { PasswordInput } from "@/components/PasswordInput";
import { emailReady } from "@/lib/outbox";
import { Gate } from "@/components/Gate";
export const metadata = { title: "Hyrja" };
export default async function Login() {
  if ((await adminCount()) === 0) redirect("/admin/setup");
  if (await getAdmin()) redirect("/admin");
  const _ = tr(await getALang());
  return <Gate title={_("Hyrja për stafin", "Staff login")}><ActionForm action={login} button={_("Hyr", "Log in")} cls="btn btn-go w-full">
    <label className="field">Email<input name="email" type="email" required autoComplete="username" className="input" /></label>
    <PasswordInput label={_("Fjalëkalimi", "Password")} show={_("Shfaq", "Show")} hide={_("Fshih", "Hide")} name="password" autoComplete="current-password" />
  </ActionForm>{emailReady() && <Link className="btn btn-ghost mt-3 w-full" href="/admin/link">{_("Hyr me lidhje në email", "Log in with an email link")}</Link>}<p className="mt-5"><Link className="link" href="/admin/forgot">{_("Keni harruar fjalëkalimin?", "Forgot your password?")}</Link></p></Gate>;
}
