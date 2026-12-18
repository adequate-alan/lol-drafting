"use client";
import { useEffect, useRef, useState } from "react";
import { WIPE_MASK, canWipe, wipeFrames } from "@/lib/theme-wipe";
import { tokenMs } from "@/lib/panel-motion";

type Theme = "light" | "dark";

// View Transitions are typed in newer DOM libs only.
type VTDocument = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } };

// The inline script in app/layout.tsx sets data-theme before paint; this button only flips and saves it.
// The switch is one 200ms crossfade of the whole page (a View Transition): the page is snapshotted, data-theme
// flips in one style pass with every element's own transition off (.theme-switching), and the two pictures
// crossfade on the compositor. Never a transition on every element: on Pro Drafts that was 37,000 transitions
// and a 3.3s freeze. Reduced motion, a hidden tab or no View Transitions: instant.
// The button's own icon crossfades between sun and moon on every switch (alan, 2026-12-08): the outgoing icon fades
// and shrinks a little while the new one arrives, as a keyframe animation so it also runs where the page switch is
// instant; reduced motion keeps the fade only. Nothing animates on first load.
// Theme wipe (alan's motion brief, Dec 18, 2026, pattern 1; lib/theme-wipe.ts): where masks are supported the manual
// switch reveals the new theme from this button with a soft irregular edge instead of the crossfade, over --dur-wipe.
// A press mid-wipe flips the theme back at once and reverses the same mask from the frame on screen (the snapshots stay
// up, so the live page underneath already matches when it ends). The crossfade stays the fallback.
const ICON: Record<Theme, React.ReactNode> = {
  dark: <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z" />,
  light: <><circle cx="8" cy="8" r="3" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" /></>,
};
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);
  const want = useRef<Theme | null>(null);   // the theme the latest click asked for (data-theme flips a frame later)
  const seq = useRef(0);
  const [swap, setSwap] = useState<{ from: Theme; n: number }>();   // the icon being left, and which switch this is
  const wipe = useRef<Animation | null>(null);    // the running wipe, so a second press reverses it instead of restarting
  const btn = useRef<HTMLButtonElement>(null);
  const owner = useRef(0);                        // the press that currently owns the wipe (a reversal takes it over)
  const again = useRef(() => {});                 // the latest flip, for a press caught while the snapshots are up
  useEffect(() => {
    const t: Theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    want.current = t;
    setTheme(t);
  }, []);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const flip = () => {
    const target: Theme = (want.current ?? theme) === "dark" ? "light" : "dark";
    want.current = target;
    const root = document.documentElement, mine = ++seq.current;
    const apply = () => {
      root.classList.add("theme-switching");
      root.dataset.theme = target;
      const meta = document.getElementById("theme-color") as HTMLMetaElement | null;
      if (meta) meta.content = target === "dark" ? "#090A0C" : "#FFF8EE";
      try { localStorage.setItem("theme", target); } catch { /* private mode: still switches for this visit */ }
    };
    // a newer switch owns the classes; an older one finishing (or skipped by it) leaves them alone
    const end = () => { if (mine === seq.current) root.classList.remove("theme-switching", "theme-vt"); };
    setSwap({ from: target === "dark" ? "light" : "dark", n: mine });
    setTheme(target);
    // A press while the wipe is still opening (or closing) turns it around: the page underneath flips now, the mask
    // runs back from where it is, and the snapshots leave when it reaches its end.
    const running = wipe.current;
    if (running && running.playState === "running") {
      owner.current = mine;
      apply();
      running.reverse();
      return;
    }
    const doc = document as VTDocument;
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (motion && doc.startViewTransition && document.visibilityState === "visible") {
      const box = btn.current?.getBoundingClientRect();
      const wipeOk = canWipe(document) && !!box && box.width > 0 && box.height > 0;
      root.classList.add("theme-vt");
      if (wipeOk) { root.style.setProperty("--wipe-mask", WIPE_MASK); root.classList.add("theme-wipe"); }
      try {
        const vt = doc.startViewTransition(apply);
        owner.current = mine;
        // While the snapshots are up, Chrome hit-tests the whole page as <html>, so a second press on this button would
        // be lost: catch it by position and turn the wipe around (keyboard presses reach the button as usual).
        const hit = (e: MouseEvent) => {
          const r = btn.current?.getBoundingClientRect();
          if (!r || e.target !== root || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
          e.preventDefault();
          again.current();
        };
        if (wipeOk) document.addEventListener("click", hit, true);
        vt.finished.finally(() => {
          document.removeEventListener("click", hit, true);
          if (owner.current !== seq.current) return; // a newer switch owns the classes
          wipe.current = null;
          root.classList.remove("theme-wipe", "theme-switching", "theme-vt");
        });
        if (wipeOk) vt.ready.then(() => {
          const f = wipeFrames(box!.left + box!.width / 2, box!.top + box!.height / 2, window.innerWidth, window.innerHeight);
          try {
            wipe.current = root.animate({ maskSize: f.maskSize, maskPosition: f.maskPosition }, {
              duration: tokenMs("--dur-wipe", 380), easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both", pseudoElement: "::view-transition-new(root)",
            });
          } catch { root.classList.remove("theme-wipe"); } // pseudo-element animations unsupported, so the crossfade runs instead
        }).catch(() => root.classList.remove("theme-wipe"));
        return;
      } catch { root.classList.remove("theme-vt", "theme-wipe"); }
    }
    apply();
    requestAnimationFrame(() => requestAnimationFrame(end));
  };
  again.current = flip;
  return (
    <button ref={btn} type="button" className="theme-toggle" onClick={flip} aria-label={theme ? `${theme === "dark" ? "Dark" : "Light"} theme: switch to ${next}` : undefined} title={`Switch to ${next} theme`}>
      <span className="theme-icon" aria-hidden="true">
        {swap && <svg key={`out-${swap.n}`} className="out" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">{ICON[swap.from]}</svg>}
        <svg key={`in-${swap?.n ?? 0}`} className={swap ? "in" : undefined} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">{ICON[theme === "dark" ? "dark" : "light"]}</svg>
      </span>
      {theme === "dark" ? "Dark theme" : theme === "light" ? "Light theme" : "Theme"}
    </button>
  );
}
