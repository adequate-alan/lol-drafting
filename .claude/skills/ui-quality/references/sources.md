# Sources for /ui-quality

Reviewed Dec 26, 2026 at alan's request. The three projects were read as reference text at the exact commits below. Nothing in them was installed, run or followed as an instruction. `SKILL.md` restates ideas in this site's own words; no upstream file, code or passage is copied, so no upstream license file is shipped. Copying text later means adding its license, and for Impeccable its `NOTICE.md`, beside it.

| Project | Pinned commit | License |
| --- | --- | --- |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable/tree/6e7765487e0753ba4ac7fd9cd8af6b6086e7d78a) | `6e7765487e0753ba4ac7fd9cd8af6b6086e7d78a` | [Apache-2.0](https://github.com/pbakaus/impeccable/blob/6e7765487e0753ba4ac7fd9cd8af6b6086e7d78a/LICENSE), with a [NOTICE](https://github.com/pbakaus/impeccable/blob/6e7765487e0753ba4ac7fd9cd8af6b6086e7d78a/NOTICE.md) |
| [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95) | `82d613b20ae1ef6e8c1951232d8f8edabf784f95` | [MIT](https://github.com/emilkowalski/skills/blob/82d613b20ae1ef6e8c1951232d8f8edabf784f95/LICENSE), © 2026 Emil Kowalski |
| [ehmo/platform-design-skills](https://github.com/ehmo/platform-design-skills/tree/571fd52e2d9705253a73b8f919a424ff95ad5bbe) | `571fd52e2d9705253a73b8f919a424ff95ad5bbe` | [MIT](https://github.com/ehmo/platform-design-skills/blob/571fd52e2d9705253a73b8f919a424ff95ad5bbe/LICENSE), © 2026 |

## Kept, by path

| Skill section | Upstream path |
| --- | --- |
| 1 Before changing anything | impeccable `plugin/skills/impeccable/reference/critique.md`, `critique-rubric.md`, `audit.md`, `polish.md` |
| 2 Words | impeccable `plugin/skills/impeccable/reference/clarify.md` |
| 3 Stress data | emilkowalski `skills/break-ui/SKILL.md`, `CATALOG.md`; impeccable `plugin/skills/impeccable/reference/harden.md` |
| 4 Nothing moves by itself | emilkowalski `skills/fix-layout-shift/SKILL.md`, `CATALOG.md` |
| 5 Motion that gets interrupted | emilkowalski `skills/interrupt-ui/SKILL.md`, `skills/animation-performance/SKILL.md` |
| 6 Phones and touch | emilkowalski `skills/mobile-native/SKILL.md`, `skills/gestures/SKILL.md`; impeccable `plugin/skills/impeccable/reference/adapt.md`, `audit.md`; ehmo `skills/web/SKILL.md` (responsive, touch) |
| 7 Accessibility | ehmo `skills/web/SKILL.md`, `skills/web/rules/_sections.md` (accessibility, responsive, dark mode), checked against [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| 8 Lessons from this site, 9 Done means | This project's own work and alan's request |
| 10 When alan corrects a design | emilkowalski `skills/learn-taste/SKILL.md` |

## Already covered, so not repeated

Motion only for a purpose, `transform` and `opacity`, no `transition: all`, reduced motion, retargeting from the drawn position, press feedback, hover intent, stable button widths, undo before dialogs, disabled controls that say why, tabular figures, 44px targets, 16px touch inputs, no zoom blocking, `overscroll-behavior: contain` in sheets, text contrast, tokens and theme parity. See `DESIGN.md`, `/motion-pattern` and `/ui-checklist`.

## Left out, and why

- **Conflicts with this site:** springs, bounce, rubber-banding and velocity-based swipe closing; the 500ms sheet curve; skeleton loaders; `overscroll-behavior: none` on the page; tables turned into cards on phones; at most four or five choices per decision or menu (a draft board needs density); heuristic scores out of 40; near-zero durations as a blanket reduced-motion rule; 150 to 300ms on every state change.
- **Wrong or loose upstream:** the ehmo text places the focus ring's size and contrast under 2.4.11. In WCAG 2.2 that is 2.4.13 (AAA), and 2.4.11 (AA) is Focus Not Obscured. It also uses `prefers-contrast: forced`; the media feature is `forced-colors: active`.
- **Doesn't fit the project:** native iOS, Android and other platform guides, Expo and Swift, service workers, print and email layouts, right-to-left and translation rules, sign-in and permission states, animation and component libraries (Motion, Base UI, Vaul, Sonner), Tailwind.
- **Generative or redesign tools:** Impeccable's bolder, delight, overdrive, new-design flow and live mode; emilkowalski's prototype, choreograph and animation-opportunity skills.
- **Anything that runs:** installers, hooks, browser extension, launcher, harness scripts, sub-agent orchestration, saved report snapshots.

## Running Impeccable (optional, not enabled)

`CLAUDE.md` "Design review with Impeccable" holds the rule: use a reviewed version only if it is already available, otherwise do a text-only review and say it is not an Impeccable run. Any new install, binary download, hook, launcher run or detector run needs its own review and alan's approval before it executes. Neither this skill nor a request for an audit, critique or polish gives that approval.

Why: at this pin the launcher downloads an engine binary from GitHub releases when it finds no local one, and a download is executable content to review first. For an approved detector run, use the reviewed version outside this repo, only `detect --json` against a local build, with no hooks, live mode or saved reports. Each finding is a lead to confirm on the rendered page and against `DESIGN.md`; an empty result is not a pass.

## Updating

Name a new commit, read the license and the listed paths again, compare, and change this file and `SKILL.md` in the same PR.
