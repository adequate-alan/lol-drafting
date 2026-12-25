// Rendered regressions for one recorded game's build (components/GameBuild.tsx, BuildParts.tsx; alan, 2026-12-25). Run by
// scripts/smoke-pages.mjs, and on its own against any build in any Playwright engine:
//   node scripts/smoke-build-details.mjs http://127.0.0.1:4173/lol-drafting [chromium|webkit]
// The same build opens inside the Pro Drafts table, inside a Match history table and on Pro Builds. Pro Drafts' row
// styles once collapsed the skill table into one column of levels, so this measures the drawn matrix, not its markup:
// four rows, every level in its own column, each recorded point once in the right place, all of it matching
// data/pro-builds.json, with nothing lost, doubled or pushed past the page.
import { readFileSync } from "node:fs";

const { builds } = JSON.parse(readFileSync(new URL("../data/pro-builds.json", import.meta.url), "utf8"));
const record = (game, side, role) => builds.find((b) => b.game === game && b.side === side && b.role === role);
const drafts = (game, side, role, more = "") => ({ path: `/pro-drafts/?${more}id=golgg-${game}-${side}&build=golgg-${game}-${side}:${role}`, root: ".game-expand .game-detail, .game-panel .game-detail", b: record(game, side, role) });
const proBuilds = (game, side, role) => { const b = record(game, side, role); return { path: `/pro-builds/?champion=${b.champion}&role=${role}&game=${game}`, root: ".game-detail", b }; };

const CASES = [
  ["Pro Drafts, Canyon's Pantheon", drafts(83725, "red", "JUNGLE", "champion=pantheon&")],
  ["Pro Drafts, 11 levels recorded", drafts(83457, "blue", "SUPPORT")],
  ["Pro Drafts, no skill order or purchases recorded", drafts(83564, "blue", "JUNGLE")],
  ["Pro Builds, the same Pantheon game", proBuilds(83725, "red", "JUNGLE")],
  ["Pro Builds, more points than levels", (() => { const b = builds.filter((x) => x.skills?.length > 20).at(-1); return proBuilds(b.game, b.side, b.role); })()],
  ["Pro Builds, the longest purchase log", (() => { const b = builds.reduce((m, x) => ((x.purchases?.length ?? 0) > (m.purchases?.length ?? 0) ? x : m)); return { ...proBuilds(b.game, b.side, b.role), path: `/pro-builds/?champion=${b.champion}&role=${b.role}&game=${b.game}&player=${b.playerId}` }; })()],
];

async function read(page, root) {
  const el = page.locator(root).first();
  await el.waitFor({ timeout: 15000 });
  const fold = el.locator(".build-fold", { hasText: "All shop visits" });
  if ((await fold.count()) && (await fold.getAttribute("open")) == null) { await fold.locator("> summary").click(); await fold.locator(".build-timeline").waitFor(); }
  await page.waitForTimeout(350); // the fold and the panel settle
  return el.evaluate((g) => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right }; };
    const near = (a, b) => Math.abs(a - b) <= 1;
    const scroll = g.querySelector(".skill-scroll"), rows = [...g.querySelectorAll(".skill-row")];
    const head = rows[0] && [...rows[0].querySelectorAll(".skill-cell")].map(box);
    const body = rows.slice(1).map((r) => ({ skill: r.dataset.skill, y: box(r).y, cells: [...r.querySelectorAll(".skill-cell")].map((c) => ({ ...box(c), n: c.dataset.level, text: c.textContent })) }));
    let sticky = null;
    if (scroll && scroll.scrollWidth > scroll.clientWidth + 1) {
      const label = rows[1].querySelector(".skill-ability"), before = box(label).x;
      scroll.scrollLeft = 9999;
      const last = box(rows[1].lastElementChild), s = box(scroll);
      sticky = near(box(label).x, before) && last.r <= s.r + 1;
      scroll.scrollLeft = 0;
    }
    const wide = [...g.querySelectorAll("*")].filter((e) => !e.closest(".skill-scroll") || e === scroll).filter((e) => !e.classList.contains("sr-only") && e.getClientRects().length && box(e).r > box(g).r + 1.5);
    return {
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      wide: wide.slice(0, 3).map((e) => e.className || e.tagName),
      rows: body.map((r) => r.skill).join(""),
      stacked: body.every((r, i) => !i || r.y > body[i - 1].y + 15),
      aligned: !!head && head.every((c, i) => near(c.y, head[0].y) && c.w >= 19 && (!i || c.x > head[i - 1].x)) && body.every((r) => r.cells.length === head.length && r.cells.every((c, i) => near(c.x, head[i].x) && near(c.y, r.cells[0].y))),
      cols: head?.length ?? 0,
      points: body.flatMap((r) => r.cells.map((c, i) => c.text && { k: r.skill, col: i + 1, text: c.text }).filter(Boolean)).sort((a, b) => a.col - b.col),
      height: scroll ? box(scroll).h : 0, sticky,
      steps: [...g.querySelectorAll("[data-step]")].map((e) => e.dataset.step),
      text: g.innerText,
    };
  });
}

