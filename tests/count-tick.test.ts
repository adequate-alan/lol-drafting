// Count change cue (alan's motion brief, Dec 11, 2026, pattern 3).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TICK_PX, tickFrames } from "@/lib/count-tick";

describe("tickFrames", () => {
  it("no motion when the number is the same (first paint, re-renders)", () => {
    expect(tickFrames(2, 2, false)).toBeNull();
  });
  it("a growing count rises into place, a shrinking one drops into place", () => {
    expect(tickFrames(2, 3, false)?.[0]).toMatchObject({ transform: `translateY(${TICK_PX}px)` });
    expect(tickFrames(3, 2, false)?.[0]).toMatchObject({ transform: `translateY(${-TICK_PX}px)` });
  });
  it("reduced motion keeps only the fade", () => {
    const f = tickFrames(2, 3, true)!;
    expect(f.some((k) => "transform" in k)).toBe(false);
    expect(f[0]).toMatchObject({ opacity: 0.35 });
  });
});

describe("where it is used", () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  it("the room's locked and enemy counts and the bans' count", () => {
    expect(read("components/DraftRoom.tsx")).toMatch(/<Tick value=\{lockedCount\} \/>\/5 locked/);
    expect(read("components/DraftRoom.tsx")).toMatch(/<Tick value=\{enemyIds\.length\} \/> enemy/);
    expect(read("components/Bans.tsx")).toMatch(/<Tick value=\{bans\.length\} \/>\/\{MAX_BANS\}/);
  });
});
