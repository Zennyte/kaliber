import "../site.css";
import "../alt.css";
import "../garage.css";
import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { preload } from "react-dom";
import { notFound } from "next/navigation";
import { isLang, t, type Lang } from "@/lib/i18n";
import { getContent, getSettings } from "@/lib/data";
import { siteUrl, waLink } from "@/lib/outbox";
import { BookBar } from "@/components/BookBar";
import { SiteNav } from "@/components/SiteNav";
import { Logo } from "@/components/Logo";
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#0C1110", width: "device-width", initialScale: 1 };
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params; if (!isLang(lang)) return {};
  const [c, s] = await Promise.all([getContent(lang), getSettings()]), name = `${s.company.name} ${s.company.tagline}`;
  return { metadataBase: new URL(siteUrl()), title: { default: `${name} ${s.company.city} · ${c("hero.title")}`, template: `%s · ${name}` }, description: c("hero.lead"), openGraph: { title: `${name} ${s.company.city}`, description: c("hero.lead"), images: ["/img/og.jpg"], locale: lang, type: "website" }, robots: s.company.live ? undefined : { index: false, follow: false } };
}
export default async function LangLayout({ children, params }: P & { children: React.ReactNode }) {
  const { lang } = await params; if (!isLang(lang)) notFound();
  for (const f of ["michroma", "manrope"]) preload(`/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  const l = lang as Lang, { company: co } = await getSettings(), mode = (await cookies()).get("mode")?.value === "base" ? undefined : "alt", wa = co.whatsapp ? waLink(co.whatsapp) : "";
  return <html lang={l} data-mode={mode}><body><a className="skip" href="#main">{t(l, "skip")}</a>{!co.live && <div className="demo-bar">{t(l, "demo_bar")}</div>}
    <Suspense><SiteNav lang={l} name={co.name} /></Suspense><main id="main">{children}</main>
    <footer><div className="wrap foot"><div><Logo name={co.name} /><p>{[co.address, co.city && !co.address.includes(co.city) ? co.city : ""].filter(Boolean).join(", ")}{co.phone && <><br /><a href={"tel:" + co.phone.replace(/[^\d+]/g, "")}>{co.phone}</a></>}</p></div><nav aria-label={t(l, "menu")}><Link href={`/${l}/cars`}>{t(l, "all_cars")}</Link><Link href={`/${l}/book`}>{t(l, "nav_cta")}</Link><Link href={`/${l}/sell`}>{t(l, "nav_sell")}</Link><Link href={`/${l}/manage`}>{t(l, "nav_manage")}</Link><Link href={`/${l}/privacy`}>{t(l, "privacy")}</Link><Link href="/admin" prefetch={false} rel="nofollow">{t(l, "staff")}</Link></nav></div></footer>
    <BookBar lang={l} label={t(l, "nav_cta")} wa={wa} /></body></html>;
}
