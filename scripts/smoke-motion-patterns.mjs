// The ten motion patterns of alan's motion brief (Dec 18, 2026; DESIGN.md "Motion patterns"), rendered. Run by
// scripts/smoke-pages.mjs in contexts of its own (desktop with a mouse, a 390px touch phone, reduced motion). Each check
// reads state as well as motion: the board, URL, focus and labels must be right whatever the animation does.
// Only Chromium knows the clipboard permissions; WebKit rejects the names when the next page opens.
async function grantClipboard(ctx, origin, engine) {
  if (engine === "chromium") await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin }).catch(() => {});
}

export async function motionPatternChecks(browser, base, check, engine = "chromium") {
  const origin = new URL(base).origin;
  const room = "/?top=aatrox&jungle=vi&mid=ahri&bot=ezreal&vs=jungle:zed,mid:syndra";

  // ---------- Desktop, mouse ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await grantClipboard(ctx, origin, engine);
    await ctx.addInitScript(() => { try { localStorage.setItem("theme", "light"); localStorage.removeItem("draft-room:board"); } catch {} });
    const page = await ctx.newPage();
    await page.goto(base + room, { waitUntil: "networkidle" });
    await page.locator(".draft-count").waitFor({ timeout: 10000 });
    await page.waitForTimeout(300);

    // 1. Theme wipe from the toggle. The newest press always applies at once: in Chromium a press while the wipe moves
    // reverses it; in any engine a press while the switch is in flight (snapshots up) lands immediately, never queued.
    const box = await page.locator(".theme-toggle").first().boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const state = () => page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem("theme"), ["theme-wipe", "theme-vt", "theme-switching"].some((c) => document.documentElement.classList.contains(c))]);
    await page.mouse.click(cx, cy);
    const wiping = await page.waitForFunction(() => document.getAnimations().some((a) => a.effect?.pseudoElement === "::view-transition-new(root)"), null, { timeout: 2000 }).then(() => true, () => false);
    const mid = await page.evaluate(() => document.documentElement.dataset.theme);
    let rev = ["light", [-1]];
    if (engine === "chromium") {
      // Headless WebKit holds pointer input until its snapshots are gone, so the mouse reversal is checked in Chromium.
      await page.waitForTimeout(80);
      await page.mouse.click(cx, cy);
      rev = await page.evaluate(async () => {
        const wipes = document.getAnimations().filter((a) => a.effect?.pseudoElement === "::view-transition-new(root)");
        await Promise.all(wipes.map((a) => a.ready.catch(() => {})));
        return [document.documentElement.dataset.theme, wipes.map((a) => a.playbackRate)];
      });
    }
    await page.waitForTimeout(1200);
    const end1 = await state();
    check(`motion 1 ${engine}: the theme wipes open from the toggle, flips at once${engine === "chromium" ? ", and a second press reverses it" : ""}`,
      wiping && mid === "dark" && rev[0] === "light" && rev[1].includes(-1) && end1[0] === (engine === "chromium" ? "light" : "dark") && end1[1] === end1[0] && !end1[2], JSON.stringify({ wiping, mid, rev, end1 }));

    // Rapid presses from the keyboard: each lands the moment it is pressed, even with a switch in flight; nothing lingers.
    const start = end1[0], other = start === "dark" ? "light" : "dark";
    await page.locator(".theme-toggle").first().focus();
    await page.keyboard.press("Enter");
    const inFlight = await page.waitForFunction(() => document.documentElement.classList.contains("theme-vt"), null, { timeout: 1000 }).then(() => true, () => false);
    await page.keyboard.press("Enter");
    const second = await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem("theme")]);
    // The third press may start a fresh switch (the second settled it): its page flips with the switch's first frame,
    // well before a wipe could finish, so allow a few frames but never the wipe's length.
    const t3 = Date.now();
    await page.keyboard.press("Enter");
    await page.waitForFunction((o) => document.documentElement.dataset.theme === o, other, { timeout: 250 }).catch(() => {});
    const third = await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem("theme")]);
    third.push(Date.now() - t3);
    await page.waitForTimeout(1200);
    const end2 = await state();
    check(`motion 1 ${engine}: rapid presses apply the newest choice at once, mid-switch included, and settle clean`,
      inFlight && second[0] === start && second[1] === start && third[0] === other && third[1] === other && end2[0] === other && end2[1] === other && !end2[2],
      JSON.stringify({ start, inFlight, second, third, end2 }));
    // leave the page light for the checks below
    if (end2[0] !== "light") { await page.keyboard.press("Enter"); await page.waitForTimeout(1200); }

    // 2 + 3. The lock that completes my team rolls the count; the plan headline is real words at once (stage light).
    await page.locator(".board .team-row.ally .draft-slot.role-SUPPORT input").fill("Karma");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(30);
    const d = await page.evaluate(() => ({ head: document.querySelector(".cc-headline")?.textContent, kids: document.querySelector(".cc-headline")?.children.length,
      roll: [...document.querySelectorAll(".draft-count .odo-strip")].some((s) => s.getAnimations().length), sr: document.querySelector(".draft-count .sr-only")?.textContent }));
    await page.waitForTimeout(500);
    const d2 = await page.evaluate(() => document.querySelector(".cc-headline")?.textContent);
    check(`motion 2+3 ${engine}: the fifth lock rolls "n/5 locked" and the plan headline is its real words at once (no decode)`,
      d.roll && d.sr === "5" && d.kids === 0 && !!d.head && d.head === d2, JSON.stringify({ d, d2 }));
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const reload = await page.evaluate(() => document.querySelector(".cc-headline")?.classList.contains("drawing"));
    check(`motion 3 ${engine}: a full board that loads never draws the final read's rule again`, reload === false, String(reload));

    // 8 + 6. A copy the clipboard accepts draws the check and toasts; a refused one never shows a check and its error stays.
    // WebKit and Firefox have no clipboard permission to grant: stand in an accepting clipboard so the success path runs.
    if (engine !== "chromium") await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.resolve(); });
    await page.locator(".copy-link").click();
    await page.waitForTimeout(60);
    const ok = await page.evaluate(() => [!!document.querySelector(".copy-link .check-draw"), [...document.querySelectorAll(".toast")].map((t) => t.dataset.key + ":" + t.classList.contains("success") + ":" + !!t.querySelector(".check-draw"))]);
    await page.waitForTimeout(1700);
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("denied")); });
    await page.locator(".copy-link").click();
    await page.waitForTimeout(60);
    const bad = await page.evaluate(() => [document.querySelector(".copy-link")?.textContent, !!document.querySelector(".copy-link .check-draw"), [...document.querySelectorAll(".toast")].map((t) => t.dataset.key + ":" + t.className)]);
    await page.waitForTimeout(3200);
    const stays = await page.evaluate(() => !!document.querySelector('.toast.error[data-key="copy"]') && !document.querySelector(".toast .check-draw"));
    check(`motion 8+6 ${engine}: the check draws only after a real copy; a refused copy says so and its error toast stays`,
      ok[0] && ok[1].includes("copy:true:true") && /Copy failed/.test(bad[0] ?? "") && !bad[1] && bad[2].some((x) => /copy:toast error/.test(x)) && stays, JSON.stringify({ ok, bad, stays }));
    await page.locator('.toast[data-key="copy"] .toast-x').click();

    // 6. A removal toasts with Undo; reading the stack spreads it; its Undo puts the same pick back.
    await page.locator(".board .team-row.ally .draft-slot.role-MID .slot-remove").click();
    await page.waitForTimeout(80);
    await page.locator('.toast[data-key="undo"]').hover();
    await page.waitForTimeout(200);
    const spread = await page.evaluate(() => document.querySelector(".toasts")?.classList.contains("spread"));
    await page.waitForTimeout(8500); // longer than the undo window: reading pauses it
    const still = await page.locator('.toast[data-key="undo"] .toast-act').count();
    if (still) await page.locator('.toast[data-key="undo"] .toast-act').click();
    await page.waitForTimeout(100);
    const back = await page.evaluate(() => [new URLSearchParams(location.search).get("mid"), [...document.querySelectorAll(".toast")].map((t) => t.dataset.key)]);
    check(`motion 6 ${engine}: a removal toasts Undo, reading the stack pauses it past the undo window, and Undo restores the pick`,
      spread && still === 1 && back[0] === "ahri" && back[1].includes("undone") && !back[1].includes("undo"), JSON.stringify({ spread, still, back }));
    await page.mouse.move(700, 200);

    // 4. Drag an enemy champion onto another enemy slot: the role menu's confirm; Escape cancels; a click stays a click.
    const src = await page.locator('.board .team-row.enemy .draft-slot[data-role="JUNGLE"] .slot-body').boundingBox();
    const dst = await page.locator('.board .team-row.enemy .draft-slot[data-role="MID"]').boundingBox();
    await page.mouse.move(src.x + 40, src.y + 20);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(src.x + 40 + ((dst.x - src.x) * i) / 8, src.y + 22); await page.waitForTimeout(16); }
    const lifted = await page.evaluate(() => [!!document.querySelector(".drag-ghost"), document.querySelector(".drag-source")?.dataset.role, document.querySelector(".drop-target")?.dataset.role]);
    await page.mouse.up();
    await page.waitForTimeout(300);
    const swapped = await page.evaluate(() => [new URLSearchParams(location.search).get("vs"), !!document.querySelector(".drag-ghost, .drag-source, .drop-target"), !!document.querySelector("[role=dialog]")]);
    const s2 = await page.locator('.board .team-row.enemy .draft-slot[data-role="MID"] .slot-body').boundingBox();
    await page.mouse.move(s2.x + 40, s2.y + 20); await page.mouse.down();
    for (let i = 1; i <= 5; i++) { await page.mouse.move(s2.x + 40 + i * 40, s2.y + 20); await page.waitForTimeout(16); }
    await page.keyboard.press("Escape"); await page.mouse.up(); await page.waitForTimeout(300);
    const kept = await page.evaluate(() => new URLSearchParams(location.search).get("vs"));
    check(`motion 4 ${engine}: an enemy champion dragged onto another enemy slot swaps roles; Escape cancels; no drawer opens`,
      lifted[0] && lifted[1] === "JUNGLE" && lifted[2] === "MID" && swapped[0] === "mid:zed,jungle:syndra" && !swapped[1] && !swapped[2] && kept === swapped[0], JSON.stringify({ lifted, swapped, kept }));

    // 5. The similar-comp lineup fans out without moving its row.
    const sc = page.locator('summary:has-text("Similar comps")');
    if (await sc.count()) { await sc.click(); await page.waitForTimeout(150); }
    const fan = page.locator(".fan").first();
    if (await fan.count()) {
      await fan.scrollIntoViewIfNeeded();
      const w0 = await fan.evaluate((f) => [f.getBoundingClientRect().width, f.previousElementSibling.getBoundingClientRect().x]);
      await fan.hover(); await page.waitForTimeout(250);
      const w1 = await fan.evaluate((f) => [f.getBoundingClientRect().width, f.previousElementSibling.getBoundingClientRect().x, f.getAttribute("aria-expanded"),
        Math.round(f.querySelectorAll(".fan-pick")[4].getBoundingClientRect().x - f.getBoundingClientRect().x)]);
      check(`motion 5 ${engine}: a similar comp's lineup fans out on hover inside its reserved width`, w0[0] === w1[0] && w0[1] === w1[1] && w1[2] === "true" && w1[3] >= 88, JSON.stringify({ w0, w1 }));
    } else check(`motion 5 ${engine}: a similar comp's lineup fans out on hover inside its reserved width`, false, "no Similar comps on this board");

    // 10. A ban removed by its × fades and closes up; focus moves on; Undo puts the same ban back in the same place.
    await page.evaluate(() => scrollTo(0, 0));
    for (const n of ["Yasuo", "Lee Sin", "Thresh"]) { await page.locator(".ban-add input").fill(n); await page.keyboard.press("Enter"); await page.waitForTimeout(40); }
    await page.locator('.ban-chip[data-ban="lee-sin"] button').click();
    await page.waitForTimeout(16);
    const col = await page.evaluate(() => [!!document.querySelector(".collapse-ghost"), document.querySelector('.ban-chip[data-ban="thresh"]')?.getAnimations().some((a) => a.id === "collapse")]);
    // Focus moves on the next frame (Bans.tsx); headless WebKit's frames can lag, so wait for it rather than a fixed time.
    col.push(await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Remove ban: Thresh", null, { timeout: 1500 }).then(() => "Remove ban: Thresh", () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))));
    await page.waitForTimeout(300);
    await page.locator(".ban-undo").click();
    await page.waitForTimeout(100);
    const bans = await page.evaluate(() => [!!document.querySelector(".collapse-ghost"), [...document.querySelectorAll(".ban-chip")].map((c) => c.dataset.ban).join(",")]);
    check(`motion 10 ${engine}: a removed ban fades while the rest close up, focus moves on, Undo restores it in place`,
      col[0] && col[1] && col[2] === "Remove ban: Thresh" && !bans[0] && bans[1] === "yasuo,lee-sin,thresh", JSON.stringify({ col, bans }));

    // 9. The open game's series: a card brings that game forward, the row stays on screen, focus stays on it.
    await page.goto(base + "/pro-drafts/", { waitUntil: "networkidle" });
    let found = false;
    for (let i = 0; i < 6 && !found; i++) {
      await page.locator("tbody.game-rows .cell-link").nth(i).click();
      await page.waitForTimeout(300);
      found = (await page.locator(".game-panel .series-depth .depth-card").count()) > 2;
    }
    if (found) {
      const top0 = await page.evaluate(() => document.querySelector(".series-depth").getBoundingClientRect().top);
      const target = await page.locator(".series-depth .depth-card:not([aria-current])").last();
      const label = await target.getAttribute("aria-label");
      await target.click();
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => [document.querySelector(".series-depth").getBoundingClientRect().top, document.activeElement?.getAttribute("aria-current"), document.querySelector(".depth-card[aria-current]")?.getAttribute("aria-label"), getComputedStyle(document.querySelector(".depth-card:not([aria-current])")).transform]);
      check(`motion 9 ${engine}: a series card opens that game forward, the row holds its place and keeps focus, the rest recede`,
        Math.abs(after[0] - top0) <= 2 || top0 < 0 ? after[1] === "true" && after[2]?.startsWith(label.replace(/ \(open\)$/, "")) && after[3] !== "none" : false, JSON.stringify({ top0, after, label }));
    } else check(`motion 9 ${engine}: a series card opens that game forward`, false, "no multi-game series among the first games");
    await ctx.close();
  }

  // ---------- Reduced motion ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await grantClipboard(ctx, origin, engine);
    const page = await ctx.newPage();
    await page.goto(base + room, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    await page.locator(".board .team-row.ally .draft-slot.role-SUPPORT input").fill("Karma");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(30);
    await page.locator(".copy-link").click();
    await page.waitForTimeout(60);
    const r = await page.evaluate(() => [document.getAnimations().some((a) => /^stage-(sweep|sheen|rule)$/.test(a.animationName ?? "")), [...document.querySelectorAll(".odo-strip")].some((s) => s.getAnimations().length),
      getComputedStyle(document.querySelector(".copy-link .cd-ring")).animationName, document.querySelector(".draft-count .sr-only")?.textContent]);
    const tb = await page.locator(".theme-toggle").first().boundingBox();
    await page.mouse.click(tb.x + 10, tb.y + 10);
    // The theme wipe is the view transition. The lock's key light (a slot ::before that fades in place, kept under reduced
    // motion because it carries the state) is not a wipe, so only view-transition pseudo-elements count here.
    const wipe = await page.evaluate(() => document.getAnimations().some((a) => /^::view-transition/.test(a.effect?.pseudoElement ?? "")));
    check(`motion reduced ${engine}: final states directly (no band, sheen or drawn rule, roll, check stroke or wipe), values unchanged`, r[0] === false && r[1] === false && r[2] === "none" && r[3] === "5" && !wipe, JSON.stringify({ r, wipe }));
    await ctx.close();
  }

  // ---------- Phone, touch ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(base + "/?top=aatrox&jungle=vi&mid=ahri&bot=ezreal&support=karma&vs=zed", { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    // Chromium drives real touches through CDP; other engines get touch pointer events dispatched on the tile.
    const cdp = engine === "chromium" ? await ctx.newCDPSession(page) : null;
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const swipe = async (sel, dx, dy, steps = 6) => {
      const t = await page.locator(sel).boundingBox();
      const x = t.x + t.width / 2, y = t.y + t.height / 2;
      if (cdp) {
        await touch("touchStart", x, y);
        for (let i = 1; i <= steps; i++) { await touch("touchMove", x + (dx * i) / steps, y + (dy * i) / steps); await page.waitForTimeout(16); }
        await touch("touchEnd");
      } else {
        await page.evaluate(async ([x, y, dx, dy, steps]) => {
          const el = document.elementFromPoint(x, y);
          const ev = (type, cx, cy) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: cx, clientY: cy, buttons: type === "pointerup" ? 0 : 1 }));
          ev("pointerdown", x, y);
          for (let i = 1; i <= steps; i++) { await new Promise((f) => setTimeout(f, 16)); ev("pointermove", x + (dx * i) / steps, y + (dy * i) / steps); }
          ev("pointerup", x + dx, y + dy);
        }, [x, y, dx, dy, steps]);
      }
      await page.waitForTimeout(300);
    };
    await swipe(".board .team-row.ally .draft-slot.role-MID", -90, 4);
    const open = await page.evaluate(() => { const t = document.querySelector(".slot-tray"); return t && [t.dataset.state, t.getAttribute("aria-label"), [...t.querySelectorAll("button")].map((b) => Math.round(b.getBoundingClientRect().height)), location.search.includes("mid=ahri")]; });
    await page.locator(".slot-tray .tray-remove").tap();
    await page.waitForTimeout(200);
    const removed = await page.evaluate(() => [location.search.includes("mid="), document.activeElement?.className, !!document.querySelector(".slot-tray"), !!document.querySelector('.toast[data-key="undo"]')]);
    check(`motion 7 ${engine} 390: a sideways swipe pulls in the pick's actions (44px), nothing is removed until Remove is tapped, then focus is on Undo`,
      open?.[0] === "open" && /Ahri/.test(open[1]) && open[2].every((h) => h >= 44) && open[3] && removed[0] === false && removed[1] === "slot-undo" && !removed[2] && removed[3], JSON.stringify({ open, removed }));
    await swipe(".board .team-row.ally .draft-slot.role-BOT", 4, -90);
    const vertical = await page.evaluate(() => !!document.querySelector(".slot-tray"));
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100);
    await swipe(".board .team-row.ally .draft-slot.role-BOT", -30, 0, 3);
    const short = await page.evaluate(() => !!document.querySelector(".slot-tray"));
    check(`motion 7 ${engine} 390: a vertical move scrolls and a short swipe snaps closed`, !vertical && !short, JSON.stringify({ vertical, short }));
    const tb = await page.evaluate(() => { const r = document.querySelector(".toast:last-child .toast-card")?.getBoundingClientRect(); return r && [r.left >= 0, r.right <= innerWidth, r.bottom <= innerHeight]; });
    check(`motion 6 ${engine} 390: the toast stack fits the phone above its bottom edge`, !!tb && tb.every(Boolean), JSON.stringify(tb));
    await ctx.close();
  }
}
