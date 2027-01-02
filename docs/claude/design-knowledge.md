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

- **Standard.** Committing actions confirm in place; frequent actions stay instant; removal never animates (`DESIGN.md`), except a list that closes up (the bans row, motion pattern 10, Dec 18, 2026).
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
| Swipe to close sheets | Pending, optional; conflicts with inner scrolling on iOS (the Dec 18 swipe tray is a different gesture, on locked tiles only) |
| Keyboard focus rings appear at once (they faded in over 100ms wherever `box-shadow` was also transitioned) | Shipped 2026-12-08 (`--t-ring`, `tests/interaction.test.ts`) |
| Draft Room header shifts when a label changes (Clear draft, Copy link) | Shipped 2026-12-08 (`.btn.hold-w`; "Undo clear", "Copy failed"). The phone header is two fixed rows with the buttons pinned right (alan approved 2026-12-08) |
| Tooltip or hover card opening when the candidate list re-ranks under a still pointer | Reproduced 2026-12-08 (38 of 168 still-pointer samples opened a tip on the row that arrived) and fixed (`lib/hover-intent.ts`) |
| Table states and chart accents against the two standards above | Not yet audited |

Update this table in the PR that ships or drops an item.

## Motion patterns reference (alan's motion brief, Dec 18, 2026)

**Status: Standard** (`DESIGN.md`, "Motion patterns": where each lives, triggers, reuse, guardrails, evidence checklist).

- **Private reference:** `transitions.mp4` (a 46-second creator clip, ten transitions, 512×910, 30fps), its frame sheet `Frames.jpg` and alan's brief `Start-here.md`. They stay in alan's private project files: never commit, publish or link the footage, frames or the private Library link. alan's brief is his confirmed implementation brief for this project; the same brief covers his other site, which stays visually distinct.
- **What was seen** (Dec 18, 2026): the session could not play video or hear audio. It read the frame sheet (four stills per pattern) and sampled 16 more stills per transition window from the MP4 with ffmpeg (160 in all, from 1.5s to 46s). What follows describes those stills, not playback.
- **Cues** (seconds into the clip; match the movement, tune speed for repeated use): 1 wipe 0:02 (irregular expanding edge with droplets around 3.25s), 2 odometer 0:05, 3 decode 0:08, 4 drag lift 0:13, 5 fan-out 0:18, 6 toast stack 0:22, 7 swipe actions 0:28, 8 checkmark draw 0:32, 9 carousel depth 0:36, 10 delete collapse 0:40.
- **alan's constraints in the brief:** immediate state updates, subtle cancellable presentation, static final states under reduced motion, real-success-only feedback, no autoplay, no accidental destructive swipes, no new dependencies, no zoom on champion entry, no dashed outlines, no interference with iOS Home Screen gestures; preserve data logic, labels, rankings, focus, scroll position and phone behavior.

| # | Decision for this site | Why |
| --- | --- | --- |
| 1 | Wipe from the theme button; crossfade kept as fallback | Brief: replace the single crossfade for manual changes where supported. Amends the shared crossfade rule for this site only. |
| 2 | Odometer replaces the Dec 11 tick on the three board counts | Same counts, clearer direction; tables, scores and win rates never roll. |
| 3 | Decode on Comp Check's plan headline, only on the fifth ally lock. **Removed Jan 2, 2027** (alan: mid-lock it showed an unreadable headline; "replace this entirely with real words throughout, not a shorter scramble"). The headline is real words at once; a rule draws under it (`DESIGN.md` "Stage light") | Text is never scrambled, masked or dimmed on this site, even briefly. |
| 4 | Drag only for enemy slots (mouse, pen) | The enemy role menu already moves a champion between roles safely; my team has no role-move action and rankings must never reorder, so neither drags. Touch keeps the menu. |
| 5 | Fan-out on "Similar comps" lineups | The site had no overlapping portraits; a similar comp was names only. The stack adds its lineup in the row's spare width, reserved, so nothing moves. |
| 6 | Toast stack in the Draft Room for copy, removal, Clear and undo | Extra to the in-place confirmations, which stay; undo toasts live exactly as long as their undo. |
| 7 | Phone swipe tray on locked tiles of a row that fits | Tiles are 56px, so the actions come in as a tray over the row; at 320px a full row scrolls sideways and keeps its scroll, so the swipe does not apply there. |
| 8 | Check draw on "Copied" and the copy toast | Real success only; a refused clipboard shows "Copy failed" and an error toast that stays. |
| 9 | Depth row of the open game's series in Pro Drafts | Manual sibling navigation; the table stays the full list. |
| 10 | Collapse for the bans row | Bans are the Draft Room's one removable list; role slots are fixed and never collapse. Amends "removing never animates" for this case. |

