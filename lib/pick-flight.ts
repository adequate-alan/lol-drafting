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
//   - Latest input wins: a second lock, Undo, Clear or leaving the room removes a copy still in the air at once, and
//     so does a scroll, a resize or rotation, or a switch to reduced motion (the copy is fixed to the screen).
//   - Only a lock made from a row whose portrait is on screen and not covered, onto a slot that is the same. A typed pick, a restored draft, a shared link and reduced motion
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

/** The box is the thing drawn at its own centre: not under the pinned summary, the phone header, a menu or a sheet. */
export function uncovered(el: Element): boolean {
  const r = el.getBoundingClientRect();
  const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!at && (el.contains(at) || at.contains(el));
}

let live: { ghost: HTMLElement; hide: Animation[]; off: () => void } | undefined;
/** Removes a copy still in the air (a newer lock, Undo, Clear, a scroll or resize, unmount). The slot already shows the pick. */
export function landNow() {
  const l = live;
  live = undefined;
  if (!l) return;
  l.off();
  l.hide.forEach((a) => a.cancel());
  l.ghost.remove();
}

/**
 * What the row's portrait shows right now, as a detached copy: its loaded picture, or its initials when the picture
 * failed or has not arrived. Taken before the lock, so the copy in the air never depends on an image the slot has yet
 * to load (a slow or refused CDN would show a broken-image glyph or a blank for the whole flight).
 */
export function portraitOf(src: HTMLElement): HTMLElement {
  const copy = src.cloneNode(true) as HTMLElement;
  const real = src.querySelectorAll("img");
  copy.querySelectorAll("img").forEach((img, i) => {
    const r = real[i];
    if (!r || !r.complete || r.naturalWidth === 0) img.remove();
    else { img.loading = "eager"; img.removeAttribute("srcset"); }
  });
  return copy;
}

/**
 * Flies `look` (the row portrait's copy from `portraitOf`, read before the lock) from `from` (that portrait's box)
 * onto `target`, dressed in the target's own size classes. Returns the copy's animation, or undefined when nothing flies.
 */
export function flyPick(from: Box | undefined, target: HTMLElement | null | undefined, look?: HTMLElement) {
  landNow();
  if (!from || !look || !target || reducedMotion() || typeof target.animate !== "function") return undefined;
  // The flight replaces the in-place scale-in (CSS `lock-in` on the portrait or its wrapper), so the destination is
  // measured at rest and the copy lands on exactly the box the portrait keeps. The ring and the shackle still play.
  for (const el of [target, target.parentElement]) el?.getAnimations().forEach((a) => { if ((a as CSSAnimation).animationName === "lock-in") a.cancel(); });
  const r = target.getBoundingClientRect();
  const to = { left: r.left, top: r.top, width: r.width, height: r.height };
  if (!worthFlying(from, to, { width: window.innerWidth, height: window.innerHeight }) || !uncovered(target)) return undefined;
  const cs = getComputedStyle(target);
  const ghost = look;
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  ghost.className = `${target.className} pick-flight`; // the slot's size, radius and role edge; the row's picture
  Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: cs.borderRadius, animation: "none" });
  document.body.appendChild(ghost);
  const ms = tokenMs("--dur-panel", 220);
  // The real portrait's picture stays out of sight until the copy lands on it, so there is never a second portrait;
  // its tile (and the ring the lock draws on it) stays, as the place the pick is travelling to.
  const hide = Array.from(target.children, (c) => c.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms, id: `${FLIGHT_ID}-hold` }));
  const a = ghost.animate([{ transform: flightFrom(from, to) }, { transform: "none" }], { duration: ms, easing: tokenEase("--ease-move"), id: FLIGHT_ID });
  // The lock-in light crosses the portrait as it lands, not over the empty tile it is travelling to (stage light,
  // app/globals.css "stage-sheen"): that one paint-only pass starts when the copy arrives. The slot's ring and key
  // light, which mark the destination, still start with the lock.
  target.closest(".draft-slot")?.getAnimations({ subtree: true }).forEach((s) => { if ((s as CSSAnimation).animationName === "stage-sheen") s.currentTime = -ms; });
  // The copy is fixed to the screen, so anything that moves its destination under it (a scroll, a resize or rotation,
  // the on-screen keyboard) or a switch to reduced motion ends it at once instead of landing on stale coordinates.
  const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : undefined;
  const end = () => { if (live === mine) landNow(); };
  // A scroll that leaves the destination where it is (the pinned summary; the browser's scroll anchoring after the
  // locked row's preview closes) is not a reason to stop: only one that moves the place the copy is flying to.
  const moved = () => { const now = target.getBoundingClientRect(); if (Math.abs(now.left - to.left) > 1 || Math.abs(now.top - to.top) > 1) end(); };
  const off = () => {
    window.removeEventListener("scroll", moved, true);
    window.removeEventListener("resize", end);
    window.visualViewport?.removeEventListener("resize", end);
    mq?.removeEventListener?.("change", end);
  };
  const mine = (live = { ghost, hide, off });
  window.addEventListener("scroll", moved, { capture: true, passive: true });
  window.addEventListener("resize", end, { passive: true });
  window.visualViewport?.addEventListener("resize", end, { passive: true });
  mq?.addEventListener?.("change", end);
  a.finished.then(end, end);
  return a;
}
