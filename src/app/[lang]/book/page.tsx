import type { Metadata } from "next";
import Link from "next/link";
import { money, t, type Lang } from "@/lib/i18n";
import { getContent, getStock } from "@/lib/data";
import { availability } from "@/lib/slots";
import { kosovoDay } from "@/lib/time";
import { title } from "@/lib/stock";
import { Drive } from "@/components/Drive";
type P = { params: Promise<{ lang: string }>; searchParams: Promise<{ car?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang } = await params, c = await getContent(lang as Lang); return { title: c("drive.title"), description: c("drive.intro"), alternates: { canonical: `/${lang}/book` } }; }
export default async function Book({ params, searchParams }: P) {
  const lang = (await params).lang as Lang, sp = await searchParams, [c, all] = await Promise.all([getContent(lang), getStock()]), cars = all.filter((x) => x.status !== "sold"), first = cars.find((x) => x.slug === sp.car) || cars[0], av = first && (await availability(first.id, ""));
  return <section className="page"><div className="wrap"><div className="head"><h1>{c("drive.title")}</h1><p>{c("drive.intro")}</p></div>{first ? <Drive lang={lang} today={kosovoDay()} first={first.slug} init={av!} cars={cars.map((x) => ({ slug: x.slug, name: title(x), sub: `${x.year} · ${money(lang, x.price)}`, img: x.photos[0] || "" }))} /> : <p className="none">{t(lang, "none")} <Link href={`/${lang}/cars#alert`}>{t(lang, "alert_btn")}</Link></p>}</div></section>;
}
