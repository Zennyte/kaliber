"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { money, num, t, type Key, type Lang } from "@/lib/i18n";
import { isPhoto, monthly, title, type Car, type Finance } from "@/lib/stock";
/** The whole stock on one wall: the names are the menu, the picture behind them is the car you point at. */
export function Garage({ lang, fin, cars, head, all }: { lang: Lang; fin: Finance; cars: Car[]; head: string; all: string }) {
  const [i, setI] = useState(0), [seen, setSeen] = useState<number[]>([0]), c = cars[i]; if (!c) return null;
  const pick = (n: number) => { setI(n); setSeen((s) => (s.includes(n) ? s : [...s, n])); };
  return <section className="garage" id="stock"><div className="gr-pics" aria-hidden="true">{cars.map((x, n) => seen.includes(n) && x.photos[0] ? <Image key={x.id} src={x.photos[0]} alt="" fill sizes="100vw" className={n === i ? "on" : ""} unoptimized={isPhoto(x.photos[0])} /> : null)}</div>
    <div className="gr-in"><h2>{head}</h2>
      <ul className="gr-list">{cars.map((x, n) => <li key={x.id} className={n === i ? "on" : ""}><button type="button" aria-pressed={n === i} onClick={() => pick(n)} onPointerEnter={(e) => { if (e.pointerType === "mouse") pick(n); }} onFocus={() => pick(n)}><span>{title(x)}</span><b className="num">{money(lang, x.price)}</b></button></li>)}</ul>
      <div className="gr-now" key={c.id}><p className="gr-km num"><span><b>{c.hp}</b> {t(lang, "hp")}</span><span><b>{c.year}</b></span><span><b>{num(lang, c.km)}</b> km</span><span><b>{t(lang, ("f_" + c.fuel) as Key)}</b></span></p>
        <p className="gr-act"><Link className="btn btn-main" href={`/${lang}/cars/${c.slug}`}>{t(lang, "from_m", { m: money(lang, monthly(c.price, fin)) })}</Link><Link className="btn btn-glass" href={`/${lang}/cars`}>{all}</Link></p></div></div></section>;
}
