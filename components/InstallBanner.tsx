"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BASE_PATH } from "@/lib/site";
import { CloseMark } from "@/components/icons";
import {
  ENGAGED_MS, INSTALL_DISMISSED_KEY, INSTALL_SECTIONS_KEY, type InstallSurface,
  isIOSSafari, isMeaningfulVisit, isStandalone, sectionOf,
} from "@/lib/install-prompt";

// Chromium's install prompt event; not in the DOM typings.
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const read = (s: Storage | undefined, k: string) => { try { return s?.getItem(k) ?? null; } catch { return null; } };
const write = (s: Storage | undefined, k: string, v: string) => { try { s?.setItem(k, v); } catch { /* storage blocked: lasts for this page */ } };
const ls = () => (typeof window === "undefined" ? undefined : window.localStorage);
const ss = () => (typeof window === "undefined" ? undefined : window.sessionStorage);

// Add to Home Screen (alan, 2026-12-14): a compact banner on phones and tablets, after a meaningful visit, never on a
// first page view. iOS Safari gets the Share steps; a Chromium browser that hands over its own install prompt gets an
// Install button; every other surface (desktop, other iOS browsers, in-app views, the installed app) sees nothing.
// Dismissal is stored for this app only. Nothing here registers a service worker or caches anything.
export function InstallBanner() {
  const pathname = usePathname();
  const [surface, setSurface] = useState<InstallSurface>(null);
  const [meaningful, setMeaningful] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);
  const interacted = useRef(false);
  const started = useRef(0);

  // Surface: decided once, on the client. Dismissed or already installed means the banner never mounts.
  useEffect(() => {
    started.current = Date.now();
    if (read(ls(), INSTALL_DISMISSED_KEY) || isStandalone(window)) return;
    setDismissed(false);
    const touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    if (isIOSSafari({ userAgent: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints })) setSurface("ios-safari");
    const onPrompt = (e: Event) => {
      // Desktop keeps the browser's own install UI untouched; only touch screens trade it for the banner.
      if (!touch) return;
      e.preventDefault();
      deferred.current = e as BeforeInstallPromptEvent;
      setSurface("native");
    };
    const onInstalled = () => { write(ls(), INSTALL_DISMISSED_KEY, "installed"); deferred.current = null; setDismissed(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  // A meaningful visit: a second section opened in this session, or the page used and kept open for a while. Counted
  // before any surface is known, because Chromium's install prompt can arrive late.
  useEffect(() => {
    if (dismissed || meaningful) return;
    let seen: string[] = [];
    try { seen = JSON.parse(read(ss(), INSTALL_SECTIONS_KEY) ?? "[]"); } catch { seen = []; }
    const here = sectionOf(pathname);
    if (!seen.includes(here)) { seen = [...seen, here]; write(ss(), INSTALL_SECTIONS_KEY, JSON.stringify(seen.slice(-12))); }
    const check = () => {
      if (isMeaningfulVisit({ sections: seen.length, interacted: interacted.current, elapsedMs: Date.now() - started.current })) setMeaningful(true);
    };
    check();
    const onUse = () => { interacted.current = true; check(); };
    window.addEventListener("pointerdown", onUse, { passive: true });
    window.addEventListener("keydown", onUse);
    const stopAt = window.setTimeout(check, Math.max(0, ENGAGED_MS - (Date.now() - started.current)) + 50);
    return () => { window.removeEventListener("pointerdown", onUse); window.removeEventListener("keydown", onUse); window.clearTimeout(stopAt); };
  }, [pathname, dismissed, meaningful]);

  const shown = !!surface && meaningful && !dismissed;
  // While shown, the page keeps room at the bottom so nothing ends up under the banner.
  useEffect(() => {
    document.documentElement.classList.toggle("install-on", shown);
    return () => document.documentElement.classList.remove("install-on");
  }, [shown]);

  if (!shown) return null;
  // Leaves with the panel exit (sheet-out); the timer only covers a browser that runs no animation at all.
  const dismiss = () => { write(ls(), INSTALL_DISMISSED_KEY, "dismissed"); setLeaving(true); window.setTimeout(() => setDismissed(true), 400); };
  const finish = () => { if (leaving) setDismissed(true); };
  const install = async () => {
    const e = deferred.current;
    if (!e) return;
    deferred.current = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    // Accepted: appinstalled follows. Declined: the browser won't offer the same event again this page, so step aside.
    if (outcome === "dismissed") setSurface(null);
  };

  return (
    <aside className={`install-banner${leaving ? " leaving" : ""}`} aria-label="Add to Home Screen" onAnimationEnd={finish}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, a fixed 40px icon */}
      <img className="install-icon" src={`${BASE_PATH}/app-icon/icon-192.png`} alt="" width={40} height={40} />
      <div className="install-text">
        <b>Draft Assistant</b>
        {surface === "ios-safari" ? (
          <span>Tap Share <ShareGlyph />, then Add to Home Screen.</span>
        ) : (
          <span>Install it on your Home Screen.</span>
        )}
      </div>
      {surface === "native" && <button className="btn sm primary" onClick={install} disabled={leaving}>Install</button>}
      <button className="icon-btn install-close" aria-label="Dismiss" onClick={dismiss} disabled={leaving}><CloseMark /></button>
    </aside>
  );
}

// iOS Share icon (a box with an arrow up), drawn here so it follows the text colour.
function ShareGlyph() {
  return (
    <svg className="install-share" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 1.75v8.5M5.25 4.5 8 1.75l2.75 2.75M5.5 7H4a.75.75 0 0 0-.75.75v6c0 .41.34.75.75.75h8c.41 0 .75-.34.75-.75v-6A.75.75 0 0 0 12 7h-1.5" />
    </svg>
  );
}
