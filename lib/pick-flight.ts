// Lock-in handoff (alan, 2027-01-02, "Refine motion": "a coherent short lock-in focal handoff of portrait/selection").
// Locking a candidate from the recommendation list used to make its row vanish from the list while the portrait
// appeared in the slot with a small scale-in: two unconnected events, and on a phone the slot is often off screen.
// Now the portrait itself travels: a copy starts exactly over the row's portrait and lands on the slot's (or, when the
// board is scrolled away, on that role's cell of the pinned summary), so the eye is carried to where the pick now lives
// and the existing lock ring confirms it there. It serves the decision that follows: the drafter is already looking at
// the board when the next role's list arrives.
//   - State first: the lock, role tab, list, focus and announcement are already committed; this only decorates.
//   - One copy, transform only (--dur-panel on --ease-move, the curve for on-screen moves), fixed above the page, inert,
//     aria-hidden, never focusable, removed when it lands. No delay, no overshoot, no trail, no blur.
//   - Latest input wins: a second lock, Undo, Clear or leaving the room removes a copy still in the air at once.
//   - Only a lock made from a row that is on screen. A typed pick, a restored draft, a shared link and reduced motion
//     keep the existing in-place lock (CSS `lock-in` + ring).
import { tokenEase, tokenMs, reducedMotion } from "./panel-motion";

export const FLIGHT_ID = "pick-flight";
export type Box = { left: number; top: number; width: number; height: number };

/** The transform that draws a box of `to`'s size and place over `from` (origin top left). Pure, unit tested. */
export function flightFrom(from: Box, to: Box): string {
  const s = to.width > 0 ? from.width / to.width : 1;
  return `translate(${Math.round((from.left - to.left) * 100) / 100}px, ${Math.round((from.top - to.top) * 100) / 100}px) scale(${Math.round(s * 1000) / 1000})`;
}
/** A flight needs a visible start and end that are not already the same place. */
export function worthFlying(from: Box, to: Box, view: { width: number; height: number }): boolean {
  const seen = (b: Box) => b.width > 0 && b.height > 0 && b.top + b.height > 0 && b.top < view.height && b.left + b.width > 0 && b.left < view.width;
  return seen(from) && seen(to) && Math.hypot(from.left - to.left, from.top - to.top) >= 8;
}

let live: { ghost: HTMLElement; hide: Animation[] } | undefined;
/** Removes a copy still in the air (a newer lock, Undo, Clear, unmount). The slot already shows the pick. */
export function landNow() {
  live?.hide.forEach((a) => a.cancel());
  live?.ghost.remove();
  live = undefined;
}

/**
 * Flies a copy of `target`'s portrait from `from` (the row portrait's box, read before the lock) onto `target`.
 * Returns the copy's animation, or undefined when nothing flies.
 */
export function flyPick(from: Box | undefined, target: HTMLElement | null | undefined) {
  landNow();
  if (!from || !target || reducedMotion() || typeof target.animate !== "function") return undefined;
  const r = target.getBoundingClientRect();
  const to = { left: r.left, top: r.top, width: r.width, height: r.height };
  if (!worthFlying(from, to, { width: window.innerWidth, height: window.innerHeight })) return undefined;
  const cs = getComputedStyle(target);
  const ghost = target.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  ghost.classList.add("pick-flight");
  Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: cs.borderRadius, animation: "none" });
  document.body.appendChild(ghost);
  const ms = tokenMs("--dur-panel", 220);
  // The real portrait's picture stays out of sight until the copy lands on it, so there is never a second portrait;
  // its tile (and the ring the lock draws on it) stays, as the place the pick is travelling to.
  const hide = Array.from(target.children, (c) => c.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms, id: `${FLIGHT_ID}-hold` }));
  const a = ghost.animate([{ transform: flightFrom(from, to) }, { transform: "none" }], { duration: ms, easing: tokenEase("--ease-move"), id: FLIGHT_ID });
  const mine = (live = { ghost, hide });
  const done = () => { if (live === mine) landNow(); else ghost.remove(); };
  a.finished.then(done, done);
  return a;
}
