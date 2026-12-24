"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
/** On phones, the next step stays within thumb reach once the first screen has scrolled away. */
export function BookBar({ lang, label, wa }: { lang: string; label: string; wa: string }) {
  const path = usePathname(), [show, setShow] = useState(false), m = path.match(/\/cars\/([^/]+)$/), busy = /\/(book|request|sell)(\/|$)/.test(path);
  useEffect(() => { const f = () => setShow(scrollY > innerHeight * 0.7); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, [path]);
  return busy ? null : <div className={"book-bar" + (show ? " on" : "")} inert={!show}><Link className="btn btn-main" href={`/${lang}/book${m ? "?car=" + m[1] : ""}`}>{label}</Link>{wa && <a className="btn btn-line" href={wa} target="_blank" rel="noopener">WhatsApp</a>}</div>;
}
