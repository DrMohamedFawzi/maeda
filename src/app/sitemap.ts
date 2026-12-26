import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/env";
import { publicClient } from "@/lib/supabase/server";

export const revalidate = 86400;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/pricing", "/contact", "/legal/terms", "/legal/privacy"].map((p) => ({ url: `${appUrl()}${p}` }));
  const { data } = await publicClient("sitemap").rpc("list_indexable_restaurants", {}, { get: true });
  return [...pages, ...((data as { slug: string; updated_at: string }[] | null) ?? []).map((r) => ({ url: `${appUrl()}/r/${r.slug}`, lastModified: r.updated_at }))];
}
