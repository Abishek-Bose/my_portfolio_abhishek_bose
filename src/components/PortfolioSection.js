"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { projects } from "@/lib/data";
import { RevealBlock, RevealLetters, RevealWords } from "./RevealText";
import { useCursor } from "@/lib/CursorContext";
import { useIsMobile } from "@/lib/useMediaQuery";
import { revealViewport } from "@/lib/reveal";
import { projectTech } from "@/lib/projectTech";
import {
  PROJECT_DIRECTIONS,
  cinematicEntry,
  cinematicLayer,
  cinematicSettle,
  cinematicWipe,
  directionAt,
  toVariants,
  useCinematicSetup,
} from "@/lib/cinematic";

// Each row pairs a narrow card with a wide one, in columns out of 10, at every
// width. Below lg the split is a gentler 4/6, so the narrow card's screenshot
// stays legible on a phone; from lg it is the desktop's 3/7. Literal class
// names so Tailwind can see them at build time.
const SPAN_CLASSES = {
  3: "col-span-4 lg:col-span-3",
  4: "col-span-4",
  6: "col-span-6",
  7: "col-span-6 lg:col-span-7",
  10: "col-span-10",
};
const SPAN_PATTERN = [3, 7, 6, 4, 4, 6, 7, 3];

function getSpan(index, total) {
  // An odd count would leave a lone card in a half-empty row, so it goes full width.
  if (total % 2 === 1 && index === total - 1) return 10;
  return SPAN_PATTERN[index % SPAN_PATTERN.length];
}

// next/image `sizes` for a card's screenshot: its share of the 10 columns (a
// little over, as the padding and gaps are left out), and from 1280px up its
// share of the grid's widest, 1184px. Narrow cards are 4 columns below lg and
// wide ones 6.
function getImageSizes(span) {
  const below = span === 10 ? 10 : span <= 4 ? 4 : 6;
  return `(min-width: 1280px) ${Math.round(span * 118.4)}px, (min-width: 1024px) ${span * 10}vw, ${below * 10}vw`;
}

function getHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function ProjectCard({ project, index, total }) {
  const { setCursorType, setCursorTarget } = useCursor();
  // Live answer for the hover cursor.
  const isMobile = useIsMobile();
  const { reduced, mountKey } = useCinematicSetup();
  const from = directionAt(PROJECT_DIRECTIONS, index);
  const delay = (index % 2) * 0.12;

  const handleMouseEnter = (e) => {
    setCursorType("project");
    setCursorTarget(e.currentTarget);
  };

  const handleMouseLeave = () => {
    setCursorType("default");
    setCursorTarget(null);
  };

  const Card = project.url ? motion.a : motion.div;
  const linkProps = project.url
    ? { href: project.url, target: "_blank", rel: "noopener noreferrer" }
    : {};
  // The "View" cursor promises a click, so cards without a link skip it.
  const showViewCursor = !isMobile && Boolean(project.url);
  const tech = projectTech(project.title);
  const span = getSpan(index, total);

  // The card itself stays put in the grid and decides when it is in view; its
  // content travels in. A narrow card on a small phone, pushed 120px to the
  // side, would otherwise sit almost wholly off screen, never count as in
  // view, and so never appear.
  return (
    <Card
      key={mountKey}
      {...linkProps}
      initial="hidden"
      whileInView="shown"
      viewport={revealViewport(0.2)}
      onMouseEnter={showViewCursor ? handleMouseEnter : undefined}
      onMouseLeave={showViewCursor ? handleMouseLeave : undefined}
      className={`group block ${SPAN_CLASSES[span]}`}
    >
      <motion.div
        variants={toVariants(
          // The same long travel on phones as on desktop; the section clips
          // the overflow while a card comes in from the side.
          cinematicEntry(from, {
            distance: 120,
            blur: 0,
            delay,
            reduced,
          }),
        )}
      >
        <motion.div
          variants={toVariants(
            cinematicWipe(from, { delay: 0.12 + delay, reduced }),
          )}
          className="relative overflow-hidden rounded-sm bg-dark-tertiary h-[clamp(140px,42vw,260px)] md:h-[clamp(220px,30vw,360px)] lg:h-[clamp(260px,30vw,480px)]"
        >
          {project.image ? (
            // Own wrapper so the push-in does not fight the Image's hover scale.
            <motion.div
              variants={toVariants(
                cinematicSettle({ delay: 0.12 + delay, reduced }),
              )}
              className="absolute inset-0"
            >
              <Image
                src={project.image}
                alt={project.imageAlt || `${project.title} website screenshot`}
                fill
                sizes={getImageSizes(span)}
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                style={{ objectPosition: project.imagePosition || "left top" }}
              />
            </motion.div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-accent/20 text-6xl font-bold">
              {String(index + 1).padStart(2, "0")}
            </div>
          )}

          {project.url && (
            <span
              aria-hidden="true"
              className="absolute top-3 right-3 bg-ink/80 text-white font-mono text-[11px] uppercase tracking-wider px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            >
              [Visit site &#8599;]
            </span>
          )}
        </motion.div>

        <motion.div
          {...cinematicLayer("bottom", {
            distance: 24,
            delay: 0.35 + delay,
            reduced,
          })}
          viewport={revealViewport(0.2)}
          className="mt-3 sm:mt-4 lg:mt-8 min-w-0"
        >
          <h3 className="text-sm sm:text-xl lg:text-3xl font-semibold mb-1 sm:mb-2 text-white group-hover:text-accent transition-colors">
            {project.title}
          </h3>
          {/* Too long for a half-width card on a phone, so it is only read out
              there (screen readers and search engines still get it). */}
          <p className="sr-only sm:not-sr-only text-sm sm:text-base text-accent-muted leading-relaxed max-w-xl">
            {project.description}
          </p>
          {tech.length > 0 && (
            <p className="font-mono text-[10px] sm:text-xs uppercase tracking-wider text-accent-muted mt-1 sm:mt-3">
              <span className="sr-only">Built with: </span>
              {tech.join(" / ")}
            </p>
          )}
          {project.url && (
            <p className="text-[10px] sm:text-xs font-mono text-accent-muted mt-1 sm:mt-2 wrap-break-word">
              {getHostname(project.url)} &#8599;
            </p>
          )}
        </motion.div>
      </motion.div>
    </Card>
  );
}

export default function PortfolioSection() {
  return (
    <section
      id="portfolio"
      className="py-24 md:py-32 bg-dark-secondary overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <RevealBlock>
          <div className="flex flex-col lg:flex-row lg:justify-between">
            <p className="uppercase text-accent-muted text-sm sm:text-lg lg:text-2xl mb-4 lg:mb-0 lg:mt-10">
              <RevealWords text="What I've done" />
            </p>
            <h2 className="uppercase text-display font-medium tracking-tighter text-white text-right">
              <RevealLetters text="A Selection" from="left" delay={0.1} />
              <RevealLetters text="Of My Works" from="right" delay={0.25} />
            </h2>
          </div>
          <p className="text-base lg:text-xl text-foreground text-right mt-4 mb-12 sm:mb-16 lg:mb-20">
            <RevealWords
              text="Every website and CRM here was designed, built and shipped single-handedly."
              delay={0.45}
            />
          </p>
        </RevealBlock>

        <div className="grid grid-cols-10 gap-x-3 sm:gap-x-6 gap-y-10 md:gap-y-12 lg:gap-y-16">
          {projects.map((project, index) => (
            <ProjectCard
              key={project.title}
              project={project}
              index={index}
              total={projects.length}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
