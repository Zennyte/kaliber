import { randomBytes } from "node:crypto";
const ALPH = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/I, so a code can be read out over the phone
export const newRef = () => Array.from(randomBytes(5), (b) => ALPH[b % 32]).join("");
export const newToken = () => randomBytes(18).toString("base64url");
export const isTaken = (e: unknown) => (e as { code?: string })?.code === "23P01";
