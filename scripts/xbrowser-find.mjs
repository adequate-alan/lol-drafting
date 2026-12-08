// Temporary: drives the browser's own find bar (Ctrl+F) with real key presses on a virtual display. Not for main.
import { execSync } from "node:child_process";
const pw = await import(process.env.PLAYWRIGHT_MODULE);
const { chromium, firefox } = pw.default ?? pw;
const BASE = "http://127.0.0.1:4173/lol-drafting";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 15000 }).trim(); } catch (e) { return `ERR ${String(e.message).slice(0, 120)}`; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
for (const [name, engine] of [["chromium", chromium], ["firefox", firefox]]) {
  const out = { engine: name };
  try {
    const browser = await engine.launch({ headless: false });
    out.version = browser.version();
    const page = await browser.newPage({ viewport: { width: 1360, height: 820 } });
    // control = same page with the skipping turned off, to prove the find bar is really being driven
    for (const mode of ["control", "skipping"]) {
      await page.goto(`${BASE}/pro-drafts/`, { waitUntil: "load" });
      await page.waitForSelector(".drafts-table tbody.game-rows");
      if (mode === "control") await page.addStyleTag({ content: ".drafts-table tbody.game-rows{content-visibility:visible !important}" });
      await sleep(1500);
      const target = await page.evaluate(() => {
        const gs = [...document.querySelectorAll(".drafts-table tbody.game-rows")];
        const idx = new Map(gs.map((g, i) => [g, i]));
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let acc = "";
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const raw = n.textContent, t = raw.trim();
          const g = n.parentElement?.closest("tbody.game-rows");
          const i = g ? idx.get(g) : undefined;
          // a word whose first appearance anywhere in the page is in a game far below the fold
          if (i !== undefined && i >= 60 && /^[A-Za-z0-9]{4,12}$/.test(t) && !acc.includes(t.toLowerCase()) && n.parentElement.getClientRects !== undefined && !n.parentElement.closest(".sr-only")) {
            n.parentElement.setAttribute("data-find-target", "1");
            return { text: t, game: i, of: gs.length, cv: getComputedStyle(g).contentVisibility };
          }
          acc += raw.toLowerCase() + " ";
        }
        return null;
      });
      if (!target) { out[mode] = "no unique word found"; failed++; continue; }
      const before = await page.evaluate(() => { const w = document.querySelector(".drafts-table"); const r = document.querySelector("[data-find-target]").getBoundingClientRect(); return { st: Math.round(w.scrollTop), y: Math.round(scrollY), top: Math.round(r.top) }; });
      await page.bringToFront();
      const wins = sh("xdotool search --onlyvisible --name 'Draft|Pro Drafts|Chromium|Firefox|Nightly' | tail -1");
      if (/^\d+$/.test(wins)) sh(`xdotool windowactivate --sync ${wins}`);
      await page.mouse.click(700, 60);
      await sleep(400);
      sh("xdotool key --clearmodifiers ctrl+f");
      await sleep(900);
      sh(`xdotool type --delay 90 '${target.text}'`);
      await sleep(900);
      sh("xdotool key Return");
      await sleep(1800);
      const after = await page.evaluate(() => { const w = document.querySelector(".drafts-table"); const r = document.querySelector("[data-find-target]").getBoundingClientRect(); const wr = w.getBoundingClientRect();
        return { st: Math.round(w.scrollTop), y: Math.round(scrollY), top: Math.round(r.top), inView: r.top >= Math.max(0, wr.top) && r.bottom <= Math.min(innerHeight, wr.bottom), active: document.activeElement?.tagName, typed: [...document.querySelectorAll("input")].some((i) => i.value.length > 0) }; });
      sh("xdotool key Escape");
      await sleep(400);
      const ok = after.inView && after.st > before.st && !after.typed;
      out[mode] = `${ok ? "FOUND" : "NOT FOUND"}: "${target.text}" in game ${target.game + 1} of ${target.of} (content-visibility ${target.cv}); list scroll ${before.st} -> ${after.st}, word top ${before.top} -> ${after.top}, in view ${after.inView}, typed into page ${after.typed}, window ${wins}`;
      if (!ok) failed++;
    }
    await browser.close();
  } catch (e) { out.crash = String(e.message ?? e).slice(0, 300); failed++; }
  const line = JSON.stringify(out);
  console.log(/NOT FOUND|crash|no unique/.test(line) ? `::error title=find bar ${name} FAILED::${line}` : `::notice title=find bar ${name} passed::${line}`);
}
process.exit(failed ? 1 : 0);
