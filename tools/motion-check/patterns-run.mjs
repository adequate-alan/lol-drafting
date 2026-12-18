// Throwaway: WebKit + Chromium run of PR #291's scripts/smoke-motion-patterns.mjs from $PR_DIR, plus the theme fallback
// without View Transitions and the locked-tile swipe vs a vertical drag (alan's release review, Dec 18, 2026).
const pw = await import(process.env.PLAYWRIGHT_MODULE);
const { motionPatternChecks } = await import(`${process.env.PR_DIR}/scripts/smoke-motion-patterns.mjs`);
const engine = process.argv[2] || "webkit", base = "http://127.0.0.1:4173/lol-drafting";
const br = await (pw.default ?? pw)[engine].launch(); const res = [];
const check = (n, ok, d = "") => { res.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${n} ${ok ? "" : d}`.slice(0, 600)); };
try { await motionPatternChecks(br, base, check, engine); } catch (e) { check(`${engine} smoke block threw`, false, String(e).slice(0, 400)); }

// Theme fallback: no View Transitions at all (older Safari). The theme flips at once, rapid presses land right, nothing lingers.
for (const [w, touch] of [[1440, false], [390, true]]) {
  const ctx = await br.newContext({ viewport: { width: w, height: 844 }, hasTouch: touch, isMobile: touch && engine !== "firefox" });
  await ctx.addInitScript(() => { delete Document.prototype.startViewTransition; try { localStorage.setItem("theme", "light"); } catch {} });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(base + "/", { waitUntil: "networkidle" }); await p.waitForTimeout(300);
    if (touch) { await p.locator(".menu-btn").tap(); await p.waitForTimeout(500); }
    const t = p.locator(".theme-toggle"); const press = () => (touch ? t.tap() : t.click());
    const st = () => p.evaluate(() => [document.documentElement.dataset.theme, typeof document.startViewTransition, ["theme-wipe", "theme-vt"].some((c) => document.documentElement.classList.contains(c))]);
    await press(); const one = await st();
    await press(); await press(); await p.waitForTimeout(400); const three = await st();
    check(`fallback ${engine} ${w}: without View Transitions the theme flips at once and rapid presses land right`,
      one[0] === "dark" && one[1] === "undefined" && !one[2] && three[0] === "dark" && !three[2] && !errs.length, JSON.stringify({ one, three, errs }));
  } catch (e) { check(`fallback ${engine} ${w} threw`, false, String(e).slice(0, 400)); }
  await ctx.close();
}

// Locked-tile swipe vs vertical drag at 390 (synthetic touch pointer events; WebKit has no touch-drag driver).
{
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: engine !== "firefox" });
  const p = await ctx.newPage();
  try {
    await p.goto(base + "/?top=aatrox&jungle=vi&mid=ahri&bot=ezreal&support=karma&vs=zed", { waitUntil: "networkidle" }); await p.waitForTimeout(500);
    const drag = (role, dx, dy, steps, gap) => p.evaluate(async ([role, dx, dy, steps, gap]) => {
      const tile = document.querySelector(`.board .team-row.ally .draft-slot.role-${role}`); const r = tile.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2; const el = document.elementFromPoint(x, y);
      const ev = (type, cx, cy) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: cx, clientY: cy, buttons: type === "pointerup" ? 0 : 1 }));
      ev("pointerdown", x, y);
      for (let i = 1; i <= steps; i++) { await new Promise((f) => setTimeout(f, gap)); ev("pointermove", x + dx * i / steps, y + dy * i / steps); }
      ev("pointerup", x + dx, y + dy);
      return getComputedStyle(tile).touchAction;
    }, [role, dx, dy, steps, gap]);
    const tray = () => p.evaluate(() => document.querySelector(".slot-tray")?.dataset.state ?? "none");
    const fits = await p.evaluate(() => [...document.querySelectorAll(".board .draft-slots")].map((r) => r.classList.contains("fits")));
    const ta = await drag("BOT", 4, -160, 8, 16); await p.waitForTimeout(400); const vertical = await tray();
    const y0 = await p.evaluate(() => scrollY);
    await drag("MID", -170, 2, 10, 16); await p.waitForTimeout(400); const side = await tray();
    const kept = y0 === (await p.evaluate(() => scrollY));
    const btns = await p.evaluate(() => [...document.querySelectorAll(".slot-tray button")].map((b) => Math.round(b.getBoundingClientRect().height)));
    await p.locator(".slot-tray .tray-remove").tap(); await p.waitForTimeout(300);
    const removed = await p.evaluate(() => [location.search.includes("mid="), document.activeElement?.className, [...document.querySelectorAll(".toast")].map((t) => t.innerText.replace(/\n/g, " | "))]);
    check(`swipe ${engine} 390: a vertical drag never opens the tray (tile touch-action ${ta}); a sideways swipe opens it with the page still, Remove works`,
      fits.every(Boolean) && vertical === "none" && /pan-y/.test(ta) && side === "open" && kept && btns.every((h) => h >= 44) && removed[0] === false && removed[1] === "slot-undo",
      JSON.stringify({ fits, ta, vertical, side, kept, btns, removed }));
  } catch (e) { check(`swipe ${engine} threw`, false, String(e).slice(0, 400)); }
  await ctx.close();
}
await br.close(); console.log(`${engine} ${res.filter(Boolean).length}/${res.length}`);
