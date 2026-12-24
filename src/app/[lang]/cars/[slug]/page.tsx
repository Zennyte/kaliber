import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LANGS, money, num, t, type Key, type Lang } from "@/lib/i18n";
import { getCar, getContent, getSettings, getStock, L } from "@/lib/data";
import { siteUrl, waLink } from "@/lib/outbox";
import { CHECKS, monthly, title } from "@/lib/stock";
import { Hold, Question } from "@/components/AskForms";
import { Badge, CarCard } from "@/components/CarCard";
import { Finance } from "@/components/Finance";
import { Gallery } from "@/components/Gallery";
type P = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<{ down?: string; term?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang, slug } = await params, c = await getCar(slug); if (!c) return {}; return { title: `${title(c)} ${c.year}`, description: L(c, "desc", lang), alternates: { canonical: `/${lang}/cars/${slug}`, languages: Object.fromEntries(LANGS.map((l) => [l, `/${l}/cars/${slug}`])) }, openGraph: { images: c.photos.slice(0, 1) } }; }
export default async function CarPage({ params, searchParams }: P) {
  const { lang: lg, slug } = await params, lang = lg as Lang, sp = await searchParams, [c, s, x, all] = await Promise.all([getCar(slug), getSettings(), getContent(lang), getStock()]); if (!c) notFound();
  const w = (k: Key, v = {}) => t(lang, k, v), on = c.status !== "sold", co = s.company, fin = s.finance, down = Math.min(fin.downMax, Math.max(fin.downMin, Number(sp.down) || 0)), term = Math.min(fin.termMax, Math.max(fin.termMin, Number(sp.term) || 0)), offer = Number(sp.term) ? { down, term, text: `${w("ask_offer")}: ${title(c)}, ${down}% ${w("down").toLowerCase()}, ${w("months", { n: term })}, ${money(lang, monthly(c.price, fin, down, term))} ${w("per_month")}.` } : undefined;
  const sim = all.filter((o) => o.id !== c.id && o.status !== "sold").sort((a, b) => Number(b.body === c.body) - Number(a.body === c.body) || Math.abs(a.price - c.price) - Math.abs(b.price - c.price)).slice(0, 3), notes = CHECKS.filter((k) => c.checks[k]?.s && c.checks[k].s !== "ok").length;
  const spec: [string, string][] = ([[w("year"), String(c.year)], [w("km"), num(lang, c.km) + " km"], [w("power"), c.hp ? `${c.hp} ${w("hp")} (${Math.round(c.hp * 0.7355)} kW)` : ""], [w("acc"), c.acc ? `${lang === "en" ? c.acc : String(c.acc).replace(".", ",")} s` : ""], [w("engine"), c.engine], [w("fuel"), w(("f_" + c.fuel) as Key)], [w("gearbox"), [w(("g_" + c.gearbox) as Key), c.gear_note].filter(Boolean).join(", ")], [w("drive"), w(("d_" + c.drive) as Key)], [w("body"), w(("b_" + c.body) as Key)], [w("color"), L(c, "color", lang)], [w("seats"), String(c.seats)], [w("owners"), String(c.owners)], [w("service"), L(c, "service", lang)], [w("warranty"), w("months", { n: c.warranty })]] as [string, string][]).filter((r) => r[1]);
  const ld = { "@context": "https://schema.org", "@type": "Car", name: `${title(c)} ${c.year}`, brand: c.make, model: c.model, vehicleModelDate: String(c.year), mileageFromOdometer: { "@type": "QuantitativeValue", value: c.km, unitCode: "KMT" }, image: c.photos.map((p) => siteUrl() + p), color: c.color_en, offers: { "@type": "Offer", price: c.price, priceCurrency: "EUR", availability: on ? "https://schema.org/InStock" : "https://schema.org/SoldOut", url: `${siteUrl()}/${lang}/cars/${c.slug}` } };
  return <>{co.live && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
    <section className="page"><div className="wrap"><p className="crumb"><Link href={`/${lang}/cars`}>← {w("all_cars")}</Link></p><div className="one">
      <div className="one-l"><Gallery lang={lang} photos={c.photos} alt={title(c)}><Badge c={c} lang={lang} /></Gallery>
        <p className="one-desc">{L(c, "desc", lang)}</p>
        <h2>{w("specs")}</h2><dl className="spec num">{spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {c.equipment && <><h2>{w("equipment")}</h2><ul className="eq">{c.equipment.split(",").map((e) => <li key={e}>{w(("e_" + e) as Key)}</li>)}</ul></>}
        <div className="report"><div className="report-h"><h2>{w("report")}</h2><p>{w("report_sub")}</p><p className="num report-n"><b>{s.rules.points - notes}</b>/{s.rules.points}</p></div><ul>{CHECKS.map((k) => { const r = c.checks[k] || { s: "ok" }; return <li key={k} className={"ck-" + r.s}><b>{w(("c_" + k) as Key)}</b><span>{r.n || w(r.s)}</span></li>; })}</ul></div></div>
      <aside className="one-r"><div className="panel buy"><h1>{c.make}<br />{c.model}</h1><p className="buy-sub num">{[c.gen, c.year, num(lang, c.km) + " km"].filter(Boolean).join(" · ")}</p><p className="buy-p num">{c.old_price && on && <s>{money(lang, c.old_price)}</s>}{money(lang, c.price)}</p>
          {on ? <><Link className="btn btn-main" href={`/${lang}/book?car=${c.slug}`}>{w("book_drive")}</Link>{co.whatsapp && <a className="btn btn-line" href={waLink(co.whatsapp, w("wa_msg", { x: `${title(c)} (${siteUrl()}/${lang}/cars/${c.slug})` }))} target="_blank" rel="noopener">{w("wa_us")}</a>}<p className="fine">{x("stock.intro")}</p></> : <><p className="none">{w("err_car")}</p><Link className="btn btn-main" href={`/${lang}/cars`}>{w("see_stock")}</Link></>}</div>
        {on && <div className="panel"><h2 className="h-s">{x("finance.title")}</h2><Finance lang={lang} fin={fin} cars={[{ id: c.id, slug: c.slug, make: c.make, model: c.model, price: c.price }]} fine={x("finance.fine")} /></div>}</aside></div>
      {on && <div className="asks" id="ask"><div className="panel"><h2 className="h-s">{w("ask")}</h2><Question key={sp.term + "/" + sp.down} lang={lang} car={c.slug} fin={offer} /></div>{c.status === "available" && <div className="panel"><h2 className="h-s">{w("hold")}</h2><p>{x("hold.text")}</p><Hold lang={lang} car={c.slug} hours={s.rules.holdHours} /></div>}</div>}
      {sim.length > 0 && <div className="sim"><h2>{w("similar")}</h2><div className="cars">{sim.map((o) => <CarCard key={o.id} c={o} lang={lang} fin={fin} />)}</div></div>}</div></section></>;
}
