// Interruptible panel exits (alan's motion brief, 2026-12-11: "latest input wins; retarget from the current rendered
// state; no queued transitions or stale completions"). The champion drawer and its phone scrim used to leave through a
// CSS keyframe class: re-opening during that exit either restarted the entrance from nothing (a flash) or, for the same
// champion, was lost and the drawer closed anyway. Exits now run as Web Animations that start from whatever is on
// screen, and a re-open turns the same element back from there. Transform and opacity only; reduced motion fades only.

type Frame = { opacity: string; transform: string };

/** The three curves of app/globals.css ("Motion"), as fallbacks where the stylesheet cannot be read (tests, first paint). */
export const EASE = { "--ease-out": "cubic-bezier(.16, 1, .3, 1)", "--ease-in": "cubic-bezier(.4, 0, 1, 1)", "--ease-move": "cubic-bezier(.4, 0, .2, 1)" } as const;
/** True when the visitor asked the system for less motion. */
export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A CSS duration token in ms (the build's minifier writes 160ms as .16s). */
export function tokenMs(name: string, fallback: number) {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(v);
  return Number.isFinite(n) ? (/ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n) : fallback;
}
/** A CSS easing (or any string) token, read from the page so script motion follows the stylesheet's vocabulary. */
export const tokenEase = (name: "--ease-out" | "--ease-in" | "--ease-move", fallback = EASE[name]) =>
  (typeof document !== "undefined" && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback;
const token = tokenEase;

/** What the element shows right now, running animations included. */
export function frameOf(el: Element): Frame {
  const cs = getComputedStyle(el);
  return { opacity: cs.opacity, transform: cs.transform || "none" };
}

/** Moves `el` from where it is on screen to `to`, cancelling whatever was moving it (a CSS entrance or an earlier turn). */
export function retarget(el: HTMLElement | null | undefined, to: Partial<Frame>, ms: number, easing: string, keep = false) {
  if (!el || typeof el.animate !== "function") return undefined;
  const from = frameOf(el);
  el.getAnimations().forEach((a) => a.cancel());
  return el.animate([from, { ...from, ...to }], { duration: ms, easing, fill: keep ? "forwards" : "none" });
}

/** The drawer's way out: toward the side it came from (down on phones), faster than it arrived. */
export function exitPanel(panel: HTMLElement | null, scrim: HTMLElement | null, sheet: boolean) {
  const ms = tokenMs("--dur-panel-out", 160), ease = token("--ease-in");
  const away = reduced() ? "none" : sheet ? "translateY(24px)" : "translateX(24px)";
  retarget(scrim, { opacity: "0" }, ms, ease, true);
  return retarget(panel, { opacity: "0", transform: away }, ms, ease, true);
}

/** A re-open during the exit: back to rest from the current frame, on the arrival curve. */
export function returnPanel(panel: HTMLElement | null, scrim: HTMLElement | null) {
  const ms = tokenMs("--dur-pop", 140), ease = token("--ease-out");
  retarget(scrim, { opacity: "1" }, ms, ease);
  return retarget(panel, { opacity: "1", transform: "none" }, ms, ease);
}
