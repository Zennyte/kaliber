import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { saveTexts } from "@/lib/admin-actions";
import { Flash, H1 } from "@/components/admin-ui";
import { Go } from "@/components/forms";
export const metadata = { title: "Tekstet" };
export default async function Texts({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin("owner"); const l = await getALang(), _ = tr(l), rows = await sql<{ key: string; sq: string; en: string; de: string }[]>`select key, sq, en, de from kb.content order by key`;
  const G: [string, string][] = [["hero", _("Kreu i faqes", "Top of the page")], ["stock", _("Makinat", "Cars")], ["check", _("Kontrolli", "Inspection")], ["finance", _("Këstet", "Finance")], ["sell", _("Shitni makinën", "Sell your car")], ["drive", "Test drive"], ["hold", _("Mbajtja", "Holding a car")], ["visit", _("Na gjeni", "Find us")], ["faq", _("Pyetjet", "Questions")], ["privacy", _("Privatësia", "Privacy")]];
  const order = ["title", "intro", "lead"], sortKey = (k: string) => { const p = k.split("."), i = order.indexOf(p[1]); return i >= 0 ? "0" + i : "1" + k.replace(/\.t$/, ".a").replace(/\.q$/, ".a").replace(/\.n$/, ".a").replace(/\.d$/, ".b"); };
  return <><H1>{_("Tekstet e faqes", "Site texts")}</H1><Flash sp={await searchParams} l={l} /><p className="mb-6 max-w-2xl text-muted">{_("{points}, {warranty}, {hold}, {minutes}, {apr} dhe {km} plotësohen vetë nga rregullat tuaja.", "{points}, {warranty}, {hold}, {minutes}, {apr} and {km} are filled in from your rules.")}</p>
    <form action={saveTexts} className="grid gap-4">{G.map(([g, title]) => <details key={g} className="rounded-2xl border border-line bg-card p-5" open={g === "hero"}><summary className="font-display text-[22px] font-bold text-pine">{title}</summary>{rows.filter((r) => r.key.startsWith(g + ".")).sort((a, b) => sortKey(a.key).localeCompare(sortKey(b.key), "en", { numeric: true })).map((r) => <fieldset key={r.key} className="grid gap-3 border-b border-line py-4 last:border-0 lg:grid-cols-3"><legend className="sr-only">{r.key}</legend>{(["sq", "en", "de"] as const).map((g2) => <label key={g2} className="field"><span className="text-muted">{{ sq: "Shqip", en: "English", de: "Deutsch" }[g2]}</span><textarea key={r[g2]} name={`${r.key}__${g2}`} defaultValue={r[g2]} rows={Math.min(12, Math.max(1, Math.ceil(Math.max(r.sq.length, r.en.length, r.de.length) / 38)))} className="input" /></label>)}</fieldset>)}</details>)}
      <div className="sticky bottom-4 justify-self-start"><Go cls="btn btn-go shadow-lg">{_("Ruaj tekstet", "Save texts")}</Go></div></form></>;
}
