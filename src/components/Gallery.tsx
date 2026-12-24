"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import { isPhoto } from "@/lib/stock";
export function Gallery({ lang, photos, alt, children }: { lang: Lang; photos: string[]; alt: string; children?: React.ReactNode }) {
  const [i, setI] = useState(0), dlg = useRef<HTMLDialogElement>(null), n = photos.length, go = (d: number) => setI((i + d + n) % n), nav = (e: React.KeyboardEvent) => { if (n > 1 && e.key === "ArrowRight") go(1); if (n > 1 && e.key === "ArrowLeft") go(-1); }, x = useRef(0);
  if (!n) return <div className="gal"><div className="gal-main">{children}</div></div>;
  return <div className="gal" onKeyDown={nav}><div className="gal-main" onTouchStart={(e) => { x.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x.current; if (n > 1 && Math.abs(d) > 40) go(d < 0 ? 1 : -1); }}>
      <button type="button" className="gal-open" aria-label={t(lang, "all_photos")} onClick={() => dlg.current?.showModal()}><Image src={photos[i]} alt={`${alt}, ${t(lang, "photo_n", { n: i + 1 })}`} fill priority sizes="(max-width: 1000px) 100vw, 800px" unoptimized={isPhoto(photos[i])} /></button>{children}
      {n > 1 && <><button type="button" className="gal-b l" aria-label={t(lang, "prev")} onClick={() => go(-1)}>←</button><button type="button" className="gal-b r" aria-label={t(lang, "next")} onClick={() => go(1)}>→</button><span className="gal-n num">{i + 1} / {n}</span></>}</div>
    {n > 1 && <div className="gal-th">{photos.map((p, k) => <button type="button" key={p} aria-pressed={k === i} aria-label={t(lang, "photo_n", { n: k + 1 })} onClick={() => setI(k)}><Image src={p} alt="" fill sizes="110px" unoptimized={isPhoto(p)} /></button>)}</div>}
    <dialog ref={dlg} className="light" aria-label={alt} onClick={() => dlg.current?.close()}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photos[i]} alt={alt} loading="lazy" /><button type="button" className="btn btn-glass btn-s">{t(lang, "close")}</button></dialog></div>;
}
