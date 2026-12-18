"use client";
// Composition fan-out (alan's motion brief, Dec 18, 2026, pattern 5): a similar comp's five champions sit as a compact
// overlapping stack in the Draft Room's "Similar comps" rows and fan out to readable spacing on hover, keyboard focus
// or a tap, folding back on leave, blur, Escape or a tap elsewhere. The button is always as wide as the fanned lineup
// (.fan in globals.css), so nothing near it moves; only each portrait's transform changes, over --dur-select. Its
// label names the five champions, so the stacked state hides nothing from a screen reader. Reduced motion: the
// portraits jump between the two spacings.
import { useEffect, useRef, useState } from "react";
import { ChampIcon } from "./ui";
import type { Role } from "@/lib/schema";

export function FanStack({ picks, names, label }: { picks: { id: string; role: Role }[]; names: Record<string, string>; label: string }) {
  const [hover, setHover] = useState(false), [focus, setFocus] = useState(false), [tap, setTap] = useState(false);
  const open = hover || focus || tap;
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!tap) return;
    const off = (e: PointerEvent) => { if (!el.current?.contains(e.target as Node)) setTap(false); };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [tap]);
  const who = picks.map((p) => names[p.id] ?? p.id).join(", ");
  return (
    <button ref={el} type="button" className={`fan ${open ? "open" : ""}`.trim()} aria-expanded={open}
      aria-label={`${label}: ${who}`} title={open ? undefined : who}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setHover(false); }}
      onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setFocus(true); }} onBlur={() => { setFocus(false); setTap(false); }}
      onClick={(e) => { if (e.detail > 0 && !hover) setTap((v) => !v); }}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setFocus(false); setTap(false); setHover(false); } }}>
      {picks.map((p, i) => (
        <span key={p.role} className="fan-pick" style={{ "--i": i, zIndex: picks.length - i } as React.CSSProperties}>
          <ChampIcon id={p.id} name={names[p.id] ?? p.id} role={p.role} size="xs" />
        </span>
      ))}
    </button>
  );
}
