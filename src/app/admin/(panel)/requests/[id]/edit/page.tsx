import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { localParts } from "@/lib/time";
import { H1 } from "@/components/admin-ui";
import { DriveForm, type DV } from "@/components/DriveForm";
export const metadata = { title: "Ndrysho" };
export default async function EditDrive({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const l = await getALang(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [b] = await sql`select * from kb.requests where id = ${id} and kind = 'drive'`; if (!b) notFound(); const p = localParts(new Date(b.start_at));
  return <><H1>{tr(l)("Ndrysho test drive", "Change the test drive")}</H1><DriveForm l={l} v={{ ...(b as unknown as DV), day: p.d, time: p.t, minutes: (+new Date(b.end_at) - +new Date(b.start_at)) / 60e3 }} /></>;
}
