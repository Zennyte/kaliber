import Link from "next/link";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { forgot } from "@/lib/admin-actions";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/Gate";
export default async function Forgot() {
  const _ = tr(await getALang());
  return <Gate title={_("Fjalëkalim i ri", "New password")} hint={_("Ju dërgojmë një lidhje me email.", "We'll email you a link.")}><ActionForm action={forgot} button={_("Dërgo lidhjen", "Send link")}><label className="field">Email<input name="email" type="email" required autoComplete="username" className="input" /></label></ActionForm><p className="mt-5"><Link className="link" href="/admin/login">{_("Kthehu te hyrja", "Back to login")}</Link></p></Gate>;
}
