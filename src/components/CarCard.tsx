import Image from "next/image";
import Link from "next/link";
import { money, num, t, type Key, type Lang } from "@/lib/i18n";
import { isPhoto, monthly, title, type Car, type Finance } from "@/lib/stock";
export function Badge({ c, lang }: { c: Car; lang: Lang }) { const k = c.status === "sold" ? "sold" : c.status === "reserved" ? "reserved" : c.fresh ? "fresh" : null; return k && <span className={"badge b-" + k}>{t(lang, k)}</span>; }
export function CarCard({ c, lang, fin, eager = false, children }: { c: Car; lang: Lang; fin: Finance; eager?: boolean; children?: React.ReactNode }) {
  return <article className={"car is-" + c.status}><Link href={`/${lang}/cars/${c.slug}`} className="car-ph" tabIndex={-1} aria-hidden="true">{c.photos[0] && <Image src={c.photos[0]} alt="" fill sizes="(max-width: 700px) 94vw, (max-width: 1100px) 46vw, 400px" priority={eager} unoptimized={isPhoto(c.photos[0])} />}<Badge c={c} lang={lang} /></Link>
    <div className="car-t"><h3><Link href={`/${lang}/cars/${c.slug}`}>{title(c)}</Link></h3><p className="num car-p">{money(lang, c.price)}</p></div>
    <ul className="car-s num"><li>{c.year}</li><li>{num(lang, c.km)} km</li><li>{c.hp} {t(lang, "hp")}</li><li>{t(lang, ("f_" + c.fuel) as Key)}</li></ul><div className="car-f">{c.status !== "sold" && <span className="num">{t(lang, "from_m", { m: money(lang, monthly(c.price, fin)) })}{c.old_price && <s>{money(lang, c.old_price)}</s>}</span>}{children}</div></article>;
}
