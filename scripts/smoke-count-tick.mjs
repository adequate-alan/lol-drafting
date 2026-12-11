// Count change cue (alan's motion brief, Dec 11, 2026, pattern 3; lib/count-tick.ts), run by scripts/smoke-pages.mjs on
// a page of its own. A lock raises "n/5 locked" into place, a removal drops it, a ban raises the bans' count; nothing
// moves on first paint; the header controls never shift; reduced motion keeps only the fade.
export async function countTickChecks(page, base, check, engine, w) {
  const tag = `${engine} ${w}`;
  await page.addInitScript(() => { const o = Element.prototype.animate; window.__ticks = [];
    Element.prototype.animate = function (k, opt) { if (this.classList?.contains("tick")) window.__ticks.push({ text: this.textContent, first: k[0] }); return o.call(this, k, opt); }; });
  await page.goto(`${base}/?jungle=vi`);
  const count = page.locator(".draft-count");
  await count.waitFor({ timeout: 10000 });
  await page.waitForTimeout(300);
  const first = await page.evaluate(() => window.__ticks.length);
  const head = () => page.evaluate(() => [...document.querySelectorAll(".page-header .btn")].map((b) => Math.round(b.getBoundingClientRect().x)).join(","));
  const x0 = await head();
  await page.locator('.board .team-row.ally .draft-slot.role-MID input').fill("Ahri");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(50);
  const up = await page.evaluate(() => window.__ticks.at(-1));
  const text = await count.textContent();
  const x1 = await head();
  await page.locator(".board .team-row.ally .draft-slot.role-MID .slot-remove").click({ force: true }).catch(async () => {
    await page.locator(".board .team-row.ally .draft-slot.role-MID .slot-change").click();
    await page.locator(".board .team-row.ally .draft-slot.role-MID .picker-list li.remove").dispatchEvent("mousedown");
  });
  await page.waitForTimeout(50);
  const down = await page.evaluate(() => window.__ticks.at(-1));
  check(`count tick ${tag}: nothing on first paint; a lock rises into place, a removal drops, the header stays put`,
    first === 0 && up?.text === "2" && /translateY\(4px\)/.test(up.first.transform ?? "") && /^2\/5 locked/.test(text ?? "") && down?.text === "1" && /translateY\(-4px\)/.test(down.first.transform ?? "") && x0 === x1,
    JSON.stringify({ first, up, down, text, x0, x1 }));
  // The bans' count appears with the first ban (no cue on its first paint); the second ban marks it.
  for (const name of ["Zed", "Yasuo"]) { await page.locator(".ban-add input").fill(name); await page.keyboard.press("Enter"); await page.waitForTimeout(50); }
  const ban = await page.evaluate(() => window.__ticks.at(-1));
  check(`count tick ${tag}: a ban marks the bans' count`, ban?.text === "2" && /translateY\(4px\)/.test(ban.first.transform ?? ""), JSON.stringify(ban));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".ban-add input").fill("Lee Sin");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(50);
  const still = await page.evaluate(() => window.__ticks.at(-1));
  check(`count tick ${tag}: reduced motion fades without moving`, still?.text === "3" && !("transform" in (still.first ?? {})) && still.first.opacity === 0.35, JSON.stringify(still));
  await page.emulateMedia({ reducedMotion: "no-preference" });
}
