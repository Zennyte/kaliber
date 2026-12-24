import { redirect } from "next/navigation";
import { adminCount } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { setupOwner } from "@/lib/admin-actions";
import { ActionForm } from "@/components/forms";
import { PasswordInput } from "@/components/PasswordInput";
import { Gate } from "@/components/Gate";
export const metadata = { title: "Fillimi" };
export default async function Setup() {
  if ((await adminCount()) > 0) redirect("/admin/login");
  const _ = tr(await getALang());
  if (!process.env.SETUP_CODE) return <Gate title={_("Mungon kodi i instalimit", "The setup code is missing")} hint={_("Vendosni SETUP_CODE te variablat e serverit, publikojeni përsëri faqen dhe hapeni këtë faqe.", "Set SETUP_CODE in the server's environment variables, redeploy, and open this page again.")}><></></Gate>;
  return <Gate title={_("Llogaria e pronarit", "Owner account")} hint={_("Kjo bëhet vetëm një herë. Njoftimet do të vijnë në këtë email.", "This is done once. Alerts will go to this email.")}><ActionForm action={setupOwner} button={_("Krijo llogarinë", "Create account")}>
    <label className="field">{_("Kodi i instalimit", "Setup code")}<input name="code" required autoComplete="off" className="input" /></label>
    <label className="field">{_("Emri", "Name")}<input name="name" required autoComplete="name" className="input" /></label>
    <label className="field">Email<input name="email" type="email" required autoComplete="username" className="input" /></label>
    <PasswordInput label={_("Fjalëkalimi (së paku 10 shkronja)", "Password (at least 10 characters)")} show={_("Shfaq", "Show")} hide={_("Fshih", "Hide")} name="password" minLength={10} autoComplete="new-password" />
  </ActionForm></Gate>;
}
