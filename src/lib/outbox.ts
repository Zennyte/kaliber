import "server-only";
import nodemailer from "nodemailer";
import type { TransactionSql } from "postgres";
import { sql } from "./db";
import { getSettings } from "./data";
import { fmtDateTime } from "./time";
import { money, num, t, type Key, type Lang } from "./i18n";

// Every message is written to the "outbox" table in the same step as the booking itself, then sent.
// If sending fails it stays there and is tried again, and the owner sees it in the panel. Nothing is lost.

export const siteUrl = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL) || "http://localhost:3000").replace(/\/$/, "");
export const emailReady = () => !!((process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY);
export const whatsappReady = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

type Mail = { subject: string; text: string; html: string; replyTo?: string };
export async function sendEmail(to: string, m: Mail) {
  const { company } = await getSettings();
  const from = process.env.MAIL_FROM || `"${company.name} ${company.tagline}" <${process.env.SMTP_USER}>`;
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT || 465);
    const tr = nodemailer.createTransport({ host: process.env.SMTP_HOST || "smtp.gmail.com", port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS.replace(/\s/g, "") },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    await tr.sendMail({ from, to, subject: m.subject, text: m.text, html: m.html, replyTo: m.replyTo || undefined });
  } else if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(15000), headers: { authorization: "Bearer " + process.env.RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM || "Kaliber <onboarding@resend.dev>", to: [to], subject: m.subject, text: m.text, html: m.html, reply_to: m.replyTo || undefined }) });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  } else throw new Error("not_configured");
}
/** WhatsApp only lets a business start a chat with a template Meta has approved (text in README). */
async function sendWhatsApp(to: string, params: string[]) {
  if (!whatsappReady()) throw new Error("not_configured");
  const base = process.env.WHATSAPP_API_URL || "https://graph.facebook.com/" + (process.env.WHATSAPP_API_VERSION || "v24.0");
  const r = await fetch(`${base}/${process.env.WHATSAPP_PHONE_ID}/messages`, { method: "POST", signal: AbortSignal.timeout(15000),
    headers: { authorization: "Bearer " + process.env.WHATSAPP_TOKEN, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: to.replace(/\D/g, ""), type: "template",
      template: { name: process.env.WHATSAPP_TEMPLATE || "kaliber_alert", language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "sq" },
        components: [{ type: "body", parameters: params.map((x) => ({ type: "text", text: x.replace(/\s+/g, " ").trim() || "-" })) }] } }) });
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
type Btn = { label: string; href: string };
export function mail(subject: string, o: { title: string; lead: string; code?: string; rows?: [string, string][]; buttons?: Btn[]; foot?: string; replyTo?: string }): Mail {
  const rows = (o.rows || []).filter((r) => r[1]);
  return { subject, replyTo: o.replyTo,
    text: [o.title, o.lead, o.code, rows.map(([k, v]) => `${k}: ${v}`).join("\n"), ...(o.buttons || []).map((b) => `${b.label}: ${b.href}`), o.foot].filter(Boolean).join("\n\n"),
    html: `<!doctype html><html><body style="margin:0;background:#E8E9E6;font-family:Arial,Helvetica,sans-serif;color:#171717"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#101413;padding:18px 24px;color:#9FF0C8;font-size:20px;font-weight:bold;letter-spacing:4px">KALIBËR</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 8px;font-size:22px;line-height:1.25;color:#101413">${esc(o.title)}</h1><p style="margin:0 0 18px;font-size:16px;line-height:1.5">${esc(o.lead)}</p>
${o.code ? `<p style="margin:0 0 18px"><span style="display:inline-block;border:2px solid #171717;border-radius:8px;padding:8px 16px;font-size:24px;font-weight:bold;letter-spacing:3px">${esc(o.code)}</span></p>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #E7E0D8;color:#5E554D;font-size:14px;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;border-top:1px solid #E7E0D8;font-size:15px;font-weight:bold">${esc(v)}</td></tr>`).join("")}</table>
${(o.buttons || []).map((b, i) => `<p style="margin:16px 0 0"><a href="${esc(b.href)}" style="display:inline-block;background:${i ? "#101413" : "#E8622C"};color:${i ? "#ffffff" : "#ffffff"};text-decoration:none;font-weight:bold;font-size:16px;padding:13px 22px;border-radius:10px">${esc(b.label)}</a></p>`).join("")}
${o.foot ? `<p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#5E554D">${esc(o.foot)}</p>` : ""}</td></tr></table></td></tr></table></body></html>` };
}
export const waLink = (phone: string, text = "") => {
  let n = phone.replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, "");
  if (/^0\d{8}$/.test(n)) n = "383" + n.slice(1); // 049 123 456 is a Kosovo number
  return `https://wa.me/${n}${text ? "?text=" + encodeURIComponent(text) : ""}`;
};

type Tx = TransactionSql | typeof sql;
export type Event = "new" | "customer_cancelled" | "confirmed" | "cancelled" | "changed" | "reminder" | "match";
type T3 = [string, string, string][];
// [subject, title, lead] in sq, en, de
const DRIVE: Record<string, T3> = {
  confirmed: [["Test drive juaj është gati", "Shihemi në sallon", "Takimi u konfirmua. Makina do të jetë e larë dhe e ngrohtë. Merrni me vete patentën."], ["Your test drive is booked", "See you at the showroom", "Your appointment is confirmed. The car will be washed and warm. Bring your driving licence."], ["Ihre Probefahrt ist gebucht", "Wir sehen uns im Autohaus", "Ihr Termin ist bestätigt. Das Auto wartet gewaschen und warm. Bringen Sie Ihren Führerschein mit."]],
  cancelled: [["Test drive u anulua", "Takimi juaj u anulua", "Nëse kjo është gabim, na shkruani ose rezervoni përsëri."], ["Test drive cancelled", "Your appointment was cancelled", "If this is a mistake, message us or book again."], ["Probefahrt abgesagt", "Ihr Termin wurde abgesagt", "Falls das ein Irrtum ist, schreiben Sie uns oder buchen Sie erneut."]],
  changed: [["Test drive u ndryshua", "Takimi juaj u ndryshua", "Këto janë të dhënat e reja. Nëse diçka nuk është në rregull, na shkruani."], ["Test drive changed", "Your appointment was changed", "These are the new details. If something isn’t right, message us."], ["Probefahrt geändert", "Ihr Termin wurde geändert", "Das sind die neuen Daten. Wenn etwas nicht stimmt, schreiben Sie uns."]],
  reminder: [["Kujtesë: ju presim sot", "Ju presim sot", "Makina juaj është gati. Merrni me vete patentën. Nëse nuk vini dot, anulojeni me një prekje."], ["Reminder: see you today", "See you today", "Your car is ready. Bring your driving licence. If you can’t make it, cancel with one tap."], ["Erinnerung: bis heute", "Bis heute", "Ihr Auto steht bereit. Bringen Sie Ihren Führerschein mit. Wenn Sie nicht kommen können, sagen Sie mit einem Tipp ab."]],
};
DRIVE.new = DRIVE.confirmed; DRIVE.customer_cancelled = DRIVE.cancelled;
const MATCH: T3 = [["Erdhi një makinë për ju", "Kjo përputhet me atë që kërkoni", "Sapo hyri në sallon. Ju shkruajmë të parit."], ["A car for you has arrived", "This matches what you’re looking for", "It just came into the showroom. You’re the first to know."], ["Ein Auto für Sie ist da", "Das passt zu Ihrer Suche", "Es ist gerade eingetroffen. Sie erfahren es zuerst."]];

/** Writes the messages for one event. Call it inside the same transaction as the change. For "match", carId is the car that just arrived. */
export async function queue(tx: Tx, requestId: string, ev: Event, carId?: number) {
  const { company, notify, rules } = await getSettings();
  const [b] = await tx`select r.*, a.name advisor, c.slug, c.make, c.model from kb.requests r left join kb.advisors a on a.id = r.advisor_id left join kb.cars c on c.id = r.car_id where r.id = ${requestId}`;
  if (!b) return;
  const lang = b.lang as Lang, url = siteUrl(), d = b.data || {}, when = b.start_at ? fmtDateTime(new Date(b.start_at), "sq") : "", foot = [company.name + " " + company.tagline, company.address, company.phone].filter(Boolean).join(" · ");
  const rows = (l: Lang): [string, string][] => [[t(l, "car"), b.kind === "tradein" ? "" : b.car_name], [t(l, "when"), b.start_at ? fmtDateTime(new Date(b.start_at), l) : ""], [t(l, "advisor"), b.advisor || ""],
    [t(l, "sell_car"), b.kind === "tradein" ? [d.make, d.model, d.year, d.km && num(l, d.km) + " km"].filter(Boolean).join(", ") : ""], [t(l, "sell_wish"), d.wish ? money(l, d.wish) : ""], [t(l, "sell_for"), b.kind === "tradein" ? b.car_name : ""], [t(l, "search"), b.kind === "alert" ? [d.make, d.body && t(l, ("b_" + d.body) as Key), d.max && `≤ ${money(l, d.max)}`].filter(Boolean).join(", ") : ""], [t(l, "down"), d.finance ? `${d.finance.down}% · ${t(l, "months", { n: d.finance.term })} · ${money(l, d.finance.monthly)} ${t(l, "per_month")}` : ""], [t(l, "message"), b.message]];
  const add = (channel: string, to: string, payload: object) => tx`insert into kb.outbox (request_id, channel, kind, recipient, payload) values (${requestId}, ${channel}, ${ev}, ${to}, ${sql.json(payload as never)})`;
  if (ev === "new" || ev === "customer_cancelled") {
    const title = ev === "new" ? { drive: "Test drive i ri", hold: "Dikush kërkon ta mbani makinën", question: "Pyetje e re", tradein: "Ju ofrohet një makinë", alert: "Dikush kërkon makinë" }[b.kind as "drive"] : "Klienti anuloi test drive", what = b.car_name || (b.kind === "tradein" ? [d.make, d.model].join(" ") : d.make || "");
    const lead = ev !== "new" ? "Ora është përsëri e lirë." : { drive: `${b.advisor || "Këshilltari"} është caktuar. Nuk keni nevojë të bëni asgjë.`, hold: `Telefononi sot. Klientit i thamë se e mbani ${rules.holdHours} orë.`, question: "Klienti pret përgjigje brenda ditës.", tradein: `Klienti pret çmimin brenda një dite pune.${d.photos?.length ? ` Fotot (${d.photos.length}) janë në panel.` : ""}`, alert: "Kur të publikoni një makinë që përputhet, i shkruajmë vetë." }[b.kind as "drive"];
    const m = mail(`${title}: ${[what, when].filter(Boolean).join(", ")}`, { title, lead, code: b.ref, rows: [["Klienti", b.name], ["Telefoni", b.phone], ["Email", b.email], ...rows("sq")],
      buttons: [{ label: "Hape në panel", href: `${url}/admin/requests/${b.id}` }, ...(b.phone ? [{ label: "Shkruaji klientit në WhatsApp", href: waLink(b.phone, `Përshëndetje ${b.name}! Jemi ${company.name}. ${what ? `Për ${what}` : "Për kërkesën tuaj"} (${b.ref}):`) }] : [])], replyTo: b.email || undefined });
    for (const to of String(notify.email).split(/[,;\s]+/).filter(Boolean)) await add("email", to, m);
    for (const to of String(notify.whatsapp).split(/[,;]+/).map((x) => x.trim()).filter(Boolean)) await add("whatsapp", to, { params: [title, String(b.ref), what || "-", when || "-", `${b.name}, ${b.phone}`] });
  }
  if (!b.email || !notify.customerEmails) return;
  const i = ["sq", "en", "de"].indexOf(lang), mine = `${url}/${lang}/request/${b.ref}?t=${b.manage_token}`;
  if (ev === "match") {
    const [c] = await tx`select slug, make, model, year, km, price from kb.cars where id = ${carId || 0}`; if (!c) return; const [s, h, p] = MATCH[i];
    return void (await add("email", b.email, mail(`${s}: ${c.make} ${c.model}`, { title: h, lead: p, rows: [[t(lang, "car"), `${c.make} ${c.model}`], [t(lang, "year"), String(c.year)], [t(lang, "km"), num(lang, c.km) + " km"], [t(lang, "price"), money(lang, c.price)]], buttons: [{ label: t(lang, "see_stock"), href: `${url}/${lang}/cars/${c.slug}` }, { label: t(lang, "cancel"), href: mine }], foot })));
  }
  const [subject, title, lead] = b.kind === "drive" ? DRIVE[ev][i] : ev === "new" ? [t(lang, ("done_" + b.kind) as Key).replace(/\.$/, ""), t(lang, ("done_" + b.kind) as Key), t(lang, ("done_" + b.kind + "_d") as Key)] : ["", "", ""];
  if (subject) await add("email", b.email, mail(`${subject} · ${company.name}`, { title, lead, code: b.ref, rows: rows(lang), replyTo: company.email || undefined, buttons: [{ label: t(lang, b.kind === "drive" ? "your_app" : "your_req"), href: mine }], foot }));
}
/** A car just went on sale: everyone who asked for one like it gets a message, once. */
export async function matchAlerts(tx: Tx, carId: number) {
  const rows = await tx<{ id: string }[]>`select r.id from kb.requests r, kb.cars c where c.id = ${carId} and r.kind = 'alert' and r.status in ('new','contacted') and r.email <> ''
    and (coalesce(r.data->>'make','') = '' or lower(c.make || ' ' || c.model) like '%' || lower(r.data->>'make') || '%') and (coalesce(r.data->>'body','') = '' or r.data->>'body' = c.body) and (coalesce((r.data->>'max')::int, 0) = 0 or c.price <= (r.data->>'max')::int)
    and not exists (select 1 from kb.outbox o where o.request_id = r.id and o.kind = 'match' and o.payload->>'text' like '%/cars/' || c.slug || '%')`;
  for (const r of rows) await queue(tx, r.id, "match", carId);
  return rows.length;
}

/** Sends what is waiting. Safe to run at the same time from several places: each message is claimed by one runner. */
export async function flush(limit = 20) {
  await sql`update kb.outbox set status = 'failed', last_error = last_error || ' (too old)' where status in ('waiting','sending') and created_at < now() - interval '3 days'`;
  const rows = await sql<{ id: string; channel: string; recipient: string; payload: Mail & { params: string[] }; tries: number }[]>`
    update kb.outbox set status = 'sending', next_at = now() + interval '5 minutes' where id in (
      select id from kb.outbox where status in ('waiting','sending') and next_at <= now() order by id limit ${limit} for update skip locked) returning id, channel, recipient, payload, tries`;
  let sent = 0;
  await Promise.all(rows.map(async (m) => {
    try {
      if (m.channel === "email") await sendEmail(m.recipient, m.payload); else await sendWhatsApp(m.recipient, m.payload.params);
      await sql`update kb.outbox set status = 'sent', sent_at = now(), last_error = '', tries = tries + 1 where id = ${m.id}`; sent++;
    } catch (e) {
      const err = String((e as Error).message || e).slice(0, 300), off = err === "not_configured";
      const tries = m.tries + (off ? 0 : 1), wait = off ? 10 : [1, 5, 15, 60, 180, 360, 720][tries - 1] || 720;
      await sql`update kb.outbox set status = ${tries >= 8 ? "failed" : "waiting"}, tries = ${tries}, last_error = ${err}, next_at = now() + ${wait} * interval '1 minute' where id = ${m.id}`;
    }
  }));
  return { taken: rows.length, sent };
}
