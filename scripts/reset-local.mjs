// Empties the LOCAL test database and loads the starting data again.
import postgres from "postgres";
import { readFileSync, readdirSync } from "node:fs";
const sql = postgres("postgres://postgres:postgres@127.0.0.1:5435/postgres", { max: 1, onnotice: () => {} });
await sql.unsafe("drop schema if exists kb cascade");
for (const f of readdirSync("db/migrations").sort()) await sql.unsafe(readFileSync("db/migrations/" + f, "utf8"));
await sql.unsafe(readFileSync("db/seed.sql", "utf8"));
await sql.end(); console.log("local database is fresh");
