// Add to Home Screen banner (alan, 2026-12-14; components/InstallBanner.tsx). Pure rules, kept apart so tests cover them.

// Keys carry the app's own prefix: localStorage is shared by every site on adequate-alan.github.io, and a dismissal
// here must never hide (or be hidden by) another app's banner.
export const INSTALL_DISMISSED_KEY = "da_install_banner_dismissed";
export const INSTALL_SECTIONS_KEY = "da_install_sections";

// Where the banner may appear and what it says there.
// - "ios-safari": Safari on iPhone or iPad, the only iOS browser the "Tap Share, then Add to Home Screen" steps are
//   written for. Chrome, Firefox, Edge, Opera, Google app and in-app browsers (Instagram, Facebook, ...) are left out.
// - "native": a browser that handed us its own install prompt (beforeinstallprompt, Chromium on Android). Decided at
//   run time when the event arrives, never from the user agent.
// - null: nothing is shown.
export type InstallSurface = "ios-safari" | "native" | null;

export interface Platform {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
}

export function isIOS({ userAgent, platform = "", maxTouchPoints = 0 }: Platform): boolean {
  if (/iPhone|iPod|iPad/.test(userAgent)) return true;
  // iPadOS Safari asks for the desktop site and reports itself as a Mac; a Mac has no touch points.
  return /Macintosh/.test(userAgent) && (platform === "MacIntel" || platform === "") && maxTouchPoints > 1;
}

export function isIOSSafari(p: Platform): boolean {
  if (!isIOS(p)) return false;
  const ua = p.userAgent;
  // Safari carries "Version/x" and "Safari/"; other iOS browsers and in-app web views add their own token or drop one.
  if (!/Version\/\d/.test(ua) || !/Safari\//.test(ua)) return false;
  return !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo|GSA\/|FBAN|FBAV|Instagram|Line\/|Twitter|Snapchat|LinkedInApp|Pinterest|MicroMessenger/.test(ua);
}

// Already running from the Home Screen (or as an installed app): never offer to install again.
export function isStandalone(win: { matchMedia?: (q: string) => { matches: boolean }; navigator?: object }): boolean {
  if ((win.navigator as { standalone?: boolean } | undefined)?.standalone === true) return true;
  const mm = win.matchMedia;
  if (!mm) return false;
  return ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"].some((m) => mm(`(display-mode: ${m})`).matches);
}

// "A meaningful visit" (alan, 2026-12-14): the banner never greets a first page view. It waits until the visitor has
// opened a second section in this session, or has used the page (a tap, click or key) and stayed 40 seconds.
export const ENGAGED_MS = 40_000;
export function isMeaningfulVisit({ sections, interacted, elapsedMs }: { sections: number; interacted: boolean; elapsedMs: number }): boolean {
  return sections >= 2 || (interacted && elapsedMs >= ENGAGED_MS);
}

// The first segment of a path ("/pro-drafts/abc" -> "/pro-drafts"), so tabs and filters inside one section count once.
export function sectionOf(pathname: string): string {
  const seg = pathname.split("?")[0].split("/").filter(Boolean)[0];
  return seg ? `/${seg}` : "/";
}
