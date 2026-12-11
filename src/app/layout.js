import { Space_Grotesk, JetBrains_Mono, Roboto_Flex } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import CustomCursor from "@/components/CustomCursor";
import ClientProviders from "@/components/ClientProviders";
import CornerDock from "@/components/CornerDock";
import { siteConfig } from "@/lib/data";
import { PERSON_NAME, baseOpenGraph } from "@/lib/seo";
import { START_AT_TOP_SCRIPT } from "@/lib/scrollTop";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

// Variable font with width + slant axes: the hero name's "text pressure"
// effect animates wght/wdth/slnt, which Space Grotesk cannot do.
const robotoFlex = Roboto_Flex({
  variable: "--font-pressure",
  subsets: ["latin"],
  axes: ["wdth", "slnt"],
  display: "swap",
});

export const metadata = {
  // The live origin comes from siteConfig.siteUrl: social images and og:url
  // resolve against it, so a link preview fetches its image from here.
  // No alternates.canonical here: it would be inherited by every page that
  // lacks its own (including the 404) and point them all at the home page.
  // Each page sets its own canonical.
  metadataBase: new URL(siteConfig.siteUrl),
  // Subpages set their own title; the template appends the brand.
  title: {
    default: `${PERSON_NAME} | Senior Full Stack Developer`,
    template: `%s | ${PERSON_NAME}`,
  },
  description:
    "Portfolio of Abishek Bose, a Senior Full Stack Developer who builds websites and CRMs for businesses: design, code and launch.",
  keywords: [
    "Abishek Bose",
    "Abhishek Bose",
    "Abishek",
    "Senior Full Stack Developer",
    "Full Stack Developer",
    "Software Developer",
    "React",
    "Next.js",
    "Web Development",
    "Portfolio",
  ],
  // The home page's share card. Subpages set their own openGraph, which
  // replaces this one, so none of them claims to be the home page.
  openGraph: {
    ...baseOpenGraph,
    title: `${PERSON_NAME} | Senior Full Stack Developer`,
    description:
      "Senior Full Stack Developer passionate about building scalable web applications and solving real-world problems.",
    url: "/",
  },
  // No title or description: Next copies them from each page's openGraph or
  // metadata, so a subpage's card is not stuck with the home page's text.
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      // globals.css sets `scroll-behavior: smooth` for in-page anchors. Next 16
      // no longer overrides that on route changes, so navigations would
      // smooth-scroll to the top instead of jumping. This opts back into
      // instant-scroll-on-navigation without losing smooth in-page anchors.
      data-scroll-behavior="smooth"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} ${robotoFlex.variable} antialiased`}
      // Extensions inject attributes before React hydrates: QuillBot on <html>,
      // Grammarly on <body>. This silences that one-level attribute mismatch
      // only; mismatches deeper in the tree are still reported.
      suppressHydrationWarning
    >
      <head>
        {/* A plain inline script, not next/script: it must be listening
            before the first paint, and beforeInteractive scripts only run
            once Next's JavaScript has loaded, by which time a refresh may
            already show the old scroll position. See START_AT_TOP_SCRIPT. */}
        <script dangerouslySetInnerHTML={{ __html: START_AT_TOP_SCRIPT }} />
      </head>
      <body className="bg-ink text-white min-h-screen" suppressHydrationWarning>
        <ClientProviders>
          <CustomCursor />
          <Navbar />
          {children}
          <CornerDock />
        </ClientProviders>
      </body>
    </html>
  );
}
