// Local development database: a real Postgres (from npm) on 127.0.0.1:5435 with the same schema and demo data
// as production. Production uses Supabase; the app only needs DATABASE_URL, so the same code runs on both.
import EmbeddedPostgres from "embedded-postgres";
import postgres from "postgres";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const dir = process.argv[2] || "./.localdb";
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "postgres", password: "postgres", port: 5435, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"] });
if (!existsSync(dir + "/PG_VERSION")) await pg.initialise();
await pg.start();
const sql = postgres("postgres://postgres:postgres@127.0.0.1:5435/postgres", { max: 1 });
for (const f of readdirSync("db/migrations").sort()) await sql.unsafe(readFileSync("db/migrations/" + f, "utf8"));
await sql.unsafe(readFileSync("db/seed.sql", "utf8"));
await sql.end();
console.log("local db ready on postgres://postgres:postgres@127.0.0.1:5435/postgres");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
setInterval(() => {}, 1 << 30);
