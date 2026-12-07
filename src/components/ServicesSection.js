"use client";

import { motion } from "framer-motion";
import { services } from "@/lib/data";
import SectionReveal from "./SectionReveal";
import { revealViewport } from "@/lib/reveal";

// Number colours step along the brand ramp, one per card.
const numberColors = ["#0a8a58", "#57c122", "#7cb518", "#a9b20f"];

export default function ServicesSection() {
  return (
    <section className="py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <SectionReveal>
          <div className="flex flex-col lg:flex-row lg:justify-between">
            <span className="uppercase text-accent-muted text-sm sm:text-lg lg:text-2xl mb-4 lg:mb-0 lg:mt-10">
              What I do
            </span>
            {/* One unbreakable ~7.9em word: at the 44px display minimum it
                overflows phones narrower than ~395px, so below sm it is sized
                to the content width instead (viewport minus px-6, / 8em). */}
            <h2 className="uppercase text-display max-sm:text-[length:min(2.75rem,calc((100vw_-_3rem)/8))] font-medium tracking-tighter text-white text-center lg:text-right">
              Transformation
            </h2>
          </div>
          <p className="ml-auto max-w-3xl text-center lg:text-right text-lg sm:text-xl lg:text-3xl font-medium text-foreground mt-6">
            From a blank repo to a production launch, I turn complex
            requirements into software that is fast, dependable and easy to
            grow.
          </p>
        </SectionReveal>

        <div className="flex flex-col gap-6 lg:gap-12 mt-10 lg:mt-14">
          {services.map((service, index) => (
            <motion.div
              key={service.number}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={revealViewport(0.3)}
              transition={{ duration: 0.6, delay: index * 0.08, ease: "easeOut" }}
              className="bg-[#f2f3ee] text-ink rounded-sm p-6 sm:p-8 lg:p-12 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-16"
            >
              {/* Decorative: the label below already carries the number. */}
              <span
                aria-hidden="true"
                className="text-[clamp(3.5rem,8.4vw,8rem)] font-medium leading-none lg:w-[22%] shrink-0"
                style={{ color: numberColors[index % numberColors.length] }}
              >
                {service.number}.
              </span>
              <div>
                <p className="text-sm lg:text-base text-[#5f6368] mb-2">
                  {`Transformation ${service.number}`}
                </p>
                <h3 className="text-2xl sm:text-4xl lg:text-6xl font-semibold tracking-wide text-[#161616]">
                  {service.title}
                </h3>
                <p className="text-base sm:text-xl lg:text-3xl text-[#5f6368] mt-2 lg:mt-4">
                  {service.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
