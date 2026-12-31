"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { t, type Lang } from "@/lib/i18n";
import { Logo } from "./Logo";
import { Prefs } from "./Prefs";
export function SiteNav({ lang, name }: { lang: Lang; name: string }) {
  // on phones the window grows when the address bar goes away; heights keep the size the page opened with, so no picture zooms
  useEffect(() => { let w = 0; const f = () => { const o = innerWidth > innerHeight ? 2 : 1; if (o === w) return; w = o; document.documentElement.style.setProperty("--svh", innerHeight / 100 + "px"); }; if (!matchMedia("(pointer: coarse)").matches) return; f(); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const [down, setDown] = useState(false), path = usePathname() || "/" + lang, q = useSearchParams().toString();
  useEffect(() => { const f = () => setDown(scrollY > 30); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  const links: [string, string][] = [[`/${lang}/cars`, t(lang, "nav_stock")], [`/${lang}#finance`, t(lang, "nav_finance")], [`/${lang}/sell`, t(lang, "nav_sell")], [`/${lang}#visit`, t(lang, "nav_visit")]];
  const item = ([h, l]: [string, string]) => <Link key={h} href={h} aria-current={path.startsWith(h) ? "page" : undefined}><i aria-hidden="true" /><span>{l}</span></Link>;
  return <><header className={"kt" + (path === "/" + lang ? " home" : "")}><Link href={"/" + lang} className="nav-logo"><Logo name={name} /></Link><Prefs lang={lang} path={path} q={q} base="day" /></header>
    <nav className={"dash" + (down ? " down" : "")} aria-label={t(lang, "menu")}>{links.slice(0, 2).map(item)}<Link href={`/${lang}/book`} className="dash-go"><span>{t(lang, "nav_cta")}</span></Link>{links.slice(2).map(item)}</nav></>;
}
