"use client";

import { useRef, useEffect, useState, Fragment } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { motion, useScroll, useTransform } from "framer-motion";
import { siteConfig } from "@/lib/data";
import { useCursorHover } from "@/lib/CursorContext";
import { requestCall } from "@/lib/contactEvents";
import TextPressure from "./TextPressure";
import { HERO_REVEAL, revealDelay } from "@/lib/heroReveal";
import {
  PORTRAIT,
  afterLoadAndIdle,
  canUseWebGL,
  portraitPoints,
  preloadPortrait,
} from "@/lib/portrait";
import { MOBILE_QUERY, useIsMobile, useMediaQuery } from "@/lib/useMediaQuery";

// The WebGL portrait stays out of the server render and the first bundle: it
// is fetched only once the page has loaded (see the effect below).
const HeroPortrait = dynamic(() => import("./HeroPortrait"), { ssr: false });

export default function HeroSection() {
  const sectionRef = useRef(null);
  const spotlightRef = useRef(null);
  const isMobile = useIsMobile();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const linkHover = useCursorHover("link");

  // The portrait starts after the page has loaded and gone idle, so the hero
  // text paints first. Its point count (from the box's measured size) and
  // interactivity are fixed at that moment, so rotating a phone does not
  // rebuild it.
  const [portrait, setPortrait] = useState(null);
  const [portraitShown, setPortraitShown] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const boxRef = useRef(null);
  useEffect(
    () =>
      afterLoadAndIdle(() => {
        if (!canUseWebGL()) {
          setPortraitFailed(true);
          return;
        }
        preloadPortrait();
        const { width, height } = boxRef.current.getBoundingClientRect();
        const phone = window.matchMedia(MOBILE_QUERY).matches;
        const finePointer = window.matchMedia("(pointer: fine)").matches;
        setPortrait({
          points: portraitPoints(width, height),
          interactive: !phone && finePointer,
        });
      }),
    [],
  );

  // Scroll-based parallax for mobile. The hero is taller than the screen on
  // phones (the portrait sits inside it), so it only starts fading once the
  // visitor has scrolled well into it and the links have been seen.
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const scrollParallaxY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const scrollOpacity = useTransform(scrollYProgress, [0.55, 0.95], [1, 0]);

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

      {/* Two columns from md up: the particle portrait on the left, the copy on
          the right. On phones it is one column, and the copy's wrapper steps
          aside (display: contents) so the portrait can sit between the
          greeting and the name. */}
      <motion.div
        className="w-full relative z-10 max-w-7xl mx-auto px-6 md:px-12 mt-20 grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-center gap-4 md:gap-12"
        style={
          isMobile ? { y: scrollParallaxY, opacity: scrollOpacity } : undefined
        }
      >
        {/* The box keeps its size before the portrait arrives, so the copy
            never moves when it does. */}
        <div
          ref={boxRef}
          aria-hidden="true"
          className="relative w-full order-2 md:order-0 h-[50vh] max-h-112 md:h-[min(78vh,760px)] md:max-h-none pointer-events-none"
        >
          {portraitFailed ? (
            <Image
              src={PORTRAIT.src}
              alt=""
              fill
              loading="eager"
              sizes="(min-width: 768px) 40vw, 100vw"
              className="reveal-fade object-contain opacity-80"
            />
          ) : (
            portrait && (
              <div
                className="absolute inset-0 transition-opacity duration-1000 ease-out motion-reduce:transition-none"
                style={{ opacity: portraitShown ? 1 : 0 }}
              >
                <HeroPortrait
                  src={PORTRAIT.src}
                  depthSrc={PORTRAIT.depthSrc}
                  points={portrait.points}
                  interactive={portrait.interactive}
                  still={reducedMotion}
                  opacity={PORTRAIT.opacity}
                  onReady={() => setPortraitShown(true)}
                  onError={() => setPortraitFailed(true)}
                />
              </div>
            )
          )}
        </div>

        <div className="contents md:flex md:flex-col md:min-w-0">
          {/* Greeting */}
          <p className="order-1 md:order-0 min-w-0 text-white text-2xl md:text-3xl font-medium md:mb-4">
            <span className="reveal-mask">
              <span
                className="reveal-rise"
                style={revealDelay(HERO_REVEAL.greeting)}
              >
                {"Hi, I'm"}
              </span>
            </span>
          </p>

          {/* Giant name — letters react to the cursor (see TextPressure) */}
          <div className="order-3 md:order-0 min-w-0">
            <TextPressure text={displayName} reveal />
          </div>

          {/* What I do, for whom, and how to start */}
          <div className="order-4 md:order-0 min-w-0 w-full mt-4 md:mt-10">
            <div className="flex flex-col gap-4 text-white w-full">
              <p className="flex flex-wrap gap-x-6 gap-y-1 text-sm uppercase tracking-widest text-accent-muted">
                <span className="reveal-mask">
                  <span
                    className="reveal-rise"
                    style={revealDelay(HERO_REVEAL.meta)}
                  >
                    {siteConfig.title}
                  </span>
                </span>
                {availability && (
                  <span className="reveal-mask">
                    <span
                      className="reveal-rise"
                      style={revealDelay(
                        HERO_REVEAL.meta + HERO_REVEAL.metaStep,
                      )}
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
                          style={revealDelay(
                            HERO_REVEAL.tagline + i * HERO_REVEAL.wordStep,
                          )}
                        >
                          {word}
                        </span>
                      </span>
                    </Fragment>
                  ))}
                </span>
              </p>
              {/* Bracket links, like the rest of the site's navigation. Each
                  stays on one line, so below 360px they step down to text-xl
                  to fit a 320px phone; from md up they are text-3xl, eased down
                  a little below about 830px so "[→ Know more about me]" fits
                  the copy column instead of running into the gutter. */}
              <div className="flex flex-wrap gap-x-8 gap-y-3 mt-2 text-2xl max-[360px]:text-xl md:text-[length:min(1.875rem,3.6vw)] md:leading-[1.2] font-medium tracking-wide">
                <div
                  className="reveal-fade flex flex-wrap gap-x-8 gap-y-3"
                  style={revealDelay(HERO_REVEAL.actions)}
                >
                  <a
                    href="#contact"
                    className="whitespace-nowrap text-accent hover:text-white active:text-white transition-colors"
                    {...linkHover}
                  >
                    {`[→ Start a project]`}
                  </a>
                  <a
                    {...secondaryProps}
                    className="whitespace-nowrap hover:text-accent active:text-accent transition-colors"
                    {...linkHover}
                  >
                    {"[Book a call]"}
                  </a>
                </div>
                <div
                  className="reveal-fade"
                  style={revealDelay(
                    HERO_REVEAL.actions + HERO_REVEAL.actionsStep,
                  )}
                >
                  <Link
                    href="/about-me"
                    className="whitespace-nowrap hover:text-accent active:text-accent transition-colors"
                    {...linkHover}
                  >
                    {`[\u2192 Know more about me]`}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
