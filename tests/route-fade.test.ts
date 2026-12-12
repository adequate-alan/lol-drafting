// Section switches crossfade (alan, 2026-12-12; lib/route-fade.ts, components/RouteFade.tsx). The rendered behaviour
// (no blank frame, no flash, rapid switches, Back / Forward, filters and in-section tabs never dim, reduced motion,
// desktop and 390px) is checked in a browser by scripts/smoke-route-fade.mjs; these pin the rules and the wiring.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIM, ENTER_MS, LEAVE_MS, MAX_START, enterFrom, msFor, sectionOf, switchesSection } from "@/lib/route-fade";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

describe("route fade rules", () => {
  it("names the section by the first path segment, with or without the base path", () => {
    expect(sectionOf("/")).toBe("/");
    expect(sectionOf("/lol-drafting/", "/lol-drafting")).toBe("/");
    expect(sectionOf("/lol-drafting", "/lol-drafting")).toBe("/");
    expect(sectionOf("/lol-drafting/pro-drafts/", "/lol-drafting")).toBe("/pro-drafts");
    expect(sectionOf("/synergies/bot?x=1#y")).toBe("/synergies");
    expect(sectionOf("/pro-builds/pinned/")).toBe("/pro-builds");
  });
  it("only a change of section crossfades: tabs, sub-pages, filters and hashes inside a section do not", () => {
    expect(switchesSection("/", "/pool/")).toBe(true);
    expect(switchesSection("/pool/", "/meta/")).toBe(true);
    expect(switchesSection("/synergies/bot/", "/synergies/mid/")).toBe(false);
    expect(switchesSection("/pro-builds/", "/pro-builds/pinned/")).toBe(false);
    expect(switchesSection("/pool/", "/pool/?role=TOP")).toBe(false);
    expect(switchesSection("/lol-drafting/meta/", "/lol-drafting/", "/lol-drafting")).toBe(true);
  });
  it("never blanks: the dim stops at half, and the arrival starts from what is drawn", () => {
    expect(DIM).toBeGreaterThanOrEqual(0.5);
    expect(enterFrom(1, true)).toBe(MAX_START);
    expect(enterFrom(0.62, true)).toBe(0.62);
    expect(enterFrom(0.2, true)).toBe(DIM);
    expect(enterFrom(0.9, false)).toBe(DIM);
    expect(enterFrom(Number.NaN, true)).toBe(DIM);
  });
  it("stays inside the motion vocabulary and shortens a partial fade instead of restarting it", () => {
    expect(LEAVE_MS).toBeLessThan(ENTER_MS);
    expect(ENTER_MS).toBe(160);
    expect(msFor(1, DIM, LEAVE_MS)).toBe(LEAVE_MS);
    expect(msFor(0.75, 1, ENTER_MS)).toBe(80);
    expect(msFor(0.99, 1, ENTER_MS)).toBe(40);
  });
});

describe("route fade wiring", () => {
  const c = read("components/RouteFade.tsx");
  it("is mounted once in the app layout and is the only route fade", () => {
    expect(read("app/(app)/layout.tsx")).toMatch(/<RouteFade \/>/);
    expect(read("components/SlideSelection.tsx")).not.toMatch(/main\.main/);
  });
  it("arrives in the same commit as the new section (layout effect), from the drawn opacity, opacity only", () => {
    expect(c).toMatch(/useLayoutEffect\(\(\) => \{\n    const from = prev\.current;/);
    expect(c).toMatch(/enterFrom\(drawn\(el\), wasLeaving\)/);
    expect(c).not.toMatch(/transform|translate|scale/);
  });
  it("hands opacity back to the stylesheet and never leaves a dim behind a prevented link", () => {
    expect(c).toMatch(/a\.cancel\(\); anim\.current = null;/);
    expect(c).toMatch(/GIVE_UP_MS/);
  });
  it("the rendered checks run in the smoke script at desktop and phone width", () => {
    expect(read("scripts/smoke-pages.mjs")).toMatch(/routeFadeChecks\(p, base, check, "chromium", w\)/);
  });
});
