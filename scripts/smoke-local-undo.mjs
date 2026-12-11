// Local undo (alan's motion brief, Dec 11, 2026, pattern 13; lib/local-undo.ts), run by scripts/smoke-pages.mjs on a
// page of its own at 1440 and 390. Removing a pick (either team) or a ban offers Undo where it left; Undo puts that
// champion back, focused, and only while nothing else changed; it expires after 8 seconds (Playwright's clock).
export async function localUndoChecks(page, base, check, engine, w) {
  const tag = `${engine} ${w}`;
  await page.clock.install();
  await page.goto(`${base}/?jungle=vi&mid=ahri&ban=zed,yasuo&vs=top:aatrox`);
  const ally = (r) => page.locator(`.board .team-row.ally .draft-slot.role-${r}`);
  await ally("MID").locator(".slot-body").waitFor({ timeout: 10000 });
  // Phones hide the corner ×: remove through Change and the picker's Remove row there, the same removal.
  const removeAlly = async (r) => {
    const x = ally(r).locator(".slot-remove");
    if (await x.isVisible()) return x.click();
    await ally(r).locator(".slot-change").click();
    await ally(r).locator(".picker-list li.remove").dispatchEvent("mousedown");
  };
  const status = () => page.evaluate(() => [...document.querySelectorAll('.sr-only[role="status"]')].map((s) => s.textContent).join("|"));
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  // An ally pick: remove, Undo, back in place and focused.
  await removeAlly("MID");
  const u = ally("MID").locator(".slot-undo");
  const shown = await u.isVisible();
  const box = shown ? await u.boundingBox() : null;
  const said = await status();
  await u.click();
  const back = await page.evaluate(() => ({ url: location.search, locked: document.querySelector(".board .team-row.ally .draft-slot.role-MID")?.classList.contains("locked"),
    focus: document.activeElement?.closest(".draft-slot")?.dataset.role === "MID" && document.activeElement.classList.contains("slot-body"), undo: document.querySelectorAll(".slot-undo, .ban-undo").length }));
  check(`local undo ${tag}: a removed pick offers Undo in its slot and comes back focused`, shown && box && box.height >= 14 && /Ahri removed\. Undo is available/.test(said) && back.locked && /mid=ahri/.test(back.url) && back.focus && back.undo === 0 && (await over()) <= 0, JSON.stringify({ shown, box, said, back }));

  // Keyboard: Delete removes, focus is in the emptied slot's field, Tab reaches Undo (next in the slot), Enter puts it back.
  await ally("JUNGLE").locator(".slot-body").focus();
  await page.keyboard.press("Delete");
  await page.keyboard.press("Tab");
  const onUndo = await page.evaluate(() => document.activeElement?.classList.contains("slot-undo"));
  await page.keyboard.press("Enter");
  const kb = await page.evaluate(() => ({ url: location.search, focus: document.activeElement?.closest(".draft-slot")?.dataset.role }));
  check(`local undo ${tag}: keyboard reaches Undo and puts the pick back`, onUndo && /jungle=vi/.test(kb.url) && kb.focus === "JUNGLE", JSON.stringify({ onUndo, kb }));

  // Anything else on the board ends the offer, so an undo never overwrites later work.
  await removeAlly("MID");
  await page.locator(".ban-chip button").first().click(); // a different change
  const stale = await ally("MID").locator(".slot-undo").count();
  check(`local undo ${tag}: another change ends the pick's Undo`, stale === 0, String(stale));

  // A ban: the bans row offers Undo after the chips; Undo bans it again and focuses its chip.
  const bu = page.locator(".ban-undo");
  const banShown = await bu.isVisible();
  await bu.click();
  const ban = await page.evaluate(() => ({ url: location.search, chip: !!document.querySelector('.ban-chip[data-ban="zed"]'), focus: document.activeElement?.closest(".ban-chip")?.dataset.ban }));
  check(`local undo ${tag}: a lifted ban offers Undo and comes back`, banShown && ban.chip && /ban=[^&]*zed/.test(ban.url) && ban.focus === "zed", JSON.stringify({ banShown, ban }));

  // An enemy pick removed from its role menu: Undo in that enemy slot.
  const foe = page.locator(".board .team-row.enemy .draft-slot[data-role=\"TOP\"]");
  await foe.locator(".slot-change").click();
  await page.locator(".role-menu-pop button", { hasText: "Remove" }).first().click();
  const fu = foe.locator(".slot-undo");
  const foeShown = await fu.isVisible().catch(() => false);
  if (foeShown) await fu.click();
  const foeBack = await page.evaluate(() => ({ url: location.search, locked: document.querySelector(".board .team-row.enemy .draft-slot[data-role=TOP]")?.classList.contains("locked") }));
  check(`local undo ${tag}: a removed enemy pick offers Undo in its slot`, foeShown && foeBack.locked && /vs=[^&]*aatrox/.test(foeBack.url), JSON.stringify({ foeShown, foeBack }));

  // The offer ends after 8 seconds.
  await removeAlly("JUNGLE");
  const before = await ally("JUNGLE").locator(".slot-undo").count();
  await page.clock.fastForward(8100);
  await page.waitForTimeout(50);
  const after = await ally("JUNGLE").locator(".slot-undo").count();
  check(`local undo ${tag}: Undo leaves after 8 seconds`, before === 1 && after === 0, JSON.stringify({ before, after }));
}
