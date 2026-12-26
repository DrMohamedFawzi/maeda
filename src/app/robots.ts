import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/env";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/onboarding", "/api/", "/o/", "/invite/", "/auth/", "/r/*/t/", "/r/*/checkout"] }, sitemap: `${appUrl()}/sitemap.xml` };
}
