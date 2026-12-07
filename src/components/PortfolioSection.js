"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import Lottie from "lottie-react";
import { projects } from "@/lib/data";
import SectionReveal from "./SectionReveal";
import { useCursor } from "@/lib/CursorContext";
import { useIsMobile } from "@/lib/useMediaQuery";
import { revealViewport } from "@/lib/reveal";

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

function getHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function ProjectCard({ project, index, total }) {
  const { setCursorType, setCursorTarget } = useCursor();
  const [animationData, setAnimationData] = useState(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (project.animation) {
      fetch(project.animation)
        .then((res) => res.json())
        .then((data) => setAnimationData(data))
        .catch(() => setAnimationData(null));
    }
  }, [project.animation]);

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

  return (
    <Card
      {...linkProps}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={revealViewport(0.2)}
      transition={{
        duration: 0.5,
        delay: (index % 2) * 0.1,
        ease: "easeOut",
      }}
      onMouseEnter={!isMobile ? handleMouseEnter : undefined}
      onMouseLeave={!isMobile ? handleMouseLeave : undefined}
      className={`group block ${getSpanClass(index, total)}`}
    >
      <div className="relative overflow-hidden rounded-sm bg-dark-tertiary aspect-[16/10] lg:aspect-auto lg:h-[clamp(260px,30vw,480px)]">
        {project.image ? (
          <Image
            src={project.image}
            alt={`${project.title} website screenshot`}
            fill
            sizes="(min-width: 1024px) 60vw, (min-width: 768px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            style={{ objectPosition: project.imagePosition || "left top" }}
          />
        ) : animationData ? (
          <Lottie
            animationData={animationData}
            loop
            autoplay
            className="w-full h-full object-contain p-6 lg:p-10 opacity-80 group-hover:opacity-100 transition-opacity duration-500"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-accent/20 text-6xl font-bold">
            {String(index + 1).padStart(2, "0")}
          </div>
        )}

        {project.url && (
          <span
            aria-hidden="true"
            className="absolute top-3 right-3 bg-ink/80 text-white text-xs px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          >
            Visit site &#8599;
          </span>
        )}
      </div>

      <div className="mt-4 lg:mt-8">
        <h3 className="text-lg sm:text-xl lg:text-3xl font-semibold mb-1 sm:mb-2 group-hover:text-accent transition-colors">
          {project.title}
        </h3>
        <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-xl">
          {project.description}
        </p>
        {project.url && (
          <p className="text-xs font-mono text-accent-muted mt-2">
            {getHostname(project.url)} &#8599;
          </p>
        )}
      </div>
    </Card>
  );
}

export default function PortfolioSection() {
  return (
    <section id="portfolio" className="py-24 md:py-32 bg-dark-secondary">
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
