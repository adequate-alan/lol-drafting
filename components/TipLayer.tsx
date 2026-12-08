"use client";
// Site-wide themed tooltips for plain-text hints. Markup keeps writing `title="…"` (screen readers still read it as the
// element's description); this layer renders it in the shared `.popover.tip` surface instead of the browser's gray
// bubble: after a short hover with a mouse, on keyboard focus, or on a tap of a non-interactive element on touch.
// While the themed tip owns an element, its `title` is parked so the native bubble never shows on top; it is put back
// as soon as the pointer leaves. Rich or interactive content uses <Popover> (components/Popover.tsx) instead.
import { useEffect, useState } from "react";
import { PopoverSurface } from "./Popover";
import { useLeave } from "./useLeave";
import { hoverEnter, hoverLeave, watchPointer } from "@/lib/hover-intent";

// Skip delay (alan, 2026-12-07, video 4 rule 8): once one tip has shown, the next opens after SWITCH_MS, with no
// entrance, as long as the pointer reaches it within WARM_MS of the last tip closing (crossing the gap between two
// icons no longer restarts the full delay).
const SHOW_MS = 300, SWITCH_MS = 60, WARM_MS = 400;
const INTERACTIVE = "a[href], button, input, select, textarea, summary, label, [role='button'], [role='tab'], [tabindex]:not([tabindex='-1'])";

export function TipLayer() {
  const [tip, setTip] = useState<{ el: HTMLElement; text: string; warm: boolean }>();
  useEffect(() => {
    watchPointer();
    const parked = new WeakMap<Element, string>();
    let current: HTMLElement | undefined;
    let shown = false;
    let warmUntil = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const restore = (el: HTMLElement) => {
      const t = parked.get(el);
      parked.delete(el);
      // React may have written a new title meanwhile; keep that one.
      if (t != null && !el.hasAttribute("title")) el.setAttribute("title", t);
    };
    const hide = () => {
      clearTimeout(timer);
      if (current) { restore(current); hoverLeave(current); }
      current = undefined;
      if (shown) warmUntil = Date.now() + WARM_MS;
      shown = false;
      setTip(undefined);
    };
    // Takes the element over (its native title is parked at once, so the browser's own bubble never shows) without
    // opening anything yet.
    const claim = (el: HTMLElement, text: string, park: boolean) => {
      if (current && current !== el) { restore(current); hoverLeave(current); }
      if (park) { parked.set(el, text); el.removeAttribute("title"); }
      current = el;
      clearTimeout(timer);
    };
    const show = (el: HTMLElement, text: string, park: boolean, delay: number, warm = false) => {
      claim(el, text, park);
      timer = setTimeout(() => { shown = true; setTip({ el, text: text.trim(), warm }); }, delay);
    };
    const titled = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>("[title]") : null);

    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (current?.contains(e.target as Node)) {
        // Inside the current element, a nested title takes over.
        const inner = titled(e.target);
        if (!inner || inner === current || !current.contains(inner)) return;
      }
      const el = titled(e.target);
      if (!el) { if (current) hide(); return; }
      const text = el.getAttribute("title") ?? "";
      if (!text.trim()) return;
      // The mouse came here: the delay starts now. The content moved under a still mouse (a list re-ranked): the delay
      // starts on the next movement, if the mouse is still on it (lib/hover-intent.ts).
      const wasShown = shown;
      let started = false;
      claim(el, text, true);
      hoverEnter(e, el, () => {
        started = true;
        if (current !== el) return;
        const warm = shown || Date.now() < warmUntil;
        show(el, text, false, warm ? SWITCH_MS : SHOW_MS, warm);
      });
      // Waiting for movement: a tip still up belongs to something that is no longer under the mouse.
      if (!started && wasShown) { shown = false; warmUntil = Date.now() + WARM_MS; setTip(undefined); }
    };
    const out = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !current) return;
      const to = e.relatedTarget as Node | null;
      if (!to || !current.contains(to)) hide();
    };
    const focusIn = (e: FocusEvent) => {
      const el = e.target instanceof HTMLElement && e.target.matches(":focus-visible") ? e.target : null;
      const text = el?.getAttribute("title");
      if (el && text?.trim()) show(el, text, false, SWITCH_MS);
    };
    const down = (e: PointerEvent) => {
      const el = titled(e.target);
      // Touch has no hover: a tap on plain text with a hint shows it; a tap on a control does what the control does.
      // `data-tip-tap` marks a focusable element whose hint is its only action (a chart segment): a tap shows it too.
      // A control that is off (`aria-disabled`, components/whyOff.ts) has nothing to do on a tap, so the tap shows its reason.
      if (e.pointerType !== "mouse" && el && (!el.closest(INTERACTIVE) || el.hasAttribute("data-tip-tap") || el.getAttribute("aria-disabled") === "true") && el !== current) {
        show(el, el.getAttribute("title") ?? "", false, 0);
        return;
      }
      hide();
    };
    // A tap that just put a tip on the element taking focus keeps it (the previous control losing focus must not hide it).
    const focusOut = (e: FocusEvent) => { if (current && e.relatedTarget === current) return; hide(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && current) hide(); };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", focusOut);
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    return () => {
      hide();
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", focusOut);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, { capture: true });
    };
  }, []);
  const shown = useLeave(tip);
  if (!shown.shown) return null;
  return (
    <PopoverSurface anchor={shown.shown.el} role="tooltip" className={shown.shown.warm ? "tip warm" : "tip"} align="center" onAway={() => setTip(undefined)} leaving={shown.leaving} onGone={shown.end}>
      {shown.shown.text}
    </PopoverSurface>
  );
}
