// Throwaway cross-engine motion probe (branch claude/motion-webkit-check, never merged). Prints ::notice lines.
const { webkit, chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const base = process.argv[2];
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#7E6426"/></svg>';
const out = (k, v) => console.log(`::notice title=${k}::${JSON.stringify(v)}`);
async function ctxFor(engine, kind, reduced = false) {
  const b = await (engine === "webkit" ? webkit : chromium).launch();
  const opts = kind === "iphone" ? { ...devices[engine === "webkit" ? "iPhone 13" : "Pixel 7"] } : kind === "landscape" ? { ...devices[engine === "webkit" ? "iPhone 13 landscape" : "Pixel 7 landscape"] } : { viewport: { width: 1440, height: 900 } };
  const c = await b.newContext({ ...opts, reducedMotion: reduced ? "reduce" : "no-preference" });
  await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.request().resourceType() === "image" ? r.fulfill({ contentType: "image/svg+xml", body: SVG }) : r.abort());
  return { b, page: await c.newPage() };
}
const op = (p) => p.evaluate(() => { const d = document.querySelector(".drawer"); return d ? +(+getComputedStyle(d).opacity).toFixed(2) : "gone"; });
for (const engine of ["webkit", "chromium"]) {
  for (const kind of ["desktop", "iphone", "landscape"]) {
    const R = {};
    try {
      const { b, page } = await ctxFor(engine, kind);
      await page.goto(`${base}/pool/`, { waitUntil: "networkidle" });
      const trig = page.locator("[data-drawer-trigger]").first();
      const y0 = await page.evaluate(() => scrollY);
      await trig.click(); await page.waitForTimeout(400);
      R.scrollShift = (await page.evaluate(() => scrollY)) - y0;
      R.scale = await page.evaluate(() => visualViewport?.scale);
      await page.keyboard.press("Escape"); await page.waitForTimeout(60);
      await trig.click({ force: true });
      const s = []; for (let i = 0; i < 5; i++) { s.push(await op(page)); await page.waitForTimeout(30); }
      await page.waitForTimeout(400);
      R.reopenFrames = s; R.reopenStaysOpen = (await page.locator(".drawer:not(.closing)").count()) === 1;
      R.settled = await page.evaluate(() => { const d = document.querySelector(".drawer"); return d ? { op: getComputedStyle(d).opacity, tr: getComputedStyle(d).transform, anims: d.getAnimations().map((a) => `${a.playState}:${a.currentTime|0}`) } : "gone"; });
      // a second close/re-open, 100ms into the exit
      await page.keyboard.press("Escape"); await page.waitForTimeout(100); await trig.click({ force: true }); await page.waitForTimeout(500);
      R.settled2 = await page.evaluate(() => { const d = document.querySelector(".drawer"); return d ? +(+getComputedStyle(d).opacity).toFixed(2) : "gone"; });
      // plain close: gone after the exit
      await page.keyboard.press("Escape"); await page.waitForTimeout(500); R.plainClose = (await page.locator(".drawer").count()) === 0;
      await trig.click(); await page.waitForTimeout(400);
      await page.keyboard.press("Escape"); await page.waitForTimeout(500);
      R.closed = (await page.locator(".drawer").count()) === 0;
      // sort glide
      const sorts = page.locator("main button.sort:visible");
      await sorts.nth(1).click(); await page.waitForTimeout(40);
      R.flipRows = await page.evaluate(() => document.getAnimations().filter((a) => a.id === "row-flip").length);
      R.trTransformMid = await page.evaluate(() => { const a = document.getAnimations().find((x) => x.id === "row-flip"); return a ? getComputedStyle(a.effect.target).transform : null; });
      await page.waitForTimeout(400);
      R.strayTransforms = await page.evaluate(() => [...document.querySelectorAll("main tbody tr")].filter((r) => getComputedStyle(r).transform !== "none").length);
      R.overflowX = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      // fields
      for (const p of ["/", "/pro-drafts/", "/synergies/"]) {
        await page.goto(`${base}${p}`, { waitUntil: "networkidle" });
        R[`under16${p}`] = await page.evaluate(() => [...document.querySelectorAll("input, select, textarea")].filter((e) => !["checkbox", "radio", "range", "hidden"].includes(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16).length);
      }
      // keyboard press + menu morph
      if (kind === "desktop") {
        await page.goto(`${base}/`, { waitUntil: "networkidle" });
        const btn = page.locator(".btn:not([aria-disabled='true']):not(:disabled):visible").first(); await btn.focus(); await page.keyboard.down("Enter"); await page.waitForTimeout(120);
        R.kbPress = await btn.evaluate((e) => getComputedStyle(e).transform); await page.keyboard.up("Enter");
      } else {
        const m = page.locator(".menu-btn");
        if (await m.isVisible()) { await m.click(); await page.waitForTimeout(80); R.menuMid = await page.evaluate(() => getComputedStyle(document.querySelector(".menu-btn .bar.top")).transform); await page.waitForTimeout(300); R.menuOpen = await m.getAttribute("aria-expanded"); await m.click(); }
        // champion picker focus: no zoom, no scroll jump
        const inp = page.locator(".draft-slot input").first();
        if (await inp.count()) { const y = await page.evaluate(() => scrollY); await inp.tap(); await page.waitForTimeout(500); R.pickerFocus = { scale: await page.evaluate(() => visualViewport?.scale), dy: (await page.evaluate(() => scrollY)) - y, fontSize: await inp.evaluate((e) => getComputedStyle(e).fontSize) }; }
      }
      await b.close();
    } catch (e) { R.error = String(e).slice(0, 300); }
    out(`${engine}-${kind}`, R);
  }
  // reduced motion
  try {
    const { b, page } = await ctxFor(engine, "desktop", true);
    await page.goto(`${base}/pool/`, { waitUntil: "networkidle" });
    await page.locator("main button.sort:visible").nth(1).click(); await page.waitForTimeout(40);
    const flips = await page.evaluate(() => document.getAnimations().filter((a) => a.id === "row-flip").length);
    const trig = page.locator("[data-drawer-trigger]").first(); await trig.click(); await page.waitForTimeout(300); await page.keyboard.press("Escape"); await page.waitForTimeout(50);
    const tr = await page.evaluate(() => { const d = document.querySelector(".drawer"); return d ? getComputedStyle(d).transform : "gone"; });
    out(`${engine}-reduced`, { flips, drawerExitTransform: tr });
    await b.close();
  } catch (e) { out(`${engine}-reduced`, { error: String(e).slice(0, 300) }); }
}
