"use client";

import { motion } from "framer-motion";
import { siteConfig, experience } from "@/lib/data";
import Footer from "@/components/Footer";
import { RevealBlock, RevealLetters, RevealWords } from "@/components/RevealText";
import SkillIcon from "@/components/SkillIcon";
import { revealViewport } from "@/lib/reveal";
import { useCursorHover } from "@/lib/CursorContext";

const skills = [
  { category: "Frontend", items: ["React", "Next.js", "JavaScript", "TypeScript", "Tailwind CSS", "HTML/CSS"] },
  { category: "Backend", items: ["Node.js", "Express", "Payload CMS", "Python", "FastAPI", "Django", "REST APIs", "GraphQL"] },
  { category: "Database", items: ["PostgreSQL", "MySQL", "MongoDB", "Redis", "Prisma"] },
  { category: "Tools", items: ["Git", "GitHub Actions", "Docker", "Terraform", "AWS", "Vercel", "CI/CD", "Figma"] },
];

// The period and the role header share one reveal so the date never shows next to an empty column.
const roleReveal = {
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: revealViewport(0.2),
  transition: { duration: 0.5 },
};

// Non-breaking spaces keep each item whole ("Tailwind CSS 4", "AWS S3") and keep the slash
// at the end of a line, so a long list only wraps between items.
function techLine(tech) {
  return tech.map((item) => item.replaceAll(" ", "\u00a0")).join("\u00a0/ ");
}

export default function AboutMe() {
  const linkHover = useCursorHover("link");
  return (
    <main className="pt-24">
      {/* Hero */}
      <section className="px-6 md:px-12 py-16 md:py-24">
        <div className="max-w-5xl mx-auto">
          <RevealBlock>
            <p className="text-accent-muted text-lg mb-4">
              <RevealWords text="About Me" />
            </p>
            {/* Separate boxes with real spaces between them: an inline-block
                that wraps inside itself takes the whole line, so one box for
                "Know more about" would leave "me" alone on a third line on
                phones. Split like this, phones get "Know more / about me". */}
            <h1 className="text-5xl md:text-7xl font-bold mb-8 text-white">
              <RevealLetters
                text="Know more"
                from="left"
                delay={0.1}
                className="inline-block"
              />{" "}
              <RevealLetters
                text="about"
                from="left"
                delay={0.2}
                className="inline-block"
              />{" "}
              <RevealLetters
                text="me"
                from="right"
                delay={0.3}
                className="inline-block text-accent"
              />
            </h1>
            <p className="text-foreground text-lg md:text-xl max-w-3xl leading-relaxed">
              <RevealWords
                text={`I'm ${siteConfig.name}, a ${siteConfig.title} who loves turning complex problems into simple, beautiful, and intuitive solutions. I specialize in building full-stack web applications that make a real impact.`}
                delay={0.4}
              />
            </p>
          </RevealBlock>
        </div>
      </section>

      {/* Skills */}
      <section className="px-6 md:px-12 py-16 md:py-24 bg-dark-secondary">
        <div className="max-w-5xl mx-auto">
          <RevealBlock>
            <h2 className="text-3xl md:text-5xl font-bold mb-12 text-white">
              <RevealLetters text="Skills & Technologies" from="left" />
            </h2>
          </RevealBlock>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {skills.map((skillGroup, index) => (
              <motion.div
                key={skillGroup.category}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={revealViewport(0.2)}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="space-y-4"
              >
                <h3 className="text-lg font-semibold text-white">
                  {skillGroup.category}
                </h3>
                <ul className="space-y-3">
                  {skillGroup.items.map((skill) => (
                    <li
                      key={skill}
                      className="text-accent-muted text-base flex items-center gap-3"
                    >
                      {/* The logo is in its brand's colour; the name stays quiet beside it. */}
                      <SkillIcon name={skill} className="size-6 shrink-0" />
                      {skill}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Experience */}
      <section className="px-6 md:px-12 py-16 md:py-24">
        <div className="max-w-5xl mx-auto">
          <RevealBlock>
            <h2 className="text-3xl md:text-5xl font-bold mb-12 text-white">
              <RevealLetters text="Experience" from="left" />
            </h2>
          </RevealBlock>

          <div className="space-y-0">
            {experience.map((exp) => (
              <div
                key={exp.role + exp.company}
                className="border-t border-border py-8 md:py-10 flex flex-col md:flex-row gap-4 md:gap-12"
              >
                {/* self-start: a stretched flex item would be as tall as the whole role and wait for 20% of it to show. */}
                <motion.span
                  {...roleReveal}
                  className="text-accent-muted text-sm font-mono md:w-40 shrink-0 self-start"
                >
                  {exp.period}
                </motion.span>
                <div className="min-w-0 flex-1">
                  {/* The header gets its own reveal. A reveal on the whole role would wait for part of a very tall block to be visible. */}
                  <motion.div {...roleReveal}>
                    <h3 className="text-xl font-semibold text-white">{exp.role}</h3>
                    {exp.companyUrl ? (
                      <a
                        href={exp.companyUrl}
                        {...linkHover}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent text-sm mt-1 inline-block hover:underline"
                      >
                        {exp.company}
                      </a>
                    ) : (
                      <p className="text-accent-muted text-sm mt-1">{exp.company}</p>
                    )}
                    <p className="text-accent-muted text-sm mt-3 leading-relaxed">
                      {exp.description}
                    </p>
                  </motion.div>

                  {/* Plain list with thin rules. Each row reveals on its own, so no stretch of the page stays blank.
                      Two columns only from lg: at md the period column leaves each column about 210px wide. */}
                  <ul className="mt-8 grid grid-cols-1 lg:grid-cols-2 lg:gap-x-10">
                    {exp.projects.map((project) => (
                      <motion.li
                        key={project.name}
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={revealViewport(0.2)}
                        transition={{ duration: 0.4 }}
                        className="border-t border-border py-5 min-w-0"
                      >
                        <div className="flex items-baseline justify-between gap-4">
                          <h4 className="font-medium text-white">{project.name}</h4>
                          {project.url && (
                            <a
                              href={project.url}
                              {...linkHover}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Visit ${project.name} (opens in a new tab)`}
                              className="text-accent-muted text-sm shrink-0 transition-colors hover:text-accent"
                            >
                              [Visit &#8599;]
                            </a>
                          )}
                        </div>
                        <p className="text-accent-muted text-sm leading-relaxed mt-2">
                          {project.detail}
                        </p>
                        <p className="font-mono uppercase text-xs tracking-wider text-accent-muted mt-3 leading-relaxed">
                          {techLine(project.tech)}
                        </p>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
            <div className="border-t border-border" />
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
