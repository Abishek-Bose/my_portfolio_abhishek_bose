"use client";

import { useRef, useEffect, Fragment } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useScroll, useTransform } from "framer-motion";
import { siteConfig } from "@/lib/data";
import { useCursorHover } from "@/lib/CursorContext";
import { requestCall } from "@/lib/contactEvents";
import TextPressure from "./TextPressure";
import { HERO_REVEAL, revealDelay } from "@/lib/heroReveal";
import { useIsMobile, useMediaQuery } from "@/lib/useMediaQuery";

// The Spline runtime is a ~1.9MB WebGL bundle that touches `window` on import,
// so it stays out of the server render and off the initial client bundle. The
// decision to render it is made below, BEFORE this import is triggered.
const HeroSpline = dynamic(() => import("./HeroSpline"), { ssr: false });

export default function HeroSection() {
  const sectionRef = useRef(null);
  const spotlightRef = useRef(null);
  const isMobile = useIsMobile();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const linkHover = useCursorHover("link");

  // Gate here, not inside HeroSpline: the check must sit outside the dynamic
  // import, or the 1.9MB runtime downloads and then renders nothing. Shown on
  // mobile too (by request — it costs phones that 1.9MB); reduced-motion opts out.
  const showSpline = !reducedMotion;

  // Scroll-based parallax for mobile
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const scrollParallaxY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const scrollOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  // Spotlight follows the pointer (desktop only); the name animates itself.
  useEffect(() => {
    const section = sectionRef.current;
    const spotlight = spotlightRef.current;
    if (!section || !spotlight || isMobile) return;
    const onMove = (e) => {
      const rect = section.getBoundingClientRect();
      spotlight.style.background = `radial-gradient(600px circle at ${e.clientX - rect.left}px ${e.clientY - rect.top}px, rgba(87,193,34,0.05), transparent 70%)`;
    };
    const onLeave = () => {
      spotlight.style.background = "transparent";
    };
    section.addEventListener("mousemove", onMove, { passive: true });
    section.addEventListener("mouseleave", onLeave);
    return () => {
      section.removeEventListener("mousemove", onMove);
      section.removeEventListener("mouseleave", onLeave);
    };
  }, [isMobile]);

  const displayName = siteConfig.heroName?.toUpperCase() || "ABISHEK";
  const { availability, bookingUrl } = siteConfig;

  const secondaryProps = bookingUrl
    ? { href: bookingUrl, target: "_blank", rel: "noopener noreferrer" }
    : { href: "#contact", onClick: requestCall };

  return (
    <section
      ref={sectionRef}
      className="min-h-screen flex flex-col justify-center relative overflow-hidden"
    >
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-ink via-ink to-dark-secondary" />

      {/* Spotlight — desktop only */}
      <div
        ref={spotlightRef}
        className="absolute inset-0 pointer-events-none z-[1] hidden md:block"
      />

      {/* 3D scene — sits above the gradient, below the copy */}
      {showSpline && <HeroSpline />}

      <motion.div
        className="w-full relative z-10 flex flex-col max-w-7xl mx-auto px-6 md:px-12 mt-20"
        style={isMobile ? { y: scrollParallaxY, opacity: scrollOpacity } : undefined}
      >
        {/* Greeting */}
        <p className="text-white text-2xl md:text-3xl font-medium mb-4">
          <span className="reveal-mask">
            <span className="reveal-rise" style={revealDelay(HERO_REVEAL.greeting)}>
              {"Hi, I'm"}
            </span>
          </span>
        </p>

        {/* Giant name — letters react to the cursor (see TextPressure) */}
        <div>
          <TextPressure text={displayName} reveal />
        </div>

        {/* Bottom: Split Content */}
        <div
          className="flex flex-col md:flex-row justify-between items-start md:items-end w-full mt-8 md:mt-10 gap-10 md:gap-8"
        >
          {/* Left: what I do, for whom, and how to start */}
          <div className="flex flex-col gap-4 text-white max-w-2xl w-full">
            <p className="flex flex-wrap gap-x-6 gap-y-1 text-sm uppercase tracking-widest text-accent-muted">
              <span className="reveal-mask">
                <span className="reveal-rise" style={revealDelay(HERO_REVEAL.meta)}>
                  {siteConfig.title}
                </span>
              </span>
              {availability && (
                <span className="reveal-mask">
                  <span
                    className="reveal-rise"
                    style={revealDelay(HERO_REVEAL.meta + HERO_REVEAL.metaStep)}
                  >
                    {availability}
                  </span>
                </span>
              )}
            </p>
            <p className="text-2xl md:text-3xl font-medium text-balance">
              {/* Screen readers drop the spaces between the word spans, so
                  they get the sentence whole and the words are hidden. */}
              <span className="sr-only">{siteConfig.tagline}</span>
              <span aria-hidden="true">
                {siteConfig.tagline.split(" ").map((word, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <span className="reveal-mask">
                      <span
                        className="reveal-rise"
                        style={revealDelay(HERO_REVEAL.tagline + i * HERO_REVEAL.wordStep)}
                      >
                        {word}
                      </span>
                    </span>
                  </Fragment>
                ))}
              </span>
            </p>
            {/* Bracket links, like the rest of the site's navigation. */}
            <div
              className="reveal-fade flex flex-wrap gap-x-8 gap-y-3 mt-2 text-2xl md:text-3xl font-medium tracking-wide"
              style={revealDelay(HERO_REVEAL.actions)}
            >
              <a
                href="#contact"
                className="text-accent hover:text-white active:text-white transition-colors"
                {...linkHover}
              >
                {`[→ Start a project]`}
              </a>
              <a
                {...secondaryProps}
                className="hover:text-accent active:text-accent transition-colors"
                {...linkHover}
              >
                {"[Book a call]"}
              </a>
            </div>
          </div>

          {/* Right: about page */}
          <div
            className="reveal-fade flex flex-col items-start md:items-end gap-3 text-white"
            style={revealDelay(HERO_REVEAL.actions + HERO_REVEAL.actionsStep)}
          >
            <Link
              href="/about-me"
              className="text-2xl md:text-3xl font-medium tracking-wide hover:text-accent active:text-accent transition-colors"
              {...linkHover}
            >
              {`[\u2192 Know more about me]`}
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
