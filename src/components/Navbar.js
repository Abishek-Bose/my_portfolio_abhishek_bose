"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import BrandMark from "@/components/BrandMark";
import { siteConfig } from "@/lib/data";
import { useCursorHover, useMagnetic } from "@/lib/CursorContext";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const linkHover = useCursorHover("link");
  const logoRef = useMagnetic(0.2);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <motion.nav
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-ink/80 backdrop-blur-md border-b border-border"
          : "bg-transparent"
      }`}
    >
      {/* The mark, name and links step down in three tiers (up to 480px, up to
          360px, up to 330px) so they stay on one line inside the padding. The
          padding stays so the mark lines up with the hero text. On touch
          screens all three links get a 44px tap height (min-h-11) with a
          matching negative margin, so the bar itself doesn't grow. With a
          mouse the boxes hug the text, so the cursor's corner brackets frame
          the words the same way across the bar. */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-5 flex items-center justify-between gap-4">
        <Link
          ref={logoRef}
          href="/"
          className="inline-flex items-center min-h-7 max-[331px]:min-h-6 pointer-coarse:min-h-11 pointer-coarse:-my-2 max-[331px]:pointer-coarse:-my-2.5 gap-3 max-[481px]:gap-2.5 max-[361px]:gap-2 whitespace-nowrap text-lg max-[481px]:text-base max-[361px]:text-[15px] max-[331px]:text-sm font-bold tracking-widest max-[481px]:tracking-wide text-white hover:text-accent active:text-accent transition-colors"
          {...linkHover}
        >
          <BrandMark className="h-7 max-[481px]:h-6 max-[361px]:h-5 w-auto shrink-0" />
          <span>[{siteConfig.fullName}]</span>
        </Link>

        <div className="flex items-center gap-8 max-[481px]:gap-5 max-[361px]:gap-3">
          <Link
            href="/play"
            className="group inline-flex items-center pointer-coarse:min-h-11 pointer-coarse:-my-3 text-base md:text-lg max-[481px]:text-sm max-[331px]:text-xs font-medium tracking-wide max-[361px]:tracking-normal text-foreground hover:text-accent active:text-accent transition-colors"
            {...linkHover}
          >
            <span className="relative">
              [PLAY]
              <span className="absolute -bottom-1 inset-x-0 h-px bg-accent origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
            </span>
          </Link>
          <a
            href={siteConfig.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center pointer-coarse:min-h-11 pointer-coarse:-my-3 text-base md:text-lg max-[481px]:text-sm max-[331px]:text-xs font-medium tracking-wide max-[361px]:tracking-normal text-foreground hover:text-accent active:text-accent transition-colors"
            {...linkHover}
          >
            <span className="relative">
              [RESUME]
              <span className="absolute -bottom-1 inset-x-0 h-px bg-accent origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
            </span>
          </a>
        </div>
      </div>
    </motion.nav>
  );
}
