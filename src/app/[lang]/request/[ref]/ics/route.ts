import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n"), stamp = (d: string | Date) => new Date(d).toISOString().replace(/[-:]|\.\d+/g, "");
export async function GET(req: Request, { params }: { params: Promise<{ lang: string; ref: string }> }) {
  const { ref } = await params, token = new URL(req.url).searchParams.get("t") || "", { company } = await getSettings(), [b] = await sql`select * from kb.requests where ref = ${ref} and manage_token = ${token} and kind = 'drive'`; if (!b) return new Response("Not found", { status: 404 });
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kaliber//Drive//EN", "BEGIN:VEVENT", `UID:${b.id}@kaliber`, `DTSTAMP:${stamp(b.updated_at)}`, `DTSTART:${stamp(b.start_at)}`, `DTEND:${stamp(b.end_at)}`, `SUMMARY:${esc(`Test drive: ${b.car_name} (${b.ref})`)}`, `LOCATION:${esc(company.address)}`, `DESCRIPTION:${esc(`${company.name} ${company.phone}`)}`, "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:Test drive", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  return new Response(body, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="kaliber-${b.ref}.ics"`, "cache-control": "private, no-store" } });
}
