"use client";
// A count that rolls its changed digits (lib/odometer.ts, alan's motion brief pattern 2). The number itself is in a
// visually hidden span; the rolling columns are presentation only.
import { useLayoutEffect, useRef } from "react";
import { columns, offsetOf } from "@/lib/odometer";
import { tokenMs } from "@/lib/panel-motion";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function Odometer({ value }: { value: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const cols = columns(value);
  // CSS places each strip from its data-d at once. A change rolls from what is on screen (mid-roll included) to it.
  useLayoutEffect(() => {
    const strips = box.current?.querySelectorAll<HTMLElement>(".odo-strip");
    if (!strips) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    strips.forEach((el) => {
      const was = el.dataset.was, d = el.dataset.d!;
      if (was === d) return;
      el.dataset.was = d;
      if (was === undefined || reduced || typeof el.animate !== "function") return; // first paint, or no motion wanted
      const running = el.getAnimations();
      const from = running.length ? getComputedStyle(el).transform : `translateY(${offsetOf(Number(was)) * 10}%)`;
      running.forEach((a) => a.cancel());
      el.animate([{ transform: from === "none" ? "translateY(0%)" : from }, { transform: `translateY(${offsetOf(Number(d)) * 10}%)` }],
        { duration: tokenMs("--dur-slide", 180), easing: "cubic-bezier(.16, 1, .3, 1)" });
    });
  }, [value]);
  return (
    <span className="odo" ref={box}>
      <span className="sr-only">{value}</span>
      <span className="odo-cols" aria-hidden="true">
        {cols.map((c) => (
          <span key={c.key} className="odo-col">
            <span className="odo-strip" data-d={c.digit}>
              {DIGITS.map((d) => <span key={d} data-n={d} />)}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
