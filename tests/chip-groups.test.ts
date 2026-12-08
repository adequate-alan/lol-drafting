import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { groupChips, isDecisionChip } from "@/lib/chip-groups";

// Candidate rows in two groups (alan, 2026-12-08, audit H4): same tags, same order, display only.
describe("candidate row tags: decision beside the name, pro record on its own line", () => {
  const keys = ["tier", "syn default", "pro", "fix", "counter counter-potential", "prio", "usage", "mate", "comp", "rot", "blind", "meta", "theory", "risk"];
  it("puts what decides the pick beside the name and pro evidence on the record line", () => {
    for (const k of ["tier", "tier out", "syn default", "syn alt", "syn proposed", "fix", "fit", "counter", "counter counter-potential", "theory", "risk"]) expect(isDecisionChip(k), k).toBe(true);
    for (const k of ["pro", "prio", "usage", "mate", "comp", "rot", "blind", "meta"]) expect(isDecisionChip(k), k).toBe(false);
  });
  it("keeps every tag exactly once and the order inside each group", () => {
    const chips = keys.map((key) => ({ key }));
    const { decide, record } = groupChips(chips);
    expect(decide.map((c) => c.key)).toEqual(["tier", "syn default", "fix", "counter counter-potential", "theory", "risk"]);
    expect(record.map((c) => c.key)).toEqual(["pro", "prio", "usage", "mate", "comp", "rot", "blind", "meta"]);
    expect(decide.length + record.length).toBe(chips.length);
  });
  it("renders both groups through the same chip function, so every popover and link is kept", () => {
    const room = readFileSync("components/DraftRoom.tsx", "utf8");
    expect(room).toMatch(/\{decide\.map\(chip\)\}/);
    expect(room).toMatch(/\{record\.map\(chip\)\}/);
    for (const part of ["ProEvidenceTrigger", "CounterTrigger", "MetaEvidenceTrigger", "sig-link"]) expect(room.slice(room.indexOf("const chip = (s: Chip)"), room.indexOf("const chip = (s: Chip)") + 1200)).toContain(part);
  });
  it("never hides a tag without saying so: the record line counts what does not fit and opens in place", () => {
    const line = readFileSync("components/RecordLine.tsx", "utf8");
    expect(line).toMatch(/aria-expanded=\{open\}/);
    expect(line).toMatch(/`\+\$\{hidden\}`/);
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/\.sig-line\.record\.all \.record-items \{ max-height: none; \}/);
    expect(css.slice(css.indexOf(".sig-line.record {"), css.indexOf(".sig-line.record {") + 400)).not.toMatch(/mask-image/);
  });
  it("is display only: ranking and scoring never read the grouping", () => {
    for (const f of ["lib/recommend.ts", "lib/candidates.ts", "lib/evaluate.ts"]) expect(readFileSync(f, "utf8")).not.toMatch(/chip-groups/);
  });
});
