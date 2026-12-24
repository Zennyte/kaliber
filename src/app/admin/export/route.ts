import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { KIND, STATUS } from "@/lib/words";
import { localParts } from "@/lib/time";
// a leading = + - @ would run as a formula when the file is opened in Excel, so those cells get an apostrophe
const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
export async function GET() {
  if ((await getAdmin())?.role !== "owner") return new Response("Not allowed", { status: 403 });
  const rows = await sql`select r.*, a.name advisor from kb.requests r left join kb.advisors a on a.id = r.advisor_id order by r.created_at desc`, at = (d: string | null) => { if (!d) return ""; const x = localParts(new Date(d)); return x.d + " " + x.t; };
  const out = [["Kodi", "Lloji", "Statusi", "Makina", "Koha", "Këshilltari", "Klienti", "Telefoni", "Email", "Mesazhi", "Shënim", "Krijuar"], ...rows.map((b) => [b.ref, KIND[b.kind][0], STATUS[b.status][0], b.kind === "tradein" ? [b.data.make, b.data.model, b.data.year].join(" ") : b.car_name, at(b.start_at), b.advisor, b.name, b.phone, b.email, b.message, b.admin_note, at(b.created_at)])];
  return new Response("\ufeff" + out.map((r) => r.map(cell).join(",")).join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="kaliber-kerkesat.csv"', "cache-control": "no-store" } });
}
