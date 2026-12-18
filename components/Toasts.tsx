"use client";
// The Draft Room's toast stack (lib/toast-stack.ts, alan's motion brief pattern 6). Messages rise in from below; the
// stack spreads on hover, keyboard focus or a tap on a message, and every timer pauses while the visitor is in it. Not a
// live region: the page's status line already announces each result. No swipe to dismiss (it would compete with the
// phone's Home Screen gesture); the × does it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { stackLayout, type Toast } from "@/lib/toast-stack";
import { CheckDraw } from "./CheckDraw";

export function Toasts({ toasts, onDismiss, onAction, onHold }: {
  toasts: Toast[];
  onDismiss: (key: string) => void;
  onAction: (key: string) => void;
  /** Told when the visitor starts and stops reading the stack, so a page timer tied to a message (an undo) pauses too. */
  onHold?: (held: boolean) => void;
}) {
  const box = useRef<HTMLElement>(null);
  const [hover, setHover] = useState(false), [focus, setFocus] = useState(false), [tapped, setTapped] = useState(false);
  const spread = hover || focus || tapped;
  const held = spread;
  const [heights, setHeights] = useState<number[]>([]);
  // Each message's time left; counted only while nobody is reading the stack.
  const left = useRef(new Map<number, number>());
  useLayoutEffect(() => {
    const els = box.current?.querySelectorAll<HTMLElement>(":scope > .toast");
    const hs = els ? [...els].map((el) => el.offsetHeight) : [];
    setHeights((h) => (h.length === hs.length && h.every((v, i) => v === hs[i]) ? h : hs));
  }, [toasts]);
  useEffect(() => { onHold?.(held); }, [held]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (held) return;
    const start = Date.now();
    const timers = toasts.filter((t) => t.ttl != null).map((t) => {
      const ms = left.current.get(t.id) ?? t.ttl!;
      return { t, ms, h: setTimeout(() => onDismiss(t.key), ms) };
    });
    return () => timers.forEach(({ t, ms, h }) => { clearTimeout(h); left.current.set(t.id, Math.max(0, ms - (Date.now() - start))); });
  }, [toasts, held, onDismiss]);
  useEffect(() => { if (!toasts.length) { setTapped(false); setHover(false); setFocus(false); } }, [toasts.length]);
  // A tap outside folds a stack that a tap spread.
  useEffect(() => {
    if (!tapped) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setTapped(false); };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [tapped]);
  const layout = stackLayout(toasts.map((_, i) => heights[i] ?? 44), spread);
  const tap = useCallback((e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("button")) setTapped((v) => !v); }, []);
  return (
    <section ref={box} className={`toasts ${spread ? "spread" : ""}`.trim()} aria-label="Notifications" hidden={!toasts.length}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setHover(false); }}
      onFocus={() => setFocus(true)} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setFocus(false); }}
      onKeyDown={(e) => { if (e.key === "Escape" && toasts.length) { e.stopPropagation(); onDismiss(toasts[toasts.length - 1].key); } }}>
      {toasts.map((t, i) => {
        const l = layout[i];
        return (
          <div key={t.id} className={`toast ${t.tone}`} data-key={t.key} inert={l.hidden || undefined} aria-hidden={l.hidden || undefined}
            style={{ transform: `translateY(${l.y}px) scale(${l.scale})`, opacity: l.opacity, zIndex: i + 1 }} onClick={tap}>
            <div className="toast-card">
              {t.check && <span className="toast-mark"><CheckDraw /></span>}
              {t.tone === "error" && <span className="toast-mark" aria-hidden="true">!</span>}
              <span className="toast-text">{t.text}</span>
              {t.action && <button type="button" className="btn sm toast-act" onClick={() => onAction(t.key)}>{t.action}</button>}
              <button type="button" className="toast-x" aria-label={`Dismiss: ${t.text}`} onClick={() => onDismiss(t.key)}>
                <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M2 2 8 8M8 2 2 8" /></svg>
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
