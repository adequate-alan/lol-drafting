import type { SyntheticEvent } from "react";
import { tokenEase, tokenMs } from "./panel-motion";

/** Sources that have already loaded on this page: they never fade again (re-renders, cached icons, the next game). */
const seen = new Set<string>();

/**
 * onLoad handler: the first time an icon's image arrives it fades in over --dur-select (Dec 7, five-tool improvement pass; it was a literal 120ms until 2027-01-02).
 * A Web Animation on the element, so React's className stays untouched; skipped with reduced motion.
 */
export function fadeInOnce(e: SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  const src = img.currentSrc || img.src;
  if (!src || seen.has(src)) return;
  seen.add(src);
  if (typeof window === "undefined" || typeof img.animate !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs("--dur-select", 140), easing: tokenEase("--ease-out") });
}
