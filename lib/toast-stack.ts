// Toast stack (alan's motion brief, Dec 18, 2026, pattern 6): the Draft Room's copy and undo feedback rises into a
// compact stack at the bottom of the screen. Newest in front; up to three show, the older ones as edges behind it.
// Hover, keyboard focus or a tap spreads the stack so each message can be read, and pauses every dismissal timer while
// the visitor is in it. An undo message lives exactly as long as its undo is possible; an error stays until dismissed.
// The button or slot that changed still confirms in place and the page's status line still announces; the stack is
// extra, so it is not a live region. Pure list rules here (the component owns timers and layout).

export type Tone = "success" | "error" | "info";
export type Toast = {
  id: number;
  /** One message per key: a newer copy result or removal replaces the older one instead of piling up. */
  key: string;
  tone: Tone;
  text: string;
  /** Undo and the like. The handler lives in the page; the stack only names it. */
  action?: string;
  /** How long it stays once nobody is reading the stack, in ms; null stays until dismissed (errors). */
  ttl: number | null;
  /** Draw the success check (components/CheckDraw.tsx); only for a confirmed success. */
  check?: boolean;
};

export const MAX_TOASTS = 5;
export const SHOWN = 3;
export const HOLD_MS = 2500;

/** Add a message: it replaces one with the same key and goes to the front; the oldest non-errors fall off past the cap. */
export function pushToast(list: Toast[], t: Toast): Toast[] {
  const next = [...list.filter((x) => x.key !== t.key), t];
  while (next.length > MAX_TOASTS) {
    const i = next.findIndex((x) => x.tone !== "error");
    next.splice(i >= 0 ? i : 0, 1);
  }
  return next;
}

export const dropToast = (list: Toast[], key: string) => (list.some((x) => x.key === key) ? list.filter((x) => x.key !== key) : list);

/**
 * Where each toast sits, newest (last) first: compact stacks the older ones 8px up behind the front one, a little
 * narrower and fainter, and hides those past SHOWN; spread lays every one out above the front one with a 6px gap.
 */
export function stackLayout(heights: number[], spread: boolean): { y: number; scale: number; opacity: number; hidden: boolean }[] {
  const n = heights.length;
  return heights.map((_, idx) => {
    const depth = n - 1 - idx; // 0 = newest
    if (spread) {
      let y = 0;
      for (let k = n - 1; k > idx; k--) y += heights[k] + 6;
      return { y: -y, scale: 1, opacity: 1, hidden: false };
    }
    const hidden = depth >= SHOWN;
    return { y: -8 * Math.min(depth, SHOWN - 1), scale: 1 - 0.04 * Math.min(depth, SHOWN - 1), opacity: hidden ? 0 : 1 - 0.28 * depth, hidden };
  });
}
