import type { Metadata } from "next";
import { t, type Lang } from "@/lib/i18n";
import { getContent, getSettings, getStock } from "@/lib/data";
import { Alert } from "@/components/AskForms";
import { Stock } from "@/components/Stock";
type P = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string>> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang } = await params, c = await getContent(lang as Lang); return { title: t(lang as Lang, "nav_stock"), description: c("stock.intro"), alternates: { canonical: `/${lang}/cars` } }; }
export default async function Cars({ params, searchParams }: P) {
  const lang = (await params).lang as Lang, sp = await searchParams, [c, s, cars] = await Promise.all([getContent(lang), getSettings(), getStock()]), one = (k: string) => (typeof sp[k] === "string" ? sp[k].slice(0, 60) : "");
  return <section className="page"><div className="wrap"><div className="head"><h1>{c("stock.title")}</h1><p>{c("stock.intro")}</p></div><Stock lang={lang} cars={cars} fin={s.finance} init={{ q: one("q"), make: one("make"), body: one("body"), fuel: one("fuel"), max: one("max"), sort: one("sort") }} />
    <div className="panel alert-box" id="alert"><div><h2>{t(lang, "alert_t")}</h2><p>{t(lang, "alert_d")}</p></div><Alert lang={lang} /></div></div></section>;
}
