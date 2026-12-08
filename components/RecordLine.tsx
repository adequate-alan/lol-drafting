"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

// The pro record line of a candidate row (audit H4): one quiet line. When the tags do not fit, the ones that fall off
// are never just cut or faded: a "+N" button says how many more there are and opens the whole line in place.
export function RecordLine({ label, children, name }: { label: string; children: ReactNode[]; name: string }) {
  const line = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(0);
  // Count the tags that wrapped off the first line and, while the line is shut, take them out of the tab order and the
  // accessibility tree (`inert`): a clipped tag must never hold focus nobody can see. Measured after every render, so a
  // re-rank, new evidence or a different champion in the same row keeps the count right.
  const measure = () => {
    const el = line.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>(":scope > .record-items > *"));
    const top = items[0]?.offsetTop ?? 0;
    let n = 0;
    for (const i of items) {
      const off = i.offsetTop > top + 2;
      if (off) n++;
      i.inert = off && !open;
    }
    setHidden(n);
    if (n === 0 && open) setOpen(false);
  };
  useLayoutEffect(measure);
  // Width changes and late web fonts move the wrap point too.
  useLayoutEffect(() => {
    const el = line.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const items = el.querySelector(".record-items");
    if (items) ro.observe(items);
    let live = true;
    document.fonts?.ready.then(() => { if (live) measure(); });
    return () => { live = false; ro.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <span ref={line} className={`sig-line record ${open ? "all" : ""} ${hidden ? "more" : ""}`.replace(/\s+/g, " ").trim()}>
      <span className="record-k">{label}</span>
      <span className="record-items">{children}</span>
      {hidden > 0 && (
        <button type="button" className="record-more" aria-expanded={open} aria-label={open ? `Show less of ${name}'s pro record` : `Show ${hidden} more from ${name}'s pro record`}
          onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} onKeyDown={(e) => e.stopPropagation()}>{open ? "less" : `+${hidden}`}</button>
      )}
    </span>
  );
}
