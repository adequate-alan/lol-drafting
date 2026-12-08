import { describe, expect, it } from "vitest";
import { drawerHash, isDrawerHash, parseDrawerHash } from "@/lib/drawer-url";

// alan, 2026-12-08: the open champion drawer is named in the address, so a refresh or a shared link reopens it on the same tab.
describe("champion drawer in the address", () => {
  const known = (id: string) => ["ahri", "vi"].includes(id);
  it("writes champion, role and tab, leaving the default tab out", () => {
    expect(drawerHash({ id: "ahri", role: "MID", tab: "pro" })).toBe("#champion=ahri&role=mid&tab=pro");
    expect(drawerHash({ id: "vi", role: "JUNGLE", tab: "overview" })).toBe("#champion=vi&role=jungle");
  });
  it("reads back what it wrote", () => {
    expect(parseDrawerHash(drawerHash({ id: "ahri", role: "MID", tab: "builds" }), known)).toEqual({ id: "ahri", role: "MID", tab: "builds" });
    expect(parseDrawerHash("#champion=vi", known)).toEqual({ id: "vi", role: undefined, tab: "overview" });
  });
  it("ignores other hashes and unknown champions, and falls back on an unknown role or tab", () => {
    expect(parseDrawerHash("#some-section", known)).toBeUndefined();
    expect(parseDrawerHash("", known)).toBeUndefined();
    expect(parseDrawerHash("#champion=teemo&tab=pro", known)).toBeUndefined();
    expect(parseDrawerHash("#champion=ahri&role=adc&tab=nope", known)).toEqual({ id: "ahri", role: undefined, tab: "overview" });
    expect(isDrawerHash("#champion=ahri")).toBe(true);
    expect(isDrawerHash("#comp-dive")).toBe(false);
  });
});
