import { Space_Grotesk, JetBrains_Mono, Roboto_Flex } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import CustomCursor from "@/components/CustomCursor";
import ClientProviders from "@/components/ClientProviders";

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
  // The live origin: social images and og:url resolve against it, so a link
  // preview fetches its image from here. abishekbose.in is the primary domain
  // in Vercel (www redirects to it); keep the two in step if that ever changes.
  metadataBase: new URL("https://abishekbose.in"),
  // Subpages set their own title; the template appends the brand.
  title: {
    default: "Abhishek | Full Stack Developer",
    template: "%s | Abhishek Bose",
  },
  description:
    "Portfolio of Abhishek — Full Stack Developer passionate about building scalable web applications and solving real-world problems through clean code.",
  keywords: [
    "Abhishek",
    "Full Stack Developer",
    "Software Developer",
    "React",
    "Next.js",
    "Web Development",
    "Portfolio",
  ],
  openGraph: {
    title: "Abhishek | Full Stack Developer",
    description:
      "Full Stack Developer passionate about building scalable web applications and solving real-world problems.",
    url: "/",
    siteName: "Abhishek Portfolio",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Abhishek | Full Stack Developer",
    description:
      "Full Stack Developer passionate about building scalable web applications.",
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
      <body className="bg-ink text-white min-h-screen" suppressHydrationWarning>
        <ClientProviders>
          <CustomCursor />
          <Navbar />
          {children}
        </ClientProviders>
      </body>
    </html>
  );
}