export async function buildDetailChecks(page, base, check) {
  const was = page.viewportSize();
  const verify = (at, m, b) => {
    const ok = (what, pass, got) => check(`build details: ${at}: ${what}`, pass, got);
    if (b.skills) {
      ok("Q, W, E and R are four rows under one line of levels", m.rows === "QWER" && m.stacked && m.aligned && m.cols === Math.max(18, b.skills.length) && m.height < 190, `${m.rows}, ${m.cols} columns, aligned ${m.aligned}, ${Math.round(m.height)}px tall`);
      ok("each recorded level shows exactly once, in its ability's row", m.points.map((p) => p.k).join("") === b.skills && m.points.every((p, i) => p.col === i + 1 && p.text === String(p.col)), `${m.points.map((p) => p.k).join("")} for ${b.skills}`);
      if (m.sticky != null) ok("the matrix scrolls in its own box to the last level, abilities staying put", m.sticky, "");
    } else ok("a missing skill order says so, no matrix drawn", m.cols === 0 && /Skill order was not recorded/.test(m.text), `${m.cols} columns`);
    const log = (b.purchases ?? []).map(([t, id, e]) => `${t}:${id}:${e}`);
    ok("every recorded buy and sale is there once, in order", m.steps.join() === log.join() && (log.length > 0 || /Purchase log not recorded/.test(m.text)), `${m.steps.length} of ${log.length}`);
    ok("nothing runs past the build or the page", m.over <= 0 && m.wide.length === 0, `${m.over}px, ${m.wide.join(" | ")}`);
  };
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const [name, c] of CASES) {
      await page.goto(base.replace(/\/$/, "") + c.path, { waitUntil: "load" });
      try { verify(`${name}, ${w}px`, await read(page, c.root), c.b); } catch (e) { check(`build details: ${name}, ${w}px: opens`, false, String(e.message).split("\n")[0]); }
    }
    // Match history: the same game inside the other table
    const b = record(83725, "red", "JUNGLE");
    await page.goto(`${base.replace(/\/$/, "")}/pro-builds/pinned/`, { waitUntil: "load" });
    const pins = await page.evaluate((id) => { const k = "pro-builds:pinned-players", v = localStorage.getItem(k); localStorage.setItem(k, JSON.stringify([id])); return v; }, String(b.playerId));
    await page.goto(`${base.replace(/\/$/, "")}/pro-builds/pinned/?player=${b.playerId}&game=${b.game}`, { waitUntil: "load" });
    try { verify(`Match history, ${w}px`, await read(page, ".match-detail .game-detail"), b); } catch (e) { check(`build details: Match history, ${w}px: opens`, false, String(e.message).split("\n")[0]); }
    await page.evaluate((v) => (v == null ? localStorage.removeItem("pro-builds:pinned-players") : localStorage.setItem("pro-builds:pinned-players", v)), pins);
  }
  await page.setViewportSize(was);
}

// Standalone: node scripts/smoke-build-details.mjs <base> [chromium|webkit]
if (import.meta.url === `file://${process.argv[1]}`) {
  const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const engine = process.argv[3] ?? "chromium";
  const browser = await (pw[engine] ?? pw.default[engine]).launch();
  const page = await browser.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  let failed = 0;
  await buildDetailChecks(page, process.argv[2], (name, ok, detail) => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}  [${detail}]`); });
  await browser.close();
  process.exitCode = failed ? 1 : 0;
}
