// Add to Home Screen (alan, 2026-12-14): the app's own install identity under its base path, and the banner's rules.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { BASE_PATH } from "@/lib/site";
import { isIOS, isIOSSafari, isMeaningfulVisit, isStandalone, sectionOf, ENGAGED_MS, INSTALL_DISMISSED_KEY } from "@/lib/install-prompt";

const root = join(import.meta.dirname, "..");
const read = (f: string) => readFileSync(join(root, f), "utf8");
const pngSize = (f: string) => { const b = readFileSync(join(root, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const UA = {
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  ipadSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  iphoneFirefox: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15",
  iphoneEdge: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/131.0.2903.68 Mobile/15E148 Safari/605.1.15",
  iphoneInstagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.0",
  iphoneWebView: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  androidChrome: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};

describe("Home Screen identity", () => {
  const m = manifest();
  it("keeps id, launch URL and scope under this app's base path, apart from the other site on the origin", () => {
    expect(m.id).toBe(`${BASE_PATH}/`);
    expect(m.start_url).toBe(`${BASE_PATH}/`);
    expect(m.scope).toBe(`${BASE_PATH}/`);
    expect(m.display).toBe("standalone");
    expect(m.name).toBe("Draft Assistant");
  });
  it("lists a 192 and a 512 icon that exist at those sizes, plus a maskable one", () => {
    for (const icon of m.icons ?? []) {
      expect(icon.src.startsWith(`${BASE_PATH}/app-icon/`), icon.src).toBe(true);
      const file = join("public", icon.src.slice(BASE_PATH.length));
      expect(existsSync(join(root, file)), file).toBe(true);
      expect(pngSize(file).join("x")).toBe(icon.sizes);
    }
    expect((m.icons ?? []).map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect((m.icons ?? []).some((i) => i.purpose === "maskable")).toBe(true);
  });
  it("gives iOS a 180px apple-touch-icon and a Home Screen title", () => {
    expect(pngSize("app/apple-icon.png")).toEqual([180, 180]);
    expect(read("app/layout.tsx")).toMatch(/appleWebApp: \{ capable: true, title: "Draft Assistant"/);
  });
  it("adds no service worker or offline cache", () => {
    for (const f of ["components/InstallBanner.tsx", "lib/install-prompt.ts", "app/manifest.ts", "app/layout.tsx", "app/(app)/layout.tsx"]) {
      expect(read(f), f).not.toMatch(/serviceWorker\.register|caches\.open/);
    }
    expect(existsSync(join(root, "public/sw.js"))).toBe(false);
  });
});

describe("install banner surfaces", () => {
  it("shows the Share steps only in Safari on iPhone and iPad", () => {
    expect(isIOSSafari({ userAgent: UA.iphoneSafari })).toBe(true);
    expect(isIOSSafari({ userAgent: UA.ipadSafari, platform: "MacIntel", maxTouchPoints: 5 })).toBe(true);
  });
  it("never on other iOS browsers, in-app views, a Mac or Android", () => {
    for (const ua of [UA.iphoneChrome, UA.iphoneFirefox, UA.iphoneEdge, UA.iphoneInstagram, UA.iphoneWebView, UA.androidChrome]) {
      expect(isIOSSafari({ userAgent: ua }), ua).toBe(false);
    }
    expect(isIOSSafari({ userAgent: UA.macSafari, platform: "MacIntel", maxTouchPoints: 0 })).toBe(false);
    expect(isIOS({ userAgent: UA.androidChrome })).toBe(false);
  });
  it("is suppressed when already launched from the Home Screen", () => {
    const mm = (on: string) => (q: string) => ({ matches: q === `(display-mode: ${on})` });
    expect(isStandalone({ matchMedia: mm("standalone") })).toBe(true);
    expect(isStandalone({ matchMedia: mm("browser"), navigator: { standalone: true } })).toBe(true);
    expect(isStandalone({ matchMedia: mm("browser"), navigator: { standalone: false } })).toBe(false);
  });
});

describe("install banner timing and dismissal", () => {
  it("waits for a meaningful visit: a second section, or use plus time", () => {
    expect(isMeaningfulVisit({ sections: 1, interacted: false, elapsedMs: 600_000 })).toBe(false);
    expect(isMeaningfulVisit({ sections: 1, interacted: true, elapsedMs: ENGAGED_MS - 1 })).toBe(false);
    expect(isMeaningfulVisit({ sections: 1, interacted: true, elapsedMs: ENGAGED_MS })).toBe(true);
    expect(isMeaningfulVisit({ sections: 2, interacted: false, elapsedMs: 0 })).toBe(true);
  });
  it("counts sections, not tabs or ids inside one", () => {
    expect(sectionOf("/")).toBe("/");
    expect(sectionOf("/pro-drafts/")).toBe("/pro-drafts");
    expect(sectionOf("/pro-drafts/x?id=1")).toBe("/pro-drafts");
  });
  it("stores dismissal under this app's own key", () => {
    expect(INSTALL_DISMISSED_KEY.startsWith("da_")).toBe(true);
    expect(read("components/InstallBanner.tsx")).toMatch(/INSTALL_DISMISSED_KEY/);
    expect(read("app/(app)/layout.tsx")).toMatch(/<InstallBanner \/>/);
  });
});
