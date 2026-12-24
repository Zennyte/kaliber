import type { Metadata } from "next";
import { t, type Lang } from "@/lib/i18n";
import { ManageForm } from "@/components/ManageForm";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: t((await params).lang as Lang, "nav_manage"), robots: { index: false } }; }
export default async function Manage({ params }: P) {
  const lang = (await params).lang as Lang;
  return <section className="page"><div className="wrap"><div className="narrow"><h1>{t(lang, "find_title")}</h1><p className="sub">{t(lang, "find_sub")}</p><ManageForm lang={lang} /></div></div></section>;
}
