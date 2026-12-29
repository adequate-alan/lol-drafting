// Counts how far the ranked data backs the counters the videos name, per role (alan, 2026-12-29: "are these counters also
// reinforced by the video"). Read-only. Usage: npx tsx scripts/audit-video-counters.ts [path/to/counters.json]
import { readFileSync } from "node:fs";
import { overviewCounters } from "@/lib/overview-counters";
import { Files, type Role } from "@/lib/schema";
import { inferred, namedPairs, videoCounters, type Verdict } from "@/lib/video-counters";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const champions = Files["champions.json"].parse(read("data/champions.json"));
const { dpm } = Files["counters.json"].parse(read(process.argv[2] ?? "data/counters.json"));
const tips = Files["champion-tips.json"].parse(read("data/champion-tips.json"));
const data = overviewCounters(champions, dpm, undefined, namedPairs(tips));
const video = videoCounters(tips, data);
const VERDICTS: Verdict[] = ["backs", "even", "differs", "thin", "none"];

console.log(`Ranked rows: ${dpm.length}, patch ${[...new Set(dpm.map((r) => r.patch))].join(", ")}`);
for (const role of ["TOP", "JUNGLE", "MID", "BOT", "SUPPORT"] as Role[]) {
  const named = video.named.filter((p) => p.role === role);
  const rows = Object.entries(data.by).filter(([k]) => k.endsWith(`|${role}`)).flatMap(([k, v]) => [...v.strong.map((r) => [k.split("|")[0], r[0], 1] as const), ...v.weak.map((r) => [k.split("|")[0], r[0], -1] as const)]);
  const lean = rows.map(([a, b, side]) => ({ l: inferred(video, a, b, role), side }));
  if (!named.length && !lean.some((x) => x.l)) { console.log(`\n${role}: no video. ${rows.length} ranked-only card rows`); continue; }
  console.log(`\n${role}: ${named.length} named (${named.filter((p) => p.example).length} as examples) · ${VERDICTS.map((v) => `${v} ${named.filter((p) => p.verdict === v).length}`).join(", ")}`);
  console.log(`  ranked-only card rows: ${rows.length} · lane type or style agrees ${lean.filter((x) => x.l?.side === x.side).length}, differs ${lean.filter((x) => x.l && x.l.side !== x.side).length}, no video read ${lean.filter((x) => !x.l).length}`);
  for (const p of named.filter((x) => x.verdict === "differs")) { const r = data.pairs[`${p.pick}|${role}|${p.into}`]; console.log(`  differs: ${p.pick} into ${p.into} ${(r[1] / 100).toFixed(1)}% over ${r[2]}`); }
}
