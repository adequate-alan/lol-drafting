---
name: Draft Assistant
description: A League of Legends drafting assistant. Dense, evidence-first panels in Gen.G ivory, champagne gold and black.
colors:
  ivory: "#FFF8EE"
  cream: "#F9F3E7"
  near-white: "#FFFDF8"
  champagne: "#D2B983"
  champagne-strong: "#C5A75F"
  champagne-deep: "#7E6426"
  black: "#090909"
  black-2: "#111215"
  black-3: "#18191D"
  cream-text: "#F7F1E7"
  taupe: "#6B6255"
  taupe-light: "#AAA398"
  oxblood: "#8A4A44"
  light-bg: "{colors.ivory}"
  light-text: "{colors.black}"
  light-accent: "{colors.champagne-strong}"
  light-focus: "{colors.champagne-deep}"
  dark-bg: "#090A0C"
  dark-surface: "{colors.black-2}"
  dark-raised: "{colors.black-3}"
  dark-text: "{colors.cream-text}"
  dark-accent: "{colors.champagne}"
  caution-light: "#8E5A1C"
  caution-dark: "#DDAA6A"
  team-blue-light: "#3F6FA3"
  team-blue-dark: "#6E9BCB"
typography:
  body:
    fontFamily: "Inter Variable, Inter, system-ui, sans-serif"
    fontSize: "13px"
    lineHeight: 1.4
  display:
    fontFamily: "Space Grotesk, Inter, sans-serif"
    use: "titles, navigation, tabs, buttons, labels, champion names"
  numbers:
    fontFamily: "JetBrains Mono Variable, JetBrains Mono, ui-monospace, monospace"
  weights: { title: 700, strong: 600, control: 500 }
  scale: [10px, 11px, 12px, 13px, 14px, 15px, 18px, 22px, 30px, 36px]
rounded:
  sm: "2px"
  base: "2px"
  lg: "3px"
  avatar: "6px"
spacing:
  scale: [2px, 4px, 6px, 8px, 12px, 16px, 20px, 24px, 32px]
  section-gap: "24px"
  card-padding: "12px"
  sidebar: "200px"
  row: "32px"
  control: "30px"
  control-sm: "24px"
---

# Design System: Draft Assistant

The tokens live in section 1 of `app/globals.css`, which is the source of truth; this file explains them. Page-by-page decisions and their history are in `docs/claude/ui.md`.

## Overview

One cohesive system since Oct 11, 2026, with the Comp Library page as the reference. The data is the decoration: champions, picks and evidence carry the page, and chrome stays quiet.

- **Three evidence layers, each with its own treatment:** Synergy = a gold rule, Pro = muted gray-teal, Logic = neutral slate. They never merge visually (see `CLAUDE.md`, "Three layers, never merged").
- **Don't make pages busier with each feature.** New data makes existing elements more useful through hover cards, expansion (`Disclosure`) or the drawer, not a new permanent panel. Folding never hides the evidence a drafting decision rests on.
- **The Oct 11 design is the baseline.** No broad redesigns or changes for visual novelty; say how a UI change helps a drafter before making it.

Explicitly rejected: generic SaaS dashboards, eyebrow labels, hero-metric strips, side stripes thicker than 1px (except the Pro Drafts side strip), navy, and decoration in gold.

## Colors

- **Gold (`--accent`)** marks selection, preferred picks and primary actions, never decoration.
- **Oxblood** is enemy and Counters only. **Caution amber** is risk. **Team blue / red** mark the recorded draft side.
- **Semantic colour for outcomes** (Alan, Dec 8, 2026): `--success` green for success and `--danger` red for failure or a threat, where the meaning helps. They are never a substitute for gold, and never confused with oxblood.
- Components use semantic tokens only; no raw hex outside section 1 of `globals.css`.
- Every text token, `--text-faint` included, is at least 4.5:1 on page surfaces in both themes. The light focus ring is deep champagne (3:1 minimum). A quieter state uses a token colour, never opacity stacked on faint text.

## Typography

- Inter for body, Space Grotesk for titles, navigation, tabs, buttons, labels and champion names, JetBrains Mono for numbers (tabular by nature). All self-hosted.
- Weights 700 (titles), 600 (strong), 500 (controls).
- Uppercase only for page titles (h1) and role codes; every other label uses the sentence-case `.label` style.

## Layout

- Sidebar 200px; rows 32px; controls 30px (24px small); section gap 24px; card padding 12px.
- Extend a primitive before adding page CSS; no inline `style` for spacing.
- On phones, each team row fits 390px without scrolling and every locked slot keeps its own Change button.

## Shapes and elevation

- Radii are deliberately tight: 2px for controls, 3px for panels, 6px for a player's portrait.
- Menus, popovers and tips use `--surface-pop`: in dark it is one step lighter than a raised panel, since a shadow barely reads on near-black (Dec 8, 2026). Champion portraits carry a 1px translucent ring (`--champ-ring`) over the art.
- Panels separate by surface and a 1px border. Hover never shifts layout: no scale, no border-width or padding change.

## Components

- Every page that shows champions wraps them in `ChampionProvider`, so the hover card, drawer and mobile sheet match.
- **One chevron, one close mark** (Dec 22, 2026): `components/icons.tsx`, 10px, 1.5 stroke; a `Disclosure` draws the same chevron from `--chevron-mask`. No typed arrows, plus signs or × for a control.
- **Long names** take up to two lines, then an ellipsis, breaking between words; the control beside them stays put, and opening the row, champion or slot always shows the full name, so it never depends on hover.
- **A toolbar closes itself** unless a table sits directly under it.
- One shared champion drawer for every page; one hover-card system; `Disclosure` for secondary detail, always showing its count when collapsed; `Fold` for a panel owned by a tile or chip that opens under it in place.

## Motion and interaction standard

