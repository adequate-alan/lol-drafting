"use client";
import { useEffect, useRef, useState } from "react";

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
const ICON: Record<Theme, React.ReactNode> = {
  dark: <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z" />,
  light: <><circle cx="8" cy="8" r="3" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" /></>,
};
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);
  const want = useRef<Theme | null>(null);   // the theme the latest click asked for (data-theme flips a frame later)
  const seq = useRef(0);
  const [swap, setSwap] = useState<{ from: Theme; n: number }>();   // the icon being left, and which switch this is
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
    const doc = document as VTDocument;
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (motion && doc.startViewTransition && document.visibilityState === "visible") {
      root.classList.add("theme-vt");
      try { doc.startViewTransition(apply).finished.finally(end); return; } catch { root.classList.remove("theme-vt"); }
    }
    apply();
    requestAnimationFrame(() => requestAnimationFrame(end));
  };
  return (
    <button type="button" className="theme-toggle" onClick={flip} aria-label={theme ? `${theme === "dark" ? "Dark" : "Light"} theme: switch to ${next}` : undefined} title={`Switch to ${next} theme`}>
      <span className="theme-icon" aria-hidden="true">
        {swap && <svg key={`out-${swap.n}`} className="out" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">{ICON[swap.from]}</svg>}
        <svg key={`in-${swap?.n ?? 0}`} className={swap ? "in" : undefined} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">{ICON[theme === "dark" ? "dark" : "light"]}</svg>
      </span>
      {theme === "dark" ? "Dark theme" : theme === "light" ? "Light theme" : "Theme"}
    </button>
  );
}
