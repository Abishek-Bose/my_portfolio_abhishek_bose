import { PUBLIC_PATHS, absoluteUrl } from "@/lib/seo";

// No lastModified, changeFrequency or priority: Google ignores the last two,
// and a build-time lastModified would claim every page changed on each deploy.
export default function sitemap() {
  return PUBLIC_PATHS.map((path) => ({ url: absoluteUrl(path) }));
}
