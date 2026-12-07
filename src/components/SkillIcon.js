// Named imports keep the bundle to just these logos, not the whole icon set.
import {
  SiReact,
  SiNextdotjs,
  SiTypescript,
  SiTailwindcss,
  SiHtml5,
  SiNodedotjs,
  SiExpress,
  SiPayloadcms,
  SiPython,
  SiGraphql,
  SiPostgresql,
  SiMongodb,
  SiRedis,
  SiPrisma,
  SiGit,
  SiDocker,
  SiFigma,
} from "react-icons/si";
import { TbApi, TbBrandAws, TbInfinity } from "react-icons/tb";

const ICONS = {
  React: SiReact,
  "Next.js": SiNextdotjs,
  TypeScript: SiTypescript,
  "Tailwind CSS": SiTailwindcss,
  "HTML/CSS": SiHtml5,
  "Node.js": SiNodedotjs,
  Express: SiExpress,
  "Payload CMS": SiPayloadcms,
  Python: SiPython,
  "REST APIs": TbApi,
  GraphQL: SiGraphql,
  PostgreSQL: SiPostgresql,
  MongoDB: SiMongodb,
  Redis: SiRedis,
  Prisma: SiPrisma,
  Git: SiGit,
  Docker: SiDocker,
  AWS: TbBrandAws,
  "CI/CD": TbInfinity,
  Figma: SiFigma,
};

// Decorative: the skill name sits next to it, so screen readers skip the logo.
// Size comes from the className only (react-icons defaults to 1em otherwise).
export default function SkillIcon({ name, className = "size-[1em]" }) {
  const Icon = ICONS[name];
  if (!Icon) return null;
  return <Icon className={className} aria-hidden="true" focusable="false" />;
}
