import { PUBLIC_PATHS, SITE_UPDATED, absoluteUrl } from "@/lib/seo";

// lastModified is a hand-kept date, not the build time, so it only moves when
// the content does. A build-time value would claim every page changed on each
// deploy. changeFrequency and priority are left out: Google ignores them.
export default function sitemap() {
  return PUBLIC_PATHS.map((path) => ({
    url: absoluteUrl(path),
    lastModified: SITE_UPDATED,
  }));
}
