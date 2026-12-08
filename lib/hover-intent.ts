// A hover only counts when the mouse moved (alan, 2026-12-08). When content changes under a pointer that is not
// moving (the candidate list re-ranks after a lock, a page scrolls or re-renders), the browser still reports the
// pointer "entering" whatever is now beneath it. A tooltip, evidence card or champion card must not open from that:
// it waits for the next real movement, and opens only if the pointer is still on the element then. Keyboard focus and
// touch never come through here.
type Point = { clientX: number; clientY: number };

/** Positions closer than this are the same place (a re-reported position can differ by a fraction of a pixel). */
const STILL_PX = 0.5;

export function createHoverIntent() {
  let x = Number.NaN, y = Number.NaN;
  const waiting = new Map<Element, () => void>();
  const step = (p: Point) => {
    const moved = !(Math.abs(p.clientX - x) < STILL_PX && Math.abs(p.clientY - y) < STILL_PX);
    x = p.clientX; y = p.clientY;
    return moved;
  };
  return {
    /** Call for every mouse `pointermove`. Starts whatever was waiting on elements the pointer is still over. */
    move(p: Point, isOver: (el: Element) => boolean) {
      if (!step(p) || !waiting.size) return;
      const ready = [...waiting];
      waiting.clear();
      for (const [el, start] of ready) if (isOver(el)) start();
    },
    /** Call when the mouse enters `el`. Runs `start` now if the mouse moved there, otherwise on its next movement. */
    enter(p: Point, el: Element, start: () => void) {
      if (step(p)) { waiting.delete(el); start(); } else waiting.set(el, start);
    },
    leave(el: Element) { waiting.delete(el); },
  };
}

const shared = createHoverIntent();
let watching = false;
/** Follows the mouse for the whole page. Called once by the site-wide TipLayer. */
export function watchPointer() {
  if (watching || typeof document === "undefined") return;
  watching = true;
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") shared.move(e, (el) => el.isConnected && el.matches(":hover"));
  }, { capture: true, passive: true });
}
export const hoverEnter = shared.enter;
export const hoverLeave = shared.leave;
