"use client";
// Directional slide (alan, 2026-12-07, video 4 rule 4): when a ‹ › stepper swaps the content in place (the drawer's
// previous / next champion, Patch Notes' previous / next patch, a game picked in Pro Builds' newest-first strip of recorded
// games, an ordered list where arrow keys step), the new content arrives from the side the user moved
// toward: 14px over --dur-swap (160ms) on the decelerating curve, transform and opacity only. Nothing else slides: a
// tab, a filter or a new selection keeps the plain swap. Reduced motion: the content swaps with no slide.
import { useLayoutEffect, useRef, type DependencyList, type RefObject } from "react";

const DIST = 14, MS = 160, EASE = "cubic-bezier(.16, 1, .3, 1)";

/** Call the returned `mark(dir)` just before a step; when `deps` change, `ref`'s element slides in from that side. */
export function useDirectionalSwap(ref: RefObject<HTMLElement | null>, deps: DependencyList) {
  const pending = useRef<1 | -1 | null>(null);
  useLayoutEffect(() => {
    const d = pending.current;
    pending.current = null;
    const el = ref.current;
    if (!d || !el || typeof el.animate !== "function") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate([{ opacity: 0, transform: `translateX(${d * DIST}px)` }, { opacity: 1, transform: "none" }], { duration: MS, easing: EASE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return (dir: 1 | -1) => { pending.current = dir; };
}
