// Duo plan on the Bot and Support reports, rendered (alan, 2026-12-29). Run by scripts/smoke-pages.mjs, or on its own:
//   node scripts/smoke-duo-plan.mjs <base-url> [screenshot-dir]        (ART=0 where Data Dragon can't be reached)
// A partner tap changes the plan in place and keeps the page, the draft and the scroll; the enemy comparison waits for all
// four champions; lane and game stay apart; keyboard, 44px targets, no sideways scroll, reduced motion.
const WIDTHS = [[320, 700], [390, 844], [430, 932], [1440, 900]];
const plan = ".duo-plan";
const settled = (page) => page.waitForFunction(() => !document.getAnimations().some((a) => a.effect?.target?.closest?.(".duo-plan, .select-menu")), null, { timeout: 3000 }).catch(() => {});

export async function duoPlanChecks(browser, base, check, { shots, art = true } = {}) {
  const open = async (w, h, theme, path, extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000, deviceScaleFactor: shots ? 2 : 1, ...extra });
    if (!art) await ctx.route(/ddragon\.leagueoflegends\.com/, (r) => r.abort());
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    page.errors = []; page.on("pageerror", (e) => page.errors.push(e.message));
    await page.goto(`${base}${path}`, { waitUntil: "load" });
    await page.locator(`${plan} .dp-type, ${plan} .muted`).first().waitFor({ timeout: 10000 });
    // The page is static HTML until React takes it over: a tap before that does nothing.
    await page.waitForFunction(() => { const b = document.querySelector(".duo-plan button"); return !!b && Object.keys(b).some((k) => k.startsWith("__reactProps")); }, null, { timeout: 10000 });
    return { ctx, page };
  };
  const type = (page) => page.locator(`${plan} .dp-type`).innerText();
  const pick = async (page, label, name) => {
    await page.getByRole("combobox", { name: label, exact: true }).click();
    await page.locator(".select-menu").getByRole("option", { name, exact: true }).click();
    await settled(page);
  };

  await Promise.all(WIDTHS.flatMap(([w, h]) => ["light", "dark"].map(async (theme) => {
    const { ctx, page } = await open(w, h, theme, "/synergies/bot?champ=jhin");
    const bad = [];
    const press = (l) => (w < 1000 ? l.tap() : l.click());
    const at = () => page.evaluate(() => ({ path: location.pathname, len: history.length, y: Math.round(scrollY), board: localStorage.getItem("draft-room:board"), top: Math.round(document.querySelector(".duo-plan").getBoundingClientRect().top) }));
    const first = await type(page);
    await page.locator(`${plan} .dp-mate`).first().scrollIntoViewIfNeeded();
    const a = await at();
    await press(page.locator(`${plan} .dp-mate`, { hasText: "Nautilus" })); await settled(page);
    const naut = await type(page), b = await at();
    await press(page.locator(`${plan} .dp-mate`, { hasText: "Karma" })); await settled(page);
    const karma = await type(page);
    if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(["moved", a, b]);
    if (!/^Kill pressure\s+Jhin \+ Alistar · saved preferred/.test(first) || !/^Kill pressure\s+Jhin \+ Nautilus · saved alternative/.test(naut) || !/^Poke\s+Jhin \+ Karma · saved preferred/.test(karma)) bad.push(["types", first, naut, karma]);
    await press(page.locator(`${plan} .la-chip`, { hasText: "Compare with the enemy duo" })); await settled(page);
    const wait = await page.locator(`${plan} .dp-meet`).innerText();
    await pick(page, "Enemy bot laner", "Zeri");
    const three = await page.locator(`${plan} .dp-meet`).innerText();
    await pick(page, "Enemy support", "Yuumi");
    const four = await page.locator(`${plan} .dp-meet`).innerText();
    if (!/needs all four/.test(wait) || !/needs all four/.test(three) || /into scaling/i.test(three)) bad.push(["guessed", wait, three]);
    if (!/Poke into scaling[\s\S]*Lane\s+You [\s\S]*Game\s+Close [\s\S]*Your job:/.test(four)) bad.push(["meet", four]);
    const fit = await page.evaluate((touch) => {
      const box = document.querySelector(".duo-plan"), r = box.getBoundingClientRect(), shown = [...box.querySelectorAll("*")].filter((e) => !e.closest(".fold:not(.open)"));
      return { side: document.documentElement.scrollWidth > innerWidth, out: shown.filter((e) => e.getBoundingClientRect().right > r.right + 1).map((e) => e.className), small: touch ? shown.filter((e) => e.matches("button, .la-source a") && e.getBoundingClientRect().height < 44).map((e) => e.textContent) : [] };
    }, w < 1000);
    if (fit.side || fit.out.length || fit.small.length) bad.push(fit);
    if (shots && (w === 390 || w === 1440)) {
      await page.setViewportSize({ width: w, height: 3200 }); await page.waitForTimeout(250);
      await page.locator(plan).screenshot({ path: `${shots}/duo-plan-${w}-${theme}.png` });
    }
    check(`duo plan ${w} ${theme}: a partner tap changes the plan in place, the enemy comparison waits for all four and keeps lane and game apart, nothing clipped${w < 1000 ? ", 44px targets" : ""}`, !bad.length && !page.errors.length, JSON.stringify([bad.slice(0, 3), page.errors]).slice(0, 900));
    await ctx.close();
  })));

  await Promise.all([(async () => {
    const { ctx, page } = await open(1440, 900, "light", "/synergies/support?champ=bard");
    const both = await page.locator(plan).innerText();
    const chip = page.locator(`${plan} .la-chip`, { hasText: "Scaling" });
    await chip.focus(); await page.keyboard.press("Enter"); await settled(page);
    const opened = [await chip.getAttribute("aria-expanded"), await page.evaluate(() => document.activeElement.textContent), await page.locator(`${plan} .fold.open`).innerText()];
    await page.keyboard.press("Space"); await settled(page);
    const shut = [await chip.getAttribute("aria-expanded"), await page.locator(`${plan} .fold.open`).count()];
    check("duo plan keyboard and a support that depends: both plans show, Enter opens a type and Space closes it with focus kept", /It depends/.test(both) && /Both plans:/.test(both) && opened[0] === "true" && /^Scaling/.test(opened[1]) && /Zeri \+ Yuumi/.test(opened[2]) && shut.join() === "false,0", JSON.stringify([both.slice(0, 200), opened, shut]));
    await ctx.close();
  })(), (async () => {
    const { ctx, page } = await open(390, 844, "dark", "/synergies/support?champ=shaco", { reducedMotion: "reduce" });
    const empty = await page.locator(plan).innerText();
    await pick(page, "Another bot laner", "Draven");
    const two = await type(page);
    await page.locator(`${plan} .la-chip`, { hasText: "Lane bully" }).tap();
    const now = await page.locator(`${plan} .fold.open`).evaluate((f) => [f.offsetHeight > 30, getComputedStyle(f).transitionProperty]);
    check("duo plan with no saved partner asks for one instead of guessing, and reduced motion opens at full height", /Choose a bot laner/.test(empty) && /^Kill pressure or Poke\s+Draven \+ Shaco · not a saved pairing/.test(two) && now[0] && now[1] === "opacity", JSON.stringify([empty.slice(0, 200), two, now]));
    await ctx.close();
  })()]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const browser = await chromium.launch();
  let failed = 0;
  await duoPlanChecks(browser, process.argv[2].replace(/\/$/, ""), (n, ok, d = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${n}${ok ? "" : `\n     ${d}`}`); }, { shots: process.argv[3], art: process.env.ART !== "0" });
  await browser.close();
  process.exit(failed ? 1 : 0);
}
