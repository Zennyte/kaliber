import "server-only";
import type { TransactionSql } from "postgres";
import { sql } from "./db";
import { getAdvisors, getHours, getSettings } from "./data";
import { addDays, kosovoDay, kosovoTime } from "./time";

const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
type Busy = { car_id: number | null; advisor_id: number | null; a: number; b: number };
export type Avail = { day: string; days: { d: string; state: "open" | "full" | "closed" }[]; slots: { t: string; free: boolean }[] };

export async function slotTimes(day: string) {
  const [h, { drive: r }] = await Promise.all([getHours(), getSettings()]), d = h.on(day); if (!d) return [];
  const out: string[] = []; for (let m = min(d.open); m <= min(d.close) - r.minutes; m += r.step) out.push(hm(m)); return out;
}
/** For every day: closed, full or open; and for the chosen day, which times are free for this car. A time is free when the car and at least one advisor are. */
export async function availability(carId: number, day: string): Promise<Avail> {
  const { drive: r } = await getSettings(), today = kosovoDay(), list = Array.from({ length: r.daysAhead }, (_x, i) => addDays(today, i));
  const a0 = kosovoTime(today, "00:00")!, a1 = kosovoTime(addDays(today, r.daysAhead + 1), "00:00")!;
  const [adv, rows] = await Promise.all([getAdvisors(), sql<{ car_id: number | null; advisor_id: number | null; a: string; b: string }[]>`select car_id, advisor_id, start_at a, end_at b from kb.requests where kind = 'drive' and status = 'confirmed' and start_at < ${a1.toISOString()} and end_at > ${a0.toISOString()}`]);
  const busy: Busy[] = rows.map((x) => ({ ...x, a: +new Date(x.a), b: +new Date(x.b) })), on = adv.filter((x) => x.active), soon = Date.now() + r.noticeHours * 3600e3;
  const all = await Promise.all(list.map(async (d) => ({ d, slots: (await slotTimes(d)).map((t) => { const s = +kosovoTime(d, t)!, e = s + r.minutes * 60e3, hit = busy.filter((b) => b.a < e && s < b.b); return { t, past: s < soon, free: s >= soon && !hit.some((b) => b.car_id === carId) && on.some((x) => !hit.some((b) => b.advisor_id === x.id)) }; }) })));
  const days = all.map(({ d, slots }) => ({ d, state: !slots.length ? "closed" : slots.some((s) => s.free) ? "open" : "full" }) as Avail["days"][number]);
  const chosen = days.find((x) => x.d === day && x.state !== "closed")?.d ?? days.find((x) => x.state === "open")?.d ?? today;
  return { day: chosen, days, slots: (all.find((x) => x.d === chosen)?.slots || []).filter((s) => !s.past).map(({ t, free }) => ({ t, free })) };
}
/** Picks a free advisor: the one with the fewest drives that week. Requests for the same moment take turns. */
export async function freeAdvisor(tx: TransactionSql, from: Date, to: Date, except = "00000000-0000-0000-0000-000000000000") {
  await tx`select pg_advisory_xact_lock(hashtext('kb-drives'))`;
  const [a] = await tx<{ id: number }[]>`select a.id from kb.advisors a where a.active and not exists (select 1 from kb.requests r where r.advisor_id = a.id and r.id <> ${except} and r.kind = 'drive' and r.status = 'confirmed' and r.period && tstzrange(${from.toISOString()}::timestamptz, ${to.toISOString()}::timestamptz, '[)'))
    order by (select count(*) from kb.requests r where r.advisor_id = a.id and r.kind = 'drive' and r.status = 'confirmed' and r.start_at > now() - interval '7 days'), a.sort, a.id limit 1`;
  return a?.id ?? null;
}
/** "Open until 19:00" or "opens tomorrow at 09:00" */
export async function openState() {
  const h = await getHours(), now = Date.now(), today = kosovoDay(), x = h.on(today);
  if (x && now >= +kosovoTime(today, x.open)! && now < +kosovoTime(today, "00:00")! + min(x.close) * 60e3) return { open: true as const, until: x.close };
  for (let i = 0; i < 14; i++) { const d = addDays(today, i), y = h.on(d); if (y && +kosovoTime(d, y.open)! > now) return { open: false as const, day: d, at: y.open }; }
  return { open: false as const, day: null, at: "" };
}
