"use client";
// Animated sorting (alan's motion brief, 2026-12-11, pattern 10; DESIGN.md "Sort-only row glide"). Re-sorting a table swaps
// every row in place, so the eye loses the row it was following. Here the order still changes at once (sort, aria-sort,
// focus and open rows are the real state, set in the same frame); only rows on screen glide a short way from where they
// were drawn to their new place: transform only, --dur-slide, at most MAX_ROWS rows, at most MAX_SHIFT px.
//
// Latest input wins. Only a sort with the same rows glides. Any other change to the rows (a filter, search, tournament
// or patch, or a sort that lands together with one) cancels every glide still running, so no surviving row keeps
// moving toward a place it no longer has. A sort during a glide starts each row from where it is drawn.
//
// Geometry: positions come from offsetTop (layout, never affected by transforms) plus the glide's own offset, worked
// out from its keyframe and eased progress, rather than from getBoundingClientRect on a moving row; WebKit can report a
// moving row's box from a stale frame. Off under reduced motion. No remount, no pointer lock, no timers.
import { useLayoutEffect, useRef, type RefObject } from "react";

const MAX_ROWS = 30, MAX_SHIFT = 96, ID = "row-flip";
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const shift = new WeakMap<Element, number>(); // a running glide's starting offset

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
const glides = (tr: Element) => tr.getAnimations().filter((a) => a.id === ID);
/** The offset a row is drawn at now, from its running glide (0 when still). */
function offsetOf(tr: Element) {
  const a = glides(tr)[0], dy = shift.get(tr);
  if (!a || dy === undefined || a.playState !== "running") return 0;
  const p = a.effect?.getComputedTiming().progress;
  return typeof p === "number" ? dy * (1 - p) : 0;
}
const stop = (body: HTMLElement) => rowsOf(body).forEach(([, tr]) => glides(tr).forEach((a) => a.cancel()));

/**
 * `box` holds the table; `order` is the sort key; `rows` names the rows shown, in order (any change that is not a sort
 * stops the glide). Call the returned `before()` on the sort click, before the sort is applied.
 */
export function useRowFlip(box: RefObject<HTMLElement | null>, order: string, rows: string) {
  const snap = useRef<{ order: string; rows: string; tops: Map<string, number> } | null>(null);
  const seen = useRef({ order, rows });
  const before = () => {
    const body = box.current?.querySelector<HTMLElement>("tbody");
    snap.current = !body || reduced() ? null
      : { order, rows, tops: new Map(rowsOf(body).map(([k, tr]) => [k, tr.offsetTop + offsetOf(tr)])) };
  };
  useLayoutEffect(() => {
    const was = seen.current;
    seen.current = { order, rows };
    const s = snap.current;
    snap.current = null;
    const el = box.current, body = el?.querySelector<HTMLElement>("tbody");
    if (!el || !body || (was.order === order && was.rows === rows)) return;
    const same = (a: string, b: string) => a.split("|").sort().join("|") === b.split("|").sort().join("|");
    // not a pure re-sort of the same rows: whatever is still gliding stops where the new layout puts it
    if (!s || s.order === order || !same(s.rows, rows) || reduced()) { stop(body); return; }
    const view = el.getBoundingClientRect();
    const top = Math.max(view.top, 0), bottom = Math.min(view.bottom, window.innerHeight);
    // the body itself never moves: a row is drawn at the body's top plus its layout distance from it
    const origin = body.getBoundingClientRect().top - body.offsetTop;
    const cs = getComputedStyle(document.documentElement);
    const v = cs.getPropertyValue("--dur-slide").trim(); // the minifier writes .18s
    const ms = (/ms$/.test(v) ? parseFloat(v) : parseFloat(v) * 1000) || 180;
    const easing = cs.getPropertyValue("--ease-out").trim() || "cubic-bezier(.16, 1, .3, 1)";
    const list = rowsOf(body);
    stop(body);
    let n = 0;
    for (const [k, tr] of list) {
      const at = tr.offsetTop, y = origin + at;
      if (y + tr.offsetHeight < top || y > bottom) continue; // off screen after the sort: nothing to see
      if (n >= MAX_ROWS) break;
      const from = s.tops.get(k);
      if (from === undefined) continue;
      const dy = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, from - at));
      if (Math.abs(dy) < 1) continue;
      n++;
      shift.set(tr, dy);
      tr.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: ms, easing, id: ID });
    }
  }, [order, rows, box]);
  return before;
}
