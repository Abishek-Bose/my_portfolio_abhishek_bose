import { subpageOpenGraph } from "@/lib/seo";

// generateMetadata rather than a metadata object, only to read the parent's
// share image (see subpageOpenGraph).
export async function generateMetadata(_props, parent) {
  return {
    title: "About Me",
    description:
      "About Abishek Bose: background, skills and experience as a Senior Full Stack Developer.",
    alternates: { canonical: "/about-me" },
    openGraph: await subpageOpenGraph("/about-me", parent),
  };
}

export default function AboutMeLayout({ children }) {
  return children;
}
