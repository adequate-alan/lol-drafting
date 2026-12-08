// Comp Check timing (alan, 2026-12-08, audit T2): the three bars were all gold, so the strongest phase did not stand
// out. Only the strongest phase is gold and bold now. "Strongest" is relative to this composition's own phases, never a
// claim that the phase is strong: a 2/5 can be the strongest of 1, 2, 1, and its bar is still two fifths long. Two
// phases tied for the top are both marked; three equal phases mark none (there is no strongest).
export type Phase = "early" | "mid" | "late";
export const PHASES: readonly Phase[] = ["early", "mid", "late"];
export const PHASE_LABEL: Record<Phase, string> = { early: "Early", mid: "Mid", late: "Late" };

/** The phase or phases with the highest value, empty when all three are equal. Display only: reads the values, changes nothing. */
export function strongestPhases(timing: Record<Phase, number>): Phase[] {
  const top = Math.max(...PHASES.map((k) => timing[k]));
  const at = PHASES.filter((k) => timing[k] === top);
  return at.length === PHASES.length ? [] : at;
}

/** The same fact in words, for screen readers (the visual cue is weight and colour). */
export function strongestText(timing: Record<Phase, number>): string {
  const s = strongestPhases(timing);
  if (!s.length) return "No phase is stronger than the others for this composition.";
  const names = s.map((k) => `${PHASE_LABEL[k]} (${timing[k]} of 5)`);
  return s.length === 1 ? `Strongest phase for this composition: ${names[0]}.` : `Strongest phases for this composition, tied: ${names.join(" and ")}.`;
}
