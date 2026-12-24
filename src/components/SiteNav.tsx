"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { LANGS, t, type Lang } from "@/lib/i18n";
import { Logo } from "./Logo";
export function SiteNav({ lang, name }: { lang: Lang; name: string }) {
  const [open, setOpen] = useState(false), [down, setDown] = useState(false), path = usePathname() || "/" + lang, q = useSearchParams().toString();
  useEffect(() => { const f = () => setDown(scrollY > 30); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  const links: [string, string][] = [[`/${lang}/cars`, t(lang, "nav_stock")], [`/${lang}#finance`, t(lang, "nav_finance")], [`/${lang}/sell`, t(lang, "nav_sell")], [`/${lang}#visit`, t(lang, "nav_visit")]];
  return <header className={(down || open ? "solid" : "") + (path === "/" + lang ? " home" : "")}><div className="nav wrap">
    <Link href={"/" + lang} className="nav-logo"><Logo name={name} /></Link><nav className="nav-links" aria-label={t(lang, "menu")}>{links.map(([h, l]) => <Link key={h} href={h} aria-current={path.startsWith(h) ? "page" : undefined}>{l}</Link>)}</nav>
    <div className="nav-end"><div className="lang" role="group" aria-label={t(lang, "language")}>{LANGS.map((l) => <Link key={l} href={path.replace(/^\/(sq|en|de)(?=\/|$)/, "/" + l) + (q ? "?" + q : "")} hrefLang={l} aria-current={l === lang ? "true" : undefined}>{l.toUpperCase()}</Link>)}</div><Link className="btn btn-main btn-s" href={`/${lang}/book`}>{t(lang, "nav_cta")}</Link>
      <button type="button" className="menu-btn" aria-label={t(lang, "menu")} aria-expanded={open} aria-controls="mnav" onClick={() => setOpen(!open)}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={open ? "M5 5 19 19M19 5 5 19" : "M4 8h16M4 16h16"} /></svg></button></div></div>
    <nav id="mnav" className={"nav-mobile" + (open ? " open" : "")} aria-label={t(lang, "menu")}>{[...links, [`/${lang}/manage`, t(lang, "nav_manage")]].map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)}>{l}</Link>)}</nav></header>;
}
