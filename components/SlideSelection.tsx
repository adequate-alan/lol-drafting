"use client";
// Sliding selection (alan, 2026-12-07: "different bars ... when u click on different heading dont flow cleanly just pop
// to the next page"). Tab rows (.tabs, .drawer-tabs, .role-tabs) and segmented controls (.seg) moved their highlight by
// switching it off on one option and on on the next, so the eye lost where it went. This layer, mounted once in the app
// layout, slides one copy of the highlight (the gold underline, or the segment's surface and gold outline) from the old
// option to the new one over --dur-slide, then hands back to the real one. The selection itself still changes at once:
// nothing waits on the slide. The section a tab row switches fades in over --dur-swap (opacity only, no delay), and so
// does the page after a route change. Filters (.seg) and the Draft Room's role tabs slide only: their content is a
// recommendation list, which never fades or staggers. Reduced motion: no slide (movement); the fades stay, as
// everywhere on the site.
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const STRIP = ".tabs, .seg, .drawer-tabs, .role-tabs";
const ITEM = ".tabs > a, .tabs > button, .seg > a, .seg > button, .drawer-tab, .role-tab";
// strips whose content is a section (faded in on a switch); a filter or the Draft Room role list never fades
const SECTION = ".tabs, .drawer-tabs";

type Box = { x: number; y: number; w: number; h: number };

// The Draft Room's role handoff (alan, 2026-12-11): after Lock In moves the room to another role, the locked role's tab
// leaves the strip and the gold underline slides from where it was to the new role's tab, exactly as a click would.
// Called before the lock commits, while the locked tab is still the active one; a no-op until the layer is mounted.
let handoffImpl: ((strip: HTMLElement) => void) | null = null;
export function slideFromActive(strip: HTMLElement | null | undefined) { if (strip) handoffImpl?.(strip); }
type Run = { ind: HTMLElement; strip: HTMLElement; hold: HTMLElement; anim: Animation };

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const token = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
// the build's CSS minifier writes 180ms as .18s
const msOf = (v: string) => { const n = parseFloat(v); return /ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n; };
const kind = (s: Element) => (s.matches(".seg") ? "pill" : "line");
function single(s: Element): HTMLElement | null {
  const on = [...s.children].filter((c) => c.matches(ITEM) && c.classList.contains("active"));
  return on.length === 1 ? (on[0] as HTMLElement) : null;
}
function keyOf(s: Element) {
  if (s.id) return `#${CSS.escape(s.id)}`;
  const l = s.getAttribute("aria-label");
  return l ? `[aria-label="${CSS.escape(l)}"]` : null;
}
// the highlight in viewport coordinates: the whole option for a segment, its bottom border for a tab
function box(it: HTMLElement, k: string): Box {
  const r = it.getBoundingClientRect();
  if (k === "pill") return { x: r.left, y: r.top, w: r.width, h: r.height };
  const h = parseFloat(getComputedStyle(it).borderBottomWidth) || 2;
  return { x: r.left, y: r.bottom - h, w: r.width, h };
}
function fadeIn(el: Element) {
  el.classList.remove("sw-in");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("sw-in");
  el.addEventListener("animationend", () => el.classList.remove("sw-in"), { once: true });
}

