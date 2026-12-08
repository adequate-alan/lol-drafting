import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawerRowCss } from "@/lib/drawer-row";

// Table states (alan, 2026-12-08, audit T1): hover, the open row, the row whose drawer is open, keyboard focus and the
// sorted column are each recognisable, in both themes, with gold only on the open row's 1px rule and the sorted header.
describe("drawer row marker", () => {
  it("marks the champion's row with the open row's surface and 1px rule", () => {
    const css = drawerRowCss({ id: "vi" });
    expect(css).toContain('tr[data-row-champ="vi"]');
    expect(css).toContain("background: var(--accent-subtle)");
    expect(css).toContain("box-shadow: inset 1px 0 0 var(--accent)");
  });
  it("keeps to the drawer's role where a champion has a row per role, and still marks tables without roles", () => {
    expect(drawerRowCss({ id: "vi", role: "JUNGLE" })).toContain(':is(:not([data-row-role]), [data-row-role="JUNGLE"])');
    expect(drawerRowCss({ id: "vi" })).not.toContain("data-row-role");
  });
  it("writes nothing for an id that is not a plain slug", () => {
    for (const id of ['vi"] , body', "vi}", "Vi", ""]) expect(drawerRowCss({ id })).toBe("");
  });
  it("is rendered by the provider only while a drawer is open, and the champion tables carry the row attribute", () => {
    expect(readFileSync("components/ChampionInteraction.tsx", "utf8")).toMatch(/\{drawer && drawerRowCss\(drawer\) && <style data-drawer-row="">/);
    expect(readFileSync("components/ProPriority.tsx", "utf8")).toContain("data-row-champ={r.id}");
    expect(readFileSync("components/views/PoolView.tsx", "utf8")).toContain("data-row-champ={r.id} data-row-role={r.role}");
  });
});

describe("table state styles", () => {
  const css = readFileSync("app/globals.css", "utf8");
  it("the stripe no longer outranks hover or the open row on even rows", () => {
    expect(css).toContain(".pool-table tbody tr:nth-child(even of .pool-row) > td,\n.hub-table tbody tr:nth-child(even of .click-row) > td { background: var(--surface-subtle); }");
    expect(css).not.toMatch(/tr\.(pool|click)-row:nth-child\(even of/);
    const stripe = css.indexOf("tr:nth-child(even of .pool-row)"), hover = css.indexOf(".pool-table tbody tr.pool-row:hover > td"), open = css.indexOf(".pool-table tbody tr.pool-row.open > td");
    expect(stripe).toBeLessThan(hover);
    expect(hover).toBeLessThan(open);
  });
  it("the sorted column's cells take the strong weight and no colour", () => {
    const rule = css.slice(css.indexOf("table:has(> thead th:nth-child(1) button.sort.active)"));
    const body = rule.slice(rule.indexOf("{"), rule.indexOf("}"));
    expect(body).toBe("{ font-weight: var(--w-strong); ");
    for (const n of [1, 7, 14]) expect(rule).toContain(`table:has(> thead th:nth-child(${n}) button.sort.active) > tbody > tr:is(.click-row, .pool-row) > td:nth-child(${n})`);
  });
});
