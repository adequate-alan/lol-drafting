---
name: ui-checklist
description: Check a Draft Assistant UI change against the approved 18-point checklist. Use before opening a UI PR or when asked for a UI audit.
---

# UI checklist

`DESIGN.md` is the authority: read it first, and where a line here differs, it wins. This list adds no redesign and replaces no other check. Motion work starts from `/motion-pattern`. Code lint follows `.claude/skills/ui-lint/SKILL.md` and a changed flow is clicked through with `.claude/skills/browser-check/SKILL.md`; both are manual skills only alan starts as commands, so follow their steps directly and report what was and was not checked.

Look at each changed screen at 320, 390 and 1440, light and dark.

1. **Text.** Left-align headings and prose; center only short empty or success messages. Static titles fit one line at 320px without shrinking type. Aim for one or two word labels. A date on its own reads "Sep 13, 2026" (`fullDate`), in a table "Sep 13" (`shortDate`), never ISO.
2. **Content.** Real data only. Mark a gap `[NEED: …]` in the report, never on the site.
3. **Look.** Chevrons and close marks come from `components/icons.tsx`; no typed glyphs, no emoji controls. One gold action per view, and its meaning survives grayscale. Cards: 3px radius, 12px padding, 1px border. No gradients behind text. Crops are uniform, never stretched.
4. **Spacing.** `--s1` to `--s9` only. No double borders, no panel left open at the bottom.
5. **Lists.** Try a 40-character name: two lines, then an ellipsis; controls stay put; words never break in the middle; the full name is still reachable by touch and keyboard. Team names go through `teamName`, and the stored name stays the key.
6. **Forms.** With the keyboard open the field and its results stay visible (`useKeyboardRoom`). Touch fields stay 16px, and zoom is never disabled.
7. **Feedback.** A press shows within 100ms: buttons scale .97, rows, tabs and options tint with `--surface-press` and never scale. A disabled control says why. Empty and failed states offer a next step.
8. **Settings.** Grouped by purpose, readable in 3 to 5 seconds; destructive actions sit apart or can be undone.
9. **Browser.** The theme color matches the page, and the icon reads at 60px.

**Draft board.** After a change to the board, a slot, the bans row or the champion card's header links, run `npm run build && node scripts/smoke-draft-board.mjs`. It draws the longest champion names at 320 to 1920 wide and fails on a cut name, text under a control, sideways page scroll or a link too small to tap. It checks geometry only, so still look at the screens.

**Report** Pass, Partial, Fail, N/A or Unverified per screen, with file, width and theme. Keep skipped and untested checks in their own list; they are never passes. Say what was emulated: a phone-sized Chromium window, a simulated keyboard and desktop WebKit are not an iPhone. Only a check on a real iPhone counts as one.
