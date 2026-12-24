"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
type New = { n: number; latest: { id: string; ref: string; name: string; info: string } | null };
/** While the panel is open anywhere, a new booking rings, shows a banner and (if allowed) a phone or computer notification. */
export function LiveAlerts({ first, words }: { first: New; words: { got: string; open: string; allow: string } }) {
  const router = useRouter(), last = useRef(first.latest?.id), [hit, setHit] = useState<New["latest"]>(null), [ask, setAsk] = useState(false);
  useEffect(() => {
    const first = setTimeout(() => setAsk("Notification" in window && Notification.permission === "default"), 0);
    const check = async () => {
      const r = await fetch("/admin/api/new", { cache: "no-store" }).catch(() => null);
      if (!r?.ok) return;
      const d: New = await r.json();
      document.title = document.title.replace(/^\(\d+\) /, ""); if (d.n) document.title = `(${d.n}) ${document.title}`;
      if (d.latest && d.latest.id !== last.current) {
        last.current = d.latest.id; setHit(d.latest); router.refresh();
        try { const c = new AudioContext(); [880, 1175].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g).connect(c.destination); const t = c.currentTime + i * 0.18; g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.start(t); o.stop(t + 0.55); }); } catch {}
        try { if ("Notification" in window && Notification.permission === "granted") { const x = new Notification(words.got, { body: `${d.latest.info}, ${d.latest.name} (${d.latest.ref})`, icon: "/icon.svg" }), id = d.latest.id; x.onclick = () => { window.focus(); router.push("/admin/requests/" + id); }; } } catch {}
      }
    };
    const id = setInterval(check, 45000); const vis = () => { if (!document.hidden) check(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearTimeout(first); clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [router, words.got]);
  return <>
    {hit && <Link href={"/admin/requests/" + hit.id} onClick={() => setHit(null)} role="alert" className="noprint fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-ember px-5 py-4 font-semibold text-white shadow-xl"><span>{words.got}: {hit.info}, {hit.name}</span><u>{words.open}</u></Link>}
    {ask && <button type="button" className="text-left text-[14px] text-white/80 underline" onClick={() => Notification.requestPermission().then(() => setAsk(false))}>{words.allow}</button>}
  </>;
}
