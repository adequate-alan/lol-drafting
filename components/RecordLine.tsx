"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

// The pro record line of a candidate row (audit H4): one quiet line. When the tags do not fit, the ones that fall off
// are never just cut or faded: a "+N" button says how many more there are and opens the whole line in place.
export function RecordLine({ label, children, name }: { label: string; children: ReactNode[]; name: string }) {
  const line = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(0);
  useLayoutEffect(() => {
    const el = line.current;
    if (!el) return;
    const measure = () => {
      const items = Array.from(el.querySelectorAll<HTMLElement>(":scope > .record-items > *"));
      const top = items[0]?.offsetTop ?? 0;
      setHidden(items.filter((i) => i.offsetTop > top + 2).length);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [children.length]);
  return (
    <span ref={line} className={`sig-line record ${open ? "all" : ""} ${hidden ? "more" : ""}`.replace(/\s+/g, " ").trim()}>
      <span className="record-k">{label}</span>
      <span className="record-items">{children}</span>
      {hidden > 0 && (
        <button type="button" className="record-more" aria-expanded={open} aria-label={open ? `Show less of ${name}'s pro record` : `Show ${hidden} more from ${name}'s pro record`}
          onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>{open ? "less" : `+${hidden}`}</button>
      )}
    </span>
  );
}
