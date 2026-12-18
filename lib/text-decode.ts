// Text decode (alan's motion brief, Dec 18, 2026, pattern 3): when the fifth ally pick is locked, the completed draft's
// plan headline in Comp Check resolves from scrambled characters into its words once, left to right. It runs only on
// that deliberate lock: never on load, a shared link, Undo, Restore or a re-render. The real headline stays in the page
// the whole time (screen readers, find-in-page and copy read it; only an aria-hidden copy over it scrambles), and
// champion names, numbers, spaces and punctuation never scramble. Reduced motion shows the headline directly.
// Pure, so every frame is tested without a page.

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz#%&*+<>/\\";

/** Which characters stay as written: champion names (whole words), digits, and anything that is not a letter. */
export function protectedMask(text: string, names: string[] = []): boolean[] {
  const keep = [...text].map((c) => !/\p{L}/u.test(c));
  for (const n of names) {
    if (!n) continue;
    let i = text.indexOf(n);
    while (i >= 0) {
      const before = text[i - 1], after = text[i + n.length];
      if (!(before && /\p{L}/u.test(before)) && !(after && /\p{L}/u.test(after))) for (let k = i; k < i + n.length; k++) keep[k] = true;
      i = text.indexOf(n, i + 1);
    }
  }
  return keep;
}

/** A small deterministic generator, so a frame is the same in a test and on screen. */
const pick = (seed: number, i: number, step: number) => GLYPHS[Math.abs(Math.imul(seed ^ (i * 374761393), 668265263) + step * 2654435761) % GLYPHS.length];

/**
 * The text drawn at `progress` (0 to 1): each scrambling character resolves at its own moment between 30% and 100% of
 * the run, earlier toward the left; until then it shows a glyph that changes every step. At 1 it is the text itself.
 */
export function decodeFrame(text: string, progress: number, keep: boolean[], seed = 7): string {
  if (progress >= 1) return text;
  const chars = [...text], n = chars.length || 1, step = Math.floor(progress * 24);
  return chars.map((c, i) => {
    if (keep[i]) return c;
    const at = 0.3 + 0.6 * (i / n) + 0.1 * (((seed * 31 + i * 17) % 10) / 10);
    return progress >= at ? c : pick(seed, i, step);
  }).join("");
}
