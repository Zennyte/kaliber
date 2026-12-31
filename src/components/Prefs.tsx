"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LANGS, type Lang } from "@/lib/i18n";
const NAME: Record<string, string> = { sq: "Shqip", en: "English", de: "Deutsch" }, WORD: Record<string, string> = { sq: "Gjuha", en: "Language", de: "Sprache" };
const TO = { day: { sq: "Kalo në ditë", en: "Switch to day", de: "Zum Tagmodus" }, night: { sq: "Kalo në natë", en: "Switch to night", de: "Zum Nachtmodus" } } as Record<string, Record<string, string>>;
/** One language button and the day/night switch. The choice is a cookie, so the server already sends the right look. */
export function Prefs({ lang, path, q, base }: { lang: Lang; path: string; q: string; base: "day" | "night" }) {
  const [open, setOpen] = useState(false), [alt, setAlt] = useState(false), box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  const night = (base === "night") !== alt;
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setAlt(document.documentElement.dataset.mode === "alt"); const f = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f); }, []);
  useEffect(() => { const f = (e: Event) => { const n = (e as CustomEvent).detail === "night"; if (n !== ((base === "night") !== (document.documentElement.dataset.mode === "alt"))) put(!(document.documentElement.dataset.mode === "alt")); }; addEventListener("setmode", f); return () => removeEventListener("setmode", f); });
  function put(a: boolean) { const h = document.documentElement; if (a) h.dataset.mode = "alt"; else delete h.dataset.mode; document.cookie = `mode=${a ? "alt" : "base"};path=/;max-age=31536000;samesite=lax`; setAlt(a); dispatchEvent(new CustomEvent("mode", { detail: (base === "night") !== a ? "night" : "day" })); }
  function flip(e: React.MouseEvent) {
    const d = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } }, h = document.documentElement;
    if (!d.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return put(!alt);
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); h.style.setProperty("--vx", r.left + r.width / 2 + "px"); h.style.setProperty("--vy", r.top + r.height / 2 + "px"); h.classList.add("vt"); d.startViewTransition(() => put(!alt)).finished.finally(() => h.classList.remove("vt"));
  }
  return (
    <div className="prefs">
      <div className="pf-l" ref={box} onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } }}>
        <button type="button" ref={btn} className="pf-b" aria-expanded={open} aria-label={`${WORD[lang]}: ${NAME[lang]}`} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg><span>{WORD[lang]}</span></button>
        {open && <div className="pf-m">{LANGS.map((l) => <Link key={l} href={path.replace(/^\/(sq|en|de)(?=\/|$)/, "/" + l) + (q ? "?" + q : "")} hrefLang={l} lang={l} aria-current={l === lang ? "true" : undefined} onClick={() => setOpen(false)}>{NAME[l]}</Link>)}</div>}
      </div>
      <button type="button" className="pf-b pf-d" aria-label={TO[night ? "day" : "night"][lang]} title={TO[night ? "day" : "night"][lang]} onClick={flip}><svg viewBox="0 0 24 24" aria-hidden="true">{night ? <><circle cx="12" cy="12" r="4.4" /><path d="M12 2.5v2.600M12 18.900v2.600M2.500 12h2.600M18.900 12h2.600M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M18.700 5.300l-1.800 1.800M7.100 16.900l-1.800 1.800" /></> : <path d="M20 14.200A8.400 8.400 0 0 1 9.800 4a8.400 8.400 0 1 0 10.200 10.200z" fill="currentColor" stroke="none" />}</svg></button>
    </div>
  );
}
