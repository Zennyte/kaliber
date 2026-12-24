import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { fmtDate } from "@/lib/time";
import { waLink } from "@/lib/outbox";
import { H1 } from "@/components/admin-ui";
export const metadata = { title: "Klientët" };
export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin(); const l = await getALang(), _ = tr(l), q = String((await searchParams).q || "").trim().slice(0, 60), like = "%" + q.toLowerCase().replace(/[\\%_]/g, "\\$&") + "%";
  const rows = await sql`select right(regexp_replace(phone, '\\D', '', 'g'), 8) k, (array_agg(name order by created_at desc))[1] as name, (array_agg(phone order by created_at desc))[1] as phone, max(email) email, count(*)::int n, count(*) filter (where kind = 'drive')::int drives, count(*) filter (where status = 'no_show')::int lost, string_agg(distinct nullif(car_name,''), ', ') cars, max(created_at) as last
    from kb.requests where length(phone) > 7 and (${q} = '' or lower(name || ' ' || phone || ' ' || email) like ${like}) group by 1 order by max(created_at) desc limit 300`;
  return <><H1>{_("Klientët", "Customers")}</H1>
    <form className="mb-5 flex max-w-lg gap-2"><input name="q" type="search" defaultValue={q} aria-label={_("Kërko", "Search")} placeholder={_("Emri, telefoni ose emaili", "Name, phone or email")} className="input" /><button className="btn">{_("Kërko", "Search")}</button></form>
    {!rows.length ? <p className="text-muted">{_("Klientët shfaqen këtu pas kërkesës së parë.", "Customers appear here after the first request.")}</p> : <ul className="overflow-hidden rounded-2xl border border-line bg-card">{rows.map((c) => <li key={c.k + c.phone} className="grid gap-x-4 gap-y-1 border-b border-line p-4 last:border-0 sm:grid-cols-[1.4fr_1.4fr_1fr_auto] sm:items-center">
      <span><b>{c.name}</b><br /><span className="text-[15px] text-muted">{c.email}</span></span><span className="num flex flex-wrap gap-x-4">{c.phone}<a className="link" href={waLink(c.phone)} target="_blank" rel="noopener">WhatsApp ↗</a></span>
      <span className="num">{c.n} {_("kërkesa", c.n === 1 ? "request" : "requests")}, {c.drives} test drive{c.cars && <span className="text-[15px] text-muted"><br />{c.cars}</span>}{c.lost > 0 && <span className="text-[15px] text-muted"><br />{c.lost} {_("herë nuk erdhi", "no-show")}</span>}</span><Link className="link" href={"/admin/requests?s=all&q=" + encodeURIComponent(c.k)}>{_("Kërkesat", "Requests")} · {fmtDate(new Date(c.last), l, true)}</Link></li>)}</ul>}</>;
}
