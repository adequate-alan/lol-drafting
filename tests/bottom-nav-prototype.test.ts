import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Bottom navigation (alan, 2026-12-09): behind ?nav=bottom in a browser, on by default only in the Home Screen app
// (alan, 2026-12-14; tests/nav-mode.test.ts). These guard that it is off by default in a browser, phone-only, and holds the five items alan named. Sizes and behaviour are measured in the browser.
describe("bottom navigation prototype", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const tsx = readFileSync("components/Sidebar.tsx", "utf8");
  const block = css.slice(css.indexOf("Bottom navigation prototype (alan, 2026-12-09"));

  it("is hidden unless switched on, and only on phones", () => {
    expect(block).toContain(".botnav { display: none; }");
    expect(block).toContain("@media (max-width: 960px) {\n  html.nav-bottom {");
    expect(block).toContain("html.nav-bottom .botnav {");
    expect(tsx).toContain("const [bottom, setBottom] = useState<boolean | null>(null);");
    expect(tsx).toContain("{bottom && (");
  });
  it("holds Draft Room, Synergies, Champion Pool, Pro Drafts and More", () => {
    const primary = tsx.slice(tsx.indexOf("const PRIMARY = ["), tsx.indexOf("] as const;", tsx.indexOf("const PRIMARY = [")));
    expect([...primary.matchAll(/\["(\/[a-z-]*)"/g)].map((m) => m[1])).toEqual(["/", "/synergies", "/pool", "/pro-drafts"]);
    expect(tsx).toContain("<span>More</span>");
  });
  it("is switched by the URL and does not move the champion search", () => {
    expect(tsx).toContain("if (query) localStorage.setItem(NAV_PROTO_KEY, navStoreValue(query));");
    expect(tsx).toContain("setBottom(bottomNavOn({ query, stored, standalone: isStandalone(window) }));");
    expect(block).not.toMatch(/search|picker/);
  });
});
