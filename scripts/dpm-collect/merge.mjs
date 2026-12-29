// Merges the page objects extract-page.js returned (one JSON file each) into a DpmExport (lib/schema.ts) and names the
// pool champion/roles that still have no page. Read-only apart from the --out file.
//   node scripts/dpm-collect/merge.mjs <folder> --patch 16.20 --collected 2026-10-22 [--rank Emerald+] [--out file.json] [--note "…"]
// --lane TOP lists every champion the roster has in that role instead of the pool's, less the pages counters.json already holds
// from this patch: the extra pages `ingest-dpm.ts --extend` adds to a stored collection (alan, 2026-12-29).
// --urls prints the Build page address of every page still missing instead (an empty folder lists the whole collection).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const folder = args.find((a) => !a.startsWith("--"));
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
if (!folder) { console.error("usage: node scripts/dpm-collect/merge.mjs <folder> --patch 16.20 --collected YYYY-MM-DD [--rank Emerald+] [--out file.json] [--note …]"); process.exit(2); }
const patch = opt("--patch"), collectedOn = opt("--collected"), rank = opt("--rank", "Emerald+");
if (!patch || !/^\d{4}-\d{2}-\d{2}$/.test(collectedOn ?? "")) { console.error("--patch and --collected YYYY-MM-DD are required"); process.exit(2); }
const SLUG = { wukong: "MonkeyKing", chogath: "Chogath", "nunu-willump": "Nunu", "renata-glasc": "Renata", "dr-mundo": "DrMundo", ksante: "KSante", kaisa: "Kaisa", "twisted-fate": "TwistedFate", "xin-zhao": "XinZhao", "jarvan-iv": "JarvanIV", "lee-sin": "LeeSin", "miss-fortune": "MissFortune", "tahm-kench": "TahmKench", "master-yi": "MasterYi", "aurelion-sol": "AurelionSol", "kog-maw": "KogMaw", "rek-sai": "RekSai", belveth: "Belveth", velkoz: "Velkoz", khazix: "Khazix", leblanc: "Leblanc", fiddlesticks: "FiddleSticks" };
const slugOf = (id) => SLUG[id] ?? id.split("-").map((s) => s[0].toUpperCase() + s.slice(1)).join("");

const LANE = { TOP: "top", JUNGLE: "jungle", MID: "middle", BOT: "bottom", SUPPORT: "utility" };
const urlOf = (role, slug) => `https://dpm.lol/champions/${slug}/build?timeframe=${patch}&lane=${LANE[role]}`;

const pages = [];
for (const f of readdirSync(folder).filter((f) => f.endsWith(".json")).sort()) {
  const p = JSON.parse(readFileSync(join(folder, f), "utf8"));
  if (p.notReady || !Array.isArray(p.matchups)) { console.error(`${f}: not a finished page (${p.notReady ? "page was not ready" : "no matchups"})`); process.exit(1); }
  if (p.uiUnmatched?.length) console.warn(`${f}: Full List rows not in the data request: ${p.uiUnmatched.join(", ")}`);
  const { uiUnmatched, ...page } = p;
  pages.push(page);
}
const have = new Set(pages.map((p) => `${p.role}|${p.champion}`));
const dup = pages.map((p) => `${p.role}|${p.champion}`).filter((k, i, a) => a.indexOf(k) !== i);
if (dup.length) { console.error(`duplicate pages: ${[...new Set(dup)].join(", ")}`); process.exit(1); }
try {
  const pool = JSON.parse(readFileSync(join(process.cwd(), "data/pool.json"), "utf8"));
  const lane = opt("--lane");
  const read = (f) => JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"));
  const stored = new Set(lane ? read("counters.json").dpm.filter((r) => r.patch === patch).map((r) => `${r.role}|${r.champion}`) : []);
  const want = lane ? read("champions.json").filter((c) => c.roles.includes(lane) && !stored.has(`${lane}|${c.id}`)).map((c) => `${lane}|${slugOf(c.id)}`)
    : pool.flatMap((p) => [...p.core, ...p.depth, ...p.flex].map((c) => `${p.role}|${slugOf(c)}`));
  const missing = want.filter((k) => !have.has(k));
  if (args.includes("--urls")) { for (const k of missing) { const [role, slug] = k.split("|"); console.log(`${role}_${slug}.json\t${urlOf(role, slug)}`); } process.exit(0); }
  console.log(`${pages.length} pages; pages still missing: ${missing.length ? missing.join(", ") : "none"}`);
} catch { console.log(`${pages.length} pages (data/pool.json not found here, so no completeness check)`); }
const note = opt("--note", `Browser-collected from each champion's Build page (its data request, after clicking Full List), ranked solo, ${rank}, all regions, patch ${patch}`);
const exp = { source: "dpm.lol", collectedOn, patch, rank, note, pages };
const out = opt("--out");
if (out) { writeFileSync(out, `${JSON.stringify(exp)}\n`); console.log(`Wrote ${out}: ${pages.reduce((n, p) => n + p.matchups.length, 0)} matchup rows.`); }
else console.log(JSON.stringify(exp).slice(0, 400));
