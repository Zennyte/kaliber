import "server-only";
import { cookies } from "next/headers";
import type { ALang } from "./words";
export async function getALang(): Promise<ALang> { return (await cookies()).get("admin_lang")?.value === "en" ? "en" : "sq"; }
