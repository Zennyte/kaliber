"use client";
import Image from "next/image";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { bookDrive } from "@/lib/actions";
import { dayName } from "@/lib/avail";
import { t, type Key, type Lang } from "@/lib/i18n";
import { isPhoto } from "@/lib/stock";
import { dayParts } from "@/lib/time";
type Avail = { day: string; days: { d: string; state: "open" | "full" | "closed" }[]; slots: { t: string; free: boolean }[] };
/** Test drive in three steps: the car, the time, your name. */
export function Drive({ lang, cars, init, first, today }: { lang: Lang; cars: { slug: string; name: string; sub: string; img: string }[]; init: Avail; first: string; today: string }) {
  const [car, setCar] = useState(first), [day, setDay] = useState(init.day), [d, setD] = useState(init), [time, setTime] = useState(""), [busy, setBusy] = useState(false), [state, action, pending] = useActionState(bookDrive, null), start = useRef(true), strip = useRef<HTMLDivElement>(null), carsBox = useRef<HTMLDivElement>(null), gone = state?.gone || 0;
  useEffect(() => {
    if (start.current) { start.current = false; return; }
    const c = new AbortController(); startTransition(() => setBusy(true));
    fetch(`/api/slots?${new URLSearchParams({ car, day })}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((x: Avail | null) => { setBusy(false); if (!x) return; setD(x); if (x.day !== day) setDay(x.day); setTime((o) => (x.slots.some((s) => s.t === o && s.free) ? o : "")); }).catch(() => {}); return () => c.abort();
  }, [car, day, gone]);
  useEffect(() => { for (const [b] of [[strip], [carsBox]]) { const s = b.current, on = s?.querySelector<HTMLElement>("[aria-pressed=true]"); if (s && on) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.clientWidth / 2; } }, [day]);
  const w = (k: Key) => t(lang, k), f = state?.fields || {}, bad = (k: string) => (f[k] ? { "aria-invalid": true as const, "aria-describedby": "d-" + k } : {}), msg = (k: string) => f[k] && <span className="bad" id={"d-" + k}>{f[k]}</span>, st = d.days.find((x) => x.d === day)?.state, cur = cars.find((c) => c.slug === car);
  return <div className="drive">
    <div className="drive-l"><fieldset><legend>{w("q_car")}</legend><div className="pick-cars" ref={carsBox}>{cars.map((c) => <button type="button" key={c.slug} aria-pressed={car === c.slug} onClick={() => setCar(c.slug)}><span>{c.img && <Image src={c.img} alt="" fill sizes="190px" unoptimized={isPhoto(c.img)} />}</span><b>{c.name}</b><small className="num">{c.sub}</small></button>)}</div></fieldset>
      <fieldset><legend>{w("q_day")}</legend><div className="days" ref={strip}>{d.days.map((x) => { const p = dayParts(x.d, lang); return <button type="button" key={x.d} aria-pressed={day === x.d} disabled={x.state === "closed"} className={x.state} aria-label={dayName(x.d, today, lang) + (x.state === "open" ? "" : ", " + w(x.state as Key))} onClick={() => setDay(x.d)}><span>{x.d === today ? w("today") : p.wd}</span><b className="num">{p.d}</b><small>{x.state === "open" ? p.m : w(x.state as Key)}</small></button>; })}</div></fieldset>
      <fieldset aria-busy={busy}><legend>{w("q_time")}</legend>{st === "open" ? <div className="slots">{d.slots.map((s) => <button type="button" key={s.t} className="num" disabled={!s.free} aria-pressed={time === s.t} onClick={() => setTime(s.t)}>{s.t}</button>)}</div> : <p className="none">{w("day_full")}</p>}</fieldset></div>
    <form action={action} noValidate className="panel drive-r" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="car" value={car} /><input type="hidden" name="day" value={day} /><input type="hidden" name="time" value={time} /><input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
      <div className="drive-sum"><b>{cur?.name}</b><p className="num">{dayName(day, today, lang)}{time && `, ${time}`}</p></div>
      <label className="field"><span>{w("name")}</span><input name="name" autoComplete="name" maxLength={90} {...bad("name")} />{msg("name")}</label><label className="field"><span>{w("phone")}</span><input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="+383 4x xxx xxx" {...bad("phone")} />{msg("phone")}</label><label className="field"><span>{w("email")}<small> {w("optional")}</small></span><input name="email" type="email" autoComplete="email" maxLength={120} {...bad("email")} />{msg("email")}</label>
      <label className="chk"><input type="checkbox" name="license" />{w("license")}</label><p className="err" role="alert">{state?.error}</p><button className="btn btn-main" disabled={pending || !time}>{pending ? w("sending") : time ? w("book_drive") : w("pick_time")}</button></form></div>;
}
