// Disclosure fold (alan's motion brief, Dec 11, 2026, pattern 12), run by scripts/smoke-pages.mjs at 1440 and 390 on a page of
// its own (the probe wraps Element.animate to read each fold's start height). Holds each height animation with pause()
// so Playwright's latency cannot decide a result, then lands the reversing click or Enter on that frame.
export async function foldChecks(page, base, check, engine, w) {
  await page.addInitScript(() => { const o = Element.prototype.animate; window.__folds = [];
    Element.prototype.animate = function (k, opt) { if (Array.isArray(k) && k[0]?.height) window.__folds.push({ from: parseFloat(k[0].height), to: parseFloat(k[1].height), ms: opt?.duration });
      const a = o.call(this, k, opt);
      if (Array.isArray(k) && k[0]?.height && window.__holdAt != null) { a.pause(); a.currentTime = window.__holdAt; window.__holdAt = null;
        // hold the fold's own guard timer too (duration + 150ms, set right after animate returns), or it ends a held fold
        // whenever the reversing click takes longer than that to arrive
        const real = window.setTimeout, guard = opt.duration + 150;
        window.setTimeout = (f, ms, ...r) => { window.setTimeout = real; return real(f, ms === guard ? 10000 : ms, ...r); }; }
      return a; }; });
  await page.goto(base + "/meta/");
  await page.locator("details.disclosure:not([open])").first().waitFor({ timeout: 8000 });
  const idx = await page.evaluate(() => { const all = [...document.querySelectorAll("details.disclosure")]; const d = all.find((x) => !x.open); d.scrollIntoView({ block: "center" }); return all.indexOf(d); });
  const d = page.locator("details.disclosure").nth(idx), s = d.locator(":scope > summary");
  const st = () => d.evaluate((e) => { window.__holdAt = null; const b = e.querySelector(":scope > .disclosure-body"); const all = b?.getAnimations() ?? [], a = all.filter((x) => !(x instanceof CSSAnimation) && !(x instanceof CSSTransition));
    return { open: e.open, closing: e.classList.contains("closing"), h: e.open && b ? b.getBoundingClientRect().height : 0, moving: a.filter((x) => x.playState === "running" || x.playState === "paused").length, anims: all.map((x) => `${x.constructor.name}:${x.playState}:${Object.keys(x.effect?.getKeyframes()[0] ?? {}).join("/")}`).join(","), y: e.querySelector("summary").getBoundingClientRect().top }; });
  // Click in the page and hold the height animation that click starts at t ms, from the moment it is created (the
  // Element.animate wrapper above pauses it), so neither Playwright's round trip nor a slow first frame lets it finish.
  const clickHold = (t) => d.evaluate((e, t) => { window.__holdAt = t; e.querySelector(":scope > summary").click(); }, t);
  const settle = () => page.waitForTimeout(600); // 180ms fold plus a slow engine's click round trip
  const tag = `${engine} ${w}`;
  const y0 = (await st()).y;
  const last = () => page.evaluate(() => window.__folds.at(-1));
  await clickHold(30);
  const a = await st();
  await s.click({ force: true });
  const b = await st(), ra = await last();
  check(`fold ${tag}: a click mid-open turns around from the height on screen`, a.open && a.h > 0 && Math.abs(ra.from - a.h) < 2 && ra.to === 0 && ra.ms < 180, JSON.stringify({ a, b, ra }));
  await settle();
  const c = await st();
  check(`fold ${tag}: and folds closed`, !c.open && !c.closing && c.moving === 0, JSON.stringify(c));
  await s.click({ force: true }); await settle();
  const full = (await st()).h;
  await clickHold(40);
  const f = await st();
  check(`fold ${tag}: closing folds instead of vanishing`, f.open && f.closing && f.h > 0 && f.h < full, JSON.stringify({ full, f }));
  await s.focus(); await page.keyboard.press("Enter");
  const g = await st(), rg = await last();
  await settle();
  const end = await st();
  check(`fold ${tag}: Enter mid-fold reopens from the height on screen`, Math.abs(rg.from - f.h) < 2 && Math.abs(rg.to - full) < 2 && !g.closing && end.open && Math.abs(end.h - full) < 1, JSON.stringify({ f, rg, end, full }));
  check(`fold ${tag}: the summary stays put and nothing scrolls sideways`, Math.abs(end.y - y0) < 1 && (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, JSON.stringify({ y0, y: end.y }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await s.click({ force: true });
  const r1 = await st();
  await s.click({ force: true });
  const r2 = await st();
  check(`fold ${tag}: reduced motion closes and opens at once`, !r1.open && r1.moving === 0 && r2.open && r2.moving === 0, JSON.stringify({ r1, r2 }));
  await page.emulateMedia({ reducedMotion: "no-preference" });
}
