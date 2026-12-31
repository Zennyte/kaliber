"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { t, type Key, type Lang } from "@/lib/i18n";
import type { Mode, Paint, Showroom as Room, Spot, Trim, View } from "@/lib/showroom";

const PAINT: [Paint, string][] = [["green", "#0c5a3c"], ["silver", "#c4c8c8"], ["graphite", "#34383b"], ["red", "#a4141b"], ["blue", "#1b4596"], ["sand", "#c9ad7c"]], TRIM: [Trim, string][] = [["cognac", "#8a5230"], ["ivory", "#e3dacb"], ["green", "#14604a"], ["black", "#232527"]], VIEWS: View[] = ["front", "side", "rear", "wheel"];
const Icon = ({ d }: { d: string }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const I = { door: "M4 20V9l7-6h9v17zM4 12h16M15 15h2", light: "M9 5c6 0 9 3 9 7s-3 7-9 7c-2-2-3-4-3-7s1-5 3-7zM2 8h1.500M2 12h1M2 16h1.500", moon: "M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z", out: "M10 5H5v14h5M14 8l4 4-4 4M18 12H9", snd: "M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11", mute: "M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4" };

function Swatches<T extends string>({ lang, list, cur, pre, set, label }: { lang: Lang; list: [T, string][]; cur: T; pre: string; set: (v: T) => void; label: string }) {
  return <div className="sw" role="group" aria-label={label}><span>{label}</span><div>{list.map(([k, c]) => <button type="button" key={k} aria-pressed={cur === k} aria-label={t(lang, (pre + k) as Key)} title={t(lang, (pre + k) as Key)} style={{ "--c": c } as React.CSSProperties} onClick={() => set(k)} />)}</div></div>;
}
const Tog = ({ on, d, label, f }: { on: boolean; d: string; label: string; f: () => void }) => <button type="button" className="tog" aria-pressed={on} onClick={f}><Icon d={d} /><span>{label}</span></button>;
function Pedal({ cls, label, press }: { cls: string; label: string; press: (down: boolean) => void }) {
  return <button type="button" className={"ped " + cls} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(true); }} onPointerUp={() => press(false)} onPointerCancel={() => press(false)} onContextMenu={(e) => e.preventDefault()}>{label}</button>;
}