export function SlideSelection() {
  const path = usePathname();
  const first = useRef(true);
  // a route change: the page fades in (opacity only)
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const main = document.querySelector("main.main");
    if (main) fadeIn(main);
  }, [path]);

  useEffect(() => {
    let run: Run | null = null;
    const stop = () => {
      if (!run) return;
      const r = run; run = null;
      r.anim.cancel(); r.ind.remove(); r.strip.classList.remove("sw-run"); r.hold.classList.remove("sw-hold");
    };
    function find(strip: HTMLElement, key: string | null, near: DOMRect) {
      if (strip.isConnected) return strip;
      if (!key) return null;
      let best: HTMLElement | null = null, d = Infinity;
      document.querySelectorAll<HTMLElement>(key).forEach((c) => {
        if (!c.matches(STRIP)) return;
        const r = c.getBoundingClientRect();
        if (!r.width) return;
        const dd = Math.abs(r.left - near.left) + Math.abs(r.top - near.top);
        if (dd < d) { d = dd; best = c; }
      });
      return best;
    }
    function begin(it: HTMLElement, keyboard = false) {
      const s0 = it.closest<HTMLElement>(STRIP);
      if (!s0) return;
      const old = single(s0);
      if (!old || (old === it && !keyboard)) return;
      follow(s0, old);
    }
    // waits for the strip's selection to leave `old`, then slides the copy from `old` (or the running copy) to it
    function follow(s0: HTMLElement, old: HTMLElement) {
      const k = kind(s0), sr = s0.getBoundingClientRect(), key = keyOf(s0);
      // a slide still running starts from where its copy is now
      const from: Box = run && run.strip === s0 ? (({ left, top, width, height }) => ({ x: left, y: top, w: width, h: height }))(run.ind.getBoundingClientRect()) : box(old, k);
      const rel = { x: from.x - sr.left, y: from.y - sr.top, w: from.w, h: from.h };
      let frames = 0;
      // React commits the new selection a frame or two later (deferred values, route changes): wait up to ~20 frames
      const tick = () => {
        const s = find(s0, key, sr);
        const now = s && single(s);
        if (!s || !now || (now === old && s === s0)) { if (++frames < 20) requestAnimationFrame(tick); return; }
        land(s, now, k, rel);
      };
      requestAnimationFrame(tick);
    }
    function land(s: HTMLElement, it: HTMLElement, k: string, rel: Box) {
      const sr = s.getBoundingClientRect();
      const from = { x: sr.left + rel.x, y: sr.top + rel.y, w: rel.w, h: rel.h }, to = box(it, k);
      if (Math.abs(to.x - from.x) < 1 && Math.abs(to.w - from.w) < 1) return;
      stop();
      if (s.matches(SECTION)) for (let x = s.nextElementSibling; x; x = x.nextElementSibling) fadeIn(x);
      if (reduced()) return;
      const cs = getComputedStyle(it), ind = document.createElement("span");
      ind.className = "sw-ind";
      ind.setAttribute("aria-hidden", "true");
      if (k === "pill") { ind.style.background = cs.backgroundColor; ind.style.boxShadow = cs.boxShadow; ind.style.borderRadius = cs.borderRadius; }
      else ind.style.background = cs.borderBottomColor;
      s.classList.add("sw-run"); it.classList.add("sw-hold"); s.appendChild(ind);
      // strip coordinates, so the copy scrolls with a strip that scrolls sideways
      const ox = sr.left + s.clientLeft - s.scrollLeft, oy = sr.top + s.clientTop - s.scrollTop;
      const f = (p: Box) => ({ transform: `translate(${p.x - ox}px, ${p.y - oy}px)`, width: `${p.w}px`, height: `${p.h}px` });
      const ms = msOf(token("--dur-slide", "180ms")) || 180;
      const anim = ind.animate([f(from), f(to)], { duration: ms, easing: token("--ease-out", "ease-out"), fill: "forwards" });
      run = { ind, strip: s, hold: it, anim };
      anim.onfinish = () => { if (run && run.ind === ind) stop(); };
    }
    const onClick = (e: MouseEvent) => {
      const it = (e.target as Element | null)?.closest?.<HTMLElement>(ITEM);
      if (it && !(it as HTMLButtonElement).disabled) begin(it);
    };
    const onKey = (e: KeyboardEvent) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      const it = (e.target as Element | null)?.closest?.<HTMLElement>(ITEM);
      if (it) begin(it, true);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    handoffImpl = (strip) => { if (strip.matches(STRIP)) { const old = single(strip); if (old) follow(strip, old); } };
    return () => { handoffImpl = null; stop(); document.removeEventListener("click", onClick, true); document.removeEventListener("keydown", onKey, true); };
  }, []);
  return null;
}
