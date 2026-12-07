@AGENTS.md

## Design rule: nothing that looks AI-generated

Never add stock "AI landing page" ornaments: pill or chip badges with a glowing
or pulsing status dot ("● Available for new projects"), gradient-glow pills,
sparkle icons and similar template decoration. Say things in this site's own
visual language instead: plain text, bracket labels like `[PLAY]` and
`[→ Know more about me]`, small uppercase muted labels, editorial type. When in
doubt, leave the ornament out. Reviewers and the quality pass must flag it.

## Team workflow for code changes

For any feature or fix that touches code, work as an architect leading a small
team, run with the Workflow tool. The models are set explicitly by the owner of
this repo:

| Role | Count | Model | Job |
|---|---|---|---|
| Architect (lead) | 1 | Opus | The main session. Reads the task and the codebase, defines the shared interfaces and contracts (props, API schemas, DB queries), and assigns exact file ownership to each writer. |
| Writer | 2 | Sonnet | Implement the code strictly within the files assigned to them, following the architect's contracts. The two writers never edit the same file. |
| Reviewer | 1–2 | Opus (or 1 Opus + 1 Sonnet) | Read-only audit of the combined diff against the architect's contracts. Looks for cross-file integration bugs, edge cases, and security and logic flaws. Reports findings, never edits. |
| Fixer | 1 | Opus | Checks every reviewer finding against the code, applies the real fixes, rejects false positives with a reason, then runs lint and build. |
| Quality & Verifier | 1 | Sonnet, with a browser or test runner | Checks conventions, accessibility and dead code, and runs runtime and browser edge-case checks. Small edits only. Runs a final lint and build only if it made edits. Gives a verdict. |

Use one Opus reviewer for small changes. Add the second reviewer (Opus or
Sonnet) when a change is large or touches APIs, data or security.

How a run goes:

1. The architect writes the contracts before any writer starts: shared
   constants and helpers in `src/lib/`, config fields in `src/lib/data.js`, API
   request and response shapes. It installs any new package and gives each
   writer an exact list of files they own.
2. The two writers work in parallel, each only in their own files.
3. Once both writers are done, the reviewers audit the combined diff, so they
   can catch bugs where the two halves meet.
4. The fixer starts once the reviews are in, because it fixes across files.
5. The quality and verifier pass runs last, including browser checks on desktop
   and phone widths.
6. The architect confirms the result in Chrome before reporting back.

Writers and reviewers lint only their own files and never run `npm run build`
while others are editing. Only the fixer builds, plus the quality and verifier
agent when it has made edits.
