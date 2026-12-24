import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { money, num, t, type Key, type Lang } from "@/lib/i18n";
import { getSettings } from "@/lib/data";
import { fmtDateTime } from "@/lib/time";
import { waLink } from "@/lib/outbox";
import { cancelRequest } from "@/lib/actions";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
type P = { params: Promise<{ lang: string; ref: string }>; searchParams: Promise<{ t?: string; new?: string }> };
export default async function RequestPage({ params, searchParams }: P) {
  const { lang: lg, ref } = await params, lang = lg as Lang, { t: token, new: isNew } = await searchParams; if (!token || typeof token !== "string") notFound(); const { company: co, drive } = await getSettings();
  const [b] = await sql`select r.*, a.name advisor, r.start_at > now() + ${drive.cancelHours} * interval '1 hour' as can from kb.requests r left join kb.advisors a on a.id = r.advisor_id where r.ref = ${ref} and r.manage_token = ${token}`; if (!b) notFound();
  const isDrive = b.kind === "drive", open = ["new", "contacted", "confirmed"].includes(b.status), fresh = isNew && open, d = b.data || {}, when = b.start_at ? fmtDateTime(new Date(b.start_at), lang) : "", w = (k: Key, v = {}) => t(lang, k, v), what = b.kind === "tradein" ? [d.make, d.model].join(" ") : b.car_name;
  const rows = ([[w("car"), b.kind === "tradein" ? "" : b.car_name], [w("sell_car"), b.kind === "tradein" ? `${d.make} ${d.model}, ${d.year}, ${num(lang, d.km || 0)} km` : ""], [w("sell_for"), b.kind === "tradein" ? b.car_name : ""], [w("search"), b.kind === "alert" ? [d.make, d.body && w(("b_" + d.body) as Key), d.max && `≤ ${money(lang, d.max)}`].filter(Boolean).join(", ") || w("any") : ""], [w("when"), when], [w("advisor"), b.advisor || ""], [w("name"), b.name], [w("message"), b.message], [w("address"), isDrive ? co.address : ""]] as [string, string][]).filter((r) => r[1]);
  return <section className="page"><div className="wrap mid"><div className="done"><h1>{fresh ? w(("done_" + b.kind) as Key) : w(isDrive ? "your_app" : "your_req")}</h1>{fresh && <p className="lead">{w(("done_" + b.kind + "_d") as Key)}</p>}
    <div className="panel ticket"><p>{w("code")}</p><p className="ref" data-ref>{b.ref}</p><p><span className={"st st-" + b.status}>{w(("st_" + b.status) as Key)}</span></p><dl className="spec">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
    <p className="acts">{isDrive && open && <a className="btn btn-main" href={`/${lang}/request/${b.ref}/ics?t=${token}`}>{w("ics")}</a>}{co.whatsapp && <a className="btn btn-line" target="_blank" rel="noopener" href={waLink(co.whatsapp, w("wa_msg", { x: [what, when, b.ref].filter(Boolean).join(", ") }))}>{w("wa_us")}</a>}<Link className="btn btn-line" href={`/${lang}/cars`}>{w("again")}</Link></p>
    {open && <p className="fine">{w("keep_link")}</p>}{open && (!isDrive || b.can ? <details className="cancel"><summary className="lnk">{w("cancel")}</summary><form action={cancelRequest}><input type="hidden" name="ref" value={b.ref} /><input type="hidden" name="t" value={token} /><input type="hidden" name="lang" value={lang} />{isDrive && <p>{w("cancel_sure")}</p>}<button className="btn btn-bad">{w("cancel_yes")}</button></form></details> : <p className="fine">{w("cancel_late")}</p>)}</div></div></section>;
}
