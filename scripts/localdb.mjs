// Local development database: a real Postgres (from npm) on 127.0.0.1:5435 with the same schema and demo data
// as production. Production uses Supabase; the app only needs DATABASE_URL, so the same code runs on both.
import EmbeddedPostgres from "embedded-postgres";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const dir = process.argv[2] || "./.localdb";
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "postgres", password: "postgres", port: 5435, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"] });
if (!existsSync(dir + "/PG_VERSION")) await pg.initialise();
await pg.start();
execFileSync(process.execPath, ["scripts/migrate.mjs"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:5435/postgres", VERCEL_ENV: "" } }); // the same step as on Vercel: the starting data goes in once
console.log("local db ready on postgres://postgres:postgres@127.0.0.1:5435/postgres");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
setInterval(() => {}, 1 << 30);
