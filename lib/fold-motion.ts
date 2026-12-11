// Height fold for Disclosure (alan, 2026-12-11, motion brief pattern 12: interruptible). Pure so it can be tested:
// the keyframes run from the height the body has now to where it is going, and the time scales with the distance left,
// so turning a fold around halfway takes half the time instead of restarting the whole 180ms.
export const FOLD_MS = 180;
export const FOLD_MIN_MS = 60;
export const FOLD_EASE = "cubic-bezier(.16, 1, .3, 1)";

/** Time for a fold from `start` to `end` px when the open body is `full` px tall. */
export function foldMs(start: number, end: number, full: number): number {
  if (full <= 0) return FOLD_MIN_MS;
  const share = Math.min(1, Math.abs(end - start) / full);
  return Math.round(Math.max(FOLD_MIN_MS, FOLD_MS * share));
}

/** Keyframes for the body: height and its top margin move together, so nothing jumps when the fold ends. */
export function foldFrames(start: number, end: number, margin: number, full: number): Keyframe[] {
  const m = (h: number) => (full > 0 ? margin * Math.min(1, h / full) : 0);
  return [
    { height: `${start}px`, marginTop: `${m(start)}px`, overflow: "hidden" },
    { height: `${end}px`, marginTop: `${m(end)}px`, overflow: "hidden" },
  ];
}
