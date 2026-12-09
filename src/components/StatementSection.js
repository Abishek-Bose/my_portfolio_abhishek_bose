"use client";

import Link from "next/link";
import { statement } from "@/lib/data";
import { useCursorHover } from "@/lib/CursorContext";
import {
  RevealBlock,
  RevealLetters,
  RevealWords,
  RevealPiece,
} from "./RevealText";
import KingMark from "./KingMark";

// Statement after the marquee: a small label on the left, a big three-line
// heading on the right. The first two lines glide in from opposite sides; in
// the last, "Check" and "mate" glide towards the king between them.
export default function StatementSection() {
  const linkHover = useCursorHover("link");

  return (
    <section className="py-24 md:py-32 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="flex flex-col lg:flex-row lg:justify-between">
          <RevealBlock
            as="p"
            className="uppercase text-accent-muted text-sm sm:text-lg lg:text-2xl mb-4 lg:mb-0 lg:mt-10"
          >
            {statement.label.map((line, i) => (
              <span key={line} className="block">
                <RevealWords text={line} delay={i * 0.08} />
              </span>
            ))}
          </RevealBlock>

          <RevealBlock
            as="h2"
            className="uppercase text-display font-medium tracking-tighter text-white text-right"
          >
            <RevealLetters text={statement.lines[0]} from="left" delay={0.1} />
            <RevealLetters text={statement.lines[1]} from="right" delay={0.25} />
            <span className="block">
              <span className="sr-only">{statement.finale.join("")}</span>
              <span aria-hidden="true">
                <RevealLetters
                  text={statement.finale[0]}
                  from="left"
                  delay={0.4}
                  className="inline-block"
                />{" "}
                {/* Below about 360px the line is too wide for the column. The
                    king stays with "mate", so it breaks as "Check / [king] mate"
                    rather than leaving "mate" on its own. */}
                <span className="whitespace-nowrap">
                  <RevealPiece delay={0.6} className="mx-[0.1em]">
                    <KingMark className="inline-block h-[0.95em] w-auto align-[-0.06em]" />
                  </RevealPiece>{" "}
                  <RevealLetters
                    text={statement.finale[1]}
                    from="right"
                    delay={0.45}
                    className="inline-block"
                  />
                </span>
              </span>
            </span>
          </RevealBlock>
        </div>

        {/* One size down below 360px, where the one-line link is wider than
            the column and its closing bracket would be clipped. */}
        <RevealBlock className="mt-10 lg:mt-14 text-center">
          <Link
            href="/about-me"
            {...linkHover}
            className="whitespace-nowrap text-2xl max-[360px]:text-xl md:text-3xl font-medium tracking-wide hover:text-accent active:text-accent transition-colors"
          >
            <RevealWords text={`[→ Know more about me]`} delay={0.8} />
          </Link>
        </RevealBlock>
      </div>
    </section>
  );
}
