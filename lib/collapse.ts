// Delete collapse (alan's motion brief, Dec 18, 2026, pattern 10): removing an entry from a list that closes up (the
// Draft Room's bans) takes it out of the state at once; a stand-in copy fades where it was while the entries after it
// glide into the space from where they were drawn. Fixed places never collapse: clearing a role slot leaves the slot.
// A second removal mid-glide measures what is on screen and continues from there. Reduced motion: none of it.
import { tokenMs } from "./panel-motion";

export type Snapshot = { rects: Map<Element, DOMRect>; ghost?: { el: HTMLElement; rect: DOMRect } };

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Record where the list's items are drawn now (running glides included) and copy the entry about to go. */
export function snapshot(list: HTMLElement | null, items: string, leaving: HTMLElement | null): Snapshot | undefined {
  if (!list || reduced()) return undefined;
  const rects = new Map<Element, DOMRect>();
  list.querySelectorAll(items).forEach((el) => rects.set(el, el.getBoundingClientRect()));
  return { rects, ghost: leaving ? { el: leaving.cloneNode(true) as HTMLElement, rect: leaving.getBoundingClientRect() } : undefined };
}

/** The offset an item glides from: its old drawn place minus its new one. */
export const glideFrom = (was: { left: number; top: number }, now: { left: number; top: number }) => ({ dx: was.left - now.left, dy: was.top - now.top });

/** After the commit: fade the stand-in where the entry was, glide every item that moved from its old place. */
export function collapse(list: HTMLElement | null, s: Snapshot | undefined) {
  if (!list || !s) return;
  const box = list.getBoundingClientRect();
  if (s.ghost && typeof s.ghost.el.animate === "function") {
    const g = s.ghost.el;
    g.classList.add("collapse-ghost");
    g.setAttribute("aria-hidden", "true");
    g.inert = true;
    g.style.left = `${s.ghost.rect.left - box.left + list.scrollLeft}px`;
    g.style.top = `${s.ghost.rect.top - box.top + list.scrollTop}px`;
    g.style.width = `${s.ghost.rect.width}px`;
    list.appendChild(g);
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: tokenMs("--dur-select", 140), easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" })
      .finished.then(() => g.remove(), () => g.remove());
  }
  const dur = tokenMs("--dur-slide", 180);
  s.rects.forEach((was, el) => {
    if (!el.isConnected || !(el instanceof HTMLElement) || typeof el.animate !== "function") return;
    el.getAnimations().filter((a) => a.id === "collapse").forEach((a) => a.cancel());
    const { dx, dy } = glideFrom(was, el.getBoundingClientRect());
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: dur, easing: "cubic-bezier(.4, 0, .2, 1)", id: "collapse" });
  });
}
