import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { sql } from "./db";

/** Counts this action and says whether it is still within the limit. The visitor's address is only kept as a hash, for one day. */
export async function allow(what: string, max: number, minutes: number, who?: string) {
  const h = await headers();
  const id = who ?? (h.get("x-vercel-forwarded-for") || h.get("x-forwarded-for") || h.get("x-real-ip") || "local").split(",")[0].trim();
  const key = what + ":" + createHash("sha256").update("kaliber" + id.toLowerCase()).digest("base64url").slice(0, 22);
  await sql`insert into kb.hits (key) values (${key})`;
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from kb.hits where key = ${key} and at > now() - ${minutes} * interval '1 minute'`;
  return n <= max;
}
