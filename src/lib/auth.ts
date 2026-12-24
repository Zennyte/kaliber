import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "./db";

const COOKIE = "kaliber_admin";
const DAYS = 60; // people stay signed in on their own phone or computer
// Signing key: SESSION_SECRET if set, otherwise derived from the database URL (which is already secret),
// so the site needs no extra setup.
const KEY = process.env.SESSION_SECRET || createHash("sha256").update((process.env.DATABASE_URL || process.env.POSTGRES_URL || "local-dev").trim() + ":kaliber-session").digest("hex");

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("base64url");
  const h = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString("base64url");
  return `scrypt$${salt}$${h}`;
}
export function checkPassword(pw: string, stored: string) {
  const [alg, salt, h] = stored.split("$");
  if (alg !== "scrypt" || !salt || !h) return false;
  const a = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  const b = Buffer.from(h, "base64url");
  return a.length === b.length && timingSafeEqual(a, b);
}

const sign = (payload: string) => createHmac("sha256", KEY).update(payload).digest("base64url");

// a piece of the password hash is inside the session, so changing the password signs out every other device
const mark = (hash: string) => createHash("sha256").update(hash).digest("base64url").slice(0, 16);

export async function startSession(adminId: number, passwordHash: string) {
  const payload = Buffer.from(JSON.stringify({ id: adminId, v: mark(passwordHash), exp: Date.now() + DAYS * 86400000 })).toString("base64url");
  (await cookies()).set(COOKIE, payload + "." + sign(payload), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DAYS * 86400,
  });
}
export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export type Admin = { id: number; email: string; name: string; role: "owner" | "staff" };
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return null;
  const [payload, sig] = v.split(".");
  if (!payload || !sig) return null;
  const good = sign(payload);
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  let data: { id: number; v: string; exp: number };
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { return null; }
  if (!data.exp || data.exp < Date.now()) return null;
  const [a] = await sql<(Admin & { password_hash: string })[]>`select id, email, name, role, password_hash from kb.admins where id = ${data.id}`;
  if (!a || mark(a.password_hash) !== data.v) return null;
  return { id: a.id, email: a.email, name: a.name, role: a.role };
});
export async function requireAdmin(role?: "owner") {
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  if (role === "owner" && a.role !== "owner") redirect("/admin");
  return a;
}
export async function adminCount() {
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from kb.admins`;
  return r.n;
}
export async function log(adminId: number, action: string, detail = "") {
  await sql`insert into kb.activity (admin_id, action, detail) values (${adminId}, ${action}, ${detail})`.catch(() => {});
}
