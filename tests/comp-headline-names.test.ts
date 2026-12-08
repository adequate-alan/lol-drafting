import { describe, expect, it } from "vitest";
import { getDraftData } from "@/lib/data";
import { convertKits } from "@/lib/model-v2/kits";
import { analyzePlan } from "@/lib/model-v2/plan";

// UI audit M9 (alan, 2026-12-08): the Comp Check headline joined a finding's label in lower case, so a champion's name
// lost its capital ("Dive, but gangplank is unprotected"). Wording only: the read behind it is unchanged.
const data = getDraftData();
const kits = convertKits(data.champions);

describe("Comp Check headline keeps champion names", () => {
  it("names the unprotected carry with its capital", () => {
    const r = analyzePlan({ TOP: "gangplank", JUNGLE: "vi", MID: "ahri", BOT: "kaisa", SUPPORT: "nautilus" }, kits);
    expect(r.headline).toMatch(/, but Gangplank is unprotected$/);
    expect(r.headline).not.toMatch(/gangplank/);
  });

  it("never leaves a drafted champion's name in lower case, across many boards", () => {
    const known = (ids: string[]) => ids.filter((id) => kits.some((k) => k.id === id));
    const tops = known(["gangplank", "jayce", "fiora", "aatrox", "ornn"]), bots = known(["kaisa", "jhin", "ziggs", "ezreal", "corki"]), sups = known(["nautilus", "lulu", "karma", "bard"]);
    let withBut = 0;
    for (const TOP of tops) for (const BOT of bots) for (const SUPPORT of sups) {
      const draft = { TOP, JUNGLE: "vi", MID: "ahri", BOT, SUPPORT };
      const r = analyzePlan(draft, kits);
      const tail = r.headline.split(", but ")[1];
      if (!tail) continue;
      withBut++;
      for (const id of Object.values(draft)) {
        const name = data.champions.find((c) => c.id === id)!.name;
        const lower = new RegExp(`(^|[^A-Za-z])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`);
        if (name !== name.toLowerCase()) expect(lower.test(tail), `${r.headline} (${name})`).toBe(false);
      }
    }
    expect(withBut).toBeGreaterThan(0);
  });

  it("still lower-cases the rest of the label", () => {
    const r = analyzePlan({ TOP: "gangplank", JUNGLE: "vi", MID: "ahri", BOT: "kaisa", SUPPORT: "nautilus" }, kits);
    expect(r.headline.split(", but ")[1]).toBe("Gangplank is unprotected");
  });
});