/** The hero: a car on a turntable that you can turn, repaint and sit in. The page works the same without it. */
export function Showroom({ lang, title, lead, note, credit }: { lang: Lang; title: string; lead: string; note: string; credit: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLElement>(null), room = useRef<Room | null>(null), angle = useRef<HTMLSpanElement>(null), spots = useRef<Partial<Record<Spot, HTMLButtonElement | null>>>({});
  const [state, setState] = useState<"wait" | "load" | "ready" | "none" | "ask">("wait"), [pct, setPct] = useState(0), [mode, setMode] = useState<Mode>("out"), [paint, setPaint] = useState<Paint>("green"), [trim, setTrim] = useState<Trim>("cognac"), [view, setView] = useState<View>("front");
  const [doors, setDoors] = useState(false), [lights, setLights] = useState(false), [night, setNight] = useState(false), [engine, setEngine] = useState(false), [gas, setGas] = useState(false), [kmh, setKmh] = useState(0), [muted, setMuted] = useState(false), [drove, setDrove] = useState(false), [touched, setTouched] = useState(false);
  const w = (k: Key) => t(lang, k), inside = mode === "in";

  const boot = useCallback(async () => {
    const c = canvas.current; if (!c || room.current) return; setState("load");
    try {
      const phone = matchMedia("(max-width: 820px)").matches, still = matchMedia("(prefers-reduced-motion: reduce)").matches, [{ Showroom: R }] = await Promise.all([import("@/lib/showroom"), document.fonts.load("20px Michroma").catch(() => {})]);
      const r = new R(c, { url: "/3d/car.glb", phone, still, onMode: setMode, onProgress: (p) => setPct(Math.round(p * 100)), onAngle: (d) => { if (angle.current) angle.current.textContent = String(d).padStart(3, "0") + "°"; }, onSpeed: (s) => { setKmh(s); if (s > 60) setDrove(true); }, onSpot: (k, x, y, seen) => { const b = spots.current[k]; if (b) { b.style.transform = `translate(${x}px, ${y}px)`; b.classList.toggle("on", seen); } } });
      room.current = r; if (still) r.resume(); await r.load(); if (room.current !== r) return; r.resize(); if (still) r.tick(0.016); else r.start(); setState("ready");
    } catch { room.current = null; setState("none"); }
  }, []);
  useEffect(() => {
    const c = canvas.current!, b = box.current!, save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData; let id = 0;
    const go = () => { if (save) setState("ask"); else boot(); }, idle = window.requestIdleCallback; if (typeof idle === "function") id = idle(go, { timeout: 1200 }); else id = window.setTimeout(go, 300);
    const ro = new ResizeObserver(() => room.current?.resize()); ro.observe(c);
    const io = new IntersectionObserver((e) => { const r = room.current; if (!r?.ready) return; if (e[0].isIntersecting && !document.hidden && !r.o.still) r.start(); else r.stop(); }, { threshold: 0.02 }); io.observe(b);
    const vis = () => { const r = room.current; if (!r?.ready || r.o.still) return; if (document.hidden) r.stop(); else r.start(); }; document.addEventListener("visibilitychange", vis);
    return () => { if (typeof idle === "function") cancelIdleCallback(id); else clearTimeout(id); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", vis); room.current?.dispose(); room.current = null; document.documentElement.removeAttribute("data-car"); };
  }, [boot]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setNight(document.documentElement.dataset.mode === "alt"); }, []);
  const leave = useCallback(() => { room.current?.leave(); setEngine(false); setGas(false); }, []);
  useEffect(() => { const h = document.documentElement; if (mode === "out") h.removeAttribute("data-car"); else h.setAttribute("data-car", mode); if (mode !== "out") scrollTo({ top: 0, behavior: "instant" }); }, [mode]);
  useEffect(() => {
    if (mode === "out") return;
    const key = (e: KeyboardEvent, down: boolean) => { const r = room.current; if (!r) return; if (e.key === "Escape" && down) leave(); const k = e.key.toLowerCase(); if (["arrowup", "w"].includes(k)) { e.preventDefault(); r.pedal("gas", down); setGas(down); } else if (["arrowdown", "s"].includes(k)) { e.preventDefault(); r.pedal("brake", down); } else if (down && ["arrowleft", "a"].includes(k)) r.dragBy(40, 0); else if (down && ["arrowright", "d"].includes(k)) r.dragBy(-40, 0); };
    const a = (e: KeyboardEvent) => key(e, true), b = (e: KeyboardEvent) => key(e, false); addEventListener("keydown", a); addEventListener("keyup", b); return () => { removeEventListener("keydown", a); removeEventListener("keyup", b); };
  }, [mode, leave]);

  const last = useRef<{ x: number; y: number } | null>(null);
  const down = (e: React.PointerEvent) => { if (state !== "ready") return; last.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); setTouched(true); }, move = (e: React.PointerEvent) => { const p = last.current; if (!p) return; room.current?.dragBy(e.clientX - p.x, e.clientY - p.y); last.current = { x: e.clientX, y: e.clientY }; }, up = () => { if (last.current) { last.current = null; room.current?.release(); } };
  const press = (k: "gas" | "brake", down: boolean) => { room.current?.pedal(k, down); if (k === "gas") setGas(down); };
  const applyPaint = (v: Paint) => { setPaint(v); room.current?.setPaint(v); }, applyTrim = (v: Trim) => { setTrim(v); room.current?.setTrim(v); }, applyView = (v: View) => { setView(v); if (v === "front") room.current?.resume(); else room.current?.setView(v); };
  const flipDoors = () => { room.current?.setDoors(!doors); setDoors(!doors); }, flipLights = () => { room.current?.setLights(!lights); setLights(!lights); }, flipNight = () => { dispatchEvent(new CustomEvent("setmode", { detail: night ? "day" : "night" })); };
  // the showroom lights follow the day/night switch of the whole site
  useEffect(() => { const go = (n: boolean) => { room.current?.setNight(n); if (n) setLights(true); setNight(n); }, f = (e: Event) => go((e as CustomEvent).detail === "night"); if (state === "ready" && document.documentElement.dataset.mode === "alt") go(true); addEventListener("mode", f); return () => removeEventListener("mode", f); }, [state]);
  const enter = () => { setTouched(true); room.current?.enter(); }, start = () => { room.current?.startEngine(true); if (room.current) room.current.muted = muted; setEngine(true); };
  return (
    <section className={`show m-${mode} s-${state}` + (night ? " night" : "") + (view === "wheel" ? " close-up" : "")} ref={box}>
      <p className="show-word" aria-hidden="true">Kalibër</p>
      <div className="show-poster" aria-hidden="true" />
      <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={note} />
      {state === "ready" && <><button type="button" ref={(e) => { spots.current.seat = e; }} className="spot spot-seat" tabIndex={-1} aria-label={w("sit")} onClick={enter}><i /><span>{w("sit")}</span></button><button type="button" ref={(e) => { spots.current.wheel = e; }} className="spot spot-wheel" tabIndex={-1} aria-label={w("v_wheel")} onClick={() => applyView(view === "wheel" ? "front" : "wheel")}><i /></button></>}
      <div className="show-text"><div><h1>{title}</h1><p>{lead}</p><p className="show-cta"><Link className="btn btn-main" href={`/${lang}/cars`}>{w("see_stock")}</Link>{state !== "none" && <button type="button" className="btn btn-glass" disabled={state !== "ready"} onClick={enter}>{w("sit")}</button>}</p></div></div>
      {state === "load" && <p className="show-load" role="status">{w("loading3d")} <b>{pct}%</b></p>}{state === "ask" && <p className="show-load"><button type="button" className="btn btn-glass" onClick={boot}>{w("start3d")}</button></p>}{state === "none" && <p className="show-load">{w("no3d")}</p>}
      {state === "ready" && mode === "out" && <>
        <p className={"show-angle" + (touched ? " used" : "")}><span ref={angle} className="num">000°</span><small>{w("drag")}</small></p>
        <div className="dock"><div className="dock-a"><Swatches lang={lang} list={PAINT} cur={paint} pre="p_" set={applyPaint} label={w("paint")} /><Swatches lang={lang} list={TRIM} cur={trim} pre="l_" set={applyTrim} label={w("trim")} /></div>
          <div className="dock-b"><div className="seg" role="group" aria-label={w("view")}>{VIEWS.map((v) => <button type="button" key={v} aria-pressed={view === v} onClick={() => applyView(v)}>{w(("v_" + v) as Key)}</button>)}</div><div className="togs"><Tog on={doors} d={I.door} label={w("doors")} f={flipDoors} /><Tog on={lights} d={I.light} label={w("lights")} f={flipLights} /><Tog on={night} d={I.moon} label={w("night")} f={flipNight} /></div></div></div>
        <p className="show-note">{note} <a href={credit} target="_blank" rel="noopener">{w("credit")}: Unity Fan, Eric Chadwick / DGG, CC BY 4.0</a></p></>}
      {mode !== "out" && <div className={"cab" + (inside ? " on" : "")}>
        <div className="cab-top"><button type="button" className="btn btn-glass" onClick={leave} disabled={!inside}><Icon d={I.out} />{w("out")}</button>{engine && <button type="button" className="btn btn-glass ico" aria-pressed={muted} aria-label={w("sound")} onClick={() => { if (room.current) room.current.muted = !muted; setMuted(!muted); }}><Icon d={muted ? I.mute : I.snd} /></button>}</div>
        {!engine ? <div className="cab-low"><p>{w("look")}</p><button type="button" className="starter" onClick={start} disabled={!inside}><i aria-hidden="true" /><span>{w("start")}</span></button><Swatches lang={lang} list={TRIM} cur={trim} pre="l_" set={applyTrim} label={w("trim")} /></div>
          : <div className="cab-low drive"><Pedal cls="ped-b" label={w("brake")} press={(d) => press("brake", d)} /><div className="cab-mid"><p className="kmh num" aria-live="off"><b>{kmh}</b> km/h</p>{drove && !gas ? <p className="cab-real">{w("after")} <Link href={`/${lang}/book`}>{w("real_drive")}</Link></p> : <p>{w("hold_gas")}</p>}<button type="button" className="lnk" onClick={() => { room.current?.stopEngine(); setEngine(false); setGas(false); }}>{w("stop")}</button></div><Pedal cls={"ped-g" + (gas ? " on" : "")} label={w("gas")} press={(d) => press("gas", d)} /></div>}
      </div>}
    </section>
  );
}
