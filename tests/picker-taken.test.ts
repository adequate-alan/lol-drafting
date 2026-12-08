import { describe, expect, it } from "vitest";
import { takenExact } from "@/lib/motion";

// alan, 2026-12-08: with Vi locked, typing "Vi" + Enter in another slot locked Viktor (or Anivia on the enemy side).
// An exact name that is already locked now holds Enter instead of falling through to the next match.
describe("picker: an exact name that is already locked", () => {
  const byName = new Map([["vi", "vi"], ["viktor", "viktor"], ["anivia", "anivia"], ["mundo", "drmundo"]]);
  it("is reported so Enter locks nothing", () => {
    expect(takenExact("vi", byName, ["vi"])).toBe("vi");
    expect(takenExact("mundo", byName, ["drmundo"])).toBe("drmundo");
  });
  it("is not reported while the champion is free, for a partial name, or for an empty query", () => {
    expect(takenExact("vi", byName, ["viktor"])).toBeUndefined();
    expect(takenExact("vik", byName, ["viktor"])).toBeUndefined();
    expect(takenExact("", byName, ["vi"])).toBeUndefined();
  });
});
