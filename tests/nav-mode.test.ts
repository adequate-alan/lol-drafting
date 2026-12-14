import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NAV_PROTO_KEY, NAV_SCRIPT, bottomNavOn, navQueryChoice, navStoreValue, storedNavChoice } from "@/lib/nav-mode";
import { isStandalone } from "@/lib/install-prompt";

// Bottom bar default (alan, 2026-12-14): the app launched from the Home Screen opens with the bottom bar, with no query
// string and no stored choice (existing installs included); a browser tab keeps the menu. ?nav= choices still win.
describe("phone navigation mode", () => {
  it("reads the query and the stored choice", () => {
    expect(navQueryChoice("?nav=bottom")).toBe("bottom");
    expect(navQueryChoice("?vs=Ahri&nav=menu")).toBe("menu");
    expect(navQueryChoice("?nav=other")).toBeNull();
    expect(navQueryChoice("")).toBeNull();
    expect(storedNavChoice("1")).toBe("bottom");
    expect(storedNavChoice("0")).toBe("menu");
    expect(storedNavChoice(null)).toBeNull();
    expect(navStoreValue("bottom")).toBe("1");
    expect(navStoreValue("menu")).toBe("0");
  });
  it("browser tab: menu unless switched on", () => {
    expect(bottomNavOn({ query: null, stored: null, standalone: false })).toBe(false);
    expect(bottomNavOn({ query: null, stored: "bottom", standalone: false })).toBe(true);
    expect(bottomNavOn({ query: "bottom", stored: null, standalone: false })).toBe(true);
  });
  it("Home Screen app: bar with no choice stored, an explicit menu choice still wins", () => {
    expect(bottomNavOn({ query: null, stored: null, standalone: true })).toBe(true);
    expect(bottomNavOn({ query: null, stored: "menu", standalone: true })).toBe(false);
    expect(bottomNavOn({ query: "menu", stored: "bottom", standalone: true })).toBe(false);
    expect(bottomNavOn({ query: "bottom", stored: "menu", standalone: true })).toBe(true);
  });

  // The pre-paint script must reach the same answer as the Sidebar for every case.
  const run = ({ search, stored, displayMode, iosStandalone, storageThrows = false }: { search: string; stored: string | null; displayMode: string; iosStandalone?: boolean; storageThrows?: boolean }) => {
    const classes = new Set<string>();
    const matchMedia = (q: string) => ({ matches: q === `(display-mode: ${displayMode})` });
    const navigator = iosStandalone === undefined ? {} : { standalone: iosStandalone };
    const localStorage = { getItem: (k: string) => { if (storageThrows) throw new Error("blocked"); return k === NAV_PROTO_KEY ? stored : null; } };
    const document = { documentElement: { classList: { add: (c: string) => classes.add(c) } } };
    new Function("location", "localStorage", "navigator", "matchMedia", "document", NAV_SCRIPT)({ search }, localStorage, navigator, matchMedia, document);
    return { bottom: classes.has("nav-bottom"), gestureSpace: classes.has("nav-ios-home") };
  };
  const cases = [
    { search: "", stored: null, displayMode: "browser" },
    { search: "", stored: null, displayMode: "standalone" },
    { search: "", stored: null, displayMode: "browser", iosStandalone: true },
    { search: "", stored: null, displayMode: "browser", iosStandalone: false },
    { search: "", stored: "1", displayMode: "browser" },
    { search: "", stored: "0", displayMode: "standalone" },
    { search: "?nav=menu", stored: "1", displayMode: "standalone" },
    { search: "?nav=bottom", stored: "0", displayMode: "browser" },
    { search: "", stored: null, displayMode: "standalone", storageThrows: true },
  ];
  it.each(cases)("pre-paint script matches the Sidebar: %o", (c) => {
    const standalone = isStandalone({ navigator: c.iosStandalone === undefined ? {} : { standalone: c.iosStandalone }, matchMedia: (q) => ({ matches: q === `(display-mode: ${c.displayMode})` }) });
    const expected = bottomNavOn({ query: navQueryChoice(c.search), stored: c.storageThrows ? null : storedNavChoice(c.stored), standalone });
    expect(run(c)).toEqual({ bottom: expected, gestureSpace: c.iosStandalone === true });
  });
  it("runs before first paint, beside the theme script", () => {
    const layout = readFileSync("app/layout.tsx", "utf8");
    expect(layout).toContain("<script dangerouslySetInnerHTML={{ __html: NAV_SCRIPT }} />");
  });
});
