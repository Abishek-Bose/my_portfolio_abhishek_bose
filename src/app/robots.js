import { absoluteUrl } from "@/lib/seo";

// /api/ only holds the visitor counter, which crawlers have no reason to fetch.
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
