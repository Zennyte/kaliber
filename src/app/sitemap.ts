import type { MetadataRoute } from "next";
import { LANGS } from "@/lib/i18n";
import { getStock } from "@/lib/data";
import { siteUrl } from "@/lib/outbox";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return ["", "/cars", "/book", "/sell", "/privacy", ...(await getStock()).filter((c) => c.status !== "sold").map((c) => "/cars/" + c.slug)].flatMap((p) => LANGS.map((l) => ({ url: `${siteUrl()}/${l}${p}`, alternates: { languages: Object.fromEntries(LANGS.map((x) => [x, `${siteUrl()}/${x}${p}`])) } })));
}
