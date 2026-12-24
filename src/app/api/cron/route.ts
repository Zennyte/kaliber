import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { flush, mail, queue, siteUrl } from "@/lib/outbox";
import { kosovoDay, kosovoTime, localParts } from "@/lib/time";
export const maxDuration = 60;
/** Runs every morning: sends what is waiting, reminds today's customers, gives the owner the day's list, ends holds that ran out, tidies up. Running it twice does no harm. */
export async function GET(req: Request) {
  if (process.env.CRON_SECRET && req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET) return new Response(null, { status: 401 });
  const { notify, company } = await getSettings(), today = kosovoDay(), t0 = kosovoTime(today, "00:00")!.toISOString(), t1 = kosovoTime(kosovoDay(1), "00:00")!.toISOString();
  await sql`update kb.cars set status = 'available', reserved_until = null where status = 'reserved' and reserved_until < now()`;
  const due = await sql<{ id: string }[]>`select id from kb.requests r where kind = 'drive' and status = 'confirmed' and email <> '' and start_at >= now() and start_at < ${t1} and created_at < now() - interval '6 hours' and not exists (select 1 from kb.outbox where request_id = r.id and kind = 'reminder')`;
  for (const b of due) await queue(sql, b.id, "reminder");
  const [first] = await sql`insert into kb.settings as s (key, value) values ('last_daily', ${sql.json(today)}) on conflict (key) do update set value = excluded.value where s.value <> excluded.value returning key`;
  if (first && notify.dailySummary && notify.email) {
    const [day, [w]] = await Promise.all([sql`select r.*, a.name advisor from kb.requests r left join kb.advisors a on a.id = r.advisor_id where r.kind = 'drive' and r.status = 'confirmed' and r.start_at >= ${t0} and r.start_at < ${t1} order by r.start_at`, sql<{ n: number }[]>`select count(*)::int n from kb.requests where status = 'new'`]);
    if (day.length || w.n) {
      const m = mail(`Sot: ${day.length} test drive, ${w.n} kërkesa presin · ${company.name}`, { title: "Dita e sotme", lead: `${day.length} test drive. ${w.n ? `${w.n} kërkesa presin përgjigje.` : "Asnjë kërkesë nuk pret."}`, rows: day.map((b) => [localParts(new Date(b.start_at)).t, `${b.car_name}, ${b.name}, ${b.phone} (${b.advisor || "—"})`]), buttons: [{ label: "Hape panelin", href: siteUrl() + "/admin" }] });
      for (const to of notify.email.split(/[,;\s]+/).filter(Boolean)) await sql`insert into kb.outbox (channel, kind, recipient, payload) values ('email', 'daily', ${to}, ${sql.json(m as never)})`;
    }
  }
  const r = await flush(50);
  await sql`delete from kb.hits where at < now() - interval '1 day'`; await sql`delete from kb.password_resets where expires_at < now()`; await sql`delete from kb.outbox where created_at < now() - interval '60 days'`;
  await sql`delete from kb.images i where created_at < now() - interval '1 day' and not exists (select 1 from kb.car_photos where url = '/photo/' || i.id::text) and not exists (select 1 from kb.requests where data->'photos' ? ('/photo/' || i.id::text))`;
  return Response.json({ ok: true, sent: r.sent });
}
