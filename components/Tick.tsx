"use client";
// A number that marks its own change (lib/count-tick.ts): the digits arrive from the side they moved toward. Inline and
// tabular, so the text around it never shifts; screen readers read the plain number.
import { useLayoutEffect, useRef } from "react";
import { tickFrames } from "@/lib/count-tick";

export function Tick({ value }: { value: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useLayoutEffect(() => {
    const from = prev.current;
    prev.current = value;
    const node = el.current;
    if (!node || typeof node.animate !== "function") return;
    const frames = tickFrames(from, value, matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (!frames) return;
    const v = getComputedStyle(document.documentElement).getPropertyValue("--dur-swap").trim();
    const dur = (/ms$/.test(v) ? parseFloat(v) : parseFloat(v) * 1000) || 160;
    node.getAnimations().forEach((a) => a.cancel());
    node.animate(frames, { duration: dur, easing: "cubic-bezier(.16, 1, .3, 1)" });
  }, [value]);
  return <span ref={el} className="tick">{value}</span>;
}
