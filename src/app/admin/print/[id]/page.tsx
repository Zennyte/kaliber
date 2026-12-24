import QRCode from "qrcode";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { money, num, t, type Key } from "@/lib/i18n";
import { monthly } from "@/lib/stock";
import { siteUrl } from "@/lib/outbox";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
export const metadata = { title: "Fleta për xham" };
/** The A4 sheet that goes behind the windscreen: price, key facts, and a QR code to the car's page. */
export default async function Sheet({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const id = Number((await params).id); if (!Number.isInteger(id)) notFound(); const [[c], s] = await Promise.all([sql`select * from kb.cars where id = ${id}`, getSettings()]); if (!c) notFound();
  const qr = await QRCode.toString(`${siteUrl()}/sq/cars/${c.slug}`, { type: "svg", margin: 0 }), row = (k: string, v: string) => <div key={k} className="flex justify-between border-b border-black/20 py-2.5 text-[21px]"><dt>{k}</dt><dd className="font-bold">{v}</dd></div>;
  return <main className="mx-auto max-w-[210mm] bg-white p-[14mm] text-black"><div className="noprint mb-6"><PrintButton label="Printo / Print" /></div><div className="flex items-center justify-between"><Logo name={s.company.name} /><span className="text-[17px]">{s.company.phone}</span></div>
    <h1 className="mt-10 text-[40px] !text-black">{c.make}<br />{c.model}</h1><p className="mt-3 text-[22px]">{c.year} · {num("sq", c.km)} km · {t("sq", ("f_" + c.fuel) as Key)}</p><p className="num mt-8 font-display text-[58px] leading-none">{money("sq", c.price)}</p><p className="mt-3 text-[21px]">ose {money("sq", monthly(c.price, s.finance))} në muaj, {s.finance.term} muaj, {s.finance.down}% kësti i parë</p>
    <dl className="mt-8">{row("Fuqia", `${c.hp} kuaj`)}{c.acc && row("0–100 km/h", String(c.acc).replace(".", ",") + " s")}{row("Kambioja", c.gear_note || t("sq", ("g_" + c.gearbox) as Key))}{row("Tërheqja", t("sq", ("d_" + c.drive) as Key))}{row("Pronarë", String(c.owners))}{row("Servisi", c.service_sq || "—")}{row("Garancia", `${c.warranty} muaj`)}</dl>
    <div className="mt-10 flex items-center gap-6"><div className="size-[36mm]" dangerouslySetInnerHTML={{ __html: qr }} /><p className="text-[19px] leading-snug">Skanoni për raportin e kontrollit,<br />këstin dhe test drive.</p></div></main>;
}
