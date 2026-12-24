import "server-only";
import { cache } from "react";
import { sql } from "./db";
import type { Lang } from "./i18n";
import type { Car, Finance } from "./stock";

export const L = (row: Record<string, unknown> | object | undefined, field: string, lang: string) => { const r = row as Record<string, unknown>; return String(r?.[`${field}_${lang}`] || r?.[`${field}_en`] || r?.[`${field}_sq`] || ""); };

export const getSettings = cache(async () => {
  const rows = await sql<{ key: string; value: Record<string, unknown> }[]>`select key, value from kb.settings`, s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    company: { name: "Kalibër", tagline: "Motors", city: "", address: "", email: "", phone: "", whatsapp: "", instagram: "", mapUrl: "", live: false, ...s.company },
    drive: { minutes: 45, step: 60, noticeHours: 3, daysAhead: 21, cancelHours: 2, ...s.drive },
    finance: { apr: 6.9, downMin: 10, downMax: 60, down: 30, termMin: 12, termMax: 84, term: 60, ...s.finance } as Finance,
    rules: { holdHours: 48, points: 160, warranty: 12, km: 10000, ...s.rules },
    notify: { email: "", whatsapp: "", customerEmails: true, dailySummary: true, ...s.notify },
  };
});
export type Settings = Awaited<ReturnType<typeof getSettings>>;

const PUBLIC = "c.id, c.slug, c.make, c.model, c.gen, c.year, c.km, c.body, c.fuel, c.gearbox, c.gear_note, c.drive, c.hp, c.acc, c.engine, c.seats, c.owners, c.color_sq, c.color_en, c.color_de, c.service_sq, c.service_en, c.service_de, c.desc_sq, c.desc_en, c.desc_de, c.equipment, c.checks, c.price, c.old_price, c.warranty, c.featured, case when c.status = 'reserved' and c.reserved_until < now() then 'available' else c.status end as status, coalesce(c.published_at > now() - interval '10 days', false) as fresh, coalesce((select array_agg(p.url order by p.sort, p.id) from kb.car_photos p where p.car_id = c.id), '{}') as photos";
const row = (r: Record<string, unknown>) => ({ ...r, photos: typeof r.photos === "string" ? r.photos.replace(/^\{|\}$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")).filter(Boolean) : r.photos }) as Car;
/** Cars people can see: for sale and reserved ones, and those sold in the last two weeks (shown as sold). */
export const getStock = cache(async (): Promise<Car[]> => (await sql.unsafe(`select ${PUBLIC} from kb.cars c where c.status in ('available','reserved') or (c.status = 'sold' and c.sold_at > now() - interval '14 days') order by (c.status = 'sold'), c.sort, c.id desc`)).map(row));
export const getCar = cache(async (slug: string): Promise<Car | null> => { const [r] = await sql.unsafe(`select ${PUBLIC} from kb.cars c where c.slug = $1 and c.status <> 'draft'`, [slug]); return r ? row(r) : null; });

export type Day = { open: string; close: string } | null;
/** Opening hours by date: the weekly plan, unless that date has its own entry. */
export const getHours = cache(async () => {
  const [week, special] = await Promise.all([
    sql<{ weekday: number; open_at: string | null; close_at: string | null }[]>`select * from kb.hours`,
    sql<{ day: string; open_at: string | null; close_at: string | null; note: string }[]>`select day, open_at, close_at, note from kb.special_days where day >= current_date - 2 order by day`]);
  const w: Day[] = Array(7).fill(null);
  for (const h of week) if (h.open_at && h.close_at) w[h.weekday] = { open: h.open_at, close: h.close_at };
  const s = new Map(special.map((x) => [x.day, x]));
  return { week: w, special: [...special], on: (day: string): Day => { const x = s.get(day); return x ? (x.open_at && x.close_at ? { open: x.open_at, close: x.close_at } : null) : w[new Date(day + "T00:00:00Z").getUTCDay()]; } };
});
export type Advisor = { id: number; name: string; phone: string; active: boolean; sort: number };
export const getAdvisors = cache(async () => [...(await sql<Advisor[]>`select * from kb.advisors order by sort, id`)]);

/** The site's texts. {words in braces} come from the real rules, so the text can never disagree with what happens. */
export const getContent = cache(async (lang: Lang) => {
  const [rows, s] = await Promise.all([sql<{ key: string; sq: string; en: string; de: string }[]>`select key, sq, en, de from kb.content`, getSettings()]);
  const v: Record<string, string> = { points: String(s.rules.points), warranty: String(s.rules.warranty), km: s.rules.km.toLocaleString(lang === "en" ? "en" : "de"), hold: String(s.rules.holdHours), minutes: String(s.drive.minutes), apr: lang === "en" ? String(s.finance.apr) : String(s.finance.apr).replace(".", ",") };
  const m = Object.fromEntries(rows.map((r) => [r.key, (r[lang] || r.en || r.sq).replace(/\{(\w+)\}/g, (x, k) => v[k] ?? x)]));
  return (k: string) => m[k] ?? "";
});
