import "server-only";
import { sql } from "./db";
import { KIND } from "./words";
import { fmtDateTime } from "./time";
export async function newest() {
  const [[u], [last]] = await Promise.all([sql<{ n: number }[]>`select count(*)::int n from kb.requests where not seen`, sql<{ id: string; ref: string; name: string; kind: string; car_name: string; start_at: string | null }[]>`select id, ref, name, kind, car_name, start_at from kb.requests where source = 'web' order by created_at desc limit 1`]);
  return { n: u.n, latest: last ? { id: last.id, ref: last.ref, name: last.name, info: [KIND[last.kind][0], last.car_name, last.start_at && fmtDateTime(new Date(last.start_at), "sq")].filter(Boolean).join(", ") } : null };
}
