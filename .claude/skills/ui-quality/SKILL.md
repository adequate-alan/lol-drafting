---
name: ui-quality
description: Plan or review a Draft Assistant UI change for what the other UI docs don't cover, such as task-first critique, clear copy, stress data, layout shift, interrupted motion, mobile web, WCAG 2.2 and acceptance evidence. Use when building, fixing, reviewing or auditing any page, component, layout, copy, responsive or accessibility work.
---

# UI quality

`CLAUDE.md`, `DESIGN.md` and `docs/claude/ui.md` win wherever this file differs. This adds questions and checks to the design workflow in `DESIGN.md`; it approves no redesign and repeats no rule those files already hold. Use only the sections the change touches. This is a text-only review: it installs, downloads and runs no design tool, and it is not an Impeccable run (`CLAUDE.md`, "Design review with Impeccable"). Pins, licenses and what was left out are in `references/sources.md`.

**Keep as it is unless alan asks:** champion data, saved pairings, recommendations, scoring and filtering; the ivory, gold and black identity; team logos; dense tables with aligned numbers; keyboard shortcuts; both themes; existing tests. The open game in Pro Drafts, Pro Builds and Compare is one shared build layout: all 18 skill levels, named runes, shop visits, and sideways scroll inside the grid when it is narrow (`docs/claude/pro-builds.md`, "Build details"). No new decorative motion.

## 1. Before changing anything

- Name the page's one job in a sentence (in the Draft Room: which pick next, and why). What helps that job leads; the rest is quieter, not removed.
- Reach the page the way a user does, from its real entry point, and do the task once. Describe a problem by what it costs the user, not by taste.
- Can the facts one decision needs be seen together, without remembering them from another tab?
- Sort findings: blocks the task, clearly slows it, small annoyance, polish. Fix broken paths and missing states before looks. Name what works too, so it is not "improved" away.
- Fix at the narrowest right level: a missing token, a one-off that should use the shared component, or a local slip. If the concept is wrong, say so; don't slip a redesign into a polish pass.

## 2. Words

- A label says what will happen, with the same noun and verb everywhere. Link text makes sense on its own.
- An empty area says which kind it is: nothing recorded, hidden by filters, not available from the source, or failed. Then it gives the next step. A gap in the evidence is never worded as a weakness or a zero.
- An error says what failed, why if known, and how to recover. Never guess a cause.
- Say each thing once. Drop helper text that repeats its heading. Keep League terms players know.

## 3. Stress data

Change the data, not the component, and use values that can really occur. Look in `data/` first; anything invented stays in a test or local fixture and is never committed to `data/` or shown on the site.

- Longest and shortest champion, player, team and tournament names; accents and apostrophes; two items that differ only at the end.
- 0, 1 and very many games. Exactly 1 reads as a singular. "—" for unknown is not 0.
- Partial records: no player name, keystone-only rune page, missing draft order or role, more than 18 skill points, no logo or portrait, an image that fails to load.
- Usual fixes: `min-width: 0` on the text column, no shrinking for icons and trailing buttons, breaks between words. Never cut off a number, date or anything being compared.

## 4. Nothing moves by itself

- A shift is movement the user did not cause: a font, image or data arriving, a late message, a scrollbar. Opening a section is not one.
- Find what changed size above or beside the thing that moved. Give it its final size in advance; never hide, delay or fade the jump.
- Check once with a slow connection and an empty cache, then again after interaction: filters, label swaps, a count going from 9 to 10, late results, a menu that removes the scrollbar.

## 5. Motion that gets interrupted

Start from `/motion-pattern`. Then try to break it:

- Reverse it early and again late in its run, then toggle it as fast as you can tap. It continues from what is on screen and ends in the state of the last input.
- Press Escape halfway: it closes and focus returns to the trigger. Click the page during an exit: the click lands, because a leaving overlay no longer takes pointer events.
- Look for the usual causes: keyframes on something reversible, an "is animating" guard, a remounting `key`, a stale timer.
- If frames drop, name the cause before the fix: a layout or shadow property, a busy main thread, React state set on every frame, or an inherited CSS variable that restyles every child. `will-change` comes last, on one element, after a measured problem.

## 6. Phones and touch

- Ask what the input can do (`hover`, `pointer`), not how wide the screen is. Touch laptops and tablets with a mouse are both real.
- A component used in more than one place adapts to its own width with a container query, not the window's.
- Try a swipe across a control as well as on it: the page still scrolls, and a sideways strip still pans. Set `touch-action` only for the axis a gesture owns.
- A cancelled or interrupted gesture leaves nothing stuck, and every gesture has a plain button that does the same.
- Check bottom-pinned parts with the browser bar shown and hidden, the keyboard open, the home indicator, and landscape.
- An emulated phone shows layout, not touch feel, Safari's toolbar or its keyboard.

## 7. Accessibility the other lists miss (WCAG 2.2)

- **Reflow, 1.4.10:** at 320px, or 1280px at 400% zoom, the page never scrolls sideways. A data table may, inside its own box.
- **Text size, 1.4.4 and 1.4.12:** at 200% zoom and with wider text spacing, nothing is clipped or overlaps.
- **Focus not obscured, 2.4.11:** a focused control is never fully hidden under a sticky header, the bottom bar or a pinned column.
- **Dragging, 2.5.7:** whatever a drag or swipe does also works with a tap or click.
- **Names, 2.5.3 and 4.1.2:** the accessible name contains the visible words. Prefer native elements. A box that scrolls has a name and can be reached and scrolled by keyboard.
- **Status, 4.1.3:** a result count, a lock or an undo is announced without moving focus, once.
- **Contrast, 1.4.11:** control edges and meaningful graphics reach 3:1 in both themes, in the pressed and selected states too.
- Turn on forced colors once: selection, focus and disabled still read apart.

Report what already fails outside the change; don't widen the change to fix it.

## 8. Lessons from this site

- A selector like `.some-table td` also styles a table nested inside it. Scope to direct children, or give the inner grid its own class and roles (#296).
- Visually hidden text is positioned absolutely, so inside a scrolling box it can widen the whole page. Give that box `position: relative` (#296).
- Check drawn geometry, such as columns lining up and nothing outside its box. Correct markup can still draw a collapsed table (#296).

## 9. Done means

A change is accepted when these hold, as far as they apply. Accessibility and performance are conditions for shipping, not a reason to restyle things.

1. The real entry point works, with a smoke or test step for the changed behavior.
2. 320, 390 and 1440 wide, light and dark (`DESIGN.md` step 6 adds widths for the PR screenshots).
3. Keyboard only, then reduced motion.
4. No new sideways page scroll, layout shift, console error or dropped frames.
5. Unit tests, typecheck and build pass, and `/ui-checklist` is done.
6. The report says what was measured, what was read from code and what was not checked. Emulation is named as emulation; a real iPhone in Safari stays "not checked" until someone uses one.

## 10. When alan corrects a design

Write the correction down so it is not needed twice. Use his words and his reason; if he gave none, mark yours as inferred and ask. Aim it at the kind of component, not the one screen and not everything. Tighten an existing rule rather than add a second. A look rule goes in `DESIGN.md`, a page decision in `docs/claude/ui.md`, a preference or a rejected idea in `docs/claude/design-knowledge.md`. If a test could catch it, propose the test. A one-off is not a rule.
