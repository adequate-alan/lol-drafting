// Temporary cross-engine check for the 18-point audit fixes. Removed before review.
const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const base = process.argv[2]; const engines = (process.argv[3] ?? "chromium").split(",");
let fails = 0;
await Promise.all(engines.map(async (E) => {
  const br = await pw[E].launch(); const res = [];
  const ck = (n, ok, d = "") => { res.push([n, !!ok, String(d).slice(0, 200)]); console.log(E, ok ? "ok  " : "FAIL", n, ok ? "" : d); };
  const mk = async (w, theme, phone, kb) => {
    const c = await br.newContext({ viewport: { width: w, height: w < 700 ? 700 : 900 }, colorScheme: theme, hasTouch: phone, ...(E !== "firefox" ? { isMobile: phone } : {}) });
    await c.addInitScript(([t]) => { try { localStorage.setItem("theme", t); localStorage.setItem("da_install_banner_dismissed", "dismissed"); } catch {} }, [theme]);
    if (kb) await c.addInitScript(() => { let on = false; const d = Object.getOwnPropertyDescriptor(VisualViewport.prototype, "height"); Object.defineProperty(visualViewport, "height", { get() { return on ? 360 : d.get.call(visualViewport); } }); window.__kb = () => { on = true; visualViewport.dispatchEvent(new Event("resize")); }; });
    c.setDefaultTimeout(12000); const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => { if (!/due to access control checks/.test(e.message)) p.errs.push(e.message); }); // WebKit reports a prefetch cut off by the next navigation this way return p;
  };
  const go = async (p, u) => { await p.goto(base + u, { waitUntil: "load" }); await p.waitForTimeout(900); };
  const PAGES = ["/", "/synergies/bot/?champ=ezreal", "/comps/", "/pool/", "/insights/", "/insights/?view=lessons", "/pro-drafts/", "/pro-drafts/?tab=order", "/pro-builds/", "/pro-builds/pinned/", "/geng/", "/meta/", "/patch-notes/", "/about/", "/404.html"];
  const jobs = [];
  for (const [w, theme] of [[320, "light"], [320, "dark"], [375, "light"], [390, "dark"], [430, "light"], [1440, "light"], [1440, "dark"]]) jobs.push(async () => {
    const p = await mk(w, theme, w < 700); const bad = [];
    for (const u of PAGES) { await go(p, u); const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 0) bad.push(`${u} +${ov}px`); }
    ck(`${w} ${theme}: no sideways page scroll`, !bad.length, bad.join(", ")); ck(`${w} ${theme}: no page errors`, !p.errs.length, p.errs.join(" | ")); await p.context().close();
  });
  jobs.push(async () => { for (const w of [320, 360, 375, 390, 430]) { const p = await mk(w, "light", true); await go(p, "/pro-drafts/");
    const m = await p.evaluate(() => { const out = { n: 0, broken: [], clip: [], hit: 0 };
      for (const g of [...document.querySelectorAll("tbody.game-rows")].slice(0, 60)) { g.style.contentVisibility = "visible"; for (const tr of g.rows) { const e = tr.querySelector(".team-name"); out.n++;
        const n = e.firstChild, r = document.createRange(); for (const x of n.data.matchAll(/\S+/g)) { r.setStart(n, x.index); r.setEnd(n, x.index + x[0].length); if (new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) out.broken.push(n.data); }
        if (e.scrollHeight > e.clientHeight + 2) out.clip.push(n.data);
        const b = [...tr.querySelectorAll(".ban-row .champ")].map((x) => x.getBoundingClientRect()), k = tr.querySelector(".pick-cell .champ")?.getBoundingClientRect();
        if (k && b.some((q) => q.right > k.left + 1 && q.left < k.right && q.bottom > k.top + 1 && q.top < k.bottom - 1)) out.hit++; } } return out; });
    ck(`F1 ${w}: names whole, bans clear of picks`, m.n > 50 && !m.broken.length && !m.clip.length && !m.hit, JSON.stringify({ n: m.n, broken: [...new Set(m.broken)].slice(0, 4), clip: [...new Set(m.clip)].slice(0, 4), hit: m.hit })); await p.context().close(); } });
  jobs.push(async () => { const p = await mk(1440, "dark", false);
    await go(p, "/no-such-page/"); ck("F4: unknown address keeps the shell", await p.locator("h1", { hasText: "Page not found" }).count() === 1 && await p.locator("main a", { hasText: "Draft Room" }).count() === 1 && await p.locator(".side, .sidebar, aside, nav").count() > 0, await p.title());
    await go(p, "/pool/?q=zzzz"); await p.getByRole("button", { name: "Clear filters" }).click(); await p.waitForTimeout(300);
    ck("F5: Clear restores the pool and keeps focus on search", await p.locator(".pool-row").count() > 50 && await p.evaluate(() => document.activeElement?.type === "search"));
    for (const [u, q] of [["/pool/", "tr.pool-row"], ["/pool/", ".seg button:not(.active)"], ["/synergies/bot/?champ=ezreal", ".tabs a:not(.active)"], ["/insights/?view=lessons", ".ins-row"], ["/pro-drafts/", "tbody.game-rows"], ["/pool/", ".select-trigger"]]) {
      await go(p, u); const l = p.locator(q).first(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); const x = b.x + (q.startsWith("tr.") ? 600 : Math.min(b.width - 4, 250)), y = b.y + Math.min(b.height / 2, 14); await p.mouse.move(x, y); await p.mouse.move(x + 1, y); await p.waitForTimeout(250);
      const f = () => l.evaluate((e) => [getComputedStyle(e).backgroundColor, ...[...e.querySelectorAll("td")].map((t) => getComputedStyle(t).backgroundColor), getComputedStyle(e).transform].join()); const a = await f(); await p.mouse.down(); await p.waitForTimeout(150); const d = await f(); await p.mouse.move(2, 2); await p.mouse.up();
      ck(`F6: ${q} tints when pressed, no scale`, a !== d && d.endsWith("none"), `${a.slice(0, 60)} -> ${d.slice(0, 60)}`); }
    await go(p, "/pool/"); const s = await p.locator(".disclosure > summary").first().evaluate((e) => { const c = getComputedStyle(e, "::before"); return [c.width, c.height, c.maskImage || c.webkitMaskImage].join(" "); }); ck("F7: the disclosure chevron is drawn", /^10px 10px url/.test(s), s.slice(0, 60));
    await go(p, "/meta/"); ck("F9: loose toolbars close", await p.evaluate(() => [...document.querySelectorAll(".toolbar")].every((t) => t.nextElementSibling?.classList.contains("table-wrap") || getComputedStyle(t).borderBottomWidth === "1px")));
    await go(p, "/pro-drafts/?team=" + encodeURIComponent("Anyone s Legend")); ck("F3: the old filter address works and reads Anyone's Legend", await p.locator(".team-name", { hasText: "Anyone's Legend" }).count() > 0 && !(await p.locator("main").innerText()).includes("Anyone s"), await p.locator(".drafts-tools .count").innerText());
    await go(p, "/comps/"); await p.locator("a", { hasText: "Open in Draft Room" }).first().click(); await p.waitForURL((u) => !u.pathname.includes("comps"), { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(900); ck("F13: Open in Draft Room loads five picks", await p.locator(".draft-slot.locked:not(.enemy)").count() === 5, p.url()); await p.context().close(); });
  jobs.push(async () => { for (const w of [320, 390]) { const p = await mk(w, "light", true, true);
    await go(p, "/pro-drafts/"); await p.getByRole("button", { name: /^Filters/ }).click(); await p.waitForTimeout(300); const fs = await p.evaluate(() => [...document.querySelectorAll(".drafts-tools .select-trigger, .drafts-tools input")].filter((e) => e.checkVisibility()).map((e) => getComputedStyle(e).fontSize)); const coarse = await p.evaluate(() => matchMedia("(pointer: coarse)").matches);
    ck(`F8 ${w}: filter text 16px`, !coarse || (fs.length > 4 && fs.every((x) => x === "16px")), `coarse ${coarse} ${[...new Set(fs)]}`);
    await p.locator(".player-picker input").first().click(); await p.evaluate(() => __kb()); await p.keyboard.type("g"); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const f = document.activeElement.getBoundingClientRect(), m = document.querySelector(".player-menu").getBoundingClientRect(); return [f.top, f.bottom, m.top, m.bottom].map(Math.round); }); ck(`F11 ${w}: team filter above a simulated keyboard`, r[0] >= 0 && r[1] <= 360 && r[3] <= 360, r.join());
    await go(p, "/insights/"); await p.getByText(/^Pick ADC$/).first().click(); await p.evaluate(() => __kb()); await p.keyboard.type("a"); await p.waitForTimeout(500);
    const q = await p.evaluate(() => { const f = document.activeElement.getBoundingClientRect(), m = document.querySelector(".px-results").getBoundingClientRect(); return [document.activeElement.type, ...[f.top, f.bottom, m.top, m.bottom].map(Math.round)]; }); ck(`F11 ${w}: pairing search above a simulated keyboard`, q[0] === "search" && q[1] >= 0 && q[2] <= 360 && q[4] <= 362, q.join()); await p.context().close(); } });
  const run = async () => { while (jobs.length) { const j = jobs.shift(); try { await j(); } catch (e) { ck("ran " + String(e).split("\n")[0].slice(0, 150), false); } } };
  await Promise.all([run(), run(), run()]);
  const bad = res.filter((r) => !r[1]); fails += bad.length;
  console.log(`::notice title=${E}::${res.length - bad.length}/${res.length} passed`);
  for (const [n, , d] of bad) console.log(`::error title=${E}::${n} :: ${d}`);
  await br.close();
}));
process.exitCode = fails ? 1 : 0;
