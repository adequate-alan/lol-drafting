"use client";
// Secondary detail behind a summary line (alan, 2026-10-11: new data goes into hover, expansion or a drawer, not new
// permanent panels). `section` gives the summary heading weight; `lazy` renders the body only once opened, so closed
// sections cost nothing and hold no lazy images.
// Smooth height (alan, 2026-12-07, video 4 rule 5): when the user opens one, the content below moves down over
// --dur-select instead of jumping (the body still fades in with pop-in). Only a user's open animates: a section that
// renders open does not, closing stays instant, and reduced motion opens at once.
import { useLayoutEffect, useRef, useState } from "react";

const GROW_MS = 180, EASE = "cubic-bezier(.16, 1, .3, 1)";

export function Disclosure({ summary, meta, children, open: initial = false, section = false, lazy = false, className = "" }: {
  summary: React.ReactNode; meta?: React.ReactNode; children: React.ReactNode;
  open?: boolean; section?: boolean; lazy?: boolean; className?: string;
}) {
  const [open, setOpen] = useState(initial);
  const user = useRef(false);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!open || !user.current || !el || typeof el.animate !== "function") return;
    user.current = false;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const h = el.getBoundingClientRect().height;
    el.animate([{ height: "0px", overflow: "hidden" }, { height: `${h}px`, overflow: "hidden" }], { duration: GROW_MS, easing: EASE });
  }, [open]);
  return (
    <details className={`disclosure ${section ? "section" : ""} ${className}`.trim()} open={initial || undefined}
      onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary onClick={() => { user.current = true; }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") user.current = true; }}>
        {summary}{meta != null && <span className="meta">{meta}</span>}
      </summary>
      {(!lazy || open) && <div ref={body} className="disclosure-body">{children}</div>}
    </details>
  );
}
