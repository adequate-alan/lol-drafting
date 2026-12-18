"use client";
// Pointer work for the Draft Room's board gestures; the rules and their reasons are in lib/slot-gestures.ts.
import { useEffect, useRef, type RefObject } from "react";
import { axisOf, dropRole, slotAt, swipeStartOk, trayOffset, traySettles, DRAG_START } from "@/lib/slot-gestures";
import { tokenMs } from "@/lib/panel-motion";
import type { Role } from "@/lib/schema";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const NOT_A_HANDLE = ".slot-change, .slot-remove, .slot-undo, .slot-builds, input, .picker, .popover";

/** Swallow the click a finished drag or swipe would otherwise deliver to the tile under it. */
function eatNextClick() {
  const eat = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  window.addEventListener("click", eat, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", eat, { capture: true }), 60); // only the click this release makes
}

/**
 * Pattern 4: drag an enemy champion onto another enemy role slot (mouse or pen). `onDrop(from, to)` is the role menu's
 * confirm action. The board state changes once, on release; everything before it is presentation.
 */
export function useEnemyDrag(row: RefObject<HTMLElement | null>, onDrop: (from: Role, to: Role) => void) {
  const drop = useRef(onDrop);
  drop.current = onDrop;
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let s: {
      id: number; x: number; y: number; from: Role; src: HTMLElement; live: boolean;
      ghost?: HTMLElement; start?: DOMRect; slots?: { role: Role; rect: DOMRect; el: HTMLElement }[]; over?: Role;
    } | undefined;
    const stepAside = (target: Role | undefined) => {
      if (!s?.slots || !s.start) return;
      for (const t of s.slots) {
        const body = t.el.querySelector<HTMLElement>(".slot-body");
        if (!body || t.role === s.from) continue;
        const on = t.role === target && t.el.classList.contains("locked");
        t.el.classList.toggle("drop-target", t.role === target);
        const want = on && !reduced() ? `translate(${s.start.left - t.rect.left}px, ${s.start.top - t.rect.top}px)` : "none";
        if (body.dataset.aside === want) continue;
        const from = getComputedStyle(body).transform;
        body.getAnimations().filter((a) => a.id === "aside").forEach((a) => a.cancel());
        body.dataset.aside = want;
        if (want === "none" && (from === "none" || reduced())) continue;
        body.animate([{ transform: from }, { transform: want }], { duration: tokenMs("--dur-slide", 180), easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards", id: "aside" });
      }
    };
    const clearAside = () => s?.slots?.forEach((t) => {
      t.el.classList.remove("drop-target");
      const body = t.el.querySelector<HTMLElement>(".slot-body");
      if (body) { body.getAnimations().filter((a) => a.id === "aside").forEach((a) => a.cancel()); delete body.dataset.aside; }
    });
    const end = (to: Role | undefined) => {
      const st = s;
      s = undefined;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      if (!st?.live) return;
      eatNextClick();
      document.documentElement.classList.remove("slot-dragging");
      const g = st.ghost!, home = st.start!;
      // The state changes now; the slots repaint under the ghost, which then settles onto the slot it was dropped on.
      if (to) drop.current(st.from, to);
      const dest = to ? st.slots!.find((t) => t.role === to)!.rect : home;
      requestAnimationFrame(() => {
        st.src.classList.remove("drag-source");
        s = st; clearAside(); s = undefined;
        if (reduced()) { g.remove(); return; }
        const now = getComputedStyle(g).transform;
        g.classList.add("settling");
        g.animate([{ transform: now }, { transform: `translate(${dest.left - home.left}px, ${dest.top - home.top}px)` }],
          { duration: tokenMs("--dur-slide", 180), easing: "cubic-bezier(.16, 1, .3, 1)", fill: "forwards" }).finished.then(() => g.remove(), () => g.remove());
      });
    };
    const move = (e: PointerEvent) => {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.live) {
        if (Math.hypot(dx, dy) < DRAG_START) return;
        s.live = true;
        s.start = s.src.getBoundingClientRect();
        s.slots = [...el.querySelectorAll<HTMLElement>(".draft-slot")].map((t) => ({ role: t.dataset.role as Role, rect: t.getBoundingClientRect(), el: t }));
        const g = s.src.cloneNode(true) as HTMLElement;
        g.classList.add("drag-ghost");
        g.setAttribute("aria-hidden", "true");
        g.inert = true;
        Object.assign(g.style, { left: `${s.start.left}px`, top: `${s.start.top}px`, width: `${s.start.width}px`, height: `${s.start.height}px` });
        document.body.appendChild(g);
        s.ghost = g;
        s.src.classList.add("drag-source");
        document.documentElement.classList.add("slot-dragging");
      }
      e.preventDefault();
      s.ghost!.style.transform = `translate(${dx}px, ${dy}px)`;
      const over = slotAt(e.clientX, e.clientY, s.slots!);
      if (over !== s.over) { s.over = over; stepAside(dropRole(s.from, over)); }
    };
    const up = (e: PointerEvent) => { if (s && e.pointerId === s.id) end(dropRole(s.from, slotAt(e.clientX, e.clientY, s.slots ?? []))); };
    const cancel = () => end(undefined);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && s?.live) { e.preventDefault(); e.stopPropagation(); end(undefined); } };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || e.pointerType === "touch" || s) return;
      const t = e.target as HTMLElement;
      const src = t.closest<HTMLElement>(".draft-slot.locked");
      if (!src || t.closest(NOT_A_HANDLE) || !src.dataset.role) return;
      s = { id: e.pointerId, x: e.clientX, y: e.clientY, from: src.dataset.role as Role, src, live: false };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("keydown", key, true);
    };
    const noNative = (e: DragEvent) => e.preventDefault(); // champion images would start the browser's own drag
    el.addEventListener("pointerdown", down);
    el.addEventListener("dragstart", noNative);
    return () => { el.removeEventListener("pointerdown", down); el.removeEventListener("dragstart", noNative); if (s) end(undefined); };
  }, [row]);
}

