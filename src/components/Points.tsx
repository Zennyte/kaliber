"use client";
import { useEffect, useRef, useState } from "react";
/** 160 checks as 160 marks. They light up while you scroll and the four parts take turns. */
export function Points({ title, intro, items }: { title: string; intro: string; items: [string, string][] }) {
  const box = useRef<HTMLElement>(null), [n, setN] = useState(160);
  useEffect(() => { let q = 0; const f = () => { q = 0; const b = box.current; if (!b) return; const r = b.getBoundingClientRect(), p = (innerHeight * 0.55 - r.top) / (r.height - innerHeight * 0.75); setN(Math.round(Math.min(1, Math.max(0, p)) * 160)); }, a = () => { if (!q) q = requestAnimationFrame(f); }; f(); addEventListener("scroll", a, { passive: true }); addEventListener("resize", a); return () => { removeEventListener("scroll", a); removeEventListener("resize", a); cancelAnimationFrame(q); }; }, []);
  const at = Math.min(3, Math.floor(n / 40.01));
  return <section className="points" id="check" ref={box}><div className="pt-pin"><div className="pt-a"><p className="pt-n num" aria-hidden="true">{n}</p><div className="pt-g" aria-hidden="true">{Array.from({ length: 160 }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</div></div>
    <div className="pt-b"><h2>{title}</h2><p className="pt-i">{intro}</p><ul>{items.map(([h, d], i) => <li key={i} className={i === at && n > 0 ? "on" : ""}><h3>{h}</h3><p>{d}</p></li>)}</ul></div></div></section>;
}
