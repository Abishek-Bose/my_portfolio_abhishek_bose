"use client";

import { motion } from "framer-motion";
import { services } from "@/lib/data";
import { RevealBlock, RevealLetters, RevealWords } from "./RevealText";
import { revealViewport } from "@/lib/reveal";
import {
  SERVICE_DIRECTIONS,
  cinematicEntry,
  cinematicLayer,
  directionAt,
  toVariants,
  useCinematicSetup,
} from "@/lib/cinematic";

// Number colours step along the brand ramp, one per card.
const numberColors = ["#0a8a58", "#57c122", "#7cb518", "#a9b20f"];

export default function ServicesSection() {
  const { reduced, mountKey } = useCinematicSetup();

  return (
    // overflow-x-clip: cards slide in from the sides without widening the page.
    <section className="py-24 md:py-32 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <RevealBlock>
          <div className="flex flex-col lg:flex-row lg:justify-between">
            <span className="uppercase text-accent-muted text-sm sm:text-lg lg:text-2xl mb-4 lg:mb-0 lg:mt-10">
              <RevealWords text="What I do" />
            </span>
            <h2 className="uppercase text-display font-medium tracking-tighter text-white text-right">
              <RevealLetters text="Services" from="right" delay={0.1} />
            </h2>
          </div>
          <p className="ml-auto max-w-3xl text-right text-lg sm:text-xl lg:text-3xl font-medium text-foreground mt-6">
            <RevealWords
              text="You tell me how your business runs. I build the website that brings in enquiries and the CRM that keeps track of them, then stay on to keep both working."
              delay={0.35}
            />
          </p>
        </RevealBlock>

        <div className="flex flex-col gap-6 lg:gap-12 mt-10 lg:mt-14">
          {services.map((service, index) => {
            const from = directionAt(SERVICE_DIRECTIONS, index);
            return (
              // This wrapper stays put in the column and decides when the
              // card is in view; the card and its content travel in. The same
              // long travel on phones as on desktop: the section clips the
              // overflow while a card comes in from the side.
              <motion.div
                key={`${service.number}-${mountKey}`}
                initial="hidden"
                whileInView="shown"
                viewport={revealViewport(0.3)}
              >
                <motion.div
                  variants={toVariants(
                    cinematicEntry(from, { distance: 160, reduced })
                  )}
                  className="bg-[#f2f3ee] text-ink rounded-sm p-6 sm:p-8 lg:p-12 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-16"
                >
                  {/* Decorative: the label below already carries the number. */}
                  <motion.span
                    aria-hidden="true"
                    variants={toVariants(
                      cinematicLayer(from, { distance: 60, delay: 0.2, reduced })
                    )}
                    className="text-[clamp(3.5rem,8.4vw,8rem)] font-medium leading-none lg:w-[22%] shrink-0"
                    style={{ color: numberColors[index % numberColors.length] }}
                  >
                    {service.number}.
                  </motion.span>
                  <motion.div
                    variants={toVariants(
                      cinematicLayer(from, { distance: 60, delay: 0.32, reduced })
                    )}
                  >
                    <p className="text-sm lg:text-base text-[#5f6368] mb-2">
                      {`Service ${service.number}`}
                    </p>
                    <h3 className="text-2xl sm:text-4xl lg:text-6xl font-semibold tracking-wide text-[#161616]">
                      {service.title}
                    </h3>
                    <p className="text-base sm:text-xl lg:text-3xl text-[#5f6368] mt-2 lg:mt-4">
                      {service.description}
                    </p>
                  </motion.div>
                </motion.div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
