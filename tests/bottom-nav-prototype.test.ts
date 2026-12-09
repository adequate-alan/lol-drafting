import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Bottom navigation prototype (alan, 2026-12-09): an experiment behind ?nav=bottom. These guard that it stays off by
// default, phone-only, and holds the five items alan named. Sizes and behaviour are measured in the browser.
describe("bottom navigation prototype", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const tsx = readFileSync("components/Sidebar.tsx", "utf8");
  const block = css.slice(css.indexOf("Bottom navigation prototype (alan, 2026-12-09"));

  it("is hidden unless switched on, and only on phones", () => {
    expect(block).toContain(".botnav { display: none; }");
    expect(block).toContain("@media (max-width: 960px) {\n  html.nav-bottom {");
    expect(block).toContain("html.nav-bottom .botnav {");
    expect(tsx).toContain("const [bottom, setBottom] = useState(false);");
    expect(tsx).toContain("{bottom && (");
  });
  it("holds Draft Room, Synergies, Champion Pool, Pro Drafts and More", () => {
    const primary = tsx.slice(tsx.indexOf("const PRIMARY = ["), tsx.indexOf("] as const;", tsx.indexOf("const PRIMARY = [")));
    expect([...primary.matchAll(/\["(\/[a-z-]*)"/g)].map((m) => m[1])).toEqual(["/", "/synergies", "/pool", "/pro-drafts"]);
    expect(tsx).toContain("<span>More</span>");
  });
  it("is switched by the URL and does not move the champion search", () => {
    expect(tsx).toContain('if (q === "bottom") localStorage.setItem(NAV_PROTO_KEY, "1");');
    expect(tsx).toContain('else if (q === "menu") localStorage.removeItem(NAV_PROTO_KEY);');
    expect(block).not.toMatch(/search|picker/);
  });
});
