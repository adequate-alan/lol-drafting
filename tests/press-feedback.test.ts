// Press feedback, menu icon and Undo clear (alan's motion brief, 2026-12-11, patterns 1, 7 and 13). Source-level
// checks; rendered timings are measured in a browser and recorded in the PR.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const css = read("app/globals.css");
const reduced = css.slice(css.indexOf("/* ---------- 8. Motion ---------- */"));
const layer = read("components/PressFeedback.tsx");

describe("press feedback", () => {
  it("Enter and Space press .btn and .icon-btn like the pointer does, and only those", () => {
    expect(read("app/(app)/layout.tsx")).toMatch(/<PressFeedback \/>/);
    expect(layer).toMatch(/const PRESSABLE = "\.btn, \.icon-btn";/);
    expect(layer).toMatch(/e\.key !== "Enter" && e\.key !== " "/);
    expect(layer).toMatch(/:disabled, \[aria-disabled='true'\]/);
    expect(css).toMatch(/\.btn\.kb-press, \.icon-btn\.kb-press \{ transform: scale\(\.97\); transition-duration: var\(--dur-hover\); \}/);
  });
  it("never prevents or delays the click, and cleans up its listeners", () => {
    expect(layer).not.toMatch(/preventDefault|setTimeout|requestAnimationFrame/);
    for (const t of ["keydown", "keyup", "focusout", "touchstart"]) expect(layer).toMatch(new RegExp(`removeEventListener\\("${t}"`));
    expect(layer).toMatch(/addEventListener\("touchstart", touch, \{ passive: true \}\)/);
  });
  it("champion portraits dip inside their box; rows, chips and tabs never scale", () => {
    expect(css).toMatch(/:is\(\.champ-btn, \.fit-icon, \.cmp-champ\):active \.champ \{ transform: scale\(\.96\)/);
    expect(css).not.toMatch(/(\.chip|\.tab|tr|\.fit-row|\.seg > button|\.role-tab):active[^{]*\{[^}]*scale/);
  });
  it("reduced motion drops every press scale", () => {
    expect(reduced).toMatch(/\.btn\.kb-press, \.icon-btn\.kb-press, :is\(\.champ-btn, \.fit-icon, \.cmp-champ\):active \.champ \{ transform: none; \}/);
  });
});

describe("menu icon", () => {
  it("one set of three bars folds into the ×, keyed on aria-expanded; reduced motion swaps", () => {
    const side = read("components/Sidebar.tsx");
    expect(side).toMatch(/className="bar top"[^]*className="bar mid"[^]*className="bar bot"/);
    expect(side).not.toMatch(/open \? <path/);
    expect(css).toMatch(/\.menu-btn\[aria-expanded="true"\] \.bar\.top \{ transform: rotate\(45deg\)/);
    expect(css).toMatch(/\.menu-btn \.bar \{[^}]*transition: transform var\(--dur-slide\)/);
    expect(reduced).toMatch(/\.menu-btn \.bar \{ transition: none; \}/);
  });
});

describe("Undo clear", () => {
  it("restores at once, fades only what came back, and announces it", () => {
    const room = read("components/DraftRoom.tsx");
    expect(room).toMatch(/setCleared\(undefined\); setUndone\(\(n\) => n \+ 1\);/);
    expect(room).toMatch(/el\.animate\(\[\{ opacity: 0 \}, \{ opacity: 1 \}\]/);
    expect(room).toMatch(/undone \? "Draft restored\." : ""/);
  });
});
