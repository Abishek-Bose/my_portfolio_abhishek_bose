// Named imports keep the bundle to just these logos, not the whole icon set.
import {
  SiReact,
  SiNextdotjs,
  SiJavascript,
  SiTypescript,
  SiTailwindcss,
  SiHtml5,
  SiNodedotjs,
  SiExpress,
  SiPayloadcms,
  SiFastapi,
  SiDjango,
  SiGraphql,
  SiPostgresql,
  SiMongodb,
  SiRedis,
  SiPrisma,
  SiGit,
  SiGithubactions,
  SiDocker,
  SiTerraform,
  SiVercel,
} from "react-icons/si";
import { TbApi, TbBrandMysql, TbInfinity } from "react-icons/tb";

// Three logos are known by more than one colour, which a single-colour icon
// cannot show, so they are drawn here.
function PythonLogo(props) {
  return (
    <svg viewBox="0 0 24 24" {...props}>
      <path fill="#4b8bbe" d="M14.25.18l.9.2.73.26.59.3.45.32.34.34.25.34.16.33.1.3.04.26.02.2-.01.13V8.5l-.05.63-.13.55-.21.46-.26.38-.3.31-.33.25-.35.19-.35.14-.33.1-.3.07-.26.04-.21.02H8.77l-.69.05-.59.14-.5.22-.41.27-.33.32-.27.35-.2.36-.15.37-.1.35-.07.32-.04.27-.02.21v3.06H3.17l-.21-.03-.28-.07-.32-.12-.35-.18-.36-.26-.36-.36-.35-.46-.32-.59-.28-.73-.21-.88-.14-1.05-.05-1.23.06-1.22.16-1.04.24-.87.32-.71.36-.57.4-.44.42-.33.42-.24.4-.16.36-.1.32-.05.24-.01h.16l.06.01h8.16v-.83H6.18l-.01-2.75-.02-.37.05-.34.11-.31.17-.28.25-.26.31-.23.38-.2.44-.18.51-.15.58-.12.64-.1.71-.06.77-.04.84-.02 1.27.05zm-6.3 1.98l-.23.33-.08.41.08.41.23.34.33.22.41.09.41-.09.33-.22.23-.34.08-.41-.08-.41-.23-.33-.33-.22-.41-.09-.41.09z" />
      <path fill="#ffd43b" d="M21.04 6.11l.28.06.32.12.35.18.36.27.36.35.35.47.32.59.28.73.21.88.14 1.04.05 1.23-.06 1.23-.16 1.04-.24.86-.32.71-.36.57-.4.45-.42.33-.42.24-.4.16-.36.09-.32.05-.24.02-.16-.01h-8.22v.82h5.84l.01 2.76.02.36-.05.34-.11.31-.17.29-.25.25-.31.24-.38.2-.44.17-.51.15-.58.13-.64.09-.71.07-.77.04-.84.01-1.27-.04-1.07-.14-.9-.2-.73-.25-.59-.3-.45-.33-.34-.34-.25-.34-.16-.33-.1-.3-.04-.25-.02-.2.01-.13v-5.34l.05-.64.13-.54.21-.46.26-.38.3-.32.33-.24.35-.2.35-.14.33-.1.3-.06.26-.04.21-.02.13-.01h5.84l.69-.05.59-.14.5-.21.41-.28.33-.32.27-.35.2-.36.15-.36.1-.35.07-.32.04-.28.02-.21V6.07h2.09l.14.01zm-6.47 14.25l-.23.33-.08.41.08.41.23.33.33.23.41.08.41-.08.33-.23.23-.33.08-.41-.08-.41-.23-.33-.33-.23-.41-.08-.41.08z" />
    </svg>
  );
}

function AwsLogo(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path
        stroke="#e7e9ec"
        d="M3 11v-4.5a1.5 1.5 0 0 1 3 0v4.5M3 9h3M9 5l1.2 6l1.8 -4l1.8 4l1.2 -6M18 10.25c0 .414 .336 .75 .75 .75h1.25a1 1 0 0 0 1 -1v-1a1 1 0 0 0 -1 -1h-1a1 1 0 0 1 -1 -1v-1a1 1 0 0 1 1 -1h1.25a.75 .75 0 0 1 .75 .75"
      />
      <path
        stroke="#ff9900"
        d="M17 18.5a15.198 15.198 0 0 1 -7.37 1.44a14.62 14.62 0 0 1 -6.63 -2.94M19.5 21c.907 -1.411 1.451 -3.323 1.5 -5c-1.197 -.773 -2.577 -.935 -4 -1"
      />
    </svg>
  );
}

function FigmaLogo(props) {
  return (
    <svg viewBox="0 0 24 24" {...props}>
      <path fill="#f24e1e" d="M12 0H8a4 4 0 0 0 0 8h4z" />
      <path fill="#ff7262" d="M12 0h4a4 4 0 0 1 0 8h-4z" />
      <path fill="#a259ff" d="M12 8H8a4 4 0 0 0 0 8h4z" />
      <circle fill="#1abcfe" cx="16" cy="12" r="4" />
      <path fill="#0acf83" d="M12 16H8a4 4 0 1 0 4 4z" />
    </svg>
  );
}

// Each logo with its brand's colour, a little lighter where the official shade is
// too dark for this page. Brands whose logo is black are white here,
// as they are on their own dark pages. REST APIs and CI/CD are ideas rather than
// brands, so they take the site's greens.
const WHITE = "#e7e9ec";
const ICONS = {
  React: [SiReact, "#61dafb"],
  "Next.js": [SiNextdotjs, WHITE],
  JavaScript: [SiJavascript, "#f7df1e"],
  TypeScript: [SiTypescript, "#3178c6"],
  "Tailwind CSS": [SiTailwindcss, "#38bdf8"],
  "HTML/CSS": [SiHtml5, "#e34f26"],
  "Node.js": [SiNodedotjs, "#5fa04e"],
  Express: [SiExpress, WHITE],
  "Payload CMS": [SiPayloadcms, WHITE],
  Python: [PythonLogo],
  FastAPI: [SiFastapi, "#05998b"],
  Django: [SiDjango, "#44b78b"],
  "REST APIs": [TbApi, "var(--brand)"],
  GraphQL: [SiGraphql, "#e535ab"],
  PostgreSQL: [SiPostgresql, "#5b8def"],
  MySQL: [TbBrandMysql, "#5d9bc9"],
  MongoDB: [SiMongodb, "#47a248"],
  Redis: [SiRedis, "#ff4438"],
  Prisma: [SiPrisma, "#7f8cf5"],
  Git: [SiGit, "#f05032"],
  "GitHub Actions": [SiGithubactions, "#2088ff"],
  Docker: [SiDocker, "#2496ed"],
  Terraform: [SiTerraform, "#9a6be0"],
  AWS: [AwsLogo],
  Vercel: [SiVercel, WHITE],
  "CI/CD": [TbInfinity, "var(--brand-2)"],
  Figma: [FigmaLogo],
};

// Decorative: the skill name sits next to it, so screen readers skip the logo.
// Size comes from the className only (react-icons defaults to 1em otherwise).
export default function SkillIcon({ name, className = "size-[1em]" }) {
  const [Icon, color] = ICONS[name] ?? [];
  if (!Icon) return null;
  return <Icon className={className} style={{ color }} aria-hidden="true" focusable="false" />;
}
