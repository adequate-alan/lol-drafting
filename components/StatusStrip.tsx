"use client";
// The Draft Room header's comp status (alan, 2026-12-08). On a phone the status keeps to one line; when more badges
// than fit are showing, the line scrolls sideways instead of adding a row. So that nothing is hidden silently, a strip
// that overflows fades at the edge that has more, is named for assistive tech, and takes keyboard focus so the arrow
// keys scroll it. A strip that fits is plain content: no focus stop, no fade. Screen readers read every badge either way.
import { useEffect, useRef, useState } from "react";

export function StatusStrip({ children }: { children: React.ReactNode }) {
  const el = useRef<HTMLSpanElement>(null);
  const [more, setMore] = useState<"" | "end" | "start" | "both">("");
  useEffect(() => {
    const s = el.current;
    if (!s) return;
    const read = () => {
      const over = s.scrollWidth - s.clientWidth > 1;
      const start = over && s.scrollLeft > 1, end = over && s.scrollLeft + s.clientWidth < s.scrollWidth - 1;
      setMore(start && end ? "both" : start ? "start" : end ? "end" : "");
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(s);
    const mo = new MutationObserver(read);
    mo.observe(s, { childList: true, subtree: true, characterData: true });
    s.addEventListener("scroll", read, { passive: true });
    return () => { ro.disconnect(); mo.disconnect(); s.removeEventListener("scroll", read); };
  }, []);
  return (
    <span ref={el} className="draft-status" data-more={more || undefined}
      {...(more ? { tabIndex: 0, role: "group", "aria-label": "Comp status, scrolls sideways" } : {})}>
      {children}
    </span>
  );
}
