"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { money, t, type Lang } from "@/lib/i18n";
import { isPhoto, monthly, title, type Car, type Finance as Fin } from "@/lib/stock";
import { Scale } from "./Scale";
export function Finance({ lang, fin, cars, fine }: { lang: Lang; fin: Fin; cars: (Pick<Car, "id" | "slug" | "make" | "model" | "price"> & { img?: string })[]; fine: string }) {
  const [slug, setSlug] = useState(cars[0]?.slug), [down, setDown] = useState(fin.down), [term, setTerm] = useState(fin.term), c = cars.find((x) => x.slug === slug) || cars[0]; if (!c) return null;
  const m = monthly(c.price, fin, down, term), first = Math.round((c.price * down) / 100);
  const calc = <div className="fin">{cars.length > 1 && <label className="field"><span>{t(lang, "which_car")}</span><select value={c.slug} onChange={(e) => setSlug(e.target.value)}>{cars.map((x) => <option key={x.id} value={x.slug}>{title(x)}, {money(lang, x.price)}</option>)}</select></label>}
    <Scale label={t(lang, "down")} value={down} min={fin.downMin} max={fin.downMax} step={5} show={`${down}%, ${money(lang, first)}`} set={setDown} /><Scale label={t(lang, "term")} value={term} min={fin.termMin} max={fin.termMax} step={6} show={t(lang, "months", { n: term })} set={setTerm} />
    <p className="fin-m num" aria-live="polite"><b>{money(lang, m)}</b> {t(lang, "per_month")}</p><dl className="fin-r num"><div><dt>{t(lang, "loan")}</dt><dd>{money(lang, c.price - first)}</dd></div><div><dt>{t(lang, "total")}</dt><dd>{money(lang, first + m * term)}</dd></div></dl>
    <Link className="btn btn-main" href={`/${lang}/cars/${c.slug}?down=${down}&term=${term}#ask`}>{t(lang, "ask_offer")}</Link><p className="fine">{fine}</p></div>;
  return c.img === undefined ? calc : <div className="fin-two"><figure key={c.slug}>{c.img && <Image src={c.img} alt="" fill sizes="(max-width: 1020px) 94vw, 700px" unoptimized={isPhoto(c.img)} />}<figcaption><b>{title(c)}</b><span className="num">{money(lang, c.price)}</span></figcaption></figure><div className="panel">{calc}</div></div>;
}
