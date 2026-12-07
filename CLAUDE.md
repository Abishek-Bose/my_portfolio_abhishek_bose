@AGENTS.md

## Design rule: nothing that looks AI-generated

Never add stock "AI landing page" ornaments: pill or chip badges with a glowing
or pulsing status dot ("● Available for new projects"), gradient-glow pills,
sparkle icons and similar template decoration. Say things in this site's own
visual language instead: plain text, bracket labels like `[PLAY]` and
`[→ Know more about me]`, small uppercase muted labels, editorial type. When in
doubt, leave the ornament out. Reviewers and the quality pass must flag it.

## Team workflow for code changes

For any feature or fix that touches code, work as a senior developer leading a
small team, run with the Workflow tool. The models are set explicitly by the
owner of this repo:

| Role | Count | Model | Job |
|---|---|---|---|
| Writer | 2 | Sonnet | Write the code. Split the work by file so the two writers never edit the same file. |
| Reviewer | 2 | Sonnet | One per writer. Read the writer's diff and look for bugs, regressions and weak spots. Read-only: report findings, never edit. |
| Fixer | 1 | Opus | Check every reviewer finding against the code, fix the real ones, reject the false ones with a reason, then run lint and build. |
| Quality | 1 | Sonnet | Final pass on code quality and the codebase's standards (conventions, comments, accessibility, no dead code). Small edits only. Runs lint and build and gives a verdict. |

How a run goes:

1. Before starting the writers, the lead (main session) reads the relevant
   files and sets up anything both writers depend on: config fields in
   `src/lib/data.js`, shared constants or helpers. This lets the writers work
   in parallel without clashing.
2. Writer → reviewer runs as a pipeline, one chain per writer.
3. The fixer starts once both reviews are in, because it fixes across files.
4. The quality pass runs last.
5. The lead then checks the result in the browser (Chrome), on desktop and phone
   widths, before reporting back.

Writers and reviewers lint only their own files and do not run `npm run build`
while others are editing. Only the fixer and the quality agent build.
