import { siteConfig } from "@/lib/data";

// Search-engine helpers shared by the root metadata, the sitemap, robots.txt
// and the home page's structured data.

// The real spelling, as on the domain, GitHub and LinkedIn. siteConfig.fullName
// is upper-case for display.
export const PERSON_NAME = "Abishek Bose";

// Every public page, in the order the sitemap lists them. When a page is added
// under src/app, add it here too, or the sitemap will not tell Google about it.
export const PUBLIC_PATHS = ["/", "/about-me", "/play"];

// The date the pages' content last changed. Bump it whenever page text
// changes, so the sitemap's lastmod stays honest.
export const SITE_UPDATED = "2026-12-12";

// openGraph fields every page shares.
export const baseOpenGraph = {
  siteName: PERSON_NAME,
  type: "website",
};

// openGraph for a subpage, so its og:url is its own and not the home page's.
// A segment that sets openGraph replaces the parent's whole object, which
// would drop the share image from src/app/opengraph-image.js, so the parent's
// resolved images are carried over. og:title and og:description are left
// out: Next fills them from the page's own title and description.
export async function subpageOpenGraph(path, parent) {
  const { openGraph } = await parent;
  return { ...baseOpenGraph, url: path, images: openGraph?.images || [] };
}

// Absolute URL on the live origin for a site path. "/" gives the bare origin,
// matching how Next resolves a canonical of "/" against metadataBase.
export function absoluteUrl(path = "/") {
  return path === "/" ? siteConfig.siteUrl : `${siteConfig.siteUrl}${path}`;
}

// schema.org Person for the home page: whose site this is, the other spelling
// of the name (many people add an "h" when searching), and the profiles that
// belong to the same person.
export const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: PERSON_NAME,
  alternateName: "Abhishek Bose",
  jobTitle: siteConfig.title,
  url: siteConfig.siteUrl,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Kolkata",
    addressCountry: "IN",
  },
  sameAs: Object.values(siteConfig.socials),
};

// Serialises JSON-LD for a <script type="application/ld+json"> tag. "<" is
// escaped so no value can ever close the script element early.
export function jsonLdScript(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
