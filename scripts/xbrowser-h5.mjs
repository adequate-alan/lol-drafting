// Temporary cross-engine check for the Pro Drafts speed change (audit H5). Not for main.
const pw = await import(process.env.PLAYWRIGHT_MODULE);
const { chromium, firefox, webkit } = pw.default ?? pw;
const BASE = "http://127.0.0.1:4173/lol-drafting";
let failed = 0;
for (const [name, engine] of [["chromium", chromium], ["firefox", firefox], ["webkit", webkit]]) {
  for (const [width, height] of [[1440, 900], [1000, 800]]) {
    const out = { engine: name, width };
    const fails = [];
    const need = (k, ok, v) => { out[k] = v; if (!ok) fails.push(k); };
    try {
      const browser = await engine.launch();
      out.version = browser.version();
      const page = await browser.newPage({ viewport: { width, height } });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`${BASE}/pro-drafts/`, { waitUntil: "load" });
      await page.waitForSelector(".drafts-table tbody.game-rows");
      await page.waitForTimeout(1500);
      const geo = await page.evaluate(async () => {
        const w = document.querySelector(".drafts-table");
        const gs = [...document.querySelectorAll(".drafts-table tbody.game-rows")];
        const edges = (cells) => cells.map((c) => Math.round(c.getBoundingClientRect().left)).join();
        const head = edges([...document.querySelectorAll(".drafts-table thead th")]);
        const first = edges([...gs[0].querySelectorAll("tr:first-child td")]);
        const far = gs[Math.min(120, gs.length - 1)];
        far.scrollIntoView({ block: "center" });
        await new Promise((r) => setTimeout(r, 300));
        const farEdges = edges([...far.querySelectorAll("tr:first-child td")]);
        const farH = Math.round(far.getBoundingClientRect().height);
        w.scrollTop = 0;
        return { games: gs.length, count: document.querySelector(".drafts-tools .count")?.textContent ?? "", cv: getComputedStyle(gs[0]).contentVisibility ?? "unsupported", head, first, farEdges, farH,
          firstH: Math.round(gs[0].getBoundingClientRect().height), overflowY: getComputedStyle(w).overflowY, docSW: document.documentElement.scrollWidth, docCW: document.documentElement.clientWidth };
      });
      need("games", geo.count.startsWith(`${geo.games} of `) && geo.games > 100, `${geo.games} / ${geo.count}`);
      out.contentVisibility = geo.cv;
      need("columns", geo.head === geo.first && geo.head === geo.farEdges, geo.head === geo.first && geo.head === geo.farEdges ? "aligned" : JSON.stringify(geo));
      need("rowHeights", geo.firstH === geo.farH, `${geo.firstH}/${geo.farH}`);
      need("noSidewaysPage", geo.docSW <= geo.docCW, `${geo.docSW}/${geo.docCW}`);
      // Sticky header and sticky game / team columns
      const st = await page.evaluate(async () => {
        const w = document.querySelector(".drafts-table");
        w.scrollTop = 4000; w.scrollLeft = 300;
        await new Promise((r) => setTimeout(r, 400));
        const wr = w.getBoundingClientRect();
        const th = document.querySelector(".drafts-table th").getBoundingClientRect();
        const th2 = document.querySelectorAll(".drafts-table th")[1].getBoundingClientRect();
        const vis = [...document.querySelectorAll(".drafts-table tbody.game-rows")].find((g) => { const r = g.getBoundingClientRect(); return r.top > wr.top + 40 && r.top < wr.bottom - 110; });
        const gc = vis.querySelector(".game-cell").getBoundingClientRect(), tc = vis.querySelector(".team-cell").getBoundingClientRect();
        const pc = vis.querySelector(".pick-cell").getBoundingClientRect();
        // What is painted on top where the sticky cells sit
        const top = (x, y) => document.elementFromPoint(x, y)?.closest("th, td")?.className ?? "none";
        const bx = wr.left + w.clientLeft, by = wr.top + w.clientTop;
        const res = { thTop: Math.round(th.top - by), thLeft: Math.round(th.left - bx), th2Left: Math.round(th2.left - bx), gameLeft: Math.round(gc.left - bx), teamLeft: Math.round(tc.left - bx), pickLeft: Math.round(pc.left - bx),
          sl: Math.round(w.scrollLeft), stp: Math.round(w.scrollTop), overHeader: top(wr.left + 20, wr.top + 10), overGame: top(wr.left + 20, gc.top + 10), overTeam: top(tc.left + 20, tc.top + 10) };
        w.scrollTop = 0; w.scrollLeft = 0;
        return res;
      });
      const scrolls = st.sl > 0;
      need("stickyHeader", st.thTop === 0 && st.stp > 3000 && /game-cell/.test(st.overHeader), `top ${st.thTop} at scroll ${st.stp}, over=${st.overHeader}`);
      need("stickyColumns", !scrolls || (st.gameLeft === 0 && st.teamLeft === st.th2Left && st.thLeft === 0 && /game-cell/.test(st.overGame) && /team-cell/.test(st.overTeam)), scrolls ? `game ${st.gameLeft}, team ${st.teamLeft} (header ${st.thLeft}/${st.th2Left}), pick ${st.pickLeft}, sideways ${st.sl}, over=${st.overGame}|${st.overTeam}` : "table fits, no sideways scroll");
      // Browser find: the engine's own find reaches the last game from the top of the page
      const find = await page.evaluate(async () => {
        const w = document.querySelector(".drafts-table");
        const gs = [...document.querySelectorAll(".drafts-table tbody.game-rows")];
        const last = gs[gs.length - 1];
        const t = last.querySelector(".game-meta-line").textContent.trim();
        getSelection().removeAllRanges();
        let n = 0, inLast = false;
        while (typeof window.find === "function" && window.find(t, false, false, false) && n < 500) { n++; const a = getSelection().anchorNode; if (a && last.contains(a)) { inLast = true; break; } }
        await new Promise((r) => setTimeout(r, 300));
        const r = last.getBoundingClientRect(), wr = w.getBoundingClientRect();
        const res = { text: t, hits: n, inLast, shown: r.bottom > wr.top && r.top < wr.bottom && r.top < innerHeight, inner: (document.body.innerText || "").includes(t) };
        getSelection().removeAllRanges(); w.scrollTop = 0; scrollTo(0, 0);
        return res;
      });
      need("scriptFind", name === "chromium" || (find.inLast && find.shown), `"${find.text}" hits ${find.hits}, selection in last game ${find.inLast}, scrolled into view ${find.shown}, in page text ${find.inner}`);
      // Accessibility: roles in the markup, names, and Playwright's role queries
      const roles = await page.evaluate(() => {
        const t = document.querySelector(".drafts-table table"), g = document.querySelector(".drafts-table tbody.game-rows");
        return [t.getAttribute("role"), t.querySelector("thead").getAttribute("role"), t.querySelector("thead tr").getAttribute("role"), t.querySelector("th").getAttribute("role"), g.getAttribute("role"), g.querySelector("tr").getAttribute("role"), g.querySelector("td").getAttribute("role")].join();
      });
      const nHead = await page.getByRole("columnheader").count();
      const nRows = await page.locator(".drafts-table").getByRole("row").count();
      const nCells = await page.locator(".drafts-table tbody.game-rows").first().getByRole("cell").count();
      need("roles", roles === "table,rowgroup,row,columnheader,rowgroup,row,cell" && nHead === 7 && nRows > 200 && nCells === 13, `${roles}; ${nHead} headers, ${nRows} rows, ${nCells} cells in game 1`);
      // Keyboard: focus the first game's link, Enter opens it in place, Escape folds it
      const link = page.locator(".drafts-table tbody.game-rows").first().locator(".game-cell a");
      await link.focus();
      const y0 = await link.evaluate((e) => e.getBoundingClientRect().top);
      await page.keyboard.press("Enter");
      await page.waitForSelector("tbody.game-expand:not(.closing) .game-expand-inner", { timeout: 5000 });
      await page.waitForTimeout(500);
      const kb = await link.evaluate((e, y) => ({ moved: Math.round(e.getBoundingClientRect().top - y), expanded: e.getAttribute("aria-expanded"), focus: document.activeElement === e || !!document.activeElement?.closest(".drafts-table"), ring: getComputedStyle(e).outlineStyle + "/" + getComputedStyle(e).boxShadow.slice(0, 20),
        panelW: Math.round(document.querySelector("tbody.game-expand .game-expand-inner").getBoundingClientRect().width) }), y0);
      await page.keyboard.press("Enter"); await page.waitForTimeout(600);
      const closed = await page.evaluate(() => document.querySelectorAll("tbody.game-expand:not(.closing)").length === 0);
      await page.keyboard.press("Enter");
      await page.waitForSelector("tbody.game-expand:not(.closing) .game-panel", { timeout: 5000 });
      await page.waitForTimeout(400);
      await page.locator("tbody.game-expand:not(.closing) .game-panel").focus();
      await page.keyboard.press("Escape"); await page.waitForTimeout(600);
      const escClosed = await page.evaluate(() => document.querySelectorAll("tbody.game-expand:not(.closing)").length === 0);
      // Tab order: from the game link, Tab reaches a control in the same game (nothing off screen steals it)
      await link.focus(); await page.keyboard.press("Tab");
      const tabStays = await page.evaluate(() => !!document.activeElement?.closest(".drafts-table"));
      need("keyboard", kb.expanded === "true" && kb.moved === 0 && kb.focus && escClosed && closed && tabStays && kb.panelW > 500, `Enter opens (moved ${kb.moved}px, panel ${kb.panelW}px), Enter again folds ${closed}, Escape in the open game folds ${escClosed}, Tab stays in the table ${tabStays}`);
      // Open a game far down by click: it must not jump
      const og = await page.evaluate(async () => {
        const g = document.querySelectorAll(".drafts-table tbody.game-rows")[60];
        g.scrollIntoView({ block: "center" });
        await new Promise((r) => setTimeout(r, 300));
        const y0 = g.getBoundingClientRect().top;
        g.querySelector(".game-cell a").click();
        await new Promise((r) => setTimeout(r, 800));
        return { moved: Math.round(g.getBoundingClientRect().top - y0), open: !!document.querySelector("tbody.game-expand .game-expand-inner") };
      });
      need("openFar", og.open && og.moved === 0, `moved ${og.moved}px`);
      // Filter through the URL keeps one-sided games sane
      await page.goto(`${BASE}/pro-drafts/?team=Gen.G`, { waitUntil: "load" });
      await page.waitForSelector(".drafts-table tbody.game-rows");
      const fl = await page.evaluate(() => { const gs = [...document.querySelectorAll(".drafts-table tbody.game-rows")]; return { n: gs.length, rows: gs[0].querySelectorAll("tr").length, h: Math.round(gs[0].getBoundingClientRect().height) }; });
      need("filtered", fl.n > 0 && fl.rows === 1 && fl.h < 80, JSON.stringify(fl));
      need("noErrors", errors.length === 0, errors.slice(0, 2).join(" | ") || "none");
      await browser.close();
    } catch (e) { fails.push("crash"); out.crash = String(e.message ?? e).slice(0, 300); }
    const line = JSON.stringify(out).replace(/\n/g, " ");
    console.log(fails.length ? `::error title=${name} ${width} FAILED ${fails.join(" ")}::${line}` : `::notice title=${name} ${width} passed::${line}`);
    failed += fails.length;
  }
}
process.exit(failed ? 1 : 0);
