// Shared motion helpers (alan, 2026-10-12). Durations and easing live as tokens in app/globals.css ("Motion"); scripts
// that scroll or animate read the visitor's reduced-motion preference here so JS motion follows the same rule as CSS.

/** True when the visitor asked the system for less motion. */
const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** "smooth" for programmatic scrolling, or an instant jump under reduced motion. */
export const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? "auto" : "smooth");

/**
 * A refused keyboard action (alan, 2026-12-08: Enter on a champion that is already locked): the field shakes once,
 * ±4px, two cycles over 240ms. It is extra: the reason is always shown and announced as text, and reduced motion skips
 * the shake. Never call it while the visitor is only typing.
 */
export const shakeOnce = (el: HTMLElement | null | undefined) => {
  if (!el || prefersReducedMotion() || typeof el.animate !== "function") return;
  el.animate({ transform: ["none", "translateX(-4px)", "translateX(4px)", "translateX(-4px)", "translateX(4px)", "none"] }, { duration: 240, easing: "linear" });
};

/**
 * The champion a typed name matches exactly when it is already locked on either team (alan, 2026-12-08). Enter then
 * locks nothing instead of the next name that happens to contain the letters ("Vi" with Vi locked used to lock Viktor
 * or Anivia); arrowing to another option first still locks that option.
 */
export const takenExact = (q: string, byName: Map<string, string>, taken: string[]) => {
  const id = q ? byName.get(q) : undefined;
  return id && taken.includes(id) ? id : undefined;
};

/**
 * A new filter, sort or search shows its results from the first row (alan, 2026-10-16): the results' own scroll box goes
 * back to the top, the page itself stays where it is. Opening a row or a game never calls this.
 */
export const resultsToTop = (selector: string) => {
  const box = typeof document === "undefined" ? null : document.querySelector(selector);
  if (box && box.scrollTop) box.scrollTop = 0;
};
