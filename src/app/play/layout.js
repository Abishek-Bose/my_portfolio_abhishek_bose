import { subpageOpenGraph } from "@/lib/seo";

// generateMetadata rather than a metadata object, only to read the parent's
// share image (see subpageOpenGraph).
export async function generateMetadata(_props, parent) {
  return {
    title: "Play",
    description:
      "Play browser games built into the portfolio: Snake, 2048, Minesweeper and Space Impact.",
    alternates: { canonical: "/play" },
    openGraph: await subpageOpenGraph("/play", parent),
  };
}

export default function PlayLayout({ children }) {
  return children;
}
