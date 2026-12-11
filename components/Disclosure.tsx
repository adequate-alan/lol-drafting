"use client";
// Secondary detail behind a summary line (alan, 2026-10-11: new data goes into hover, expansion or a drawer, not new
// permanent panels). `section` gives the summary heading weight; `lazy` renders the body only once opened, so closed
// sections cost nothing and hold no lazy images.
// Smooth height (alan, 2026-12-07, video 4 rule 5): when the user opens one, the content below moves down over
// --dur-select instead of jumping (the body still fades in with pop-in). Only a user's open animates: a section that
// renders open does not, and reduced motion opens and closes at once.
// Interruptible and anchored (alan, 2026-12-11, motion brief pattern 12): closing folds the body back over the same
// 180ms, and a click or key during either motion turns it around from the height it has reached, in the time that
// distance needs, never snapping to an end first. The summary never moves: only the body and what is below it do.
import { useLayoutEffect, useRef, useState } from "react";
import { FOLD_EASE, foldFrames, foldMs } from "@/lib/fold-motion";

export function Disclosure({ summary, meta, children, open: initial = false, section = false, lazy = false, className = "" }: {
  summary: React.ReactNode; meta?: React.ReactNode; children: React.ReactNode;
  open?: boolean; section?: boolean; lazy?: boolean; className?: string;
}) {
  const [open, setOpen] = useState(initial);
  const [closing, setClosing] = useState(false);
  const want = useRef(initial); // where the user asked it to end up
  const grow = useRef(false); // the next open render grows from 0
  const anim = useRef<Animation | null>(null);
  const det = useRef<HTMLDetailsElement>(null);
  const body = useRef<HTMLDivElement>(null);

  const stop = () => { anim.current?.cancel(); anim.current = null; };
  const slide = (el: HTMLElement, start: number, end: number, done?: () => void) => {
    stop();
    const margin = parseFloat(getComputedStyle(el).marginTop) || 0;
    const full = el.scrollHeight;
    const ms = foldMs(start, end, full);
    const a = el.animate(foldFrames(start, end, margin, full), { duration: ms, easing: FOLD_EASE, fill: "forwards" });
    anim.current = a;
    const finish = () => {
      clearTimeout(guard);
      if (anim.current !== a) return;
      anim.current = null;
      done?.();
      a.cancel();
    };
    // A browser that stops sending animation events (a throttled or backgrounded page) still ends the fold.
    const guard = setTimeout(finish, ms + 150);
    a.onfinish = finish;
  };

  useLayoutEffect(() => {
    const el = body.current;
    if (!open || !grow.current || !el || typeof el.animate !== "function") return;
    grow.current = false;
    slide(el, 0, el.scrollHeight);
  }, [open]);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    const d = det.current, el = body.current;
    if (!d) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!want.current) {
      want.current = true;
      setClosing(false);
      if (anim.current && el && !still) { slide(el, el.getBoundingClientRect().height, el.scrollHeight); return; } // turn a fold around
      grow.current = !still;
      d.open = true;
      setOpen(true);
      return;
    }
    want.current = false;
    if (!el || still || typeof el.animate !== "function") { stop(); d.open = false; return; }
    setClosing(true);
    slide(el, el.getBoundingClientRect().height, 0, () => { setClosing(false); d.open = false; });
  };

  return (
    <details ref={det} className={`disclosure ${section ? "section" : ""} ${closing ? "closing" : ""} ${className}`.replace(/\s+/g, " ").trim()}
      open={initial || undefined}
      onToggle={(e) => {
        const isOpen = e.currentTarget.open;
        if (isOpen) want.current = true; // also when find-in-page opens it
        else { want.current = false; stop(); setClosing(false); }
        setOpen(isOpen);
      }}>
      <summary onClick={toggle}>
        {summary}{meta != null && <span className="meta">{meta}</span>}
      </summary>
      {(!lazy || open) && <div ref={body} className="disclosure-body">{children}</div>}
    </details>
  );
}
