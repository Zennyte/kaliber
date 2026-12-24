import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/data";
import { siteUrl } from "@/lib/outbox";
export const dynamic = "force-dynamic";
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { company } = await getSettings();
  return company.live ? { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }, sitemap: siteUrl() + "/sitemap.xml" } : { rules: { userAgent: "*", disallow: "/" } };
}
