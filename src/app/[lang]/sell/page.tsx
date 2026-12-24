import type { Metadata } from "next";
import type { Lang } from "@/lib/i18n";
import { getContent, getStock } from "@/lib/data";
import { title } from "@/lib/stock";
import { Sell } from "@/components/AskForms";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang } = await params, c = await getContent(lang as Lang); return { title: c("sell.title"), description: c("sell.intro"), alternates: { canonical: `/${lang}/sell` } }; }
export default async function SellPage({ params }: P) {
  const lang = (await params).lang as Lang, [c, cars] = await Promise.all([getContent(lang), getStock()]);
  return <section className="page"><div className="wrap mid"><div className="head side"><h1>{c("sell.title")}</h1><p>{c("sell.intro")}</p></div><div className="panel"><Sell lang={lang} cars={cars.filter((x) => x.status !== "sold").map((x) => ({ slug: x.slug, name: `${title(x)} (${x.year})` }))} /></div></div></section>;
}
