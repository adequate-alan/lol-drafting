"use client";
// A button that copies a link and confirms on itself (alan, 2026-12-08; DESIGN.md "Temporary labels"): the label changes
// at once to "Copied" in the success colour with a short fade, holds about 1.5s and changes back. A refused copy says
// so in the failure colour. The result is also announced. Nothing waits on the fade, and reduced motion keeps it (it is
// opacity only). The button is as wide as its widest label in every state (`.hold-w`), so the header never moves.
// Pattern 8 (alan's motion brief, Dec 18, 2026): "Copied" draws a ring and tick before it (components/CheckDraw.tsx),
// only after the clipboard really accepted the link; a refusal never shows it.
import { useEffect, useRef, useState } from "react";
import { CheckDraw } from "./CheckDraw";

const HOLD_MS = 1500;
const FAILED = "Copy failed";

export function CopyLink({ href, label = "Copy link", title, disabledReason, onResult }: {
  /** Builds the absolute URL at click time, so it always matches what is on screen. */
  href: () => string; label?: string; title?: string;
  /** Set while there is nothing worth copying: the button stays focusable and its tip gives this reason. */
  disabledReason?: string;
  /** Told after the clipboard answers: true only when it accepted the link (the Draft Room's toast stack listens). */
  onResult?: (ok: boolean) => void;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    if (disabledReason) return;
    let ok = false;
    try { await navigator.clipboard.writeText(href()); ok = true; } catch { ok = false; }
    setState(ok ? "copied" : "failed");
    onResult?.(ok);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), HOLD_MS);
  };
  const text = state === "copied" ? "Copied" : state === "failed" ? FAILED : label;
  return (
    <button type="button" className={`btn sm hold-w copy-link ${state}`} data-hold-a={label} data-hold-b={FAILED} onClick={copy} aria-disabled={disabledReason ? true : undefined}
      title={state === "idle" ? disabledReason ?? title : undefined}>
      <span key={state} className={state === "idle" ? undefined : "sw-in"}>{state === "copied" && <CheckDraw size={13} />}{text}</span>
      <span className="sr-only" role="status">{state === "copied" ? "Link copied" : state === "failed" ? "The link could not be copied" : ""}</span>
    </button>
  );
}
