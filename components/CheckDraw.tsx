// Checkmark draw (alan's motion brief, Dec 18, 2026, pattern 8): after an action really succeeds (the clipboard accepted
// the draft link) a small ring draws, then the tick, beside the result label, which is the message; the mark is extra.
// Only ever rendered for a confirmed success, so a refused copy can never look successful. Stroke drawing on a 14px
// icon (stroke-dashoffset over --dur-draw) is the one paint-only animation the motion standard allows here. Reduced
// motion shows the finished mark.
export function CheckDraw({ size = 14 }: { size?: number }) {
  return (
    <svg className="check-draw" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle className="cd-ring" cx="8" cy="8" r="6.6" pathLength={1} transform="rotate(-90 8 8)" />
      <path className="cd-tick" d="M5.1 8.4 7.2 10.4 11 6.2" pathLength={1} />
    </svg>
  );
}
