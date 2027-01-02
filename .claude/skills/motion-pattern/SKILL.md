---
name: motion-pattern
description: Add, change or review any animation, transition, gesture or feedback toast in Draft Assistant. Reuses alan's ten motion patterns (theme wipe, odometer, final read, drag lift, fan-out, toast stack, swipe actions, checkmark draw, carousel depth, delete collapse), their guardrails and the evidence checklist. Use before writing motion code or when asked to /motion-pattern.
argument-hint: <what should move, and where>
---

# Motion pattern

alan's motion brief of Dec 18, 2026 turned ten transitions from a private creator clip into reusable patterns. This skill is the route for any new motion so it reuses them instead of inventing a new one. It is a procedure; the rules live in the repo docs, which win over this file.

## 1. Read first (in this order)

1. `DESIGN.md`, "Motion and interaction standard", the Draft Assistant block, and **"Motion patterns"** (the table of ten, what each does, guardrails, evidence checklist). Then **"Motion refinement"** (Jan 2, 2027): the timing tiers, items 11 to 15 (lock-in handoff, re-rank glide, recorded game frame, changed Comp Check values, honest loading), the hover rule and the seven-technique map.
2. `docs/claude/design-knowledge.md`, "Motion patterns reference" (per-pattern decisions, what was and was not verified) and "Rejected".
3. `docs/claude/ui.md` for the page you are touching.

The reference clip is private: `transitions.mp4` with `Frames.jpg` and `Start-here.md` in alan's project files. Never commit, publish or link it, its frames or the private Library link. If you need to see it again and cannot play video, sample stills with ffmpeg into a scratch folder outside the repo and say that you went by stills.

## 2. Pick a pattern, or say why none fits

| Need | Pattern | Reuse |
| --- | --- | --- |
| a rare, whole-page state change from one control | 1 wipe | `lib/theme-wipe.ts` (theme only today) |
| a small count the user watches change | 2 odometer | `<Odometer value={n} />` |
| a completed state worth marking | 3 final read | a rule drawn under real words (`.cc-headline.final`); text is never scrambled or masked |
| moving an item where a safe move action already exists | 4 drag lift | `useEnemyDrag` in `components/useSlotGestures.ts` as the model |
| a compact lineup to read on demand | 5 fan-out | `<FanStack />` |
| page-level feedback with undo or an error that must stay | 6 toast stack | `<Toasts />` + `lib/toast-stack.ts` |
| existing row actions on a phone | 7 swipe actions | `useSwipeTray` + a tray of existing buttons |
| a confirmed success | 8 check draw | `<CheckDraw />` beside the result label |
| manual navigation among a few siblings | 9 depth | `SeriesDepth` in `ProDraftsView.tsx`, `lib/series-depth.ts` |
| removing an entry from a list that closes up | 10 collapse | `snapshot` / `collapse` in `lib/collapse.ts` |
| carrying a chosen thing to where it now lives | 11 handoff | `portraitOf` + `flyPick` in `lib/pick-flight.ts` |
| a list re-ranked by one outside cause | 12 re-rank glide | `<ListGlide box scope cause order />`, rows with `data-glide-key` |
| a selection frame among sibling cards | 13 frame | add the strip to `STRIP` / `ITEM` in `components/SlideSelection.tsx` |
| a view waiting for data | 15 honest loading | `<p className="load-line" role="status" aria-busy="true">` naming what loads |

If nothing fits, or a fit would be decorative or destructive (a drag with no safe move behind it, a swipe that removes, motion on tables, scores or rankings), do not add it: write down why, as `design-knowledge.md` does for each decision.

## 3. Build it within the guardrails

- State, URL, focus and `aria-*` change in the same frame as the input; motion only decorates. Never touch scoring, rankings, labels, filters or data for motion.
- Success marks only after a real success; failures say so and stay.
- Latest input wins: retarget from what is on screen (`getComputedStyle`, `getBoundingClientRect`), never restart or queue.
- No autoplay; no gesture removes, clears or reorders anything without a tap on a named button.
- Phones: vertical scroll, Back, pinch zoom, the Home Screen gesture and 16px inputs untouched; 44px targets; no dashed outlines.
- Reduced motion: the final state directly.
- Tokens only (`--dur-*`, `--ease-*` in `app/globals.css`); transform and opacity; no new dependency; no literal durations (`tests/interaction.test.ts` checks).

## 4. Prove it

- Unit tests next to `tests/motion-patterns.test.ts` for the pure rules and the source guarantees.
- A rendered block in `scripts/smoke-motion-patterns.mjs` (run by `scripts/smoke-pages.mjs`): state after each step, the motion's presence, reduced motion, and the failure path.
- The evidence checklist in `DESIGN.md`: both themes; 320, 390 and desktop; keyboard; touch (CDP `Input.dispatchTouchEvent` in Playwright, or a real phone); reduced motion; rapid repeats and reversals; failed actions; console clean.
- Report which results are Chromium, WebKit emulation or a real iPhone. Never claim a Safari or iPhone pass without one.
- Update `DESIGN.md` "Motion patterns" and `design-knowledge.md` in the same PR when a pattern gains a new place or a rule changes.
