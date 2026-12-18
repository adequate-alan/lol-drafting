"use client";
// Draft Room bans (alan, 2026-12-08, audit D1; lib/bans.ts): a quiet row under the enemy team. Type a name and press
// Enter to ban; the field keeps focus so the next name can be typed at once. Each ban is a small muted portrait with
// its own remove button. A ban takes a champion out of the candidate lists and the pickers and does nothing else.
import { useKeyboardRoom } from "./useKeyboardRoom";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { collapse, snapshot, type Snapshot } from "@/lib/collapse";
import { BANNED, MAX_BANS, takenText } from "@/lib/bans";
import { shakeOnce, takenExact } from "@/lib/motion";
import type { Champion } from "@/lib/schema";
import { ChampIcon } from "./ui";
import { Odometer } from "./Odometer";

export function Bans({ bans, champions, locked, byName, names, whereOf, onAdd, onRemove, undo }: {
  bans: string[]; champions: Champion[]; locked: string[]; // champions on the board: they cannot be banned
  byName: Map<string, string>; names: Record<string, string>; whereOf: (id: string) => string | undefined;
  onAdd: (id: string) => void; onRemove: (id: string) => void;
  undo?: { name: string; onUndo: () => void }; // a ban just lifted that can still be put back (lib/local-undo.ts)
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [moved, setMoved] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const room = useKeyboardRoom(input, listRef, open, text);
  const strip = useRef<HTMLDivElement>(null);
  // A ban lifted here fades where it was while the bans after it close the gap (lib/collapse.ts, pattern 10). Only a
  // removal made in this row: Clear, Undo and a shared link change the row without motion.
  const leaving = useRef<Snapshot>(undefined);
  const noteLeaving = (id: string) => {
    leaving.current = snapshot(strip.current, ":scope > .ban-chip, :scope > .ban-undo, :scope > .ban-add", strip.current?.querySelector<HTMLElement>(`.ban-chip[data-ban="${CSS.escape(id)}"]`) ?? null);
  };
  useLayoutEffect(() => {
    const s = leaving.current;
    leaving.current = undefined;
    collapse(strip.current, s);
  }, [bans]);
  const full = bans.length >= MAX_BANS;
  const q = text.trim().toLowerCase();
  const off = useMemo(() => [...locked, ...bans], [locked, bans]);
  const matches = useMemo(() => {
    if (!q) return [];
    const hit = (c: Champion) => c.name.toLowerCase().includes(q) || c.aliases.some((a) => a.toLowerCase().includes(q));
    const starts = (c: Champion) => (c.name.toLowerCase().startsWith(q) ? 0 : 1);
    return champions.filter((c) => !off.includes(c.id) && hit(c)).sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name));
  }, [champions, off, q]);
  // The typed name is locked on a team or banned already: Enter bans nothing until another option is chosen.
  const dup = takenExact(q, byName, off);
  const held = !!dup && !moved;
  const dupLine = dup ? takenText(names[dup] ?? dup, bans.includes(dup) ? BANNED : whereOf(dup)) : undefined;
  const show = open && !full && (matches.length > 0 || !!dup);
  const add = (id: string | undefined) => {
    if (!id || full) return;
    onAdd(id); setText(""); setHi(0); setMoved(false); setOpen(false);
  };
  const scrollTo = (i: number) => (listRef.current?.children[i] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" });
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); if (held) { setMoved(true); return; } const i = Math.min(hi + 1, matches.length - 1); setHi(i); scrollTo(i + (dup ? 1 : 0)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); const i = Math.max(hi - 1, 0); setHi(i); scrollTo(i + (dup ? 1 : 0)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (!q) return;
      if (held || full) { shakeOnce(input.current); return; }
      const exact = byName.get(q);
      const id = exact && !off.includes(exact) ? exact : matches[hi]?.id;
      if (id) add(id); else shakeOnce(input.current);
    }
    else if (e.key === "Escape") { if (open || text) { e.preventDefault(); e.stopPropagation(); setOpen(false); setText(""); } else input.current?.blur(); }
    // Backspace in the empty field takes the last ban back, the way a tag field does.
    else if (e.key === "Backspace" && !text && bans.length) { e.preventDefault(); noteLeaving(bans[bans.length - 1]); onRemove(bans[bans.length - 1]); }
  };
  // Removing a ban by its button keeps focus in the row: the next ban's button, else the field.
  const remove = (id: string) => {
    const i = bans.indexOf(id);
    noteLeaving(id);
    onRemove(id);
    requestAnimationFrame(() => {
      const next = strip.current?.querySelectorAll<HTMLElement>(".ban-chip button")[Math.min(i, bans.length - 2)];
      (next ?? input.current)?.focus({ preventScroll: true });
    });
  };
  return (
    <div className="team-row bans" role="group" aria-label={`Bans, ${bans.length} of ${MAX_BANS}`}>
      <div className="team-label">Bans</div>
      <div className="ban-strip" ref={strip}>
        {bans.map((id) => {
          const name = names[id] ?? id;
          return (
            <span key={id} className="ban-chip" data-ban={id} title={`${name}: banned, out of the lists and pickers`}>
              <ChampIcon id={id} name={name} size="sm" />
              <span className="ban-name truncate">{name}</span>
              <button type="button" aria-label={`Remove ban: ${name}`} onClick={() => remove(id)}>
                <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M2 2 8 8M8 2 2 8" /></svg>
              </button>
            </span>
          );
        })}
        {undo && <button type="button" className="ban-undo" onClick={undo.onUndo} aria-label={`Undo: ban ${undo.name} again`} title={`Ban ${undo.name} again`}>Undo</button>}
        <span className="ban-add picker">
          <input autoComplete="off" spellCheck={false} ref={input} value={text} aria-disabled={full || undefined} readOnly={full}
            placeholder={full ? "Ten bans: remove one to add another" : bans.length ? "Ban another…" : "Ban a champion…"} aria-label={`Ban a champion (${bans.length} of ${MAX_BANS})`}
            role="combobox" aria-autocomplete="list" aria-expanded={show} aria-controls="ban-add-list"
            aria-activedescendant={show && !held && matches[hi] ? `ban-add-${matches[hi].id}` : undefined}
            onChange={(e) => { setText(e.target.value); setOpen(true); setHi(0); setMoved(false); if (listRef.current) listRef.current.scrollTop = 0; }}
            onKeyDown={onKey} onBlur={() => { setOpen(false); setText(""); }} />
          <span className="sr-only" role="status">{open && dupLine ? dupLine : ""}</span>
          {show && (
            <ul id="ban-add-list" ref={listRef} role="listbox" tabIndex={-1} className="picker-list" style={room === undefined ? undefined : { maxHeight: room }}>
              {dup && (
                <li className="taken" role="presentation" onMouseDown={(e) => e.preventDefault()}>
                  <ChampIcon id={dup} name={names[dup] ?? dup} size="sm" /><span className="name">{dupLine}</span>
                </li>
              )}
              {matches.map((c, i) => (
                <li key={c.id} id={`ban-add-${c.id}`} role="option" aria-selected={!held && i === hi} className={!held && i === hi ? "active" : undefined}
                  onMouseDown={(e) => { e.preventDefault(); add(c.id); }} onMouseEnter={() => setHi(i)}>
                  <ChampIcon id={c.id} name={c.name} size="sm" />
                  <span className="name">{c.name}</span>
                  <span className="roles">{c.roles.join(" · ")}</span>
                </li>
              ))}
            </ul>
          )}
        </span>
        {bans.length > 0 && <span className="ban-count xs faint tnum" aria-hidden="true"><Odometer value={bans.length} />/{MAX_BANS}</span>}
      </div>
      <span className="sr-only" role="status">{bans.length ? `${bans.length} of ${MAX_BANS} bans: ${bans.map((id) => names[id] ?? id).join(", ")}` : ""}</span>
    </div>
  );
}
