// Throwaway: live check of the champion drawer re-open at the deployed revision. Prints ::notice lines.
const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const base = "https://adequate-alan.github.io/lol-drafting";
const out = (k, v) => console.log(`::notice title=${k}::${JSON.stringify(v)}`);
const v = await (await fetch(`${base}/version.json?t=${Date.now()}`)).json();
out("live version", v);
for (const [engine, kind] of [["chromium", "desktop"], ["chromium", "phone"], ["webkit", "desktop"], ["webkit", "iphone"]]) {
  const R = {};
  try {
    const b = await pw[engine].launch();
    const opts = kind === "iphone" ? pw.devices["iPhone 13"] : kind === "phone" ? pw.devices["Pixel 7"] : { viewport: { width: 1440, height: 900 } };
    const page = await (await b.newContext(opts)).newPage();
    await page.goto(`${base}/pool/`, { waitUntil: "networkidle" });
    R.build = await page.evaluate(() => document.documentElement.outerHTML.match(/[0-9a-f]{40}/)?.[0] ?? null);
    const trig = page.locator("[data-drawer-trigger]").first();
    await trig.click(); await page.waitForTimeout(400);
    await page.keyboard.press("Escape"); await page.waitForTimeout(60); await trig.click({ force: true }); await page.waitForTimeout(500);
    R.sameReopenStaysOpen = (await page.locator(".drawer:not(.closing)").count()) === 1;
    R.opacity = await page.evaluate(() => getComputedStyle(document.querySelector(".drawer")).opacity);
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    R.closes = (await page.locator(".drawer").count()) === 0;
    await trig.click(); await page.waitForTimeout(400); await page.goBack(); await page.waitForTimeout(50); await trig.click({ force: true }); await page.waitForTimeout(500);
    R.reopenAfterBack = (await page.locator(".drawer:not(.closing)").count()) === 1;
    await page.goBack(); await page.waitForTimeout(500);
    R.backClosesAgain = (await page.locator(".drawer").count()) === 0;
    R.url = page.url().replace(base, "");
    await b.close();
  } catch (e) { R.error = String(e).slice(0, 200); }
  out(`live ${engine} ${kind}`, R);
}
