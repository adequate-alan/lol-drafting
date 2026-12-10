"use client";
import { type RefObject, useEffect, useRef, useState } from "react";

// Phones: keep a champion field's results above the on-screen keyboard (alan, 2026-12-10, real-iPhone test).
// iOS Safari does not shrink the page when the keyboard opens, so a results list sized from the window ran under
// it. While the keyboard is up (the visual viewport is clearly shorter than the window and the page is not
// pinch-zoomed) the list is capped to the room between the field and the keyboard, and a field with too little room
// under it is scrolled up once. Returns undefined everywhere else, so desktop and a closed keyboard are untouched.
const KEYBOARD_MIN = 120; // px the visual viewport must lose before it counts as a keyboard
const ROOM_MIN = 200;     // px of results wanted under the field
const TOP_CLEAR = 124;    // px kept above the field: the top bar and the pinned draft strip

// `list` is the results element (its real top is used: on phones it hangs from the slot, not the field) and `text` is
// what has been typed, so the room is measured again when the results appear or change.
export function useKeyboardRoom(field: RefObject<HTMLElement | null>, list: RefObject<HTMLElement | null>, open: boolean, text = ""): number | undefined {
  const [max, setMax] = useState<number>();
  const scrolled = useRef(false);
  useEffect(() => { if (!open) scrolled.current = false; }, [open]);
  useEffect(() => {
    const vv = typeof window === "undefined" ? null : window.visualViewport;
    if (!open || !vv) { setMax(undefined); return; }
    const fit = () => {
      const el = field.current;
      if (!el || vv.scale > 1.01 || window.innerHeight - vv.height < KEYBOARD_MIN) { setMax(undefined); return; }
      const r = el.getBoundingClientRect();
      const top = list.current?.getBoundingClientRect().top ?? r.bottom + 4;
      let below = vv.offsetTop + vv.height - top - 8;
      if (below < ROOM_MIN && !scrolled.current) {
        scrolled.current = true;
        const by = Math.min(ROOM_MIN - below, r.top - vv.offsetTop - TOP_CLEAR);
        if (by > 0) { window.scrollBy(0, by); below += by; }
      }
      setMax(Math.max(96, Math.round(below)));
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, [open, text, field, list]);
  return max;
}
