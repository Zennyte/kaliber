import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { resetPassword } from "@/lib/admin-actions";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/Gate";
export const metadata = { referrer: "no-referrer" as const };
export default async function Reset({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const _ = tr(await getALang());
  return <Gate title={_("Fjalëkalim i ri", "New password")}><ActionForm action={resetPassword} hidden={{ t: String((await searchParams).t || "") }} button={_("Ruaj", "Save")}><label className="field">{_("Fjalëkalimi (së paku 10 shkronja)", "Password (at least 10 characters)")}<input name="password" type="password" required minLength={10} autoComplete="new-password" className="input" /></label></ActionForm></Gate>;
}
