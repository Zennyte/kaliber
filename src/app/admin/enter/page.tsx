import Link from "next/link";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { enterWithLink } from "@/lib/admin-actions";
import { ActionForm } from "@/components/forms";
import { Gate } from "@/components/Gate";
export const metadata = { title: "Hyrja", referrer: "no-referrer" as const };
// Opening the page does not use up the link, only pressing the button does: mail programs open links by themselves to check them.
export default async function Enter({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const _ = tr(await getALang());
  return <Gate title={_("Gati për të hyrë", "Ready to log in")}><ActionForm action={enterWithLink} hidden={{ t: String((await searchParams).t || "") }} button={_("Hyr në panel", "Open the panel")} cls="btn btn-go w-full" /><p className="mt-5"><Link className="link" href="/admin/link">{_("Kërko një lidhje të re", "Ask for a new link")}</Link></p></Gate>;
}
