# Design knowledge

What alan's cross-site design work (Dec 2026) adds to this repo's own documents. Read it before proposing or reviewing an interaction, motion or feedback change. It holds only what `DESIGN.md` (tokens, motion standard, workflow) and `docs/claude/ui.md` (page decisions) do not already say; where they differ, those two win.

Status words: **Standard** = written into `DESIGN.md` or merged code. **Pending** = agreed in principle, not built or not documented there yet. **Rejected** = turned down; don't propose again without a new reason. A recommendation is not a standard until it is in `DESIGN.md`.

## How alan wants design work done

- Audit first and report findings; build only the items alan picks. A picked item is a small PR of its own and merges when the checks pass (alan, 2026-12-08).
- "The existing design system should be the starting point, not the ceiling." Preserve layout, theme, brand, imagery (champion images, player portraits, team logos) and every analytical feature. Design work never touches synergies, composition classes, counter logic, scoring, pro data or recommendation logic.
- Interactions should feel precise, responsive and intentional: tactile feedback, meaningful confirmation, smooth state changes and useful explanations where they genuinely help. "Motion restraint should not eliminate useful feedback."
- The site is used during live drafts: speed and clarity come before everything else. Real responsiveness before perceived responsiveness; an animation never covers a slow interaction.
- Guidelines can be challenged with evidence, as a recommendation. Explore a technique fully, adopt only what fits.
- Triage before changing a screen: heavily off, lightly off, or already good? A good screen gets two or three small, exact refinements at most and is never changed just to be different (guidance, not a hard limit).
- An external tool's house rules never override this site's identity or an approved decision: record the conflict instead of applying it. No new design tools, skills or dependencies unless the current workflow cannot solve a problem (alan, 2026-12-08).
- Apply all of this unprompted when building features, refining screens or auditing; alan should not have to repeat it. Normal development, not another redesign (alan, 2026-12-08).
- Shared principles, not a shared look: never move this site toward the style of alan's other sites, and borrow principles, not appearance, from product references.

## Feedback patterns

- **Standard.** Committing actions confirm in place; frequent actions stay instant; removal never animates (`DESIGN.md`).
- **Standard (2026-12-08).** Semantic colour for outcomes: `--success` for success, `--danger` for failure, never confused with the gold accent or enemy oxblood. Temporary labels ("Copied") change at once, may use a short fade, hold about 1.5s and change back.
- **Standard.** A disabled control says why, and the reason is reachable by tap and keyboard (`aria-disabled` plus a tip, not `disabled`). Undo after the fact is preferred to a confirmation dialog.
- **Standard.** A failed action leaves a message that stays and is announced; a shake (±4px, 2 cycles, 240ms, once, never while typing) is extra, never the only signal.
- **Standard (2026-12-08, `DESIGN.md`).** Buttons keep their dimensions through every label and state; hit areas don't move on hover or press; states read apart without relying on colour; loading reserves its space.
- **Standard.** An action whose outcome is otherwise invisible confirms on the button itself: busy at once (`aria-busy`), then success or "already up to date" for about 1.5s, or an error with a reason that stays and is announced.
- **Standard.** Charts: one accent marks what matters most; semantic colours and several meaningful series are allowed; a change says what it compares to.
- **Pending.** A tooltip's hover delay should start on the first pointer movement over the trigger, so content that re-renders under a still pointer opens nothing. Keyboard focus and touch unchanged.
- **Experiment only.** Starting fade-ins at opacity 0.001 instead of 0 (`lib/icon-fade.ts`): not adopted until browser testing shows a benefit.
- An effect must be perceptible at normal speed, not merely present (the first 140ms lock pulse was invisible). Instant feedback does not mean no motion (tabs that "just pop" were a gap).

## Open items (verified on a local build, 2026-12-08)

