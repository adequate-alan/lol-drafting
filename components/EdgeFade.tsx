"use client";
// Masked scroll edges (alan, 2026-12-07, visual polish audit). Tab rows and option strips that scroll sideways (mostly
// on phones: the Synergies report tabs, the Meta role filter, the Draft Room's starting views) used to end in a hard
// cut, so nothing said more options were there. This layer marks each such strip with the sides that have more to
// scroll to (`data-fade="l"`, `"r"` or `"l r"`); app/globals.css fades those edges. A strip that fits, or has been
// scrolled to an end, gets no fade on that side, so nothing visible is ever dimmed. Data tables never get one (a fade
// would dim real numbers). Mounted once in the app layout.
import { useEffect } from "react";

// The strips that scroll sideways. Data tables (.table-wrap) and build timelines are deliberately not here.
const STRIPS = ".tabs, .seg, .drawer-tabs";

function mark(el: HTMLElement) {
  const max = el.scrollWidth - el.clientWidth;
  const sides = max > 1 ? [el.scrollLeft > 1 ? "l" : "", el.scrollLeft < max - 1 ? "r" : ""].filter(Boolean).join(" ") : "";
  if (sides) { if (el.dataset.fade !== sides) el.dataset.fade = sides; }
  else if (el.dataset.fade !== undefined) delete el.dataset.fade;
}

export function EdgeFade() {
  useEffect(() => {
    let raf = 0;
    const all = () => { raf = 0; document.querySelectorAll<HTMLElement>(STRIPS).forEach(mark); };
    const soon = () => { if (!raf) raf = requestAnimationFrame(all); };
    const onScroll = (e: Event) => { const t = e.target; if (t instanceof HTMLElement && t.matches(STRIPS)) mark(t); };
    const mo = new MutationObserver(soon);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.fonts?.ready.then(soon);
    soon();
    return () => { mo.disconnect(); window.removeEventListener("resize", soon); window.removeEventListener("scroll", onScroll, { capture: true }); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
