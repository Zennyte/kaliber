"use client";
/** A slider drawn like the scale of a measuring caliper: the jaw is the handle. */
export function Scale({ label, value, min, max, step, show, set, name }: { label: string; value: number; min: number; max: number; step: number; show: string; set: (v: number) => void; name?: string }) {
  return <label className="scale" style={{ "--p": `${((value - min) / (max - min || 1)) * 100}%` } as React.CSSProperties}><span className="scale-h"><span>{label}</span><output className="num">{show}</output></span><input type="range" name={name} min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => set(Number(e.target.value))} /></label>;
}