export type TrayAt = { side: "ally" | "enemy"; role: Role };

/**
 * Pattern 7: a sideways swipe on a phone's locked tile pulls in that pick's actions as a tray over its row. `show`
 * mounts the tray for a tile (closed, off to the right); the hook then moves it with the finger and settles it.
 */
export function useSwipeTray(board: RefObject<HTMLElement | null>, tray: TrayAt | undefined, show: (t: TrayAt | undefined) => void) {
  const shown = useRef(tray);
  shown.current = tray;
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    let s: { id: number; x: number; y: number; t: number; at: TrayAt; axis?: "x" | "y"; wasOpen: boolean; last: { x: number; t: number }; v: number } | undefined;
    const trayEl = () => el.querySelector<HTMLElement>(".slot-tray");
    const place = (offset: number) => { const tr = trayEl(); if (tr) { tr.getAnimations().forEach((a) => a.cancel()); tr.style.transform = `translateX(${offset}px)`; } };
    const settle = (to: "open" | "closed") => {
      const tr = trayEl();
      if (!tr) { if (to === "closed") show(undefined); return; }
      const w = tr.offsetWidth, from = getComputedStyle(tr).transform, target = to === "open" ? 0 : w;
      tr.style.transform = `translateX(${target}px)`;
      tr.dataset.state = to;
      // A swipe is a touch, so focus stays where it was (no ring appears on a phone); the tray's buttons are next in order.
      const done = () => { if (to === "closed") show(undefined); };
      if (reduced()) { done(); return; }
      tr.animate([{ transform: from }, { transform: `translateX(${target}px)` }], { duration: tokenMs(to === "open" ? "--dur-slide" : "--dur-panel-out", 180), easing: to === "open" ? "cubic-bezier(.16, 1, .3, 1)" : "cubic-bezier(.4, 0, 1, 1)" })
        .finished.then(done, () => {});
    };
    const move = (e: PointerEvent) => {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.axis) {
        s.axis = axisOf(dx, dy);
        if (s.axis === "y" || (s.axis === "x" && !s.wasOpen && dx > 0)) { s = undefined; return; } // scrolling, or a swipe the wrong way
        if (s.axis === "x" && !s.wasOpen) show(s.at);
        if (!s.axis) return;
      }
      const now = performance.now();
      s.v = (e.clientX - s.last.x) / Math.max(1, now - s.last.t);
      s.last = { x: e.clientX, t: now };
      const tr = trayEl();
      if (tr) place(trayOffset(dx, tr.offsetWidth, s.wasOpen));
    };
    const up = (e: PointerEvent) => {
      if (!s || e.pointerId !== s.id) return;
      const st = s;
      s = undefined;
      if (st.axis !== "x") return;
      eatNextClick();
      const tr = trayEl();
      if (!tr) return;
      const off = trayOffset(e.clientX - st.x, tr.offsetWidth, st.wasOpen);
      settle(traySettles(off, tr.offsetWidth, st.v));
    };
    const cancel = () => { if (s?.axis === "x") settle(s.wasOpen ? "open" : "closed"); s = undefined; };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || s) return;
      const t = e.target as HTMLElement;
      const onTray = t.closest(".slot-tray");
      const tile = t.closest<HTMLElement>(".draft-slots.fits .draft-slot.locked");
      if (!onTray && (!tile || t.closest(NOT_A_HANDLE))) return;
      if (!swipeStartOk(e.clientX, e.clientY, window.innerWidth, window.innerHeight)) return;
      const at: TrayAt = onTray ? shown.current! : { side: tile!.closest(".team-row")?.classList.contains("enemy") ? "enemy" : "ally", role: tile!.dataset.role as Role };
      if (!at) return;
      const now = performance.now();
      s = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now, at, wasOpen: !!onTray, last: { x: e.clientX, t: now }, v: 0 };
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => { el.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); };
  }, [board, show]);
}
