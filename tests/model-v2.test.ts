// v2 kit model: schema rules. The site reads it only through Comp Check.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getChampions } from "@/lib/data";
import { convert, EXAMPLE_ONLY, REPRESENTATIVE } from "@/lib/model-v2/samples";
import { ChampionV2, DamageSplit } from "@/lib/model-v2/schema";

const v2 = convert(getChampions(), { ...REPRESENTATIVE, ...EXAMPLE_ONLY });

describe("v2 schema", () => {
  it("all sample conversions are valid and unreviewed", () => {
    expect(Object.keys(REPRESENTATIVE)).toHaveLength(10);
    for (const c of v2) {
      expect(ChampionV2.safeParse(c).success, c.id).toBe(true);
      expect(c.reviewed).toBe(false);
      expect("engage" in c.attrs).toBe(false);
    }
  });

  it("a damage split must total 1", () => {
    expect(DamageSplit.safeParse({ physical: 0.5, magic: 0.5, true: 0 }).success).toBe(true);
    expect(DamageSplit.safeParse({ physical: 0.5, magic: 0.4, true: 0 }).success).toBe(false);
  });

  it("damageByRole needs one entry per role the champion plays", () => {
    const camille = v2.find((c) => c.id === "camille")!;
    expect(ChampionV2.safeParse({ ...camille, damageByRole: { TOP: camille.damageByRole.TOP } }).success).toBe(false);
  });

  it("damage threat is role-aware", () => {
    const camille = v2.find((c) => c.id === "camille")!;
    expect(camille.damageByRole.TOP!.damageThreat).toBeGreaterThan(camille.damageByRole.SUPPORT!.damageThreat);
  });
});

describe("v2 reaches the site only through Comp Check", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") || p.endsWith(".ts") ? [p] : [];
  });
  it("no page, component or active engine imports lib/model-v2 except Comp Check and the recommendation ranking", () => {
    for (const f of [...files("app"), ...files("components"), "lib/suggest.ts", "lib/evaluate.ts", "lib/data.ts"].filter((f) => !f.endsWith("CompCheck.tsx")))
      expect(readFileSync(f, "utf8"), f).not.toMatch(/model-v2/);
  });
});
