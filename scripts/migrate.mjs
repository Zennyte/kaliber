// Runs before every build on Vercel: brings the database up to date. Each file in db/migrations runs once, ever.
// The starting data (db/seed.sql) goes in only the first time, so it never brings back something the owner deleted.
import postgres from "postgres";
import { readFileSync, readdirSync } from "node:fs";
import { dbUrl } from "../src/lib/dburl.mjs";

const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!raw || process.env.VERCEL_ENV === "preview") { console.log("database: skipped (" + (raw ? "preview build" : "no POSTGRES_URL yet") + ")"); process.exit(0); }
const stop = (why) => { console.error("\nDATABASE NOT READY: " + why + "\n"); process.exit(1); };
if (/YOUR[-_ ](DATABASE[-_ ]|DB[-_ ])?PASSWORD/i.test(raw)) stop("POSTGRES_URL still contains Supabase's placeholder [YOUR-DATABASE-PASSWORD]. Replace all of it with the real database password.");
let u; try { u = new URL(dbUrl(raw)); } catch { stop("POSTGRES_URL is not a database address. Copy it again: Supabase, Connect, Transaction pooler."); }
u.search = "";
if (!u.password) stop("POSTGRES_URL has no password in it. It goes between the second : and the @.");
const odd = /\s/.test(decodeURIComponent(u.password)) ? " It contains a space, which is probably a copying mistake." : "";
const sql = postgres(u.toString(), { max: 1, prepare: false, connect_timeout: 15, ssl: ["127.0.0.1", "localhost"].includes(u.hostname) ? false : "require", onnotice: () => {} });
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(74839)`; // two builds at once take turns
    await tx`create schema if not exists kb`;
    await tx`create table if not exists kb._migrations (name text primary key, at timestamptz not null default now())`;
    const done = new Set((await tx`select name from kb._migrations`).map((r) => r.name));
    const files = [...readdirSync("db/migrations").sort().map((f) => "db/migrations/" + f), "db/seed.sql"].filter((f) => !done.has(f));
    for (const f of files) { await tx.unsafe(readFileSync(f, "utf8")); await tx`insert into kb._migrations (name) values (${f})`; console.log("database: ran " + f); }
    if (!files.length) console.log("database: already up to date");
  });
} catch (e) {
  if (e.code === "28P01") stop("The placeholder is gone, but Supabase refused the password inside POSTGRES_URL. Reset it in Supabase (Database settings), wait two minutes, and paste the new address." + odd);
  throw e;
} finally { await sql.end({ timeout: 2 }); }