- **Verified** (local static build, Chromium, Dec 18, 2026): `scripts/smoke-motion-patterns.mjs` 13/13 (desktop mouse, 390px touch through CDP touch events, reduced motion); both themes at 320, 390 and 1440. **Not verified:** a real iPhone or Safari, WebKit emulation, VoiceOver. Say so until someone runs them.
- **Open:** swipe at 320px (full rows scroll); touch drag for enemy slots (not built: it would fight the swipe and the row's scroll); swipe to close sheets stays pending.

## Motion refinement reference (alan, Jan 2, 2027)

**Status: Standard** (`DESIGN.md`, "Motion refinement": tiers, items 11 to 15, pointers, the seven-technique map).

- **References and what was seen:** an Instagram reel (67 seconds, seven labelled techniques), Linear's "Behind the latest design refresh", Framer's scroll-trigger lesson and reduced-motion settings, Vercel's design guidelines and Geist loading dots, and later eight studio sites and a second reel for a more expressive direction. The building session's network could reach none of them; alan's reviewer (Dot) watched the first reel and passed on the seven techniques with timestamps, which is all this work relies on. Nothing here claims to match an unseen demonstration.
- **alan's direction:** keep the existing tokens and approved patterns; fix real gaps instead of layering animation; function first (a pick, a slot, a re-rank, a filter, a drawer must be trackable); no parallax, scroll reveal, scroll hijack, cursor replacement, overshoot, delay, glow, gradient or glass; hover for fine pointers, press for touch; reduced motion as already documented. Then (same day): a few more expressive, selective moments are welcome where they serve a draft decision, above all lock-in and the team-composition and evidence transitions.
- **Baseline audit (main 7845949, local static build, Chromium):** 13 routes and 4 states at six widths in both themes, 204 captures: no sideways overflow, no console error. 72 real interactions driven with every transition and animation recorded: all on tokens, none with a choreography delay, none looping, no layout property animated outside the two documented exceptions (disclosure height, the sliding indicator). Reduced motion ran no transform at all. So timing was already consistent; the gaps were continuity and load stability.
- **Gaps found and fixed:** a locked candidate vanished from the list and appeared in the slot with no connection (item 11); an enemy pick re-ranked the list in one swap (12); the recorded-game selection jumped between cards (13); a pick changed Comp Check values with no cue which (14); layout shift of 0.13 on Gen.G and 0.10 on Pro Builds at phone widths, the footer drawn in view and then pushed away (15); `:hover` styles applied after a tap on touch screens (pointers); one literal 120ms icon fade and literal easing strings in scripts (now tokens).
- **Review findings worth keeping** (Dot, on the first head): a copy cloned from the destination can show a broken or blank image for the whole flight when the image host is slow or refused, so copy what the source already drew; a fixed-position copy must end when its destination moves; measure a destination at rest, not inside its own entrance animation; an unban can put a high-ranked row back above the others, so "rows only leave" is not enough to exclude bans: scope a reorder animation by its cause.
- **Left alone on purpose:** the `ranking` dim's 140ms delay (a flicker guard for a list that is still catching up, not choreography); per-row or per-image motion on Pro Drafts (4,244 images); a portrait flight from a recorded-game card to the build header (it would fight the directional swap); the Draft Room's JS-driven row preview on tap.
- **Not verified:** a real iPhone or Safari; WebKit; a screen reader. Chromium only, on a local static build with stand-in champion images (the cloud cannot reach the image host).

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
- On 2026-12-26 alan asked for a text-only summary of three public design-skill projects (Impeccable at a newer commit, emilkowalski/skills, ehmo/platform-design-skills). It is the `/ui-quality` skill; its `references/sources.md` holds the pins, licenses and exclusions. The rejected list above still stands.
