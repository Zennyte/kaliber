"use client";
import { useRef, useState } from "react";
/* eslint-disable @next/next/no-img-element */
/** Shrinks a photo in the browser (1600 px at most), so a 10 MB phone photo uploads as about 200 KB. */
export async function shrink(file: File): Promise<File> {
  const b = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82)); if (!blob) throw new Error("photo"); return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
/** Many photos at once. New ones are shrunk and carried by a hidden input that the form sends. */
export function PhotoPicker({ max, label, bad, cls = "", remove }: { max: number; label: string; bad: string; cls?: string; remove: string }) {
  const real = useRef<HTMLInputElement>(null), [items, setItems] = useState<{ f: File; u: string }[]>([]), [err, setErr] = useState(false);
  const put = (list: { f: File; u: string }[]) => { const dt = new DataTransfer(); list.forEach((i) => dt.items.add(i.f)); real.current!.files = dt.files; setItems(list); };
  async function pick(e: React.ChangeEvent<HTMLInputElement>) { const files = [...(e.target.files || [])]; e.target.value = ""; const next = [...items]; let fail = false; for (const f of files) { if (next.length >= max) break; try { const s = await shrink(f); next.push({ f: s, u: URL.createObjectURL(s) }); } catch { fail = true; } } setErr(fail); put(next); }
  return <div className={"picker " + cls}>{items.map((i, n) => <span key={i.u} className="pic"><img src={i.u} alt="" /><button type="button" aria-label={`${remove} ${n + 1}`} onClick={() => put(items.filter((x) => x !== i))}>×</button></span>)}
    {items.length < max && <label className="pic add"><input type="file" accept="image/*" multiple onChange={pick} /><span>+</span>{label}</label>}<input ref={real} type="file" name="photo" multiple hidden tabIndex={-1} aria-hidden="true" />{err && <p role="alert" className="pic-err">{bad}</p>}</div>;
}
/** The car's saved photos: change the order, or mark one to be removed when you save. */
export function PhotoOrder({ photos, w }: { photos: { id: number; url: string }[]; w: { first: string; back: string; fwd: string; del: string; undo: string } }) {
  const [list, setList] = useState(photos), [gone, setGone] = useState<number[]>([]), move = (i: number, d: number) => { const n = [...list], j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; setList(n); };
  if (!list.length) return null;
  return <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{list.map((p, i) => { const off = gone.includes(p.id); return <li key={p.id} className={"overflow-hidden rounded-lg border border-line " + (off ? "opacity-45" : "")}><img src={p.url} alt="" className="aspect-[3/2] w-full object-cover" /><input type="hidden" name={off ? "photo_gone" : "photo_id"} value={p.id} />
    <span className="flex items-center justify-between gap-1 p-1.5 text-[14px] font-semibold"><span className="flex gap-1"><button type="button" className="btn btn-ghost !min-h-9 !px-3" aria-label={w.back} disabled={!i} onClick={() => move(i, -1)}>←</button><button type="button" className="btn btn-ghost !min-h-9 !px-3" aria-label={w.fwd} disabled={i === list.length - 1} onClick={() => move(i, 1)}>→</button></span>{i === 0 && !off && <span className="text-muted">{w.first}</span>}<button type="button" className="px-1.5 text-bad underline" onClick={() => setGone(off ? gone.filter((x) => x !== p.id) : [...gone, p.id])}>{off ? w.undo : w.del}</button></span></li>; })}</ul>;
}
