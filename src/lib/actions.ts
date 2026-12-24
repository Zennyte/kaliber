"use server";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "./db";
import { getSettings } from "./data";
import { isLang, t, type Key, type Lang } from "./i18n";
import { allow } from "./limit";
import { isTaken, newRef, newToken } from "./booking";
import { freeAdvisor, slotTimes } from "./slots";
import { BODIES, FUELS, monthly } from "./stock";
import { addDays, kosovoDay, kosovoTime } from "./time";
import { storeImage } from "./images";
import { flush, queue } from "./outbox";

export type FormState = { error?: string; fields?: Record<string, string>; gone?: number } | null;
const langOf = (fd: FormData): Lang => (isLang(String(fd.get("lang"))) ? (String(fd.get("lang")) as Lang) : "sq");
const Person = z.object({ name: z.string().trim().min(2).max(90), phone: z.string().trim().max(30).regex(/^[+0-9 ()/.-]+$/).refine((x) => x.replace(/\D/g, "").length >= 8), email: z.union([z.literal(""), z.string().trim().toLowerCase().max(120).email()]) });
const send = () => after(() => flush().catch(() => {}));
class Gone extends Error {}

/** Checks the contact fields and the limits that every form shares. */
async function person(fd: FormData, lang: Lang, emailNeeded = false) {
  const bad: Record<string, Key> = { name: "err_name", phone: "err_phone", email: "err_email" }, f: Record<string, string> = {};
  if (fd.get("website")) return { error: t(lang, "err_form") }; // a hidden field: only robots fill it in
  const g = Person.safeParse({ name: String(fd.get("name") ?? ""), phone: String(fd.get("phone") ?? ""), email: String(fd.get("email") ?? "") });
  if (!g.success) for (const i of g.error.issues) f[String(i.path[0])] = t(lang, bad[String(i.path[0])] || "err_form");
  if (emailNeeded && !String(fd.get("email") || "").trim()) f.email = t(lang, "err_email");
  if (!g.success || Object.keys(f).length) return { error: t(lang, "err_form"), fields: f };
  if (!(await allow("form", 20, 60)) || !(await allow("formphone", 8, 60 * 24, g.data.phone.replace(/\D/g, "").slice(-8)))) return { error: t(lang, "err_many") };
  return { ok: { ...g.data, name: g.data.name.replace(/\s+/g, " ") } };
}
const carOf = async (slug: string) => (await sql<{ id: number; name: string; price: number; status: string }[]>`select id, make || ' ' || model as name, price, case when status = 'reserved' and reserved_until < now() then 'available' else status end as status from kb.cars where slug = ${slug} and status in ('available','reserved')`)[0];

export async function bookDrive(prev: FormState, fd: FormData): Promise<FormState> {
  const lang = langOf(fd), str = (k: string) => String(fd.get(k) ?? ""), fail = (k: Key, gone = false): FormState => ({ error: t(lang, k), gone: (prev?.gone || 0) + (gone ? 1 : 0) });
  const { drive: r } = await getSettings(), car = await carOf(str("car")), day = str("day"), time = str("time"), start = kosovoTime(day, time);
  if (!car) return fail("err_car", true);
  if (!start || !(await slotTimes(day)).includes(time) || +start < Date.now() + r.noticeHours * 3600e3 || day > addDays(kosovoDay(), r.daysAhead)) return fail("pick_time", true);
  if (fd.get("license") !== "on") return fail("err_license");
  const p = await person(fd, lang); if (!p.ok) return { ...p, gone: prev?.gone };
  const end = new Date(+start + r.minutes * 60e3), ref = newRef(), token = newToken();
  try {
    await sql.begin(async (tx) => {
      const adv = await freeAdvisor(tx, start, end); if (!adv) throw new Gone();
      const [b] = await tx<{ id: string }[]>`insert into kb.requests (ref, manage_token, kind, status, car_id, car_name, start_at, end_at, period, advisor_id, name, phone, email, message, lang) values (${ref}, ${token}, 'drive', 'confirmed', ${car.id}, ${car.name}, ${start.toISOString()}, ${end.toISOString()}, tstzrange(${start.toISOString()}::timestamptz, ${end.toISOString()}::timestamptz, '[)'), ${adv}, ${p.ok.name}, ${p.ok.phone}, ${p.ok.email}, ${str("message").trim().slice(0, 500)}, ${lang}) returning id`;
      await queue(tx, b.id, "new");
    });
  } catch (e) { if (e instanceof Gone || isTaken(e)) return fail("err_gone", true); throw e; }
  send(); redirect(`/${lang}/request/${ref}?t=${token}&new=1`);
}