| Item | Status |
| --- | --- |
| Picker Enter with the exact name already locked ("Vi" + Enter locked Viktor or Anivia) | Shipped 2026-12-08 (`docs/claude/ui.md`, "Locked name in a picker") |
| Lock confirmation under reduced motion: fade only instead of nothing | Shipped 2026-12-08 |
| Draft Room "Copy link" with a Copied state | Shipped 2026-12-08 (`components/CopyLink.tsx`) |
| Clear draft and other disabled buttons explain why on tap and focus | Shipped 2026-12-08 (`components/whyOff.ts`) |
| Champion drawer tab in the URL | Shipped 2026-12-08 (`lib/drawer-url.ts`) |
| Champion icon alpha ring; dark popover one surface step lighter | Shipped 2026-12-08 (`--champ-ring`, `--surface-pop`) |
| Theme icon crossfade | Shipped 2026-12-08 (opacity and a slight scale; no blur) |
| Swipe to close sheets | Pending, optional; conflicts with inner scrolling on iOS |
| Keyboard focus rings appear at once (they faded in over 100ms wherever `box-shadow` was also transitioned) | Shipped 2026-12-08 (`--t-ring`, `tests/interaction.test.ts`) |
| Draft Room header shifts when a label changes (Clear draft, Copy link) | Shipped 2026-12-08 (`.btn.hold-w`; "Undo clear", "Copy failed"). Still open: on a phone the header wraps to two rows once the counter and comp status are long, so Undo sits in a different place from Clear draft |
| Tooltip or hover card opening when the candidate list re-ranks under a still pointer | Reproduced 2026-12-08 (38 of 168 still-pointer samples opened a tip on the row that arrived) and fixed (`lib/hover-intent.ts`) |
| Table states and chart accents against the two standards above | Not yet audited |

Update this table in the PR that ships or drops an item.

## Checks before a UI PR

Beyond `DESIGN.md` step 6. Rendered in Playwright, not judged from source: no two sticky elements collide and no text is painted under another element; button labels and nav links never wrap from 320 to 1920 wide; boxed text keeps its padding; inputs keep border width and height across idle, hover, focus, error and disabled; buttons keep their box across loading, success and error; a re-render under a still pointer opens no tooltip. From source: no `transition: all`, no transitions on layout properties (the sidebar marker and disclosure height are the two approved exceptions), focus rings appear instantly. On 2026-12-08 nine pages at 320, 375 and 1440 wide had no sideways scroll, wrapped labels or sticky collisions; the two findings are in the table above.

## Rejected

Hold or slide to confirm, speed-dial menus, bouncy switches, favourite pop, button-to-drawer morph, glass, glows, gradients, stagger on tables or lists, squash and stretch, anticipation, arcs, rubber-banding, delayed exits, scroll-triggered reveals, parallax, marquees, custom cursors, decorative loaders, scroll hijacking, sound, a global reduced-motion kill (this site keeps fades), list virtualization (browser find must work), a transition on every element.

## Lessons

- A global transition rule froze the theme switch for 3.3s on Pro Drafts. Profile with real data and at 4× CPU.
- Test a popover's origin on every placement; menus once opened toward their trigger.
- Check contrast on small labels in both themes (a light "Pro priority" label was 3.82:1).
- `interpolate-size` animates only in Chromium; use `grid-template-rows`.
- Check the Pages run before saying a change is live.
- Don't shrink or quiet something alan likes to make room; ask first. Restraint is not removing character.

## Sources and limits

- The rules came from alan's transcriptions of five short UI/UX videos; the videos themselves were never reviewed. Tip 10 of the first video is unknown until the source is recovered.
- Design tools reviewed on 2026-12-08 and not installed: Hallmark, Unslop, Astryx, 21st.dev, Hairline. Techniques taken from them are the standards and checks above; their house rules (no tracked caps, no middle dots, sentence-case labels, weights 400 to 500 only, tint-only press, illustrated empty states) conflict with this site and do not apply.
- Impeccable (`CLAUDE.md`, "Design review with Impeccable") classes this site as a task tool: precision and restraint, motion for feedback and state only, and the project's `DESIGN.md` wins. Its defaults that differ (list stagger, blur and clip-path motion, 150–250ms routine timings, skeleton loaders, no one-sided bars) do not apply here. Read at v4.13.1 on 2026-12-08.
