// Draft board and champion card legibility (alan, 2026-12-29): draws the board with the longest champion names at
// sixteen widths and measures what a unit test cannot see. Runs on a built out/ (npm run build first), about 20 seconds:
//   node scripts/smoke-draft-board.mjs            # serves ./out
//   node scripts/smoke-draft-board.mjs <base url> # a running site, e.g. http://localhost:4173/lol-drafting
// Also runs against the live site after each deploy (.github/workflows/pages.yml).
// Portraits are not loaded (their boxes keep their size), so it needs no network. Emulated Chromium, not an iPhone.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
// The deploy workflow passes PLAYWRIGHT_MODULE (an ES module path), as scripts/smoke-pages.mjs does; locally the installed one is used.
const { chromium } = process.env.PLAYWRIGHT_MODULE ? await import(process.env.PLAYWRIGHT_MODULE) : createRequire(import.meta.url)("playwright");

const BASE = "/lol-drafting";
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
let server, base = process.argv[2]?.replace(/\/$/, "");
if (!base) {
  server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname).slice(BASE.length) || "/";
    if (p.endsWith("/")) p += "index.html";
    try { const body = await readFile(join("out", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); res.end(body); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}${BASE}`;
}
let failed = 0, passed = 0;
const check = (name, ok, detail = "") => { ok ? passed++ : failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${detail}`}`); };

// The asked widths, then each side of the board's own breakpoints, where tiles are narrowest.
const WIDTHS = [320, 375, 414, 768, 1024, 1280, 1440, 1920, 360, 390, 761, 961, 1180, 1181, 1279, 1439];

const FULL = {
  ally: { TOP: "mordekaiser", JUNGLE: "nunu-willump", MID: "aurelion-sol", BOT: "miss-fortune", SUPPORT: "renata-glasc" }, enemy: {},
  foes: ["heimerdinger", "fiddlesticks", "twisted-fate", "tristana", "blitzcrank"].map((id) => ({ id })),
  bans: ["cassiopeia", "tahm-kench", "tryndamere", "ahri", "vi", "jinx", "leblanc", "ksante", "kaisa", "dr-mundo"],
};
const PART = { ally: { TOP: "gangplank", MID: "aurelion-sol", BOT: "miss-fortune" }, enemy: {}, foes: [{ id: "mordekaiser" }, { id: "nunu-willump" }], focus: "SUPPORT" };

const browser = await chromium.launch();
async function open(width, board, hash = "", theme = "light") {
  const touch = width <= 768;
  const c = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: touch, isMobile: touch, reducedMotion: "reduce", colorScheme: theme });
  await c.addInitScript(([b, t]) => { localStorage.setItem("draft-room:board", b); localStorage.setItem("theme", t); }, [JSON.stringify(board), theme]);
  await c.route((u) => !u.href.startsWith(new URL(base).origin), (r) => r.abort());
  const page = await c.newPage();
  await page.goto(`${base}/${hash}`, { waitUntil: "load" });
  await page.locator(".draft-slot.locked").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  return page;
}
// Every locked tile: the whole name shows, text stays in its tile and clear of the corner controls, and nothing scrolls the page.
const board = (page) => page.evaluate(() => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push(`page ${document.documentElement.scrollWidth}px wide`);
  const text = (el) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].filter((x) => x.width); };
  const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const tiles = [...document.querySelectorAll(".team-row .draft-slot.locked")];
  for (const t of tiles) {
    const box = t.getBoundingClientRect(), name = t.querySelector(".slot-name"), n = name.textContent;
    if (name.scrollWidth > name.clientWidth || name.scrollHeight > name.clientHeight + 1) bad.push(`${n}: name cut`);
    const parts = [name, t.querySelector(".slot-auto")].filter((e) => e && getComputedStyle(e).display !== "none");
    const note = parts[1];
    if (note && note.scrollWidth > note.clientWidth) bad.push(`${n}: role note cut`);
    for (const e of [name, t.querySelector(".role-tag")]) for (const r of text(e)) {
      if (r.left < box.left || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5) bad.push(`${n}: text leaves its tile`);
      const glyphs = [...t.querySelectorAll(".slot-change .slot-change-text, .slot-change svg, .slot-remove svg")].filter((g) => { const s = getComputedStyle(g); return s.display !== "none" && s.position !== "absolute" && g.getBoundingClientRect().width; });
      if (glyphs.some((g) => (g.tagName === "svg" ? [g.getBoundingClientRect()] : text(g)).some((x) => hit(x, r)))) bad.push(`${n}: text under a corner control`);
    }
    if (t.classList.contains("provisional") && !["slot-auto", "slot-unsure"].some((k) => { const e = t.querySelector(`.${k}`); return e && getComputedStyle(e).display !== "none"; })) bad.push(`${n}: unconfirmed role not marked`);
  }
  return { tiles: tiles.length, bad: [...new Set(bad)] };
});

await Promise.all(WIDTHS.map(async (w) => {
  const page = await open(w, FULL);
  const r = await board(page);
  check(`board ${w}: ten long names are whole, inside their tiles and clear of the controls`, r.tiles === 10 && !r.bad.length, JSON.stringify(r));
  await page.context().close();
}));
{
  const page = await open(375, PART);
  const r = await page.$eval(".team-row.ally .draft-slots", (el) => ({ w: el.clientWidth, s: el.scrollWidth, small: [...el.children].some((c) => c.getBoundingClientRect().width < 44) }));
  check("board 375: three picks and the open slot fit without cropping a tile; folded roles stay 44px wide", r.s <= r.w + 1 && !r.small, JSON.stringify(r));
  await page.context().close();
}
for (const theme of ["light", "dark"]) {
  const page = await open(1280, FULL, "", theme);
  const s = await page.$eval(".ban-add input", (el) => { const c = getComputedStyle(el); return { off: el.getAttribute("aria-disabled"), edge: c.borderTopColor, fill: c.backgroundColor }; });
  check(`bans ${theme}: at ten the field is off and has no input box`, s.off === "true" && s.edge === "rgba(0, 0, 0, 0)" && s.fill === "rgba(0, 0, 0, 0)", JSON.stringify(s));
  await page.locator(".ban-add input").focus();
  await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
  await page.waitForTimeout(150);
  check(`bans ${theme}: the off field still shows keyboard focus`, await page.$eval(".ban-add input", (el) => document.activeElement === el && getComputedStyle(el).boxShadow !== "none"));
  await page.context().close();
}
for (const tab of ["overview", "synergies", "pro", "builds", "patch"]) {
  const page = await open(375, PART, `#champion=miss-fortune&role=bot&tab=${tab}`);
  // Touch targets in the champion card: how tall a strip of the screen really lands on each control (its own box plus any
  // invisible margin), and whether another control's margin covers one of its corners. Counters and Lane advice are
  // checked by their own script (scripts/smoke-lane-advice.mjs).
  const r = await page.evaluate(() => {
    const CTL = "button, a, summary, [role=tab]";
    const els = [...document.querySelectorAll(".drawer :is(button, a, summary, [role=tab])")].filter((e) => e.getBoundingClientRect().width && !e.closest("[inert], .layer.counter, .layer.guide"));
    const small = [], covered = [];
    for (const e of els) {
      e.scrollIntoView({ block: "center" });
      const b = e.getBoundingClientRect(), x = b.left + Math.min(b.width / 2, 30);
      let h = 0;
      for (let y = Math.floor(b.top - 30); y < b.bottom + 30; y++) { const t = document.elementFromPoint(x, y); if (t && (t === e || e.contains(t))) h++; }
      if (h < 44) small.push(`${e.textContent.trim().slice(0, 20) || e.getAttribute("aria-label")} ${h}px`);
      for (const [px, py] of [[b.left + 3, b.top + 2], [b.right - 3, b.top + 2], [b.left + 3, b.bottom - 2], [b.right - 3, b.bottom - 2]]) {
        const t = document.elementFromPoint(px, py)?.closest(CTL);
        if (t && t !== e && !e.contains(t) && !t.contains(e)) covered.push(`${e.textContent.trim().slice(0, 20)} under ${t.textContent.trim().slice(0, 20)}`);
      }
    }
    return { n: els.length, small: [...new Set(small)], covered: [...new Set(covered)] };
  });
  check(`card ${tab}: every control has a 44px tall touch target and none covers another`, r.n > 5 && !r.small.length && !r.covered.length, JSON.stringify(r));
  await page.context().close();
}
await browser.close();
server?.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
