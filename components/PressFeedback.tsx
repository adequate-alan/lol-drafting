"use client";
// Press feedback for keyboard and touch (alan's motion brief, 2026-12-11, pattern 1). The .97 press on `.btn` and
// `.icon-btn` (DESIGN.md, video 4 rule 2) came from :active, which a mouse and the Space key set but Enter does not, and
// which iOS Safari only applies once the page has a touchstart listener. This layer, mounted once in the app layout,
// marks the button an Enter or Space press is on (`.kb-press`, same scale and timings as :active) until the key comes
// up, and adds the one passive touchstart listener iOS needs. The action itself is untouched: the browser still clicks
// on keydown (Enter) or keyup (Space) exactly as before. Reduced motion: the CSS drops the scale.
import { useEffect } from "react";

const PRESSABLE = ".btn, .icon-btn";

export function PressFeedback() {
  useEffect(() => {
    let held: Element | null = null;
    const release = () => { held?.classList.remove("kb-press"); held = null; };
    const down = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== "Enter" && e.key !== " ") || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = (e.target as Element | null)?.closest?.(PRESSABLE);
      if (!el || el !== e.target || el.matches(":disabled, [aria-disabled='true']")) return;
      release();
      held = el;
      el.classList.add("kb-press");
    };
    const touch = () => {};
    document.addEventListener("keydown", down, true);
    document.addEventListener("keyup", release, true);
    window.addEventListener("blur", release);
    document.addEventListener("focusout", release, true);
    document.addEventListener("touchstart", touch, { passive: true });
    return () => {
      release();
      document.removeEventListener("keydown", down, true);
      document.removeEventListener("keyup", release, true);
      window.removeEventListener("blur", release);
      document.removeEventListener("focusout", release, true);
      document.removeEventListener("touchstart", touch);
    };
  }, []);
  return null;
}
