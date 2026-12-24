import Link from "next/link";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { sendLoginLink } from "@/lib/admin-actions";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/Gate";
export const metadata = { title: "Hyrja" };
export default async function LoginLink() {
  const _ = tr(await getALang());
  return <Gate title={_("Hyr pa fjalëkalim", "Log in without a password")} hint={_("Shkruani emailin tuaj. Ju dërgojmë një lidhje që ju fut brenda me një prekje.", "Enter your email. We send you a link that lets you in with one tap.")}><ActionForm action={sendLoginLink} button={_("Më dërgo lidhjen", "Send me the link")} cls="btn btn-go w-full"><label className="field">Email<input name="email" type="email" required autoFocus autoComplete="username" className="input" /></label></ActionForm><p className="mt-5"><Link className="link" href="/admin/login">{_("Hyr me fjalëkalim", "Log in with a password")}</Link></p></Gate>;
}
