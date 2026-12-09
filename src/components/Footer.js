"use client";

import Link from "next/link";
import { siteConfig } from "@/lib/data";
import VisitorCount from "@/components/VisitorCount";
import { useCursorHover, useMagnetic } from "@/lib/CursorContext";
import { scrollToTop, BACK_TO_TOP_LABEL } from "@/lib/scrollTop";

const linkClass =
  "relative group text-sm text-[#5f6368] hover:text-ink active:text-ink transition-colors";
const underline =
  "absolute -bottom-1 left-0 h-px w-full bg-brand-deep origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300";

export default function Footer() {
  const linkHover = useCursorHover("link");
  const talkRef = useMagnetic(0.3);

  return (
    <footer className="bg-[#f2f3ee] text-ink">
      {/* Stacked until lg: with five links the row only fits from about 940px,
          and between md and that the name and year broke onto two lines. */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-12 md:py-16 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <Link
          href="/"
          className="text-2xl md:text-3xl font-medium uppercase tracking-tight text-ink hover:text-brand-deep transition-colors"
          {...linkHover}
        >
          {siteConfig.fullName}
        </Link>

        <div className="flex flex-wrap items-center gap-6">
          <a
            href={siteConfig.socials.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            className={linkClass}
            {...linkHover}
          >
            [LINKEDIN]
            <span className={underline} />
          </a>
          <a
            href={siteConfig.socials.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className={linkClass}
            {...linkHover}
          >
            [GITHUB]
            <span className={underline} />
          </a>
          <a
            href={siteConfig.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
            {...linkHover}
          >
            [RESUME]
            <span className={underline} />
          </a>
          {/* "/#contact" (not "#contact") so it also works from /about-me and /play. */}
          <Link
            ref={talkRef}
            href="/#contact"
            className={linkClass}
            {...linkHover}
          >
            {"[LET'S TALK]"}
            <span className={underline} />
          </Link>
          <button
            type="button"
            onClick={scrollToTop}
            aria-label={BACK_TO_TOP_LABEL}
            className={`${linkClass} cursor-pointer bg-transparent p-0 m-0 border-0`}
            {...linkHover}
          >
            [↑ BACK TO TOP]
            <span className={underline} />
          </button>
        </div>

        <p className="text-2xl md:text-3xl font-medium">
          &copy; {new Date().getFullYear()}
        </p>
      </div>

      <VisitorCount className="max-w-7xl mx-auto px-6 md:px-12 pb-8 md:pb-10" />
    </footer>
  );
}
