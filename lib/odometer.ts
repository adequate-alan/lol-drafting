// Number odometer (alan's motion brief, Dec 18, 2026, pattern 2): a count the drafter watches ("n/5 locked", "n enemy",
// the bans' "n/10") rolls each changed digit vertically to its new value, so the eye reads which way it moved. Each
// digit is a column of 0-9 drawn by CSS (::before content, so find-in-page, copy and screen readers see only the real
// number, which sits beside it in a visually hidden span). The value changes at once; a change mid-roll continues from
// the offset on screen. Never on first paint; reduced motion shows the final digit directly. Tabular digits, so the
// width stays put (a new digit place, 9 to 10, is the one width change). Not for tables, scores or win rates.

/** The digits of a whole, non-negative count, most significant first. */
export function digitsOf(n: number): number[] {
  return String(Math.max(0, Math.trunc(n))).split("").map(Number);
}

/** The strip offset that shows `d`, as a share of one digit's height (the strip holds 0-9 top to bottom). */
export const offsetOf = (d: number) => -d;

/** Columns keyed from the right (ones, tens, ...), so adding a digit place keeps every existing column in its column. */
export function columns(n: number): { key: string; digit: number }[] {
  const ds = digitsOf(n);
  return ds.map((digit, i) => ({ key: `p${ds.length - 1 - i}`, digit }));
}
