import Image from "next/image";
import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { KIND, tr } from "@/lib/words";
import { addDays, fmtDateTime, kosovoDay, kosovoTime, localParts, weekday, fmtDate } from "@/lib/time";
import { money } from "@/lib/i18n";
import { getHours } from "@/lib/data";
import { emailReady, waLink } from "@/lib/outbox";
import { setRequestStatus } from "@/lib/admin-actions";
import { Card, Flash, H1, Status } from "@/components/admin-ui";
import { Go } from "@/components/forms";
export const metadata = { title: "Sot" };
export default async function Today({ searchParams }: { searchParams: Promise<{ day?: string; saved?: string; err?: string }> }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), sp = await searchParams, today = kosovoDay(), day = /^20\d{2}-\d{2}-\d{2}$/.test(sp.day || "") && kosovoTime(sp.day!, "00:00") ? sp.day! : today, own = me.role === "owner";
  const a = kosovoTime(day, "00:00")!.toISOString(), b = kosovoTime(addDays(day, 1), "00:00")!.toISOString(), m0 = kosovoTime(today.slice(0, 7) + "-01", "00:00")!.toISOString();
  const [drives, open, [st], old, h] = await Promise.all([
    sql`select r.*, v.name advisor, (select p.url from kb.car_photos p where p.car_id = r.car_id order by p.sort, p.id limit 1) photo from kb.requests r left join kb.advisors v on v.id = r.advisor_id where r.kind = 'drive' and r.start_at >= ${a} and r.start_at < ${b} order by r.start_at`,
    sql`select id, ref, kind, name, phone, car_name, message, data, created_at, status from kb.requests where kind in ('hold','question','tradein') and status = 'new' order by created_at limit 12`,
    sql<Record<string, number>[]>`select count(*) filter (where status = 'available')::int avail, count(*) filter (where status = 'reserved')::int held, coalesce(sum(price) filter (where status in ('available','reserved')),0)::int value, count(*) filter (where status = 'sold' and sold_at >= ${m0})::int sold, coalesce(sum(sold_price) filter (where status = 'sold' and sold_at >= ${m0}),0)::int turnover, coalesce(sum(sold_price - buy_price - coalesce(extra_costs,0)) filter (where status = 'sold' and sold_at >= ${m0} and buy_price is not null),0)::int margin from kb.cars`,
    sql`select id, make, model, price, extract(day from now() - published_at)::int days, (select count(*)::int from kb.requests r where r.car_id = c.id and r.kind in ('drive','question','hold')) asks from kb.cars c where status = 'available' and published_at < now() - interval '45 days' order by published_at limit 5`, getHours()]);
  const act = (id: string, k: string, label: string, cls: string, ask?: string) => <form action={setRequestStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="act" value={k} /><input type="hidden" name="back" value={"/admin?day=" + day} /><Go cls={cls} ask={ask}>{label}</Go></form>;
  const w = weekday(new Date(day + "T00:00:00Z").getUTCDay(), l), hd = h.on(day), live = drives.filter((d) => d.status !== "cancelled"), stat = (k: string, v: string | number, href = "") => <div key={k} className="min-w-0"><dt className="text-[15px] text-white/80">{href ? <Link href={href} className="underline-offset-4 hover:underline">{k}</Link> : k}</dt><dd className="num font-display text-[clamp(17px,2vw,24px)] leading-tight text-amber">{v}</dd></div>;
  return <>
    <H1 right={<><Link className="btn btn-ghost" aria-label={_("Dita para", "Day before")} href={"/admin?day=" + addDays(day, -1)}>←</Link>{day !== today && <Link className="btn btn-ghost" href="/admin">{_("Sot", "Today")}</Link>}<Link className="btn btn-ghost" aria-label={_("Dita tjetër", "Next day")} href={"/admin?day=" + addDays(day, 1)}>→</Link><Link className="btn btn-go" href={"/admin/requests/new?day=" + day}>+ Test drive</Link></>}>{day === today ? _("Sot", "Today") : w[0].toUpperCase() + w.slice(1)}, {fmtDate(kosovoTime(day, "12:00")!, l)}</H1>
    <Flash sp={sp} l={l} />
    {own && !emailReady() && <p className="mb-4 rounded-lg bg-[#FBE9C0] px-4 py-3 text-[#5E3D00]">{_("Emaili nuk është lidhur ende, prandaj njoftimet presin.", "Email isn't connected yet, so alerts are waiting.")} <Link className="font-semibold underline" href="/admin/messages">{_("Shiko", "View")}</Link></p>}
    <dl className="mb-6 grid grid-cols-2 gap-x-8 gap-y-4 rounded-xl bg-pine p-5 text-white lg:grid-cols-5">{stat(_("Në shitje", "For sale"), st.avail, "/admin/cars")}{stat(_("Të rezervuara", "On hold"), st.held, "/admin/cars?s=reserved")}{stat(_("Shitur këtë muaj", "Sold this month"), st.sold, "/admin/cars?s=sold")}{own && stat(_("Vlera e stokut", "Stock value"), money(l, st.value))}{own && stat(_("Fitimi këtë muaj", "Margin this month"), money(l, st.margin))}</dl>
    <div className="grid items-start gap-6 xl:grid-cols-[1.35fr_1fr]">
      <Card title={`Test drive (${live.length})`}>
        <p className="-mt-2 mb-3 text-muted">{hd ? `${_("Hapur", "Open")} ${hd.open} – ${hd.close}` : _("Mbyllur këtë ditë", "Closed this day")}</p>
        {!drives.length && <p className="rounded-lg border border-dashed border-line p-6 text-center text-muted">{_("Asnjë test drive për këtë ditë.", "No test drives on this day.")}</p>}
        <ul className="divide-y divide-line">{drives.map((d) => <li key={d.id} className={"grid grid-cols-[64px_1fr] gap-x-4 gap-y-2 py-4 sm:grid-cols-[64px_92px_1fr] " + (d.status === "cancelled" ? "opacity-60" : "")}>
          <b className="num font-display text-[17px]">{localParts(new Date(d.start_at)).t}</b><span className="relative hidden aspect-[3/2] overflow-hidden rounded-md bg-paper sm:block">{d.photo && <Image src={d.photo} alt="" fill sizes="92px" className="object-cover" unoptimized={String(d.photo).startsWith("/photo/")} />}</span>
          <div className="min-w-0"><p className="flex flex-wrap items-center gap-2"><Link className="link" href={"/admin/requests/" + d.id}>{d.name}</Link>{!d.seen && <span className="size-2.5 rounded-full bg-ember" title={_("E re", "New")} />}<Status s={d.status} l={l} /></p><p className="font-semibold">{d.car_name}</p><p className="text-[15px] text-muted">{d.advisor} · <a href={"tel:" + d.phone.replace(/[^\d+]/g, "")}>{d.phone}</a>{d.message && ` · ${d.message}`}</p>
            {d.status === "confirmed" && <div className="mt-2 flex flex-wrap gap-2">{act(d.id, "done", _("Erdhi", "Came"), "btn btn-go !min-h-10")}{act(d.id, "no_show", _("Nuk erdhi", "No-show"), "btn btn-bad !min-h-10")}{d.phone && <a className="btn btn-ghost !min-h-10" target="_blank" rel="noopener" href={waLink(d.phone)}>WhatsApp</a>}</div>}</div></li>)}</ul>
      </Card>
      <div className="grid gap-6">
        <Card title={_("Presin përgjigje", "Waiting for an answer")}>{!open.length ? <p className="text-muted">{_("Askush. Punë e mirë.", "Nobody. Good work.")}</p> : <ul className="divide-y divide-line">{open.map((r) => <li key={r.id}><Link href={"/admin/requests/" + r.id} className="block py-3 hover:bg-paper"><span className="flex justify-between gap-3"><b>{KIND[r.kind][l === "en" ? 1 : 0]}</b><span className="num text-[14px] text-muted">{fmtDateTime(new Date(r.created_at), l)}</span></span>{r.name}{(r.car_name || r.data?.make) && `, ${r.kind === "tradein" ? [r.data.make, r.data.model].join(" ") : r.car_name}`}{r.message && <span className="line-clamp-2 text-[15px] text-muted">{r.message}</span>}</Link></li>)}</ul>}</Card>
        {old.length > 0 && <Card title={_("Mbi 45 ditë në shitje", "Over 45 days for sale")}><ul className="divide-y divide-line">{old.map((c) => <li key={c.id}><Link href={"/admin/cars/" + c.id} className="flex justify-between gap-3 py-2.5 hover:bg-paper"><span><b>{c.make} {c.model}</b><br /><span className="text-[15px] text-muted">{c.asks} {_("kërkesa", "requests")}</span></span><span className="num text-right">{c.days} {_("ditë", "days")}<br />{money(l, c.price)}</span></Link></li>)}</ul></Card>}
      </div>
    </div></>;
}
