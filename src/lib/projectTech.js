import { experience } from "@/lib/data";

// The tech a portfolio card lists, taken from the About Me project with the
// same name, so each project's stack is written once (in experience).
const techByName = new Map(
  experience.flatMap((job) => job.projects ?? []).map((p) => [p.name, p.tech ?? []])
);

// Returns [] when no About Me project has this exact name; the card then shows
// no tech line rather than a wrong one.
export function projectTech(title) {
  return techByName.get(title) ?? [];
}
