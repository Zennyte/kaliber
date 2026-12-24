import Link from "next/link";
import { headers } from "next/headers";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { logout, setAdminLang } from "@/lib/admin-actions";
import { flush } from "@/lib/outbox";
import { newest } from "@/lib/newest";
import { sql } from "@/lib/db";
import { Logo } from "@/components/Logo";
import { NavLink } from "@/components/NavLink";
import { LiveAlerts } from "@/components/LiveAlerts";

export default async function Panel({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), path = (await headers()).get("x-pathname") || "/admin";
  const [now, [m]] = await Promise.all([newest(), sql<{ n: number }[]>`select count(*)::int n from kb.outbox where status = 'failed' and created_at > now() - interval '7 days'`]);
  after(() => flush().catch(() => {})); // every visit to the panel also retries messages that are waiting
  const own = me.role === "owner";
  const items: [string, string, boolean, number?][] = [["/admin", _("Sot", "Today"), true], ["/admin/requests", _("Kërkesat", "Requests"), true, now.n], ["/admin/cars", _("Makinat", "Cars"), true], ["/admin/hours", _("Orari dhe rregullat", "Hours and rules"), own], ["/admin/customers", _("Klientët", "Customers"), true],
    ["/admin/texts", _("Tekstet", "Texts"), own], ["/admin/messages", _("Njoftimet", "Messages"), true, m.n], ["/admin/settings", _("Cilësimet", "Settings"), true]];
  const foot = <>
    <Link href={"/" + l} target="_blank" className="hover:text-white">{_("Shiko faqen", "View site")} ↗</Link>
    <form action={setAdminLang}><input type="hidden" name="back" value={path} /><button name="l" value={l === "en" ? "sq" : "en"} className="hover:text-white">{l === "en" ? "Shqip" : "English"}</button></form>
    <form action={logout}><button className="hover:text-white">{_("Dil", "Log out")}</button></form>
  </>;
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="noprint bg-pine text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 md:p-5"><Link href="/admin"><Logo /></Link><div className="flex gap-4 text-[14px] text-white/80 md:hidden">{foot}</div></div>
        <nav className="flex gap-1 overflow-x-auto p-3 text-[16px] font-medium md:flex-col" aria-label="Admin">{items.filter((i) => i[2]).map(([h, t, , n]) => <NavLink key={h} href={h}>{t}{!!n && <b className="rounded-full bg-ember px-2 text-[13px] text-white">{n}</b>}</NavLink>)}</nav>
        <div className="mt-auto hidden gap-2.5 border-t border-white/15 p-5 text-[15px] text-white/80 md:grid">{foot}<span className="truncate text-[14px] text-white/65">{me.name || me.email}</span></div>
        <div className="px-4 pb-3 empty:hidden md:px-5 md:pb-5"><LiveAlerts first={now} words={{ got: _("Kërkesë e re", "New request"), open: _("Hape", "Open"), allow: _("Lejo njoftimet në këtë pajisje", "Allow alerts on this device") }} /></div>
      </aside>
      <main className="min-w-0 px-4 py-6 md:px-8 md:py-8">{children}</main>
    </div>
  );
}
