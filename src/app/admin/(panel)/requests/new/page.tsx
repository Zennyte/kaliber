import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { kosovoDay } from "@/lib/time";
import { H1 } from "@/components/admin-ui";
import { DriveForm } from "@/components/DriveForm";
export const metadata = { title: "Test drive i ri" };
export default async function NewDrive({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const l = await getALang(), _ = tr(l), sp = await searchParams;
  return <><H1>{_("Test drive i ri", "New test drive")}</H1><DriveForm l={l} v={{ id: "", day: /^20\d{2}-\d{2}-\d{2}$/.test(sp.day || "") ? sp.day : kosovoDay(), time: "", minutes: 0, car_id: Number(sp.car) || 0, advisor_id: 0, name: sp.name || "", phone: sp.phone || "", email: sp.email || "", message: "", lang: "sq", source: "phone" }} /></>;
}
