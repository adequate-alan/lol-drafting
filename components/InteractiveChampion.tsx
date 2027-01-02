"use client";
// The trigger half of the shared champion interaction (components/ChampionInteraction.tsx). Kept in its own file with
// no UI imports so components/ui.tsx can use it in Chip and Duo without an import cycle.
import { createContext, useContext } from "react";
import type { Role } from "@/lib/schema";
import { hoverEnter, hoverLeave } from "@/lib/hover-intent";

type Target = { id: string; role?: Role };
export interface ChampionCtxValue {
  openDrawer: (t: Target) => void;
  hover: (t: Target, el: HTMLElement) => void;
  unhover: () => void;
}
export const ChampionCtx = createContext<ChampionCtxValue | null>(null);

/** Makes any champion rendering interactive inside a ChampionProvider; plain children outside one.
 *  `label`: the accessible name for a trigger that shows only a portrait (ChampIcon is decorative, so the button would
 *  otherwise have no name). Leave it out when the champion's name is among the children: the visible text names it. */
export function InteractiveChampion({ id, role, children, className = "", label }: { id: string; role?: Role; children: React.ReactNode; className?: string; label?: string }) {
  const ctx = useContext(ChampionCtx);
  if (!ctx) return <>{children}</>;
  const t = { id, role };
  return (
    <button type="button" className={`champ-btn ${className}`.trim()} data-drawer-trigger aria-haspopup="dialog" aria-label={label}
      onClick={(e) => { e.stopPropagation(); ctx.openDrawer(t); }}
      // Touch has no hover: a tap goes straight to the drawer.
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { const el = e.currentTarget; hoverEnter(e, el, () => ctx.hover(t, el)); } }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") { hoverLeave(e.currentTarget); ctx.unhover(); } }}
      onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) ctx.hover(t, e.currentTarget); }}
      onBlur={() => ctx.unhover()}>
      {children}
    </button>
  );
}

