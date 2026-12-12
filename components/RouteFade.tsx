"use client";
// Section switches crossfade (lib/route-fade.ts; alan, 2026-12-12). Mounted once in the app layout.
// - A press on a link to another section dims `main.main` from what is drawn now to DIM over LEAVE_MS (ease-in), so the
//   press answers at once even while the next section's data loads. The link itself is never delayed.
// - The commit that brings the new section in (same React commit as the new DOM, so the first painted frame of the new
//   section is already dimmed) raises it from the opacity on screen to 1 over ENTER_MS (ease-out). Back / Forward have
//   no press, so they rise from DIM.
// - Latest input wins: a second press or a Back mid-fade restarts from the drawn opacity; nothing queues.
// - Moves within a section, filters and data refreshes are not route switches and never fade here.
// Reduced motion keeps the short opacity fade, as everywhere on the site; nothing moves.
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { BASE_PATH } from "@/lib/site";
import { DIM, ENTER_MS, GIVE_UP_MS, LEAVE_MS, enterFrom, msFor, switchesSection } from "@/lib/route-fade";

const main = () => document.querySelector<HTMLElement>("main.main");
const drawn = (el: HTMLElement) => parseFloat(getComputedStyle(el).opacity);
const ease = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export function RouteFade() {
  const path = usePathname();
  const prev = useRef(path);
  const anim = useRef<Animation | null>(null);
  const leaving = useRef(false);
  const giveUp = useRef(0);

  const run = (el: HTMLElement, from: number, to: number, ms: number, easing: string) => {
    anim.current?.cancel();
    if (typeof el.animate !== "function") return;
    const a = el.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing, fill: "forwards" });
    anim.current = a;
    // a finished arrival hands opacity back to the stylesheet (no lingering fill, no stacking context left behind)
    if (to === 1) a.onfinish = () => { if (anim.current === a) { a.cancel(); anim.current = null; } };
  };

  // The press: dim the outgoing section.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !switchesSection(location.pathname, url.pathname, BASE_PATH)) return;
      const el = main();
      if (!el) return;
      leaving.current = true;
      const now = drawn(el);
      run(el, now, DIM, msFor(now, DIM, LEAVE_MS), ease("--ease-in", "cubic-bezier(.4, 0, 1, 1)"));
      window.clearTimeout(giveUp.current);
      giveUp.current = window.setTimeout(() => {
        const m = main();
        if (!leaving.current || !m) return;
        leaving.current = false;
        run(m, drawn(m), 1, ENTER_MS, ease("--ease-out", "ease-out"));
      }, GIVE_UP_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); window.clearTimeout(giveUp.current); anim.current?.cancel(); };
  }, []);

  // The arrival: in the commit that brings the new section, before it is painted.
  useLayoutEffect(() => {
    const from = prev.current;
    prev.current = path;
    if (from === path) return;
    const wasLeaving = leaving.current;
    leaving.current = false;
    window.clearTimeout(giveUp.current);
    const el = main();
    if (!el) return;
    if (!switchesSection(from, path)) {
      // a move inside a section: give back any dim a press started, never fade the content again
      if (wasLeaving) run(el, drawn(el), 1, msFor(drawn(el), 1, ENTER_MS), ease("--ease-out", "ease-out"));
      return;
    }
    const start = enterFrom(drawn(el), wasLeaving);
    run(el, start, 1, msFor(start, 1, ENTER_MS), ease("--ease-out", "ease-out"));
  }, [path]);

  return null;
}
