import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { typingIn, wantsBoard } from "@/lib/board-shortcut";

const el = (tagName: string, extra: Record<string, unknown> = {}) => ({ tagName, getAttribute: (n: string) => (extra[n] as string | undefined) ?? null, ...extra });

describe('"/" goes to the board (audit M6)', () => {
  it("fires on a plain slash outside any field", () => {
    expect(wantsBoard({ key: "/" }, el("BODY"))).toBe(true);
    expect(wantsBoard({ key: "/" }, el("BUTTON"))).toBe(true);
    expect(wantsBoard({ key: "/" }, null)).toBe(true);
  });

  it("never fires while typing", () => {
    for (const t of ["INPUT", "TEXTAREA", "SELECT", "input"]) expect(wantsBoard({ key: "/" }, el(t)), t).toBe(false);
    expect(wantsBoard({ key: "/" }, el("DIV", { isContentEditable: true }))).toBe(false);
    for (const role of ["textbox", "searchbox", "combobox"]) expect(typingIn(el("DIV", { role })), role).toBe(true);
    expect(wantsBoard({ key: "/", isComposing: true }, el("BODY"))).toBe(false);
  });

  it("leaves modified, repeated and already-handled keys alone", () => {
    for (const mod of ["ctrlKey", "metaKey", "altKey", "defaultPrevented", "repeat"]) expect(wantsBoard({ key: "/", [mod]: true }, el("BODY")), mod).toBe(false);
    for (const key of ["?", "f", "Enter", "'"]) expect(wantsBoard({ key }, el("BODY")), key).toBe(false);
  });

  it('"I\'m playing" is one Tab stop: arrows move focus and never change the role', () => {
    const room = readFileSync("components/DraftRoom.tsx", "utf8");
    expect(room).toMatch(/onKeyDown=\{myRoleKeys\}/);
    const fn = room.slice(room.indexOf("const myRoleKeys"), room.indexOf("const myRoleKeys") + 700);
    expect(fn).toMatch(/\.focus\(\)/);
    expect(fn).not.toMatch(/\.click\(\)|setMyRole/);
  });
});
