import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { LANGS, nCars, t, type Lang } from "@/lib/i18n";
import { getContent, getHours, getSettings, getStock } from "@/lib/data";
import { openState } from "@/lib/slots";
import { dayName } from "@/lib/avail";
import { fmtDate, kosovoDay, kosovoTime, weekday } from "@/lib/time";
import { siteUrl, waLink } from "@/lib/outbox";
import { Garage } from "@/components/Garage";
import { Points } from "@/components/Points";
import { Finance } from "@/components/Finance";
import { Showroom } from "@/components/Showroom";
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> { const { lang } = await params; return { alternates: { canonical: "/" + lang, languages: { ...Object.fromEntries(LANGS.map((l) => [l, "/" + l])), "x-default": "/sq" } } }; }
export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, today = kosovoDay(), [c, s, stock, h, open] = await Promise.all([getContent(lang), getSettings(), getStock(), getHours(), openState()]), co = s.company, live = stock.filter((x) => x.status !== "sold"), feat = [...live.filter((x) => x.featured), ...live.filter((x) => !x.featured)].slice(0, 6), wd = new Date(today + "T00:00:00Z").getUTCDay(), en = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const ld = { "@context": "https://schema.org", "@type": "AutoDealer", name: `${co.name} ${co.tagline}`, url: siteUrl(), image: siteUrl() + "/img/og.jpg", telephone: co.phone || undefined, email: co.email || undefined, address: { "@type": "PostalAddress", streetAddress: co.address, addressLocality: co.city, addressCountry: "XK" }, openingHoursSpecification: h.week.map((x, i) => x && { "@type": "OpeningHoursSpecification", dayOfWeek: en[i], opens: x.open, closes: x.close }).filter(Boolean) };
  return <>
    {co.live && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
    <Showroom lang={lang} title={c("hero.title")} lead={c("hero.lead")} note={c("hero.note")} credit="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" />
    <Garage lang={lang} fin={s.finance} cars={feat} head={c("stock.title")} all={`${t(lang, "all_cars")}, ${nCars(lang, live.length)}`} />
    <Points title={c("check.title")} intro={c("check.intro")} items={[1, 2, 3, 4].map((i) => [c(`check.${i}.t`), c(`check.${i}.d`)])} />
    <section className="block fin-big" id="finance"><div className="wrap"><div className="head"><h2>{c("finance.title")}</h2><p>{c("finance.intro")}</p></div><Finance lang={lang} fin={s.finance} cars={live.map(({ id, slug, make, model, price, photos }) => ({ id, slug, make, model, price, img: photos[0] || "" }))} fine={c("finance.fine")} /></div></section>
    <section className="band swap"><div className="wrap"><div><h2>{c("sell.title")}</h2><p>{c("sell.intro")}</p></div><Link className="btn btn-main" href={`/${lang}/sell`}>{t(lang, "nav_sell")}</Link></div></section>
    <section className="block" id="visit"><div className="wrap two-col"><div><div className="head side"><h2>{c("visit.title")}</h2><p>{co.address}{co.city && !co.address.includes(co.city) && `, ${co.city}`}</p><p>{c("visit.park")}</p></div><p className="acts">{(co.mapUrl || co.address) && <a className="btn btn-line" href={co.mapUrl || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${co.name} ${co.address}`)} target="_blank" rel="noopener">{t(lang, "map")}</a>}{co.phone && <a className="btn btn-line" href={"tel:" + co.phone.replace(/[^\d+]/g, "")}>{co.phone}</a>}{co.whatsapp && <a className="btn btn-line" href={waLink(co.whatsapp)} target="_blank" rel="noopener">WhatsApp</a>}{co.instagram && <a className="btn btn-line" href={"https://instagram.com/" + co.instagram} target="_blank" rel="noopener">Instagram</a>}</p>
      <p className={"now" + (open.open ? " is-open" : "")}>{open.open ? t(lang, "open_now", { t: open.until }) : open.day ? t(lang, "opens", { d: dayName(open.day, today, lang, true).toLowerCase(), t: open.at }) : t(lang, "closed")}</p>
      <dl className="hours num">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const x = h.week[d]; return <div key={d} className={d === wd ? "is-today" : ""}><dt>{weekday(d, lang)[0].toUpperCase() + weekday(d, lang).slice(1)}</dt><dd>{x ? `${x.open} – ${x.close}` : t(lang, "closed")}</dd></div>; })}</dl>{h.special.filter((x) => x.day >= today).slice(0, 4).map((x) => <p key={x.day} className="special"><b>{fmtDate(kosovoTime(x.day, "12:00")!, lang)}:</b> {x.open_at ? `${x.open_at} – ${x.close_at}` : t(lang, "closed")}{x.note && `, ${x.note}`}</p>)}</div>
      <div className="faq"><h2>{t(lang, "faq")}</h2>{[1, 2, 3, 4].map((i) => <details key={i} open={i === 1}><summary>{c(`faq.${i}.q`)}</summary><p>{c(`faq.${i}.a`)}</p></details>)}</div></div></section></>;
}
