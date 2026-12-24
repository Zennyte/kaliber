import postgres from "postgres";
import { dbUrl } from "./dburl.mjs";

// Supabase's Vercel integration sets POSTGRES_URL (pooler, transaction mode, port 6543); DATABASE_URL is the manual option.
const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL || "postgres://postgres:postgres@127.0.0.1:5435/postgres";
// keep only the connection itself: extra query flags in Supabase's URLs (e.g. supa=base-pooler.x) would be sent to
// the server as session settings and refused; SSL is set below instead
const u = new URL(dbUrl(raw));
const local = ["127.0.0.1", "localhost"].includes(u.hostname);
u.search = "";
const url = u.toString();

const MAX = 5;
const g = globalThis as unknown as { __sql?: postgres.Sql };
const base =
  g.__sql ??
  postgres(url, {
    prepare: false, // required by the transaction-mode pooler
    ssl: local ? false : "require",
    max: MAX,
    // Vercel pauses the server between visits. A connection left open across a pause is dead when the next
    // visitor arrives, so idle connections close after 2 s and a connection attempt gives up after 10 s.
    idle_timeout: 2,
    connect_timeout: 10,
    max_lifetime: 60 * 5,
    fetch_types: false,
    types: {
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      numeric: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  });
if (process.env.NODE_ENV !== "production") g.__sql = base;

// Never more queries in flight than open connections. When a page runs more, this client would otherwise send
// them back to back on one connection, and Supabase's transaction-mode pooler freezes on that.
let active = 0;
const waiting: (() => void)[] = [];
async function slot<T>(run: () => PromiseLike<T>): Promise<T> {
  if (active >= MAX) await new Promise<void>((r) => waiting.push(r));
  active++;
  try { return await run(); } finally { active--; waiting.shift()?.(); }
}

export const sql = new Proxy(base, {
  apply(target, self, args: unknown[]) {
    const isQuery = Array.isArray(args[0]) && "raw" in (args[0] as object);
    const q = Reflect.apply(target, self, args);
    if (!isQuery) return q; // helpers like sql(obj) and sql.json(...) build fragments, they don't run anything
    let p: Promise<unknown> | null = null;
    const run = () => (p ??= slot(() => q));
    return {
      then: (a?: (v: unknown) => unknown, b?: (e: unknown) => unknown) => run().then(a, b),
      catch: (b: (e: unknown) => unknown) => run().catch(b),
      finally: (f: () => void) => run().finally(f),
    };
  },
  get(target, prop, recv) {
    const v = Reflect.get(target, prop, recv);
    if (prop === "begin") return (...a: unknown[]) => slot(() => (v as (...x: unknown[]) => Promise<unknown>).apply(target, a));
    return typeof v === "function" ? v.bind(target) : v;
  },
}) as postgres.Sql;
