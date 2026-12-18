// Board gestures on the Draft Room's team rows (alan's motion brief, Dec 18, 2026). Pure rules, so they are tested
// without a page; components/useSlotGestures.ts does the pointer work.
//
// Pattern 4, drag lift: an ENEMY champion can be dragged onto another enemy role slot with a mouse or pen. That is the
// same role-safe action as the slot's role menu ("confirm a role", which swaps with a confirmed champion or re-places
// an automatic one; lib/enemy-roles.ts applyRole), so the drag adds no new rule. The tile lifts with a small shadow,
// its slot stays as a shaded placeholder, the champion in the slot under the pointer steps toward the vacated slot, and
// a release settles the tile into place. Escape, a release outside the row or on its own slot cancels. My team never
// drags (a locked ally role has no move action), the candidate rankings never drag, and touch uses the role menu (the
// keyboard route too) because a touch drag would fight the row's sideways scroll and the swipe below.
//
// Pattern 7, swipe actions: on a phone, a sideways swipe on a locked tile (either team) pulls in that pick's existing
// actions, Change and Remove, as a tray over the row that follows the finger and snaps open or closed. Remove always
// needs its own tap; a swipe never removes. Vertical scrolling wins whenever the finger moves more up or down, touches
// that start near a screen edge (Safari's back gesture) or in the bottom home-indicator strip are left to the system,
// and a row that scrolls sideways keeps its own scroll. The tile's corner Change button and the picker's Remove stay
// for the keyboard and for anyone who never swipes.

export const DRAG_START = 5;       // px of pointer travel before a press becomes a drag (a click stays a click)
export const EDGE = 24;            // px from a screen edge where swipes belong to the system
export const HOME_STRIP = 40;      // px from the bottom of the screen: the Home Screen gesture
export const AXIS_LOCK = 10;       // px of travel before a touch commits to an axis

type Rect = { left: number; top: number; right: number; bottom: number };

/** The enemy role slot under the pointer, if any (4px of tolerance around each slot). */
export function slotAt<R extends string>(x: number, y: number, slots: { role: R; rect: Rect }[]): R | undefined {
  return slots.find(({ rect: r }) => x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4)?.role;
}

/** What a release does: confirm the champion in the target role, or nothing (same slot, outside, cancelled). */
export function dropRole<R extends string>(from: R, to: R | undefined): R | undefined {
  return to && to !== from ? to : undefined;
}

/** A touch may start a swipe here: away from the side edges (back gesture) and the bottom strip (Home gesture). */
export function swipeStartOk(x: number, y: number, vw: number, vh: number): boolean {
  return x > EDGE && x < vw - EDGE && y < vh - HOME_STRIP;
}

/** Which way a touch is going once it has moved far enough: sideways only when clearly more sideways than vertical. */
export function axisOf(dx: number, dy: number): "x" | "y" | undefined {
  if (Math.abs(dx) >= AXIS_LOCK && Math.abs(dx) > Math.abs(dy) * 1.4) return "x";
  if (Math.abs(dy) >= AXIS_LOCK) return "y";
  return undefined;
}

/** The tray's offset from its open place (0 = open, width = hidden) while the finger is `dx` from where it started. */
export function trayOffset(dx: number, width: number, wasOpen: boolean): number {
  const base = wasOpen ? 0 : width;
  return Math.min(width, Math.max(0, base + dx));
}

/** Where the tray settles on release: open past 40% of its width or on a quick flick inward, else closed. */
export function traySettles(offset: number, width: number, velocity: number): "open" | "closed" {
  // A flick counts only after real travel (15% of the row), so a quick nudge of a few pixels snaps back at any speed.
  if (velocity < -0.35 && offset < width * 0.85) return "open";
  if (velocity > 0.35 && offset > width * 0.15) return "closed";
  return offset < width * 0.6 ? "open" : "closed";
}
