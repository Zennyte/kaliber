import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { money } from "@/lib/i18n";
import { fmtDateTime } from "@/lib/time";
import { getSettings } from "@/lib/data";
import { deleteCar, setCarStatus } from "@/lib/admin-actions";
import { Card, Flash, H1, Status } from "@/components/admin-ui";
import { CarForm } from "@/components/CarForm";
import { Go } from "@/components/forms";
export const metadata = { title: "Makina" };
export default async function CarPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; err?: string }> }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), id = Number((await params).id), own = me.role === "owner"; if (!Number.isInteger(id) || (!id && !own)) notFound(); const { rules } = await getSettings();
  if (!id) return <><H1>{_("Makinë e re", "New car")}</H1><CarForm l={l} id={0} photos={[]} v={{ warranty: rules.warranty, sort: 100, seats: 4, owners: 1, gearbox: "automatic", fuel: "petrol", body: "sedan", drive: "RWD" }} /></>;
  const [[c], photos, asks] = await Promise.all([sql`select c.*, case when c.status = 'reserved' and c.reserved_until < now() then 'available' else c.status end st from kb.cars c where id = ${id}`, sql<{ id: number; url: string }[]>`select id, url from kb.car_photos where car_id = ${id} order by sort, id`, sql`select id, kind, name, status, start_at, created_at from kb.requests where car_id = ${id} and kind <> 'alert' order by created_at desc limit 8`]); if (!c) notFound();
  const form = (act: string, label: string, cls: string, extra?: React.ReactNode, ask?: string) => <form action={setCarStatus} className="flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={id} /><input type="hidden" name="act" value={act} />{extra}<Go cls={cls} ask={ask}>{label}</Go></form>;
  if (!own) c.buy_price = c.extra_costs = null;
  return <><p className="mb-3"><Link href="/admin/cars" className="link">← {_("Makinat", "Cars")}</Link></p><H1 right={<>{c.st !== "draft" && <a className="btn btn-ghost" href={`/${l}/cars/${c.slug}`} target="_blank" rel="noopener">{_("Shiko në faqe", "View on site")} ↗</a>}<Link className="btn btn-ghost" href={"/admin/print/" + id} target="_blank">{_("Fleta për xham", "Windscreen sheet")}</Link></>}>{c.make} {c.model} <span className="align-middle font-sans text-[16px]"><Status s={c.st} l={l} /></span></H1><Flash sp={await searchParams} l={l} />
    <div className="mb-6 grid items-start gap-6 xl:grid-cols-[1.25fr_1fr]">
      {own && <Card title={_("Gjendja në faqe", "State on the site")}><div className="grid gap-4">{c.st === "reserved" && <p>{_("E rezervuar deri", "On hold until")} <b>{fmtDateTime(new Date(c.reserved_until), l)}</b></p>}{c.st === "sold" && <p>{_("E shitur për", "Sold for")} <b>{money(l, c.sold_price)}</b>, {fmtDateTime(new Date(c.sold_at), l)}</p>}
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">{c.st !== "available" && form("show", c.st === "draft" ? _("Publikoje", "Publish") : _("Ktheje në shitje", "Back on sale"), "btn btn-go")}
          {c.st !== "sold" && form("sell", _("U shit", "Sold"), "btn", <label className="field w-36">{_("Për sa (€)", "For how much (€)")}<input name="sold_price" inputMode="numeric" defaultValue={c.price} className="input" /></label>, _("Ta shënojmë si të shitur?", "Mark it as sold?"))}{c.st === "available" && form("reserve", _("Rezervoje", "Put on hold"), "btn btn-ghost", <label className="field w-24">{_("Orë", "Hours")}<input name="hours" type="number" min={1} max={720} defaultValue={rules.holdHours} className="input" /></label>)}{c.st !== "draft" && form("hide", _("Fshihe", "Hide"), "btn btn-ghost")}</div>
        {["draft", "sold"].includes(c.st) && <form action={deleteCar}><input type="hidden" name="id" value={id} /><Go cls="btn btn-bad" ask={_("Fshihet përgjithmonë. Vazhdo?", "This deletes it for good. Continue?")}>{_("Fshije makinën", "Delete the car")}</Go></form>}</div></Card>}
      <Card title={_("Kërkesat për këtë makinë", "Requests for this car")}>{!asks.length ? <p className="text-muted">{_("Asnjë ende.", "None yet.")}</p> : <ul className="divide-y divide-line">{asks.map((r) => <li key={r.id}><Link href={"/admin/requests/" + r.id} className="flex items-center justify-between gap-3 py-2.5 hover:bg-paper"><span>{r.name}<br /><span className="num text-[15px] text-muted">{fmtDateTime(new Date(r.start_at || r.created_at), l)}</span></span><Status s={r.status} l={l} /></Link></li>)}</ul>}</Card>
    </div>{own && <CarForm key={String(c.updated_at)} l={l} id={id} photos={[...photos]} v={{ ...c, updated_at: null, created_at: null, sold_at: null, published_at: null, reserved_until: null }} />}</>;
}