/** Holds, questions, cars offered to us and "tell me when" wishes. */
export async function sendRequest(_p: FormState, fd: FormData): Promise<FormState> {
  const lang = langOf(fd), str = (k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max), int = (k: string, hi: number) => Math.min(hi, Math.max(0, Math.round(Number(str(k).replace(/[^\d]/g, "")) || 0)));
  const kind = str("kind") as "hold" | "question" | "tradein" | "alert"; if (!["hold", "question", "tradein", "alert"].includes(kind)) return { error: t(lang, "err_form") };
  const f: Record<string, string> = {}, need = (k: string, msg: Key = "err_form") => { if (!str(k)) f[k] = t(lang, msg); };
  if (kind === "question") need("message", "err_msg"); if (kind === "tradein") for (const k of ["make", "model", "year", "km"]) need(k);
  const p = await person(fd, lang, kind === "alert"); if (!p.ok || Object.keys(f).length) return { error: p.error || t(lang, "err_form"), fields: { ...f, ...(p.fields || {}) } };
  const car = str("car") ? await carOf(str("car")) : undefined; if (kind === "hold" && car?.status !== "available") return { error: t(lang, "err_car") };
  let data: Record<string, unknown> = {};
  if (kind === "tradein") {
    const photos: string[] = []; for (const x of fd.getAll("photo").slice(0, 6)) { const u = await storeImage(x); if (u && u !== "bad") photos.push(u); }
    data = { make: str("make", 40), model: str("model", 60), year: int("year", 2100), km: int("km", 2e6), fuel: FUELS.includes(str("fuel")) ? str("fuel") : "", gearbox: str("gearbox") === "manual" ? "manual" : "automatic", wish: int("wish", 5e6) || undefined, photos };
  } else if (kind === "alert") data = { make: str("make", 60), body: BODIES.includes(str("body") as "suv") ? str("body") : "", max: int("max", 5e6) };
  else if (str("term") && car) { const { finance } = await getSettings(), down = Math.min(90, int("down", 90)), term = Math.max(6, int("term", 120)); data = { finance: { down, term, monthly: monthly(car.price, finance, down, term) } }; }
  const ref = newRef(), token = newToken();
  await sql.begin(async (tx) => {
    const [b] = await tx<{ id: string }[]>`insert into kb.requests (ref, manage_token, kind, car_id, car_name, name, phone, email, message, data, lang) values (${ref}, ${token}, ${kind}, ${car?.id ?? null}, ${car?.name ?? ""}, ${p.ok!.name}, ${p.ok!.phone}, ${p.ok!.email}, ${str("message", 1500)}, ${sql.json(data as never)}, ${lang}) returning id`;
    await queue(tx, b.id, "new");
  });
  send(); redirect(`/${lang}/request/${ref}?t=${token}&new=1`);
}

export async function cancelRequest(fd: FormData) {
  const lang = langOf(fd), ref = String(fd.get("ref") || ""), token = String(fd.get("t") || ""), { drive } = await getSettings();
  await sql.begin(async (tx) => {
    const [b] = await tx<{ id: string; kind: string }[]>`update kb.requests set status = 'cancelled', seen = (kind <> 'drive'), updated_at = now() where ref = ${ref} and manage_token = ${token} and ((kind = 'drive' and status = 'confirmed' and start_at > now() + ${drive.cancelHours} * interval '1 hour') or (kind <> 'drive' and status in ('new','contacted'))) returning id, kind`;
    if (b?.kind === "drive") await queue(tx, b.id, "customer_cancelled");
  });
  send(); redirect(`/${lang}/request/${encodeURIComponent(ref)}?t=${encodeURIComponent(token)}`);
}
export async function findBooking(_p: { error?: string } | null, fd: FormData) {
  const lang = langOf(fd), ref = String(fd.get("ref") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5), phone = String(fd.get("phone") || "").replace(/\D/g, "").slice(-8);
  if (!(await allow("find", 10, 15)) || !(await allow("findref", 10, 60, ref))) return { error: t(lang, "err_many") };
  const [b] = phone.length < 8 ? [] : await sql<{ ref: string; manage_token: string }[]>`select ref, manage_token from kb.requests where ref = ${ref} and right(regexp_replace(phone, '\\D', '', 'g'), 8) = ${phone}`;
  if (!b) return { error: t(lang, "not_found") };
  redirect(`/${lang}/request/${b.ref}?t=${b.manage_token}`);
}
