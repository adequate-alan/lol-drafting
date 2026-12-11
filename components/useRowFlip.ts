"use client";
// Animated sorting (alan's motion brief, 2026-12-11, pattern 10). Re-sorting a table used to swap every row in place,
// so the eye lost the row it was following. Now the order still changes at once (sort, aria-sort, focus and open rows
// are the real state, set in the same frame); only the rows on screen glide from where they were to where they are,
// transform only, over --dur-panel on the arrival curve. Latest sort wins: a sort during a glide starts from where each
// row is drawn now. A filter, search, tournament or patch change is a new dataset, not a sort, and replaces the rows at
// once (the row set must be identical). Off under reduced motion. No remount, no pointer lock, no layout reads in a loop
// beyond one pass before and one after.
import { useLayoutEffect, useRef, type RefObject } from "react";

const MAX_ROWS = 60;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Each body row's key: its own data-row-key, or an expanded detail row's champion row key plus ":detail". */
function rowsOf(body: HTMLElement) {
  const out: [string, HTMLElement][] = [];
  let last = "";
  for (const tr of body.children as HTMLCollectionOf<HTMLElement>) {
    const k = tr.dataset.rowKey;
    if (k) { last = k; out.push([k, tr]); } else if (last) out.push([`${last}:detail`, tr]);
  }
  return out;
}

/**
 * `box` is the table's own scroll box; `order` is the sort key. Call the returned `before()` on the sort click, before
 * the sort is applied; when `order` then changes and the same rows are shown, they glide.
 */
export function useRowFlip(box: RefObject<HTMLElement | null>, order: string) {
  const snap = useRef<{ order: string; tops: Map<string, number> } | null>(null);
  const before = () => {
    const body = box.current?.querySelector<HTMLElement>("tbody");
    if (!body || reduced()) { snap.current = null; return; }
    const base = body.getBoundingClientRect().top;
    // drawn positions, a glide in progress included: the next glide starts from there
    snap.current = { order, tops: new Map(rowsOf(body).map(([k, tr]) => [k, tr.getBoundingClientRect().top - base])) };
  };
  useLayoutEffect(() => {
    const s = snap.current;
    snap.current = null;
    const el = box.current, body = el?.querySelector<HTMLElement>("tbody");
    if (!s || !el || !body || s.order === order || reduced()) return;
    const rows = rowsOf(body);
    const keys = rows.filter(([k]) => !k.endsWith(":detail")).map(([k]) => k);
    if (keys.length !== [...s.tops.keys()].filter((k) => !k.endsWith(":detail")).length || keys.some((k) => !s.tops.has(k))) return;
    rows.forEach(([, tr]) => tr.getAnimations().forEach((a) => a.id === "row-flip" && a.cancel()));
    const view = el.getBoundingClientRect(), base = body.getBoundingClientRect().top;
    const top = Math.max(view.top, 0), bottom = Math.min(view.bottom, window.innerHeight);
    const reach = bottom - top;
    const cs = getComputedStyle(document.documentElement);
    const v = cs.getPropertyValue("--dur-panel").trim(); // the minifier writes .22s
    const ms = (/ms$/.test(v) ? parseFloat(v) : parseFloat(v) * 1000) || 220;
    const easing = cs.getPropertyValue("--ease-out").trim() || "cubic-bezier(.16, 1, .3, 1)";
    let n = 0;
    for (const [k, tr] of rows) {
      if (n >= MAX_ROWS) break;
      const r = tr.getBoundingClientRect();
      if (r.bottom < top || r.top > bottom) continue; // off screen after the sort: nothing to see
      const from = s.tops.get(k) ?? s.tops.get(k.replace(/:detail$/, ""));
      if (from === undefined) continue;
      // a row arriving from far away starts just past the visible edge instead of crossing the whole table
      const dy = Math.max(-reach, Math.min(reach, from - (r.top - base)));
      if (Math.abs(dy) < 1) continue;
      n++;
      tr.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: ms, easing, id: "row-flip" });
    }
  }, [order, box]);
  return before;
}
