import { sql } from "@/lib/db";
import { availability } from "@/lib/slots";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, day = /^20\d{2}-\d{2}-\d{2}$/.test(q.get("day") || "") ? q.get("day")! : "", [c] = await sql<{ id: number }[]>`select id from kb.cars where slug = ${q.get("car") || ""}`;
  return Response.json(await availability(c?.id || 0, day), { headers: { "cache-control": "no-store" } });
}
