import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOARD_KEY, boardKeyLabel, typingIn, wantsBoard } from "@/lib/board-shortcut";

const el = (tagName: string, extra: Record<string, unknown> = {}) => ({ tagName, getAttribute: (n: string) => (extra[n] as string | undefined) ?? null, ...extra });

describe("Alt+P goes to the board (audit M6)", () => {
  const altP = { key: "p", code: "KeyP", altKey: true };
  it("fires on Alt+P outside any field, by letter or by physical key (Option+P types another character on a Mac)", () => {
    expect(wantsBoard(altP, el("BODY"))).toBe(true);
    expect(wantsBoard(altP, el("BUTTON"))).toBe(true);
    expect(wantsBoard(altP, null)).toBe(true);
    expect(wantsBoard({ key: "\u03c0", code: "KeyP", altKey: true }, el("BODY"))).toBe(true);
    expect(wantsBoard({ key: "P", altKey: true }, el("BODY"))).toBe(true);
  });

  it("never fires while typing", () => {
    for (const t of ["INPUT", "TEXTAREA", "SELECT", "input"]) expect(wantsBoard(altP, el(t)), t).toBe(false);
    expect(wantsBoard(altP, el("DIV", { isContentEditable: true }))).toBe(false);
    for (const role of ["textbox", "searchbox", "combobox"]) expect(typingIn(el("DIV", { role })), role).toBe(true);
    expect(wantsBoard({ ...altP, isComposing: true }, el("BODY"))).toBe(false);
  });

  it("leaves the browser its own keys: quick find, find, print and every plain letter", () => {
    // Firefox quick find ("/" and "'"), and a plain P, are never taken.
    for (const key of ["/", "'", "p", "P", "?", "f", "Enter"]) expect(wantsBoard({ key }, el("BODY")), key).toBe(false);
    // Ctrl+F, Ctrl+P, Cmd+P, Ctrl+Alt+P (AltGr on Windows), Alt+Shift+P (Firefox access keys) keep their meaning.
    for (const mod of ["ctrlKey", "metaKey", "shiftKey", "defaultPrevented", "repeat"]) expect(wantsBoard({ ...altP, [mod]: true }, el("BODY")), mod).toBe(false);
    expect(wantsBoard({ key: "f", code: "KeyF", ctrlKey: true }, el("BODY"))).toBe(false);
    expect(wantsBoard({ key: "f", code: "KeyF", altKey: true }, el("BODY"))).toBe(false);
    const room = readFileSync("components/DraftRoom.tsx", "utf8");
    expect(room).not.toMatch(/key === "\/"/);
  });

  it("shows the hint with the Option sign on Apple keyboards and Alt elsewhere", () => {
    expect(boardKeyLabel("MacIntel")).toBe("\u2325P");
    expect(boardKeyLabel("Win32")).toBe("Alt P");
    expect(boardKeyLabel(undefined)).toBe("Alt P");
    expect(BOARD_KEY).toBe("Alt+P");
  });

  it('"I\'m playing" is one Tab stop: arrows move focus and never change the role', () => {
    const room = readFileSync("components/DraftRoom.tsx", "utf8");
    expect(room).toMatch(/onKeyDown=\{myRoleKeys\}/);
    const fn = room.slice(room.indexOf("const myRoleKeys"), room.indexOf("const myRoleKeys") + 700);
    expect(fn).toMatch(/\.focus\(\)/);
    expect(fn).not.toMatch(/\.click\(\)|setMyRole/);
  });
});
