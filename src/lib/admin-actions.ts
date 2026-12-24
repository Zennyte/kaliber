"use server";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "./db";
import { ERR, tr } from "./words";
import { getALang } from "./alang";
import { checkPassword, endSession, hashPassword, log, requireAdmin, startSession } from "./auth";
import { allow } from "./limit";
import { kosovoTime } from "./time";
import { isTaken, newRef, newToken } from "./booking";
import { freeAdvisor } from "./slots";
import { storeImage } from "./images";
import { BODIES, CHECKS, EQUIPMENT, FUELS } from "./stock";
import { flush, mail, matchAlerts, queue, sendEmail, siteUrl, whatsappReady } from "./outbox";

type State = { error?: string; ok?: string } | null;
const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const num = (fd: FormData, k: string) => { const n = Number(String(fd.get(k) ?? "").trim().replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const int = (fd: FormData, k: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(num(fd, k))));
const UUID = /^[0-9a-f-]{36}$/, DAY = /^20\d{2}-\d{2}-\d{2}$/, MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const err = async (k: keyof typeof ERR | string): Promise<{ error: string }> => ({ error: ERR[k][(await getALang()) === "en" ? 1 : 0] });
const go = (path: string, q = "saved=1"): never => { revalidatePath("/", "layout"); redirect(path + (path.includes("?") ? "&" : "?") + q); };
const send = () => after(() => flush().catch(() => {}));

export async function setAdminLang(fd: FormData) {
  (await cookies()).set("admin_lang", str(fd, "l") === "en" ? "en" : "sq", { path: "/", maxAge: 31536000, sameSite: "lax" });
  const back = str(fd, "back"); redirect(/^\/admin(\/|$)/.test(back) ? back : "/admin");
}

// ---------- entry ----------
export async function login(_p: State, fd: FormData): Promise<State> {
  const email = str(fd, "email").toLowerCase(), pw = String(fd.get("password") || "").slice(0, 200);
  if (!(await allow("login", 20, 15)) || !(await allow("loginmail", 8, 15, email))) return err("many");
  const [a] = await sql<{ id: number; password_hash: string }[]>`select id, password_hash from kb.admins where email = ${email}`;
  // the check runs even when the email is unknown, so the answer takes the same time
  const ok = checkPassword(pw, a?.password_hash || "scrypt$x$" + Buffer.alloc(64).toString("base64url"));
  if (!a || !ok) return err("login");
  await startSession(a.id, a.password_hash);
  await log(a.id, "login");
  redirect("/admin");
}
const sameCode = (x: string) => { const c = process.env.SETUP_CODE || ""; const h = (s: string) => createHash("sha256").update(s).digest(); return !!c && timingSafeEqual(h(c), h(x)); };
export async function setupOwner(_p: State, fd: FormData): Promise<State> {
  if (!(await allow("setup", 10, 15))) return err("many");
  if (!sameCode(str(fd, "code"))) return err("code"); // only whoever controls the hosting knows this code
  const email = str(fd, "email").toLowerCase(), pw = String(fd.get("password") || "");
  if (!MAIL.test(email)) return err("email");
  if (pw.length < 10) return err("short");
  const hash = hashPassword(pw);
  const [a] = await sql<{ id: number }[]>`insert into kb.admins (email, name, password_hash, role) select ${email}, ${str(fd, "name", 60)}, ${hash}, 'owner' where not exists (select 1 from kb.admins) returning id`;
  if (!a) redirect("/admin/login");
  await sql`update kb.settings set value = value || ${sql.json({ email })} where key = 'notify' and coalesce(value->>'email','') = ''`;
  await startSession(a.id, hash);
  redirect("/admin/settings?welcome=1");
}
export async function logout() { await endSession(); redirect("/admin/login"); }
const tok = (t: string) => createHash("sha256").update(t).digest("hex");
export async function forgot(_p: State, fd: FormData): Promise<State> {
  const _ = tr(await getALang()), email = str(fd, "email").toLowerCase();
  if (!(await allow("forgot", 5, 60)) || !(await allow("forgotmail", 3, 60, email))) return err("many");
  const [a] = await sql<{ id: number }[]>`select id from kb.admins where email = ${email}`;
  if (a) {
    const t = randomBytes(32).toString("base64url");
    await sql`insert into kb.password_resets (token_hash, admin_id, expires_at) values (${tok(t)}, ${a.id}, now() + interval '1 hour')`;
    after(() => sendEmail(email, mail(_("Fjalëkalim i ri", "New password"), { title: _("Vendosni një fjalëkalim të ri", "Set a new password"), lead: _("Lidhja vlen 1 orë. Nëse nuk e kërkuat ju, mos bëni asgjë.", "The link works for 1 hour. If you didn't ask for it, do nothing."), buttons: [{ label: _("Vendos fjalëkalimin", "Set password"), href: `${siteUrl()}/admin/reset?t=${t}` }] })).catch((e) => console.error("reset email failed:", (e as Error).message)));
  }
  return { ok: _("Nëse ky email ka llogari, sapo ju dërguam një lidhje.", "If this email has an account, we just sent a link.") };
}
export async function sendLoginLink(_p: State, fd: FormData): Promise<State> {
  const _ = tr(await getALang()), email = str(fd, "email").toLowerCase();
  if (!(await allow("link", 10, 60)) || !(await allow("linkmail", 5, 60, email))) return err("many");
  const [a] = await sql<{ id: number }[]>`select id from kb.admins where email = ${email}`;
  if (a) {
    const t = randomBytes(32).toString("base64url");
    await sql`insert into kb.password_resets (token_hash, admin_id, expires_at, purpose) values (${tok(t)}, ${a.id}, now() + interval '15 minutes', 'login')`;
    after(() => sendEmail(email, mail(_("Lidhja juaj për hyrje", "Your login link"), { title: _("Hyni në panel", "Open your panel"), lead: _("Lidhja vlen 15 minuta dhe vetëm një herë. Nëse nuk e kërkuat ju, mos bëni asgjë.", "The link works for 15 minutes and only once. If you didn't ask for it, do nothing."), buttons: [{ label: _("Hyr", "Log in"), href: `${siteUrl()}/admin/enter?t=${t}` }] })).catch((e) => console.error("login link failed:", (e as Error).message)));
  }
  return { ok: _("Shikoni emailin. Nëse kjo adresë ka llogari, lidhja vjen për pak sekonda.", "Check your email. If this address has an account, the link arrives in a few seconds.") };
}
export async function enterWithLink(_p: State, fd: FormData): Promise<State> {
  if (!(await allow("enter", 20, 15))) return err("many");
  const [r] = await sql<{ admin_id: number }[]>`delete from kb.password_resets where token_hash = ${tok(str(fd, "t"))} and purpose = 'login' and expires_at > now() returning admin_id`;
  if (!r) return err("old");
  const [a] = await sql<{ id: number; password_hash: string }[]>`select id, password_hash from kb.admins where id = ${r.admin_id}`;
  if (!a) return err("old");
  await startSession(a.id, a.password_hash); await log(a.id, "login.link");
  redirect("/admin");
}
export async function resetPassword(_p: State, fd: FormData): Promise<State> {
  const pw = String(fd.get("password") || "");
  if (pw.length < 10) return err("short");
  const hash = hashPassword(pw);
  const id = await sql.begin(async (tx) => {
    const [r] = await tx<{ admin_id: number }[]>`delete from kb.password_resets where token_hash = ${tok(str(fd, "t"))} and purpose = 'reset' and expires_at > now() returning admin_id`;
    if (!r) return 0;
    await tx`delete from kb.password_resets where admin_id = ${r.admin_id}`;
    await tx`update kb.admins set password_hash = ${hash} where id = ${r.admin_id}`;
    return r.admin_id;
  });
  if (!id) return err("old");
  await startSession(id, hash); await log(id, "password.reset");
  redirect("/admin");
}

// ---------- requests ----------
const MOVE: Record<string, { from: string[]; to: string; tell?: "confirmed" | "cancelled" }> = {
  contacted: { from: ["new"], to: "contacted" }, done: { from: ["new", "contacted", "confirmed"], to: "done" }, no_show: { from: ["confirmed"], to: "no_show" }, cancel: { from: ["new", "contacted", "confirmed"], to: "cancelled", tell: "cancelled" }, reopen: { from: ["done", "cancelled", "no_show"], to: "" },
};
export async function setRequestStatus(fd: FormData) {
  const me = await requireAdmin(), id = str(fd, "id"), act = str(fd, "act"), m = MOVE[act], b0 = str(fd, "back"); if (!m || !UUID.test(id)) return;
  const back = /^\/admin(\?|$)/.test(b0) ? b0 : "/admin/requests/" + id; let taken = false;
  try {
    await sql.begin(async (tx) => {
      const [b] = await tx`update kb.requests set status = ${m.to ? tx`${m.to}` : tx`case when kind = 'drive' then 'confirmed' else 'contacted' end`}, seen = true, updated_at = now() where id = ${id} and status in ${tx(m.from)} returning id, kind`;
      if (b?.kind === "drive" && (m.tell || act === "reopen")) await queue(tx, id, m.tell || "confirmed");
    });
  } catch (e) { if (!isTaken(e)) throw e; taken = true; }
  if (taken) go(back, "err=taken");
  await log(me.id, "request." + act, id); send(); go(back);
}
/** A hold becomes real: the car shows as "on hold" on the site until the time runs out. */
export async function confirmHold(fd: FormData) {
  const me = await requireAdmin(), id = str(fd, "id"), hours = int(fd, "hours", 1, 24 * 30); if (!UUID.test(id)) return;
  await sql.begin(async (tx) => { const [r] = await tx`update kb.requests set status = 'contacted', seen = true, updated_at = now() where id = ${id} and car_id is not null returning car_id`; if (r) await tx`update kb.cars set status = 'reserved', reserved_until = now() + ${hours} * interval '1 hour', updated_at = now() where id = ${r.car_id} and status in ('available','reserved')`; });
  await log(me.id, "car.hold", id); go("/admin/requests/" + id);
}
export async function saveDrive(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin(), id = str(fd, "id"); if (id && !UUID.test(id)) return err("bad");
  const start = kosovoTime(str(fd, "day"), str(fd, "time")), mins = int(fd, "minutes", 15, 480), carId = int(fd, "car_id", 0, 2e9); if (!start || !carId) return err("bad");
  const end = new Date(+start + mins * 60e3), [car] = await sql`select id, make || ' ' || model as name from kb.cars where id = ${carId}`; if (!car) return err("bad");
  const v = { car_id: car.id, car_name: car.name, start_at: start.toISOString(), end_at: end.toISOString(), name: str(fd, "name", 90), phone: str(fd, "phone", 30), email: str(fd, "email", 120).toLowerCase(), message: str(fd, "message", 500), lang: ["sq", "en", "de"].includes(str(fd, "lang")) ? str(fd, "lang") : "sq", source: ["web", "phone", "office"].includes(str(fd, "source")) ? str(fd, "source") : "phone" };
  if (!v.name) return err("name"); if (v.email && !MAIL.test(v.email)) return err("email");
  let target = id;
  try {
    target = await sql.begin(async (tx) => {
      const adv = int(fd, "advisor_id", 0, 2e9) || (await freeAdvisor(tx, start, end, id || undefined)); if (!adv) throw Object.assign(new Error("full"), { code: "23P01" });
      const period = tx`tstzrange(${v.start_at}::timestamptz, ${v.end_at}::timestamptz, '[)')`; let bid = id;
      if (id) { const [b] = await tx`update kb.requests set ${tx({ ...v, advisor_id: adv, seen: true })}, period = ${period}, updated_at = now() where id = ${id} and kind = 'drive' returning id`; if (!b) return ""; }
      else { const [b] = await tx<{ id: string }[]>`insert into kb.requests (ref, manage_token, kind, status, seen, period, advisor_id, car_id, car_name, start_at, end_at, name, phone, email, message, lang, source) values (${newRef()}, ${newToken()}, 'drive', 'confirmed', true, ${period}, ${adv}, ${v.car_id}, ${v.car_name}, ${v.start_at}, ${v.end_at}, ${v.name}, ${v.phone}, ${v.email}, ${v.message}, ${v.lang}, ${v.source}) returning id`; bid = b.id; }
      if (fd.get("tell") === "on") await queue(tx, bid, id ? "changed" : "confirmed"); return bid;
    });
  } catch (e) { if (isTaken(e)) return err("taken"); throw e; }
  if (!target) return err("bad");
  await log(me.id, id ? "drive.edit" : "drive.create", target); send(); return go("/admin/requests/" + target);
}
export async function saveRequestNote(fd: FormData) {
  await requireAdmin(); const id = str(fd, "id"); if (!UUID.test(id)) return;
  await sql`update kb.requests set admin_note = ${str(fd, "admin_note", 2000)}, updated_at = now() where id = ${id}`; go("/admin/requests/" + id);
}
export async function deleteRequest(fd: FormData) {
  const me = await requireAdmin("owner"), id = str(fd, "id"); if (!UUID.test(id)) return;
  const [b] = await sql`delete from kb.requests where id = ${id} and status in ('cancelled','no_show','done') returning ref`; if (b) await log(me.id, "request.delete", b.ref); go("/admin/requests");
}

// ---------- cars ----------
const three = (fd: FormData, k: string, max = 90) => { const n: Record<string, string> = { [k + "_sq"]: str(fd, k + "_sq", max), [k + "_en"]: str(fd, k + "_en", max), [k + "_de"]: str(fd, k + "_de", max) }; return n; }; // an empty language falls back to another one when shown
const slugOf = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "makina";
const money = (fd: FormData, k: string) => { const x = str(fd, k).replace(/[^\d]/g, ""); return x ? Math.min(5e7, Number(x)) : null; };
export async function saveCar(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin("owner"), id = int(fd, "id", 0, 2e9), make = str(fd, "make", 40), model = str(fd, "model", 60), price = money(fd, "price"), year = int(fd, "year", 1950, 2100);
  if (!make || !model || !price || !str(fd, "year")) return err("bad");
  const one = <T extends string>(k: string, list: readonly T[], d: T) => (list.includes(str(fd, k) as T) ? (str(fd, k) as T) : d), old = money(fd, "old_price"), acc = num(fd, "acc"), bought = str(fd, "bought_at");
  const checks = Object.fromEntries(CHECKS.map((k) => [k, { s: one("ck_" + k, ["ok", "note", "fixed"], "ok"), n: str(fd, "cn_" + k, 160) || undefined }]));
  const v = { make, model, gen: str(fd, "gen", 20), year, km: money(fd, "km") || 0, body: one("body", BODIES, "sedan"), fuel: one("fuel", FUELS, "petrol"), gearbox: one("gearbox", ["automatic", "manual"], "automatic"), gear_note: str(fd, "gear_note", 40), drive: one("drive", ["RWD", "FWD", "AWD"], "RWD"), hp: int(fd, "hp", 0, 3000), acc: acc > 0 ? Math.round(acc * 10) / 10 : null, engine: str(fd, "engine", 60), seats: int(fd, "seats", 1, 60), owners: int(fd, "owners", 0, 30),
    ...three(fd, "color", 60), ...three(fd, "service", 90), ...three(fd, "desc", 1500), equipment: fd.getAll("eq").map(String).filter((x) => EQUIPMENT.includes(x)).join(","), price, old_price: old && old > price ? old : null, warranty: int(fd, "warranty", 0, 120), featured: fd.get("featured") === "on", sort: int(fd, "sort", 0, 9999),
    vin: str(fd, "vin", 30).toUpperCase(), plate: str(fd, "plate", 20).toUpperCase(), bought_at: DAY.test(bought) ? bought : null, buy_price: money(fd, "buy_price"), extra_costs: money(fd, "extra_costs"), private_note: str(fd, "private_note", 2000) };
  const urls: string[] = []; for (const f of fd.getAll("photo").slice(0, 12)) { const u = await storeImage(f); if (u === "bad") return err("photo"); if (u) urls.push(u); }
  const order = fd.getAll("photo_id").map(Number).filter(Boolean), gone = fd.getAll("photo_gone").map(Number).filter(Boolean), show = fd.get("status") === "available";
  const cid = await sql.begin(async (tx) => {
    let c = id;
    if (id) { const [r] = await tx`update kb.cars set ${tx({ ...v, checks: sql.json(checks as never) } as never)}, updated_at = now() where id = ${id} returning id`; if (!r) return 0; }
    else {
      const base = slugOf(`${make} ${model} ${year}`), [{ n }] = await tx<{ n: number }[]>`select count(*)::int n from kb.cars where slug = ${base} or slug like ${base + "-%"}`;
      const [r] = await tx<{ id: number }[]>`insert into kb.cars ${tx({ ...v, checks: sql.json(checks as never), slug: n ? `${base}-${n + 1}` : base, status: show ? "available" : "draft", published_at: show ? new Date().toISOString() : null } as never)} returning id`; c = r.id;
    }
    if (gone.length) await tx`delete from kb.car_photos where car_id = ${c} and id in ${tx(gone)}`;
    for (const [i, p] of order.entries()) await tx`update kb.car_photos set sort = ${i} where id = ${p} and car_id = ${c}`;
    for (const [i, u] of urls.entries()) await tx`insert into kb.car_photos (car_id, url, sort) values (${c}, ${u}, ${100 + i})`;
    if (!id && show) await matchAlerts(tx, c); return c;
  });
  if (!cid) return err("bad");
  await log(me.id, id ? "car.update" : "car.create", `${make} ${model}`); send(); return go("/admin/cars/" + cid);
}
export async function setCarStatus(fd: FormData) {
  const me = await requireAdmin("owner"), id = int(fd, "id", 1, 2e9), act = str(fd, "act"), b0 = str(fd, "back"), back = b0 === "/admin/cars" ? b0 : "/admin/cars/" + id;
  await sql.begin(async (tx) => {
    if (act === "show") { const [c] = await tx`update kb.cars set status = 'available', reserved_until = null, sold_at = null, sold_price = null, published_at = coalesce(published_at, now()), updated_at = now() where id = ${id} returning id`; if (c) await matchAlerts(tx, id); }
    else if (act === "hide") await tx`update kb.cars set status = 'draft', updated_at = now() where id = ${id}`;
    else if (act === "reserve") await tx`update kb.cars set status = 'reserved', reserved_until = now() + ${int(fd, "hours", 1, 720)} * interval '1 hour', updated_at = now() where id = ${id} and status <> 'sold'`;
    else if (act === "sell") await tx`update kb.cars set status = 'sold', reserved_until = null, sold_at = now(), sold_price = coalesce(${money(fd, "sold_price")}, price), updated_at = now() where id = ${id}`;
  });
  await log(me.id, "car." + act, String(id)); send(); go(back);
}
export async function deleteCar(fd: FormData) { const me = await requireAdmin("owner"), [c] = await sql`delete from kb.cars where id = ${int(fd, "id", 0, 2e9)} and status in ('draft','sold') returning make, model`; if (c) await log(me.id, "car.delete", `${c.make} ${c.model}`); go("/admin/cars"); }

// ---------- hours, advisors, rules ----------
const HM = (x: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : "");
export async function saveHours(fd: FormData) {
  const me = await requireAdmin("owner"), kind = str(fd, "kind"), id = int(fd, "id", 0, 2e9), P = "/admin/hours";
  if (kind === "advisor") {
    if (fd.get("delete")) { const [a] = await sql`delete from kb.advisors where id = ${id} and not exists (select 1 from kb.requests where advisor_id = ${id}) returning id`; if (!a) { await sql`update kb.advisors set active = false where id = ${id}`; go(P, "err=advused"); } }
    else { const v = { name: str(fd, "name", 60), phone: str(fd, "phone", 30), active: id ? fd.get("active") === "on" : true }; if (!v.name) go(P, "err=name"); if (id) await sql`update kb.advisors set ${sql(v)} where id = ${id}`; else await sql`insert into kb.advisors ${sql({ ...v, sort: 100 })}`; }
  } else if (kind === "hours") {
    const rows = Array.from({ length: 7 }, (_x, d) => { const on = fd.get("on" + d) === "on", o = HM(str(fd, "open" + d)), c = HM(str(fd, "close" + d)); return { weekday: d, open_at: on ? o : null, close_at: on ? c : null, bad: on && (!o || !c || c <= o) }; });
    if (rows.some((r) => r.bad)) go(P, "err=hours");
    for (const r of rows) await sql`insert into kb.hours (weekday, open_at, close_at) values (${r.weekday}, ${r.open_at}, ${r.close_at}) on conflict (weekday) do update set open_at = excluded.open_at, close_at = excluded.close_at`;
  } else if (kind === "special") {
    const day = str(fd, "day"); if (!DAY.test(day)) go(P, "err=bad");
    if (fd.get("delete")) await sql`delete from kb.special_days where day = ${day}::text::date`;
    else {
      const o = HM(str(fd, "open_at")), c = HM(str(fd, "close_at")), shut = !o && !c; if (!shut && (!o || !c || c <= o)) go(P, "err=hours");
      await sql`insert into kb.special_days (day, open_at, close_at, note) values (${day}::text::date, ${shut ? null : o}, ${shut ? null : c}, ${str(fd, "note", 100)}) on conflict (day) do update set open_at = excluded.open_at, close_at = excluded.close_at, note = excluded.note`;
      if (shut) { const a = kosovoTime(day, "00:00")!, [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from kb.requests where kind = 'drive' and status = 'confirmed' and start_at >= ${a.toISOString()} and start_at < ${new Date(+a + 864e5).toISOString()}`; if (n) { await log(me.id, "hours.special", day); go("/admin?day=" + day, "err=hasdrives"); } }
    }
  } else if (kind === "drive") await put("drive", { minutes: int(fd, "minutes", 15, 240), step: [30, 45, 60, 90, 120].includes(num(fd, "step")) ? num(fd, "step") : 60, noticeHours: int(fd, "noticeHours", 0, 72), daysAhead: int(fd, "daysAhead", 1, 60), cancelHours: int(fd, "cancelHours", 0, 72) });
  else if (kind === "finance") { const a = int(fd, "downMin", 0, 80), b = int(fd, "downMax", a + 5, 90), c = int(fd, "termMin", 6, 60), d = int(fd, "termMax", c + 12, 120); await put("finance", { apr: Math.min(40, Math.max(0, num(fd, "apr"))), downMin: a, downMax: b, down: int(fd, "down", a, b), termMin: c, termMax: d, term: int(fd, "term", c, d) }); }
  else if (kind === "rules") await put("rules", { holdHours: int(fd, "holdHours", 1, 240), points: int(fd, "points", 10, 500), warranty: int(fd, "warranty", 0, 60), km: int(fd, "km", 0, 200000) });
  await log(me.id, "hours." + kind); go(P);
}

// ---------- texts & settings ----------
export async function saveTexts(fd: FormData) {
  const me = await requireAdmin("owner"), rows = await sql<{ key: string; sq: string; en: string; de: string }[]>`select key, sq, en, de from kb.content`;
  await sql.begin(async (tx) => { for (const r of rows) {
    if (!fd.has(r.key + "__sq")) continue;
    const n = { sq: str(fd, r.key + "__sq", 5000).replace(/\r/g, ""), en: str(fd, r.key + "__en", 5000).replace(/\r/g, ""), de: str(fd, r.key + "__de", 5000).replace(/\r/g, "") };
    if (n.sq !== r.sq || n.en !== r.en || n.de !== r.de) await tx`update kb.content set ${tx(n)}, updated_at = now() where key = ${r.key}`;
  } });
  await log(me.id, "texts"); go("/admin/texts");
}
const put = (key: string, v: object) => sql`insert into kb.settings (key, value) values (${key}, ${sql.json(v as never)}) on conflict (key) do update set value = kb.settings.value || excluded.value`;
export async function saveSettings(fd: FormData) {
  const me = await requireAdmin("owner"), map = str(fd, "mapUrl", 500);
  await put("company", { name: str(fd, "name", 40) || "Kalibër", tagline: str(fd, "tagline", 40), city: str(fd, "city", 40), address: str(fd, "address"), email: str(fd, "email", 120), phone: str(fd, "phone", 30), whatsapp: str(fd, "whatsapp", 30), instagram: str(fd, "instagram", 60).replace(/^@/, ""), mapUrl: /^https:\/\//.test(map) ? map : "", live: fd.get("live") === "on" });
  await log(me.id, "settings"); go("/admin/settings");
}
export async function saveNotify(fd: FormData) {
  const me = await requireAdmin("owner"), mails = str(fd, "email", 400).split(/[,;\s]+/).filter(Boolean);
  if (mails.some((m) => !MAIL.test(m))) go("/admin/settings", "err=email");
  await put("notify", { email: mails.join(", "), whatsapp: str(fd, "whatsapp", 200), customerEmails: fd.get("customerEmails") === "on", dailySummary: fd.get("dailySummary") === "on" });
  await log(me.id, "settings.notify"); go("/admin/settings");
}
export async function testNotify(_p: State, fd: FormData): Promise<State> {
  await requireAdmin("owner"); const _ = tr(await getALang());
  const [s] = await sql<{ value: { email?: string; whatsapp?: string } }[]>`select value from kb.settings where key = 'notify'`, ch = str(fd, "ch") === "whatsapp" ? "whatsapp" : "email";
  const to = String((ch === "email" ? s?.value.email : s?.value.whatsapp) || "").split(/[,;]+/).map((x) => x.trim()).filter(Boolean)[0];
  if (!to) return { error: _("Shkruani dhe ruani së pari adresën.", "Enter and save the address first.") };
  const payload = ch === "email" ? mail(_("Provë nga Kalibër", "Test from Kalibër"), { title: _("Njoftimet funksionojnë", "Notifications work"), lead: _("Kështu do të merrni çdo test drive dhe kërkesë.", "This is how you will get every test drive and request."), buttons: [{ label: _("Hape panelin", "Open the panel"), href: siteUrl() + "/admin" }] })
    : { params: [_("Provë", "Test"), "ABC23", "BMW M5", "—", "—"] };
  if (ch === "whatsapp" && !whatsappReady()) return { error: _("WhatsApp nuk është lidhur ende.", "WhatsApp is not connected yet.") };
  const [m] = await sql`insert into kb.outbox (channel, kind, recipient, payload) values (${ch}, 'test', ${to}, ${sql.json(payload as never)}) returning id`;
  await flush();
  const [r] = await sql`select status, last_error from kb.outbox where id = ${m.id}`;
  return r.status === "sent" ? { ok: _(`U dërgua te ${to}.`, `Sent to ${to}.`) } : { error: r.last_error === "not_configured" ? _("Emaili nuk është lidhur ende.", "Email is not connected yet.") : _("Nuk u dërgua: ", "Not sent: ") + r.last_error };
}
export async function retryMessages(fd: FormData) {
  await requireAdmin(); const id = int(fd, "id", 0, 2e15);
  if (id) await sql`update kb.outbox set status = 'waiting', tries = 0, next_at = now(), created_at = now() where id = ${id} and status in ('failed','waiting')`;
  else await sql`update kb.outbox set next_at = now() where status = 'waiting'`;
  await flush(); const b = str(fd, "back"); go(/^\/admin(\/|$)/.test(b) ? b : "/admin/messages");
}
export async function changePassword(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin(), pw = String(fd.get("password") || "");
  if (!(await allow("pw", 10, 15, String(me.id)))) return err("many");
  const [a] = await sql<{ password_hash: string }[]>`select password_hash from kb.admins where id = ${me.id}`;
  if (!checkPassword(String(fd.get("current") || ""), a.password_hash)) return err("pw");
  if (pw.length < 10) return err("short");
  const hash = hashPassword(pw);
  await sql`update kb.admins set password_hash = ${hash} where id = ${me.id}`; await startSession(me.id, hash); await log(me.id, "password");
  return { ok: tr(await getALang())("U ndryshua. Pajisjet e tjera u nxorën jashtë.", "Changed. Other devices were signed out.") };
}
export async function addStaff(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin("owner"), email = str(fd, "email").toLowerCase(), pw = String(fd.get("password") || "");
  if (!MAIL.test(email)) return err("email");
  if (pw.length < 10) return err("short");
  const [a] = await sql`insert into kb.admins (email, name, password_hash, role) values (${email}, ${str(fd, "name", 60)}, ${hashPassword(pw)}, ${str(fd, "role") === "owner" ? "owner" : "staff"}) on conflict (email) do nothing returning id`;
  if (!a) return err("used");
  await log(me.id, "staff.add", email); return go("/admin/settings");
}
export async function removeStaff(fd: FormData) {
  const me = await requireAdmin("owner"), id = int(fd, "id", 0, 2e9);
  if (id !== me.id) { const [a] = await sql`delete from kb.admins where id = ${id} returning email`; if (a) await log(me.id, "staff.remove", a.email); }
  go("/admin/settings");
}
