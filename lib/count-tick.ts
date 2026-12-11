// Count change cue (alan's motion brief, Dec 11, 2026, pattern 3 "counters"): when a count the user is watching changes
// ("2/5 locked", "1 enemy", the bans' "3/10"), the new number arrives 4px from the side it moved toward (up when it
// grows, down when it shrinks) while fading in, over --dur-swap. Nothing around it moves (tabular digits, same width).
// Never on first paint; reduced motion keeps only the fade. Pure, so the frames are tested without a page.
export const TICK_PX = 4;

/** Keyframes for a number that changed from `from` to `to`; none when it did not change. */
export function tickFrames(from: number, to: number, reduced: boolean): Keyframe[] | null {
  if (from === to) return null;
  if (reduced) return [{ opacity: 0.35 }, { opacity: 1 }];
  const dy = to > from ? TICK_PX : -TICK_PX; // grows: rises into place from below
  return [{ opacity: 0.35, transform: `translateY(${dy}px)` }, { opacity: 1, transform: "none" }];
}
