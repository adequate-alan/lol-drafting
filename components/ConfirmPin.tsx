"use client";

import { useEffect } from "react";

// Pinning confirms itself (alan, 2026-12-07, action-by-action motion review): when a pin button turns on, its star
// fills with a short settle (`.pin-btn[data-just]`, app/globals.css). Unpinning stays instant. The mark is a data
// attribute, which React never rewrites, so the button can re-render under it; it comes off after the animation.
export function ConfirmPin() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element | null)?.closest?.(".pin-btn");
      if (!(btn instanceof HTMLElement) || btn.getAttribute("aria-pressed") === "true") return;
      btn.setAttribute("data-just", "");
      window.setTimeout(() => btn.removeAttribute("data-just"), 600);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
