import type { Metadata } from "next";
import { t, type Lang } from "@/lib/i18n";
import { getContent, getSettings } from "@/lib/data";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang } = await params; return { title: t(lang as Lang, "privacy"), alternates: { canonical: `/${lang}/privacy` } }; }
export default async function Privacy({ params }: P) {
  const [c, { company: co }] = await Promise.all([getContent((await params).lang as Lang), getSettings()]);
  return <section className="page"><div className="wrap"><h1>{c("privacy.title")}</h1><p className="prose">{c("privacy.text")}</p><p style={{ marginTop: 24, fontWeight: 600 }}>{[co.email, co.phone, co.address].filter(Boolean).join(" · ")}</p></div></section>;
}
