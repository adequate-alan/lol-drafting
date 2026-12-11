// Pro Builds recorded-games strip (alan's motion brief, Dec 11, 2026, pattern 9), run by scripts/smoke-pages.mjs. A game
// picked further along the newest-first strip slides its build in from the right, one picked back from the left; the
// strip and page never scroll; reduced motion swaps without the slide.
export async function gamesSlideChecks(page, base, check, engine, w) {
  const tag = `${engine} ${w}`;
  await page.addInitScript(() => { const o = Element.prototype.animate; window.__swaps = [];
    Element.prototype.animate = function (k, opt) { if (this.classList?.contains("build-game-swap")) window.__swaps.push(k[0]?.transform ?? null); return o.call(this, k, opt); }; });
  await page.goto(`${base}/pro-builds/?champion=jhin&role=BOT`);
  await page.locator(".build-pick").nth(1).waitFor({ timeout: 15000 });
  const n = await page.locator(".build-pick").count();
  const y0 = await page.evaluate(() => scrollY);
  // el.click() in the page: Playwright's own click scrolls its target into view, which would hide a real scroll jump.
  // Each pick waits for the strip to show it open: the game comes from the URL, which a slow engine updates a beat later.
  await page.locator(".build-pick").nth(1).evaluate((b) => b.click());
  await page.locator(".build-pick").nth(1).and(page.locator(".active")).waitFor({ timeout: 5000 }).catch(() => {});
  await page.locator(".build-pick").nth(0).evaluate((b) => b.click());
  await page.locator(".build-pick").nth(0).and(page.locator(".active")).waitFor({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(60);
  const swaps = await page.evaluate(() => window.__swaps);
  const y1 = await page.evaluate(() => scrollY);
  check(`games strip ${tag}: a later game slides in from the right, an earlier one from the left, no scroll`, n > 1 && swaps.length === 2 && swaps[0] === "translateX(14px)" && swaps[1] === "translateX(-14px)" && y0 === y1, JSON.stringify({ n, swaps, y0, y1 }));
  await page.locator(".build-pick").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.locator(".build-pick").nth(1).and(page.locator(".active")).waitFor({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(60);
  const kb = await page.evaluate(() => window.__swaps.at(-1));
  check(`games strip ${tag}: arrow keys step with the same slide`, kb === "translateX(14px)", String(kb));
  await page.emulateMedia({ reducedMotion: "reduce" });
  const before = await page.evaluate(() => window.__swaps.length);
  await page.keyboard.press("ArrowLeft");
  await page.locator(".build-pick").nth(0).and(page.locator(".active")).waitFor({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(60);
  check(`games strip ${tag}: reduced motion swaps without a slide`, (await page.evaluate(() => window.__swaps.length)) === before);
  await page.emulateMedia({ reducedMotion: "no-preference" });
}
