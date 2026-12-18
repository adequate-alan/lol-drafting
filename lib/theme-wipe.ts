// Theme wipe (alan's motion brief, Dec 18, 2026, pattern 1 "dark-mode wipe"): a manual theme switch reveals the new
// theme from the toggle with a soft, irregular edge and a few droplets ahead of it, until it covers the farthest corner.
// The theme itself flips at once (data-theme, the button's label, localStorage); only a View Transition snapshot of the
// new page is masked open over the old one. A second press mid-wipe reverses the same mask from where it is, so the
// latest press always wins and nothing restarts from the first frame. Where masks or View Transitions are missing the
// old 200ms crossfade stays as the fallback; reduced motion, a hidden tab and the first load switch with no motion.
// Pure geometry here, so it is tested without a page.

/** The mask image: one irregular blob (its inner edge never closer than BLOB_INNER of the tile's half-size) and five
 *  small droplets outside it, softened by a small blur that grows with the tile, so the edge reads soft at full size. */
export const BLOB_INNER = 0.45;
export const WIPE_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.4"/></filter><g filter="url(#s)" fill="#000">'
  + '<path d="M100 36c14 0 22 9 33 10 12 1 24 6 25 19 1 10-6 16-4 26 2 11 13 17 10 30-3 12-15 14-22 22-8 9-11 23-26 23-13 0-18-11-29-13-12-2-27 2-34-9-7-10 1-21-1-31-2-11-12-18-9-30 3-13 17-15 26-23 9-9 17-24 31-24z"/>'
  + '<circle cx="164" cy="44" r="5"/><circle cx="34" cy="146" r="4"/><circle cx="172" cy="150" r="3.2"/><circle cx="40" cy="38" r="3"/><circle cx="104" cy="180" r="3.6"/>'
  + '</g></svg>',
)}")`;

/** The distance from (x, y) to the farthest corner of a w × h viewport. */
export function farthestCorner(x: number, y: number, w: number, h: number): number {
  return Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
}

/** Mask size and position frames for a wipe from (x, y): from nothing to a tile whose blob covers the farthest corner. */
export function wipeFrames(x: number, y: number, w: number, h: number): { maskSize: string[]; maskPosition: string[] } {
  const end = Math.ceil((farthestCorner(x, y, w, h) / BLOB_INNER) * 2) + 2; // tile size whose inner blob edge passes the corner
  const at = (s: number) => `${Math.round(x - s / 2)}px ${Math.round(y - s / 2)}px`;
  return { maskSize: ["0px 0px", `${end}px ${end}px`], maskPosition: [at(0), at(end)] };
}

/** A wipe can run here: View Transitions, CSS masks and the pseudo-element option of Element.animate. */
export function canWipe(doc: Document | undefined = typeof document === "undefined" ? undefined : document): boolean {
  if (!doc || !("startViewTransition" in doc)) return false;
  const css = (globalThis as { CSS?: { supports?: (p: string, v: string) => boolean } }).CSS;
  return !!css?.supports?.("mask-size", "1px 1px") && typeof doc.documentElement.animate === "function";
}