From the 30-principle UI/UX audit (Dec 7, 2026). These rules are shared by Adequate, Draft Assistant and the portfolio; the site block after them overrides where it says so.

- **Frequency decides motion.** Actions done many times a session (sort, filter, select, edit, drag, lock) change state instantly. Only arriving surfaces move, and only rare actions (theme, lightbox) may take more than 140ms.
- **No artificial delay.** Nothing waits before it responds: no anticipation wind-ups, no stagger on data, no delay on a primary result. A secondary element may finish after the primary one (at most 60ms).
- **Committing actions confirm in place** (Dec 7, action-by-action review). An action that commits something (lock, pin, add to a trade) confirms on the thing that changed, within 600ms (`--dur-confirm`), and the change itself applies at once. Actions that only select, sort, filter or search stay instant (the one exception: an explicit column sort's row glide, below). Removing something never animates. No stagger on tables, and no bounce, anticipation, squash or delay. Reduced motion keeps a confirmation that only fades and drops any that moves (Alan, Dec 8, 2026).
- **Arrive with a strong ease-out, leave faster with an ease-in.** Arrival `cubic-bezier(.16,1,.3,1)`; exit `cubic-bezier(.4,0,1,1)` at about 70% of the arrival; on-screen moves and crossfades `cubic-bezier(.4,0,.2,1)`.
- **Durations:** hover 100ms, selection 140ms, menus and popovers at most 140ms in and 90ms out, panels at most 220ms in and 160ms out, theme 200ms. Never over 250ms for anything opened repeatedly.
- **Come from somewhere.** A menu, popover or overlay arrives from its trigger and leaves toward it. Nothing scales from 0: start at 0.97 (0.95 reads as a zoom), or at the source element's own size.
- **No bounce, squash, arcs or rubber-banding.** Scroll overscroll stays native. (One exception: the portfolio's lanyard badge, rule 10 below.)
- **The theme switch is one crossfade** through View Transitions, never a transition on every element.
- **Sliding selection**: on tab bars, segmented switches and chip rows, the highlight slides from the old option to the new one (180ms, `--dur-slide`, `cubic-bezier(.16,1,.3,1)`). The state changes at once and only an inert copy of the highlight moves. Section switches (main tabs, sub-tabs, drawer tabs) fade the new section in (160ms, `--dur-swap`, opacity only). Tables, sorts, filters and search results never fade. Reduced motion: no slide.
- **Sort-only row glide** (alan, Dec 11, 2026, amending the instant-table rule for one case): an explicit column sort on Champion Pool or Meta Pro Priority changes the order, `aria-sort` and focus at once; then up to 30 rows on screen glide at most 96px from where they were drawn to their new place over `--dur-slide` (transform only, `components/useRowFlip.ts`). Never blocking: rows stay clickable and a second sort continues from the drawn position. Any other change to the rows (filter, search, tournament, patch, new data) stops every glide at once; nothing else in a table moves, fades or staggers. Reduced motion: none.
- **Precision:** tabular figures for numbers that compare or change; concentric radii (inner = outer − padding); masked edges on sideways scrollers, never on data tables; `text-wrap: balance` on multi-line headings.
- **Targets:** 44px on touch (visible or an invisible hit margin), unchanged desktop density.
- **Animate `transform` and `opacity` only**, list transitioned properties explicitly (never `transition: all`), and keep animations interruptible.

### Animation rules from video 4 (Dec 7, 2026, shared)

Approved by Alan on Dec 7, 2026 ("Recommended set") for all three sites; each site block below says how it applies them.

1. **Entrance:** menus, popovers and tips grow from `scale(.97)` plus a fade, from the trigger side. In-page reveals don't scale.
2. **Press:** buttons only scale to .97, 100ms in and 160ms back. Never chips, tabs, rows or cards.
3. **Shake:** only on a failed submit, ±4px over 240ms, once, never while typing. The error message is the signal; the shake is extra.
4. **Steppers:** ‹ › controls slide the new content 14px in the direction of travel over 160ms.
5. **Disclosure:** a section the user opens grows from 0 to its height over 180ms (`grid-template-rows`, not `interpolate-size`); closing is instant; table rows only fade.
6. **Transform, not layout:** animate `transform` and `opacity`, never `width`, `height`, `top` or `left`, or other layout properties. Two intentional exceptions: the disclosure height in rule 5 (`grid-template-rows`, opening only) and Draft's sidebar marker, where profiling showed no cost.
7. **Theme:** one 200ms View Transition crossfade.
8. **Tooltip warm window:** a tip that opens within 400ms of another closing shows at once, without its delay or entrance.
9. **Velocity springs and swipe-to-close:** not adopted.
10. **Rubber band:** only on the portfolio's lanyard badge; everywhere else overscroll stays native.

Reduced motion keeps fades only (Adequate removes those too, see its block).

### Draft Assistant

- **Tokens** in `app/globals.css`: `--ease-out`, `--ease-in`, `--ease-move`, `--dur-hover` 100, `--dur-select` 140, `--dur-pop` 140 / `--dur-pop-out` 90, `--dur-panel` 220 / `--dur-panel-out` 160, `--dur-theme` 200.
- **Theme:** a manual switch is the theme wipe (pattern 1 under "Motion patterns" below); the 200ms View Transition crossfade is its fallback where masks or pseudo-element animations are missing. Never a per-element transition again.
- **Menus, popovers and hover cards** arrive from their trigger (`data-from`) and leave toward it.
- **Masked edges** on `.tabs`, `.seg` and `.drawer-tabs` strips only.
- **Locks:** a small lock glyph sits beside the role tag. On a fresh lock the shackle drops shut over `--dur-slide` (180ms, ease-in) and the slot rings once (held for the first 30%, then fading linearly over `--dur-confirm`). Enemy slots ring in `--enemy-line`, and the mini board cell rings with the slot. Reduced motion: the lock shows closed with no shackle drop, and the ring still appears and fades in place (Dec 8, 2026).
- **Pin:** the icon scales in over `--dur-slide`; unpinning is instant.
- **Press for every input** (alan's motion brief, Dec 11, 2026): Enter and Space press `.btn` and `.icon-btn` like a pointer (`components/PressFeedback.tsx`, `.kb-press`), and a passive touchstart listener lets iOS Safari show `:active`. A champion portrait that opens details dips to .96 inside its own box (`.champ-btn`, `.fit-icon`, `.cmp-champ`); the row, chip and name never scale.
- **Rows, tabs, options and list cards tint while held** (Dec 22, 2026): `--surface-press`, one step past hover, within `--dur-hover`. Colour only, never a scale, so it stays under reduced motion. A button or portrait inside a row answers its own press and leaves the row alone.
- **Menu ↔ ×:** the phone menu's three bars fold into the close mark over `--dur-slide`; the label and `aria-expanded` change at once. Reduced motion: the icon swaps.
- **Role handoff** (alan, Dec 11, 2026): when Lock In commits the role being picked and the room moves on to another open role by itself, the lock, role tab, list, focus and validation change in the same commit; only the incoming recommendation panel arrives (12px from its side of the draft order, opacity .35 to 1, `--dur-slide` on `--ease-out`) while the role tabs' gold underline slides from the locked tab (`lib/role-handoff.ts`, `SlideSelection` `slideFromActive`). A second lock or a tab mid-handoff continues from the frame on screen. No motion for a lock in another role, a tab, Undo or Restore, or the last pick; reduced motion is instant.
- **Undo a removal** (alan's motion brief, Dec 11, 2026, pattern 13; `lib/local-undo.ts`): removing a pick (either team) or a ban leaves a small gold "Undo" where it left, in the emptied slot's corner (across the folded tile on phones) or after the bans, for 8 seconds. It puts back the board from before that removal, only while nothing else changed (any other lock, removal, ban or Clear ends it); the returning champion fades in over `--dur-swap` and takes focus, and the removal and the return are announced. The button arrives with pop-in; nothing else moves. No browser shortcut.
- **Counts roll their digits** (pattern 2 under "Motion patterns" below; replaced the Dec 11 tick): the room's "n/5 locked" and "n enemy" and the bans' "n/10" roll each changed digit vertically. Not for ranked scores, win rates or table numbers.
- **Recorded games strip** (Pro Builds, alan's motion brief, Dec 11, 2026, pattern 9): the strip is ordered newest first, so a game picked in it (click or arrow keys) brings its build in from the side it sits on, the same 14px / 160ms slide as the ‹ › steppers (`useDirectionalSwap`). Filters, players, champions and tabs keep the plain swap; reduced motion swaps without the slide.
- **Section switches** (alan, Dec 12, 2026; `components/RouteFade.tsx`, `lib/route-fade.ts`): moving to another section (Draft Room, Champion Pool, Pairings, Comps, Pro Drafts, Meta, ...) is a peer move, so it is one restrained crossfade of the content column and nothing travels. The press dims the current section to .5 over 110ms (ease-in) at once, even while the next one loads; the new section is drawn in the same commit already dimmed and rises from the opacity on screen (at most .75) to 1 over `--dur-swap`. Back and Forward rise from .5. Never a blank frame, never a flash, never under .5; a second press or Back mid-fade continues from what is drawn. The sidebar, its marker, the phone header and the Draft Room's role handoff never fade; tabs and sub-pages inside a section, filters, search params and data refreshes never dim. Reduced motion keeps this opacity fade. Directional motion stays for explicitly ordered steps only (‹ › steppers, the recorded-games strip).
- **Undo clear** puts the board back at once; the picks, bans and mini cells that return fade in over `--dur-swap` and "Draft restored." is announced. Clearing never animates.
- **Video 4 rules here:** 1, 2, 4, 5, 7 and 8 as written above (press on `.btn` and `.icon-btn`; first tooltip after 300ms), except that rule 5's close folds too (next bullet). Rule 3's shake is used for a refused picker Enter (a champion already locked), with the reason shown and announced. Rule 6's exceptions are the disclosure height (opening and closing) and the sidebar marker.
- **Disclosure fold** (alan's motion brief, Dec 11, 2026, pattern 12): a `Disclosure` the user closes folds back to its summary over the same 180ms instead of vanishing, and its chevron turns back as the fold starts. A click, Enter or Space during an open or a fold turns it around from the height on screen, in the share of 180ms that distance needs (at least 60ms), never snapping to an end first (`lib/fold-motion.ts`). The summary stays where it is; only the body and what follows move. A section that renders open, find-in-page and reduced motion open and close at once.
- **Temporary labels** ("Copied"): change at once, may use a short fade, hold about 1.5s, then change back (Alan, Dec 8, 2026).
- **Errors:** the message stays and is announced; a shake (±4px, 2 cycles, 240ms, once, never while typing) is extra, never the only signal.
- **Disabled controls say why**, reachable by tap and keyboard. **Undo** is preferred to a confirmation dialog.
- **Stable controls** (Dec 8, 2026): a button keeps its width and height when its label or state changes, hover and press never move or resize a hit area (the .97 press is the one approved exception), and loading or refreshing content reserves its space. A button that swaps its label uses `.btn.hold-w` with the other labels in `data-hold-a` / `data-hold-b`, never a per-state `min-width`.
- **Hover needs a moving mouse** (Dec 8, 2026): a tooltip, evidence card or champion card opens when the mouse moves onto its trigger, never when content re-ranks, scrolls or re-renders under a mouse that is not moving; the next movement opens it. Start any new hover-opened surface through `lib/hover-intent.ts`. Keyboard focus and touch are immediate.
- **Focus rings are instant** (Dec 8, 2026): a keyboard focus ring never fades in. Transition `box-shadow` only through `--t-ring` (a focused element sets it to zero); hover colour and the press keep their timings.
- **States read apart:** hover, selection, keyboard focus, active sort and disabled are each recognizable on their own, in tables too, and never by colour alone.
- **Sidebar marker**: the current section's surface and gold bar are one element that slides to the new section over `--dur-slide`. The first placement and resizes don't animate. With reduced motion it moves without sliding.
- **Reduced motion:** no slide; short opacity fades stay, the lock ring included.
- **Motion patterns** (alan, Dec 18, 2026): the ten patterns under "Motion patterns" below amend three shared rules for this site only, each in one place: the theme switch (a wipe, crossfade fallback), removal (bans close up) and drag (enemy role slots, the role menu's existing move). Read that section before adding any animation, transition or gesture.
- **Never:** stagger in candidate lists, Pro Drafts, Meta, Pick order or any table. (The one candidate-list move is the enemy-driven re-rank glide under "Motion refinement" below: all rows at once, no stagger.)

### Motion patterns for contributors (alan's motion brief, Dec 11, 2026)

A permanent standard for any new motion here, from the 13-pattern audit of Dec 11, 2026. It adds to the rules above and never overrides them; the per-pattern findings are in that audit, not in this file.

- **Latest input wins (top priority).** Every surface that opens, slides, sorts or counts can be reversed or retargeted mid-flight from what is on screen now (`getComputedStyle`, or `getBoundingClientRect` for positions), never restarted from its first frame, queued behind its own exit, or completed late. A tap or key during an exit reaches its target. Clean up animations, timers and listeners on unmount and on reversal. Shared helper: `lib/panel-motion.ts` (`retarget`, `exitPanel`, `returnPanel`).
- **State first, motion second.** The state (selection, lock, sort order, `aria-*`) changes in the same frame as the input; motion only decorates the change. No animation is awaited by logic, and no motion delays a pick, ban, lock or result.
- **Vocabulary:** hover 100ms, selection 140ms, slide 180ms, panels 220ms in / 160ms out, theme 200ms (tokens in `app/globals.css`); arrivals `--ease-out`, exits `--ease-in`, on-screen moves `--ease-move`. Transform and opacity only, Web Animations or CSS transitions, no animation library, no blanket `will-change`.
- **Press:** scale .97 on `.btn` and `.icon-btn` only; never rows, cards, chips, tabs, inputs or navigation containers; the hit area keeps its box.
- **Indicators:** a single inert copy slides between options (`components/SlideSelection.tsx`); never a second indicator system.
- **Not here:** magnetic buttons, cursor spotlights, number tickers in tables, stagger, bounce, drag added for its own sake (see `docs/claude/design-knowledge.md`, Rejected).
- **Reduced motion:** nothing travels, scales, glides or counts; short opacity fades stay where they carry state (lock ring, panels).
- **Verify** at 4x CPU, under reduced motion, and with rapid repeats (open, close, re-open; switch, switch back; sort, sort again) before saying a motion change works. Say which results come from Chromium, WebKit emulation or a real iPhone.

## Motion patterns (alan's motion brief, Dec 18, 2026)

Ten reusable transitions alan asked for from a 46-second creator clip, built into this site where they fit. The clip, its frame sheet and alan's written brief are private references: **`transitions.mp4`**, with `Frames.jpg` and `Start-here.md`, kept in alan's private project files. Never commit, publish or link the footage, its frames or the private Library link; describe a movement in words instead. The per-pattern evidence and decisions are in `docs/claude/design-knowledge.md`, "Motion patterns reference". These rules add to the standard above; where a row amends an older rule it says so, and the older rule stands everywhere else.

| # | Pattern | Where it lives | Trigger | Reuse it for | Code |
| --- | --- | --- | --- | --- | --- |
| 1 | Theme wipe | Theme button (sidebar, phone menu) | a manual theme switch | nothing else: one theme mechanism | `components/ThemeToggle.tsx`, `lib/theme-wipe.ts` |
| 2 | Number odometer | Draft Room "n/5 locked", "n enemy", bans "n/10" | the count changes after first paint | a small count a drafter watches change | `components/Odometer.tsx`, `lib/odometer.ts` |
| 3 | Final read (was text decode) | Comp Check plan headline | the lock that completes my team (fifth ally pick) | nothing else: text is never scrambled or masked here | `components/CompCheck.tsx` (`.cc-headline.final`) |
| 4 | Drag lift | Draft Room enemy role slots, mouse or pen | drag an enemy champion onto another enemy slot | only where a role-safe move already exists as a menu or button | `components/useSlotGestures.ts` `useEnemyDrag`, `lib/slot-gestures.ts` |
| 5 | Fan-out | Draft Room "Similar comps" lineups | hover, keyboard focus or tap on the stack | a compact lineup that needs to be read on demand | `components/FanStack.tsx` |
| 6 | Toast stack | Draft Room, bottom of the screen | link copied or refused, pick or ban removed, draft cleared, undo done | page-level feedback that is also confirmed in place | `components/Toasts.tsx`, `lib/toast-stack.ts` |
| 7 | Swipe actions | Phone Draft Room locked tiles, both teams | a sideways swipe on a tile in a row that fits | existing row actions on a phone, never a new action | `components/useSlotGestures.ts` `useSwipeTray`, `SlotTray` in `DraftRoom.tsx` |
| 8 | Checkmark draw | "Copied" on Copy link and the copy toast | the clipboard accepted the link | a confirmed success only, beside its label | `components/CheckDraw.tsx` |
| 9 | Carousel depth | Pro Drafts open game, games of its series | a card, ‹ ›, arrow keys, Home or End | a short manual set of siblings with the full list kept | `SeriesDepth` in `ProDraftsView.tsx`, `lib/series-depth.ts` |
| 10 | Delete collapse | Draft Room bans row | removing a ban by its × or Backspace | entries of a list that closes up; never fixed slots | `lib/collapse.ts` |

What each one does, and its limits:

1. **Theme wipe** (amends "The theme switch is one crossfade" for this site): the theme flips at once (`data-theme`, label, storage); a View Transition snapshot of the new theme is masked open from the theme button with a soft, irregular edge and a few droplets ahead of it, over `--dur-wipe` (380ms, rare), until the farthest corner is covered. The newest press always applies at once, never queued behind a wipe (alan, Dec 18 release review): while the wipe is visibly moving the same mask reverses from the frame on screen, with a backstop that settles it if it stalls; before it moves (snapshots still being taken, or an engine that holds the wipe, as headless WebKit does) the transition is cancelled and the page settles on the new theme. Chrome hit-tests a running transition as `<html>`, so a pointer press is caught by position. Fallback: the 200ms crossfade where masks or pseudo-element animations are missing. None on first load, in a hidden tab or under reduced motion.
2. **Odometer**: each digit is a clipped 0-9 column drawn by CSS `content`, placed by `data-d`, and rolled with a Web Animation from the offset on screen over `--dur-slide`, so rapid changes retarget. The real number sits in a visually hidden span; find-in-page, copy and screen readers see only it. Tabular digits keep the width; a new digit place (9 to 10) is the one width change. Reduced motion: the final digit at once.
3. **Final read** (replaced the text decode, alan, Jan 2, 2027: at mid-lock the decode showed an unreadable headline): the completed draft's headline is its real words from the first frame. On the lock that completes my team a short gold rule draws under it once (`--dur-sweep`) and stays while the team is complete; nothing masks, scrambles, dims or delays the words. Never on load, a shared link, Undo or Restore. Reduced motion: the rule is simply there. See "Stage light".
4. **Drag lift** (amends "Not here: drag added for its own sake" only for this case): dragging an enemy champion onto another enemy slot is the role menu's "confirm this role" (swap with a confirmed champion, re-place an automatic one). The slot stays as a shaded placeholder, a copy lifts with `--shadow-pop`, the champion under the pointer steps toward the vacated slot, and the copy settles on release. Escape, a release outside or on its own slot cancels; a click without movement stays a click. My team, the candidate rankings and touch never drag; the role menu is the keyboard and touch route.
5. **Fan-out**: the button reserves the fanned width, so nothing near it moves; portraits overlap 9px apart and spread to 23px over `--dur-select` (fold `--dur-pop-out`). Its label names all five champions. Escape, blur, leaving or a tap elsewhere folds it.
6. **Toast stack**: newest in front, up to three visible as edges behind it, 8px apart. Hover, keyboard focus or a tap spreads it; every timer pauses while the visitor is in it, and the Draft Room's undo windows pause with it, so an Undo on screen always works. An undo toast lives exactly as long as its undo; an error stays until dismissed; × dismisses (no swipe, which would compete with the Home Screen gesture). Not a live region: the page's status line already announces each result. Phones sit it above the bottom bar and home indicator. It stacks under the menu scrim, the open phone navigation, the drawer and popovers (z-index 34, like the Add to Home Screen banner), and the banner steps aside while a toast shows.
7. **Swipe actions**: a sideways swipe (clearly more sideways than vertical, at least 10px) on a locked tile pulls that pick's existing Change and Remove in as a tray over its row that follows the finger and snaps open past 40% or on a flick after at least 15% of the row (a fast nudge of a few pixels snaps back). Remove always needs its own tap, and focus then lands on the slot's Undo. Vertical scroll wins; touches within 24px of a side edge (Safari's back gesture) or 40px of the bottom (Home Screen gesture) are left to the system; a row that scrolls sideways keeps its scroll. The corner Change and the picker's Remove stay for keyboard and anyone who never swipes. Swipe to close sheets stays pending.
8. **Checkmark draw**: a 14px ring draws, then the tick, over `--dur-draw`; rendered only after the clipboard resolves successfully, so a refusal never shows it ("Copy failed" and an error toast instead). Stroke drawing on this icon is the one paint-only animation allowed. Reduced motion: the finished mark.
9. **Carousel depth**: the open game's card sits forward (`--surface-pop`, gold edge, shadow), the others recede (scale .95, sunken surface, full-contrast text, never faded). Manual only, no autoplay; the row stays put on screen while the panel moves to the chosen game's rows, its cards glide from their old depth over `--dur-slide`, and focus stays on the open card. The games table remains the complete list.
10. **Delete collapse** (amends "Removing something never animates" for list entries that close up): the ban leaves the state at once; a stand-in fades where it was over `--dur-select` while the bans after it glide into the space over `--dur-slide`. Focus moves to the next ban (or the field) and the local Undo restores the same ban in the same place. Clear, Undo, Restore and a shared link change the row without motion. Role slots never collapse: clearing a champion leaves its slot.

Guardrails for every pattern, now and later:

- **State first.** The data, URL, focus and `aria-*` change in the same frame as the input; nothing waits on an animation, and no scoring, ranking, label, filter or data path changes for motion.
- **Real success only.** A success mark or toast appears only after the action resolved successfully; failures say so and stay.
- **Latest input wins.** Every pattern retargets from what is on screen (reversal, second removal, rapid digits, a new game mid-glide).
- **No autoplay, no accidental destruction.** Nothing advances by itself, and no gesture removes, clears or reorders anything without a tap on a named button.
- **Phones.** Vertical scroll, browser Back, pinch zoom, the Home Screen gesture and the 16px inputs (no zoom on champion entry) stay untouched; 44px touch targets; no dashed outlines.
- **Reduced motion** shows each final state directly (the lock ring's fade is the existing exception).
- Tokens only (`--dur-*`, `--ease-*`); transform and opacity, except the theme mask and the check's stroke; no new dependency.

Evidence checklist before a motion PR (with the browser check in step 6 below): both themes; 320, 390 and desktop widths; keyboard only; touch (CDP touch events or a real phone); reduced motion; rapid repeats and reversals; the failure path (refused clipboard, cancelled drag, short swipe); console clean; state verified after each step. Say which results are Chromium, WebKit emulation or a real iPhone; a real iPhone or Safari pass is never claimed without one. Rendered checks: `scripts/smoke-motion-patterns.mjs` (run by `scripts/smoke-pages.mjs`); unit tests: `tests/motion-patterns.test.ts`; the `/motion-pattern` skill (`.claude/skills/motion-pattern`) walks through it.

## Motion refinement (alan, Jan 2, 2027)

A coordinated pass over every route, at 320, 390, 430, 768, 1440 and 1920 in both themes, that kept the tokens and patterns above and fixed real gaps only. Its references (a 67-second studio reel, Linear's design refresh, Framer's scroll and reduced-motion guidance, Vercel's interface guidelines) are direction, never a look to copy: this is a drafting tool, so motion tracks a draft decision or reports real state, and nothing decorates. The building session could not open the reel or the reference sites; the seven techniques below are as alan's reviewer watched and listed them. Per-item evidence is in `docs/claude/design-knowledge.md`, "Motion refinement reference".

**Timing tiers.** The existing tokens, grouped; add no parallel set. Script motion reads them through `tokenMs` and `tokenEase` (`lib/panel-motion.ts`), never a literal.

| Tier | Range | Tokens |
| --- | --- | --- |
| Press and hover feedback | 80–120ms | `--dur-hover` 100 |
| Micro and state changes | 120–180ms | `--dur-select` 140, `--dur-pop` 140, `--dur-swap` 160, `--dur-release` 160 |
| Panels, reorder, travel | 180–240ms | `--dur-slide` 180, `--dur-panel` 220 |
| Exits (faster than arrivals) | 90–160ms | `--dur-pop-out` 90, `--dur-panel-out` 160 |
| Rare, deliberate moments | over 240ms | `--dur-wipe` 380, `--dur-strike` 420, `--dur-draw` 420, `--dur-sweep` 600, `--dur-confirm` 600 (a held ring, not a move) |

**Added, each for a draft decision:**

11. **Lock-in handoff** (`lib/pick-flight.ts`): locking a candidate from the recommendation list carries one copy of that row's own drawn portrait (its loaded picture, or its initials when the picture failed or has not arrived) onto the slot, or onto that role's cell of the pinned summary when the board is scrolled away. Why: the row used to vanish while a portrait appeared elsewhere; now the eye is carried to where the pick lives, just before the next role's list arrives. The lock, role tab, list, focus and announcement are committed first. One copy, fixed, inert, `aria-hidden`, transform only, `--dur-panel` on `--ease-move`, no delay. It replaces the in-place `lock-in` scale for that lock (so the destination is measured at rest); the ring, the shackle and the role handoff are unchanged. A newer lock, Undo, Clear, a resize or rotation, a scroll that moves its destination, or a switch to reduced motion removes it at once. A typed pick, a restored draft, a shared link, a covered or off-screen row or slot, and reduced motion keep the existing in-place lock.
12. **Re-rank glide** (`lib/list-glide.ts`, `components/ListGlide.tsx`; amends "never reorder with motion" for one case, like the sort-only table glide): when an enemy pick re-ranks the role being picked, the order, scores and labels change at once and rows that were already on screen glide to their new place (transform only, `--dur-slide`, at most 30 rows and 96px). Why: the opponent's pick is the moment a drafter compares what rose and what fell. Only when the enemy's draft changed and the role, view, filter, "Show all", my picks, bans and patch did not; only when surviving rows changed order or were out-ranked by a new row. Never on a role handoff, tab, filter, ban or unban, patch switch or my own lock; a new row gets no entrance; positions are measured from the first row, so a line appearing above the list is not mistaken for rank. A second enemy pick continues from the drawn position. Reduced motion: none. Rows keep their React keys (`Fragment key={c.champion}`), so nothing remounts or flickers.
13. **Recorded game frame** (`components/SlideSelection.tsx`, kind "frame"): in Pro Builds' strip of recorded games the gold frame travels from the card that had it to the picked one over `--dur-slide`, while that game's build arrives from the same side (the existing directional swap). Why: the evidence on screen is visibly the game that was chosen. Selection, URL and focus change at once; the same single indicator layer as tabs. Reduced motion: the frame is simply on the picked card.
14. **What the pick changed** (Comp Check grid): after a lock, removal or Undo, only the cells whose value differs from the one shown before are lit once (a gold wash over the cell, `lib/stage-light.ts`; the value itself never dims). Why: the drafter sees which capabilities that pick moved without re-reading twelve cells. No new number, colour or score; never on first paint, the first pick (every cell fills from "—") or the pick that opens the full read.
15. **Honest loading** (Pro Builds, pinned players): a view waiting for its data says what is loading in words, as `role="status"` with `aria-busy`, on a line that holds a screen's height so the footer is not drawn under it and pushed away; a page with static sections above a view that is still mounting holds a screen's height too. The rows replace the line the moment they exist and fade in once (`--dur-swap`, opacity only). No spinner, skeleton, placeholder row or minimum wait.

**Pointers.** Every `:hover` style sits inside `@media (hover: hover)`, so a tap on a phone never leaves a hover tint behind; touch and keyboard keep the press tint and the .97 press. Focus rings are unchanged. Write new hover rules the same way (`tests/motion-refine.test.ts` fails on a bare one).

**The reel's seven techniques here** (as listed by alan's reviewer; not a requirement to copy):

| # | Technique | Here | Example | Check |
| --- | --- | --- | --- | --- |
| 1 | Section transitions | Retained | tabs and segments slide one highlight and fade their section; role handoff | `smoke-tab-slide.mjs`, `smoke-role-handoff.mjs` |
| 2 | Page transitions | Retained | the section crossfade (press dims, new section rises, never blank) | `smoke-route-fade.mjs` |
| 3 | Parallax | Intentional omission | none: layers moving at different rates carry no draft information and delay reading | `tests/motion-refine.test.ts` "adds no scroll-linked motion" |
| 4 | Scroll animations | Intentional omission | none: content is there when scrolled to; the pinned summary is the one scroll-driven surface and it is a control, not a reveal | same test; `design-knowledge.md` Rejected |
| 5 | Cursor interactions | Applied, narrowed | hover only for hover-capable pointers, press tint for touch and keyboard; no cursor replacement, magnet or spotlight | `smoke-motion-refine.mjs` "touch", "fine pointer"; unit "every :hover style" |
| 6 | Media showcase | Applied to evidence | recorded game frame plus directional build swap; series depth row; portraits keep a fixed tile whatever the image does | `smoke-motion-refine.mjs` "recorded game", `smoke-games-slide.mjs`, `smoke-motion-patterns.mjs` 9 |
| 7 | Micro interactions | Applied and retained | lock-in handoff, re-rank glide, changed Comp Check values; lock ring, odometer, Undo, toasts, checkmark | `smoke-motion-refine.mjs`, `smoke-motion-patterns.mjs`, `smoke-local-undo.mjs` |

Rendered checks: `scripts/smoke-motion-refine.mjs` (run by `scripts/smoke-pages.mjs`); unit tests: `tests/motion-refine.test.ts`.

## Stage light (alan, Jan 2, 2027)

A candidate concept for the Draft Room, built as a stand-alone alternative to the motion refinement above for alan to compare; it keeps that pass's timing tiers, lifecycle rules, lock-in handoff and re-rank glide. One idea instead of more separate animations: **the board is lit, and light marks what a pick changed.** alan's brief: cinematic but restrained lighting and portrait depth, a more satisfying lock-in, a distinctive completion, stronger feedback only where it has meaning, and actual state, text and focus immediate, readable and stable. For the Draft Room only, it amends "no glow or gradient" above: light is a tint of the accent or the enemy colour over a surface, never a new hue, a blur or a glass effect.

**The rule every layer follows.** A light layer is an inert, `aria-hidden` element or pseudo-element over a surface (`pointer-events: none`, opacity and transform only, tokens only, never looping). The name, status, input, order, score and focus under it are final in the commit of the input and are never masked, dimmed, scrambled, delayed or moved for it. Light never covers a whole page and nothing scrolls or shifts.

| Light | Where | When | Limits |
| --- | --- | --- | --- |
| Key light | `.board .draft-slot::before`: a radial tint from the slot's top edge | on the slot being picked; lower on a locked slot; not on an unconfirmed enemy role | a state, so it changes over `--dur-select`; phones light locked tiles only |
| Portrait depth | `.slot-light` over a locked board portrait: lit from above, shaded below, `--shadow-portrait` under it | always, on the board only | a layer over the picture; lists, tables, the pinned summary and every other page keep the flat portrait |
| Lock-in | the key light flares with the existing ring (`stage-strike`, `--dur-confirm`, held 30%) and one sheen crosses the portrait (`stage-sheen`, `--dur-strike`) | a fresh lock, either team | when the pick travelled from the list (lock-in handoff), the sheen starts as the copy lands, so it never crosses an empty tile; the ring, shackle and role handoff are unchanged |
| Completion | my row's gold rule joins across the five slots and draws once (`stage-rule`; wider than 760px, where the slots fill the row); one band crosses the five picks (`.stage-sweep`, `--dur-sweep`); portraits take a gold edge; the final read's rule draws | only the lock that completes my team (`reveal`); the band also crosses the pinned summary when the board is scrolled away | the band is a tint, so names stay readable; never on load, a shared link, Undo or Restore; a role reopened mid-sweep ends the band and the drawn rules in that commit and they do not return when Undo completes the team again (one clock, `completing` in the Draft Room); it ends itself |
| Changed by the enemy | a wash with a 2px edge over the row or line (`light()` in `lib/stage-light.ts`, `--dur-confirm`) | the recommendation that now leads, or a row new to the top three, after an enemy pick re-ranked the role (gold); a Comp Check finding whose own exposure tag became "exploited" (oxblood) | only for a champion the enemy deliberately added (typed into a slot or Add champion) while my picks stayed the same; a removal, Undo, Restore, a shared link or a role change re-ranks without light or words; an enemy pick that changes neither lights nothing; the re-rank and the exposed weak point each have their own `role="status"` line, so one pick can announce both |
| Changed Comp Check cell | the same gold wash over the cell | a lock, removal or Undo changed that value | never the first pick or first paint; the value never dims |

**Latest input wins.** Every board input first ends the washes the previous one left (`clearLights`) and clears both status lines, so light and words never describe a board that is no longer there.

**It reads the page, it computes nothing.** `lib/stage-light.ts` compares row order and finding tags before and after (`materialChange`, `newlyIn`) and imports nothing from the recommendation, evaluation or plan code. No score, ranking, label, saved pairing, ranked or video guidance or model input changes.

**Reduced motion:** nothing travels (no sheen, band, drawn rule, flight or glide). The key light, the lock flare and the washes fade in place, because they carry the state.

Rendered checks: `scripts/smoke-stage-light.mjs` (run by `scripts/smoke-pages.mjs`; alan's fixture: Aatrox, Vi, Ahri, Ezreal against Zed and Syndra, then enemy Nautilus, then Karma completes the team); unit tests: `tests/stage-light.test.ts`.

## UI checklist exceptions

Rules in the pinned Vercel guidelines that this site deliberately does not follow. `/ui-lint` drops findings these cover.

- **Title Case for headings and buttons:** not followed. Uppercase for page titles and role codes, sentence case everywhere else.
- **Page rubber-band suppression (`overscroll-behavior: none` on `<html>`):** not followed; page overscroll stays native (motion standard). `overscroll-behavior: contain` inside drawers, sheets and modals is followed.
- **Key handlers on interactive elements:** native `<button>`, `<a>` and form controls already have them; the rule applies to custom controls only.
- **URL reflects state:** followed. Pages already read filters from the URL with `useSearchParams`; new filters and tabs do the same where they don't add history noise.
- **Copy rules:** the site never names Claude, AI or how a recommendation was produced (`CLAUDE.md`, User-facing copy); this outranks any checklist copy rule.

## Design workflow

Every UI change follows these six steps (Alan, Dec 7, 2026). Each piece is read only at its own step, so nothing loads globally. For a design pass, audit and report first, then build only what Alan picks, one small PR per item (Dec 8, 2026). Alan's working preferences, the open and rejected items and past mistakes are in `docs/claude/design-knowledge.md`.

1. **Direction.** This file is the brief. For a new kind of problem, read one or two matching sections of a relevant system in [Awesome Design MD](https://github.com/VoltAgent/awesome-design-md) (from a clone; never copy a file into this repo), decide, and record the rule here with a date. Borrow principles, never another product's look. [Taste Skill](https://github.com/Leonxlnx/taste-skill) is not used here (see "Tools reviewed" below).
2. **Visual reference.** When Alan sends a screenshot of something he likes, write down five things before coding: its **text**; its **type** (size and weight relationships, line height, tracking, display vs body contrast); its **spacing** (gaps, padding, gutters, rhythm between blocks); its **components** (size, radius, fill vs outline, borders, shadows, icons, hover and press); and its **colour logic** (background, surfaces, accent, text tiers, borders). Map each to an existing token, and name any new token it would need before adding one. This is the study step of [Image-to-Code](https://github.com/Leonxlnx/imagegen-skills) applied to a real screenshot; its generate-an-image-first pipeline is not used.
3. **Standards.** This file for the look; `CLAUDE.md` for product rules that must not be undone.
4. **Implement.** Use the tokens and the motion standard below. Preserve every feature, calculation, figure, data source and image.
5. **Review.** Follow the `/ui-lint` checklist on the changed files (the pinned Vercel Web Interface Guidelines; the skill is manual, so read `.claude/skills/ui-lint/SKILL.md` and work through it directly), report what was checked, and drop findings the exceptions below cover. When layout or hierarchy is in question, add an Impeccable critique or polish under the conditions in `CLAUDE.md` (a reviewed version already available, nothing executed without Alan's approval), or the text-only `/ui-quality` review when it is not. `/ui-quality` covers what neither list does: copy, stress data, layout shift, interrupted motion, mobile web, WCAG 2.2 and the acceptance bar.
6. **Verify.** Run the repo's browser checks, then capture the changed pages before and after at 1440, 1024, 768, 390 and 375 wide in both themes and attach the pairs to the PR. Check no sideways scroll at 375, names wrap between words, touch targets of at least 44px on coarse pointers, visible focus, and contrast. A change that adds or alters motion also gets the 4× CPU timing and reduced-motion check. Re-run only what failed while fixing, and reuse a result when no file changed.

   Before/after command (no new dependencies; uses the Playwright already installed):

   ```bash
   git worktree add /tmp/before origin/main
   npm run build && mv out /tmp/after-out   # then build main in /tmp/before the same way (npm ci && npm run build)
   node tools/visual-check.mjs --before /tmp/before/out --after /tmp/after-out --base /lol-drafting --pages /,/meta/,/pro-drafts/,/comps/
   git worktree remove /tmp/before
   ```

   It prints which views changed and any sideways scroll at phone widths or console errors, and writes `visual-check/report.html` with before/after pairs. Keep `visual-check/` out of commits.

   To click through a changed flow or read one state by hand, follow the `/browser-check` steps (Playwright CLI against a local build; also manual, so read `.claude/skills/browser-check/SKILL.md` directly) and report what was opened. It explores; the smoke test and the before/after pass above stay the record.

### Tools reviewed (Dec 7, 2026)

The five tools Alan sent, and where each one sits. This file and `CLAUDE.md` outrank all of them.

| Tool | Status | Why |
| --- | --- | --- |
| [Vercel Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) | In the repo as `/ui-lint` (step 5) | The pinned `command.md` is byte-identical to the one this skill bundles (same commit and SHA-256). MIT. |
| [Playwright CLI](https://github.com/microsoft/playwright-cli) | `/browser-check` (step 6), installed per session, nothing committed | Text-first interactive checks of a local build. Apache-2.0. Not a dependency and not in CI. |
| [Awesome Design MD](https://github.com/VoltAgent/awesome-design-md) | Reference only (step 1) | 134 other products' design systems. Read a section from a clone for a new kind of problem; never copy one in. MIT. |
| [Image-to-Code](https://github.com/Leonxlnx/imagegen-skills) | Reference only (step 2) | Its study discipline is step 2. The skill itself generates landing-page comps first and builds to match them, which is a redesign route, and needs image generation. MIT. |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | Not adopted | Built for marketing sites: one section per screen, hero entrances, hover lifts and photo zooms, dealt scroll moments, stock photographs. Each conflicts with this file (dense panels, hover never shifts layout, no stagger or entrances on data). It also installs a stop hook that runs its own finish gate on every session, and ships 41 MB of assets. MIT. |

Reviewed Dec 26, 2026 at Alan's request, as pinned reference text with nothing installed or run: Impeccable (Apache-2.0), emilkowalski/skills (MIT) and the web part of ehmo/platform-design-skills (MIT). What fits is in `/ui-quality`; commits, paths and what was left out are in `.claude/skills/ui-quality/references/sources.md`.
