// Throwaway (never merge). alan approved (Dec 11, 2026) read-only use of Riot's LoL Esports hosts
// (esports-api.lolesports.com, static.lolesports.com) to source team logos for Draft Assistant. Reads the official team
// list, matches each team name in the pro draft data exactly (normalized only for case and punctuation), downloads the
// image, and writes a 48px webp copy plus provenance. Ambiguous or missing names are reported, never guessed.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const NAMES = JSON.parse(process.env.TEAMS);
const KEY = "0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z"; // the public key lolesports.com's own web client sends
const r = await fetch("https://esports-api.lolesports.com/persisted/gw/getTeams?hl=en-US", { headers: { "x-api-key": KEY } });
const teams = (await r.json()).data.teams;
console.log(`::notice title=lolesports teams::${teams.length} teams, HTTP ${r.status}`);
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
mkdirSync("out/logos/original", { recursive: true });
writeFileSync("out/logos/lolesports-teams.json", JSON.stringify(teams.map((t) => ({ id: t.id, slug: t.slug, name: t.name, code: t.code, image: t.image, status: t.status, league: t.homeLeague?.name ?? null })), null, 1));
const out = [];
for (const name of NAMES) {
  const n = norm(name);
  // Explicit same-organisation records (sponsor or city in Riot's name), chosen by hand and listed in the PR.
  const BY_SLUG = JSON.parse(process.env.BY_SLUG ?? "{}");
  const exact = BY_SLUG[name] ? teams.filter((t) => t.slug === BY_SLUG[name]) : teams.filter((t) => norm(t.name) === n);
  const pick = exact.filter((t) => t.status === "active").length ? exact.filter((t) => t.status === "active") : exact;
  if (pick.length !== 1) {
    const near = teams.filter((t) => norm(t.name).includes(n) || n.includes(norm(t.name)) || norm(t.code ?? "") === n).slice(0, 6);
    out.push({ team: name, status: pick.length ? "ambiguous" : "not-found", candidates: (pick.length ? pick : near).map((t) => ({ name: t.name, slug: t.slug, code: t.code, league: t.homeLeague?.name ?? null, status: t.status, image: t.image })) });
    continue;
  }
  const t = pick[0];
  const one = async (url, tag) => {
    const img = await fetch(url);
    if (!img.ok) throw new Error(`HTTP ${img.status}`);
    const buf = Buffer.from(await img.arrayBuffer());
    const ext = (img.headers.get("content-type") ?? "").includes("svg") ? "svg" : "png";
    writeFileSync(`out/logos/original/${t.slug}${tag}.${ext}`, buf);
    const base = sharp(buf, { density: 300 }).resize(48, 48, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
    const webp = await base.clone().webp({ quality: 90 }).toBuffer();
    writeFileSync(`out/logos/${t.slug}${tag}.webp`, webp);
    // Mean luminance of the visible pixels, to tell a white mark (unreadable on the ivory tile) from a dark one.
    const { data, info } = await base.clone().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let l = 0, a = 0;
    for (let i = 0; i < data.length; i += info.channels) { const al = data[i + 3] / 255; if (al < 0.5) continue; l += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255; a++; }
    return { url, sha256: createHash("sha256").update(buf).digest("hex"), bytes: buf.length, webpBytes: webp.length, luminance: a ? +(l / a).toFixed(3) : null, coverage: +(a / (48 * 48)).toFixed(3) };
  };
  try {
    const main = await one(t.image, "");
    const alt = t.alternativeImage ? await one(t.alternativeImage, "-alt").catch((e) => ({ error: String(e) })) : null;
    out.push({ team: name, status: "ok", source: "LoL Esports (Riot Games) official team record", api: "esports-api.lolesports.com/persisted/gw/getTeams", lolesportsId: t.id, lolesportsName: t.name, slug: t.slug, code: t.code, league: t.homeLeague?.name ?? null, teamStatus: t.status, image: main, alternativeImage: alt, fetchedAt: new Date().toISOString() });
  } catch (e) { out.push({ team: name, status: "download-failed", imageUrl: t.image, error: String(e) }); }
}
writeFileSync("out/logos/provenance.json", JSON.stringify(out, null, 1));
for (const o of out) console.log(`::notice title=${o.team}::${o.status} ${o.lolesportsName ?? ""} ${o.slug ?? ""} L=${o.image?.luminance} alt=${o.alternativeImage?.luminance ?? "-"} ${o.candidates ? JSON.stringify(o.candidates.map((c) => `${c.name}/${c.code}/${c.league}/${c.status}`)).slice(0, 300) : ""}`);
