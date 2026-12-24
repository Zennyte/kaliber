import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { KIND, tr } from "@/lib/words";
import { fmtDateTime } from "@/lib/time";
import { Flash, H1, Status } from "@/components/admin-ui";
export const metadata = { title: "Kërkesat" };
const PER = 50;
export default async function Requests({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), en = l === "en" ? 1 : 0, sp = await searchParams, k = KIND[sp.k] ? sp.k : "", q = String(sp.q || "").trim().slice(0, 60), s = ["open", "closed", "all"].includes(sp.s) ? sp.s : q ? "all" : "open", page = Math.max(0, Math.trunc(Number(sp.p)) || 0);
  const like = "%" + q.toLowerCase().replace(/[\\%_]/g, "\\$&") + "%", digits = q.replace(/\D/g, "");
  const [rows, counts] = await Promise.all([sql`select r.*, count(*) over ()::int n from kb.requests r where (${k} = '' or r.kind = ${k}) and (${s} = 'all' or (${s} = 'open') = (r.status in ('new','contacted','confirmed')))
      and (${q} = '' or lower(r.ref || ' ' || r.name || ' ' || r.email || ' ' || r.phone || ' ' || r.car_name) like ${like} or (length(${digits}) >= 5 and regexp_replace(r.phone, '\\D', '', 'g') like ${"%" + digits + "%"}))
      order by (r.status = 'new') desc, r.created_at desc limit ${PER} offset ${page * PER}`, sql<{ kind: string; n: number }[]>`select kind, count(*)::int n from kb.requests where status in ('new','contacted','confirmed') group by 1`]);
  const total = rows[0]?.n || 0, link = (o: Record<string, string>) => "/admin/requests?" + new URLSearchParams({ ...(q && { q }), ...(k && { k }), s, ...o }), n = Object.fromEntries(counts.map((c) => [c.kind, c.n]));
  return <>
    <H1 right={<>{me.role === "owner" && <a className="btn btn-ghost" href="/admin/export" download>{_("Shkarko për Excel", "Download for Excel")}</a>}<Link className="btn btn-go" href="/admin/requests/new">+ Test drive</Link></>}>{_("Kërkesat", "Requests")}</H1><Flash sp={sp} l={l} />
    <nav className="mb-4 flex flex-wrap gap-2" aria-label={_("Lloji", "Kind")}>{["", ...Object.keys(KIND)].map((x) => <Link key={x} href={link({ k: x })} aria-current={k === x ? "true" : undefined} className={"rounded-full border px-4 py-1.5 text-[15px] font-semibold " + (k === x ? "border-pine bg-pine text-white" : "border-line bg-card hover:bg-paper")}>{x ? KIND[x][en] : _("Të gjitha", "All")}{x && n[x] ? <span className="num ml-1.5 opacity-75">{n[x]}</span> : null}</Link>)}</nav>
    <form className="mb-5 flex flex-wrap items-end gap-3">{k && <input type="hidden" name="k" value={k} />}<label className="field min-w-[220px] flex-1">{_("Kërko", "Search")}<input name="q" type="search" defaultValue={q} placeholder={_("Emri, telefoni, kodi, makina", "Name, phone, code, car")} className="input" /></label><label className="field">{_("Gjendja", "State")}<select name="s" defaultValue={s} className="input"><option value="open">{_("Të hapura", "Open")}</option><option value="closed">{_("Të mbyllura", "Closed")}</option><option value="all">{_("Të gjitha", "All")}</option></select></label><button className="btn h-[46px]">{_("Filtro", "Filter")}</button></form>
    <p className="mb-2 text-muted" role="status">{total} {_("kërkesa", total === 1 ? "request" : "requests")}</p>
    {!rows.length ? <p className="rounded-xl border border-dashed border-line bg-card p-8 text-center text-muted">{_("Asgjë këtu.", "Nothing here.")}</p> : <ul className="overflow-hidden rounded-xl border border-line bg-card">{rows.map((r) => <li key={r.id} className="border-b border-line last:border-0"><Link href={"/admin/requests/" + r.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 p-4 hover:bg-paper lg:grid-cols-[150px_1.2fr_1.5fr_190px_110px]">
      <b>{!r.seen && <span className="mr-1.5 inline-block size-2.5 rounded-full bg-ember" title={_("E re", "New")} />}{KIND[r.kind][en]}</b><span className="order-3 lg:order-none">{r.name}<br /><span className="num text-[15px] text-muted">{r.ref} · {r.phone}</span></span>
      <span className="order-4 min-w-0 text-right lg:order-none lg:text-left">{r.kind === "tradein" ? [r.data.make, r.data.model, r.data.year].join(" ") : r.kind === "alert" ? [r.data.make, r.data.max && `≤ €${r.data.max}`].filter(Boolean).join(", ") : r.car_name || "—"}</span><span className="num order-5 text-[15px] text-muted lg:order-none">{fmtDateTime(new Date(r.start_at || r.created_at), l)}</span><span className="order-2 text-right lg:order-none"><Status s={r.status} l={l} /></span></Link></li>)}</ul>}
    {total > PER && <nav className="mt-4 flex gap-2">{page > 0 && <Link className="btn btn-ghost" href={link({ p: String(page - 1) })}>← {_("Mbrapa", "Back")}</Link>}{(page + 1) * PER < total && <Link className="btn btn-ghost" href={link({ p: String(page + 1) })}>{_("Para", "Next")} →</Link>}</nav>}</>;
}
