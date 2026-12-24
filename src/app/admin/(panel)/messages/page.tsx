import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { fmtDateTime } from "@/lib/time";
import { retryMessages } from "@/lib/admin-actions";
import { Flash, H1 } from "@/components/admin-ui";
import { Go } from "@/components/forms";
export const metadata = { title: "Njoftimet" };
export default async function Messages({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin(); const l = await getALang(), _ = tr(l);
  const rows = await sql`select o.id, o.request_id, o.channel, o.kind, o.recipient, o.status, o.tries, o.last_error, o.created_at, o.sent_at, b.ref from kb.outbox o left join kb.requests b on b.id = o.request_id order by (o.status = 'sent'), o.id desc limit 150`;
  const K: Record<string, string> = { new: _("Kërkesë e re", "New request"), customer_cancelled: _("Anulim nga klienti", "Cancelled by customer"), confirmed: _("Konfirmim", "Confirmation"), cancelled: _("Anulim", "Cancellation"), changed: _("Ndryshim", "Change"), reminder: _("Kujtesë", "Reminder"), daily: _("Përmbledhja e ditës", "Daily summary"), match: _("Erdhi makina që kërkonte", "The car they wanted arrived"), test: _("Provë", "Test") };
  return <><H1 right={rows.some((r) => r.status === "waiting") && <form action={retryMessages}><Go cls="btn btn-ghost">{_("Dërgo tani çka pret", "Send waiting now")}</Go></form>}>{_("Njoftimet", "Messages")}</H1><Flash sp={await searchParams} l={l} />
    <p className="mb-5 max-w-2xl text-muted">{_("Çdo email dhe WhatsApp ruhet këtu. Nëse dërgimi dështon, provohet përsëri vetë.", "Every email and WhatsApp is kept here. If sending fails, it is tried again by itself.")}</p>
    {!rows.length ? <p className="text-muted">{_("Asnjë njoftim ende.", "No messages yet.")}</p> : <ul className="overflow-hidden rounded-2xl border border-line bg-card">{rows.map((m) => <li key={m.id} className="grid gap-x-4 gap-y-1 border-b border-line p-4 last:border-0 sm:grid-cols-[1.1fr_1.5fr_1.4fr_auto] sm:items-center"><span><b>{K[m.kind] || m.kind}</b>{m.ref && <> · <Link className="link num" href={"/admin/requests/" + m.request_id}>{m.ref}</Link></>}</span><span className="min-w-0 break-words">{m.channel === "email" ? "Email" : "WhatsApp"}: {m.recipient}</span>
      <span className={"text-[15px] " + (m.status === "failed" ? "text-bad" : "text-muted")}>{m.status === "sent" ? `${_("U dërgua", "Sent")} ${fmtDateTime(new Date(m.sent_at), l)}` : m.last_error.startsWith("not_configured") ? _("Pret: ky kanal nuk është lidhur ende", "Waiting: this channel isn't connected yet") : `${m.status === "failed" ? _("Dështoi", "Failed") : _("Pret", "Waiting")}${m.last_error ? ": " + m.last_error : ""}`}</span>{m.status !== "sent" ? <form action={retryMessages}><input type="hidden" name="id" value={m.id} /><Go cls="btn btn-ghost">{_("Provo përsëri", "Try again")}</Go></form> : <span />}</li>)}</ul>}</>;
}
