"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { projects } from "@/lib/data";
import SectionReveal from "./SectionReveal";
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
  useCinematicSetup,
} from "@/lib/cinematic";

// Literal class names so Tailwind can see them at build time.
const SPAN_CLASSES = {
  3: "lg:col-span-3",
  4: "lg:col-span-4",
  6: "lg:col-span-6",
  7: "lg:col-span-7",
  10: "lg:col-span-10",
};
const SPAN_PATTERN = [3, 7, 6, 4, 4, 6, 7, 3];

function getSpanClass(index, total) {
  // An odd count would leave a lone card in a half-empty row, so it goes full width.
  if (total % 2 === 1 && index === total - 1) return SPAN_CLASSES[10];
  return SPAN_CLASSES[SPAN_PATTERN[index % SPAN_PATTERN.length]];
}

// The wiped frame starts fully clipped, and a fully clipped element never counts
// as "in view", so its own whileInView would never fire. The card drives the
// frame and the image through variants instead.
function toVariants({ initial, whileInView, transition }) {
  return { hidden: initial, shown: { ...whileInView, transition } };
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
  // Live answer for the hover cursor; the entry uses the one fixed at mount.
  const isMobile = useIsMobile();
  const { isMobile: entryMobile, reduced, mountKey } = useCinematicSetup();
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

  return (
    <Card
      key={mountKey}
      {...linkProps}
      variants={toVariants(
        cinematicEntry(from, {
          distance: entryMobile ? 40 : 120,
          blur: 0,
          delay,
          reduced,
        }),
      )}
      initial="hidden"
      whileInView="shown"
      viewport={revealViewport(0.2)}
      onMouseEnter={showViewCursor ? handleMouseEnter : undefined}
      onMouseLeave={showViewCursor ? handleMouseLeave : undefined}
      className={`group block ${getSpanClass(index, total)}`}
    >
      <motion.div
        variants={toVariants(
          cinematicWipe(from, { delay: 0.12 + delay, reduced }),
        )}
        className="relative overflow-hidden rounded-sm bg-dark-tertiary aspect-[16/10] lg:aspect-auto lg:h-[clamp(260px,30vw,480px)]"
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
              alt={`${project.title} website screenshot`}
              fill
              sizes="(min-width: 1024px) 60vw, (min-width: 768px) 50vw, 100vw"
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
        className="mt-4 lg:mt-8"
      >
        <h3 className="text-lg sm:text-xl lg:text-3xl font-semibold mb-1 sm:mb-2 group-hover:text-accent transition-colors">
          {project.title}
        </h3>
        <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-xl">
          {project.description}
        </p>
        {tech.length > 0 && (
          <p className="font-mono text-xs uppercase tracking-wider text-accent-muted mt-3">
            <span className="sr-only">Built with: </span>
            {tech.join(" / ")}
          </p>
        )}
        {project.url && (
          <p className="text-xs font-mono text-accent-muted mt-2">
            {getHostname(project.url)} &#8599;
          </p>
        )}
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
        <SectionReveal>
          <div className="flex flex-col lg:flex-row lg:justify-between">
            <p className="uppercase text-accent-muted text-sm sm:text-lg lg:text-2xl mb-4 lg:mb-0 lg:mt-10">
              {"What I've done"}
            </p>
            <h2 className="uppercase text-display font-medium tracking-tighter text-white text-center lg:text-right">
              <span className="block">A Selection</span>
              <span className="block">Of My Works</span>
            </h2>
          </div>
          <p className="text-base lg:text-xl text-accent-muted text-center lg:text-right mt-4 mb-12 sm:mb-16 lg:mb-20">
            Every website and CRM here was designed, built and shipped
            single-handedly.
          </p>
        </SectionReveal>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-10 lg:gap-y-16">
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
