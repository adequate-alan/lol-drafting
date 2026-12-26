---
paths:
  - "app/**"
  - "components/**"
---

# UI work

Before changing a page or component, read `DESIGN.md` (tokens, motion standard, checklist exceptions, design workflow) and `docs/claude/ui.md` (page-by-page decisions); for interaction, motion or feedback changes also `docs/claude/design-knowledge.md`. Any animation, transition, gesture or toast starts from `DESIGN.md` "Motion patterns" (ten reusable patterns, guardrails, evidence checklist) and the `/motion-pattern` skill. Plan and review with the `/ui-quality` skill, using the sections the change touches; its "Done means" list is the acceptance bar. Before a UI PR, go through `/ui-checklist`. `/ui-lint` and `/browser-check` are manual skills that only alan can start as commands: when a review needs one, follow its checklist directly from `.claude/skills/ui-lint/SKILL.md` (changed files) or `.claude/skills/browser-check/SKILL.md` (a changed flow on a local build), and report what was and was not verified. Neither replaces the regression tests, the before/after screenshots attached to the PR, or a real-device check: never claim a Safari or iPhone pass without one. The 2026-10-11 design is the baseline: no broad redesigns, no changes for visual novelty, data and features stay.
