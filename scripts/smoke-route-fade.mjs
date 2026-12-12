// Section switches as one app (alan, 2026-12-12; components/RouteFade.tsx, lib/route-fade.ts), run by
// scripts/smoke-pages.mjs on a page of its own at desktop and 390px. Records main.main's drawn opacity every frame and
// checks: a switch never shows a blank frame (never under .45) and never flashes (once the new section is drawn its
// opacity only rises); rapid switches land on the last one pressed and settle with nothing left running; Back and
// Forward crossfade the same way; filters and moves inside a section never dim; the draft survives; reduced motion
// keeps the opacity fade only; a new section opens at the top.
const ROUTES = { pool: "/pool", meta: "/meta", drafts: "/pro-drafts", comps: "/comps", pairings: "/insights", room: "/" };

export async function routeFadeChecks(page, base, check, engine, w) {
  const tag = `${engine} ${w}`;
  const phone = w < 500;
  await page.addInitScript(() => {
    window.__rf = { on: false, rec: [], anims: [] };
    // every fade RouteFade starts on the content column, as keyframes: a slow engine (CI WebKit) may draw only a frame or
    // two of a 160ms fade, so the arrival is read from the animation itself as well as from the sampled frames
    const o = Element.prototype.animate;
    Element.prototype.animate = function (k, opt) { if (window.__rf.on && this.matches?.("main.main")) window.__rf.anims.push({ from: +k[0]?.opacity, to: +k.at(-1)?.opacity, ms: opt?.duration ?? null, path: location.pathname }); return o.call(this, k, opt); };
    const loop = () => {
      if (window.__rf.on) {
        const m = document.querySelector("main.main");
        window.__rf.rec.push({ path: location.pathname, h1: m?.querySelector("h1")?.textContent?.trim() ?? "", op: m ? +getComputedStyle(m).opacity : -1, tf: m ? getComputedStyle(m).transform : "", y: Math.round(scrollY) });
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.goto(`${base}/?mid=ahri&jungle=vi`);
  await page.locator(".draft-count").waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
  const start = () => page.evaluate(() => { window.__rf.rec = []; window.__rf.anims = []; window.__rf.on = true; });
  const stop = () => page.evaluate(() => { window.__rf.on = false; return window.__rf.rec; });
  const anims = () => page.evaluate(() => window.__rf.anims);
  // the sidebar link for a section; on a phone the menu opens first (the bottom bar is an opt-in prototype)
  const press = async (to) => {
    if (phone && !(await page.locator("#sidebar a.nav-item").first().isVisible())) {
      await page.locator(".menu-btn").evaluate((b) => b.click());
      await page.locator("#sidebar a.nav-item").first().waitFor({ state: "visible", timeout: 3000 }).catch(() => {});
    }
    await page.evaluate((to) => {
      const a = [...document.querySelectorAll("#sidebar a.nav-item")].find((x) => { const p = new URL(x.href).pathname.replace(/\/$/, ""); return p.endsWith(to === "/" ? "/lol-drafting" : to) || (to === "/" && /\/lol-drafting$/.test(p)); });
      a?.click();
    }, to);
  };
  const settled = () => page.waitForFunction(() => { const m = document.querySelector("main.main"); return m && +getComputedStyle(m).opacity === 1 && m.getAnimations().length === 0; }, null, { timeout: 5000 }).then(() => true).catch(() => false);
  const read = (rec, fromH1) => {
    const i = rec.findIndex((x) => x.h1 && x.h1 !== fromH1);
    const after = i < 0 ? [] : rec.slice(i);
    let drop = 0; for (let k = 1; k < after.length; k++) drop = Math.max(drop, after[k - 1].op - after[k].op);
    return { frames: rec.length, min: Math.min(...rec.map((x) => x.op)), firstNew: after[0]?.op ?? null, drop: +drop.toFixed(3), moved: rec.some((x) => x.tf && x.tf !== "none") };
  };

  // 1. One switch at a time across the six sections.
  const one = [];
  let h1 = await page.evaluate(() => document.querySelector("main.main h1")?.textContent?.trim() ?? "");
  for (const key of ["pool", "pairings", "comps", "drafts", "meta", "room"]) {
    await start();
    await press(ROUTES[key]);
    await page.waitForFunction((h) => { const t = document.querySelector("main.main h1")?.textContent?.trim(); return t && t !== h; }, h1, { timeout: 15000 }).catch(() => {});
    const ok = await settled();
    const rec = await stop();
    const a = await anims();
    const r = read(rec, h1);
    h1 = rec.at(-1)?.h1 ?? h1;
    // the press dims (to .5) and the arrival rises from at most .75 to 1
    const dim = a.some((x) => x.to === 0.5), rise = a.some((x) => x.to === 1 && x.from >= 0.45 && x.from <= 0.751);
    one.push({ key, ok, ...r, dim, rise, top: rec.at(-1)?.y ?? null });
  }
  check(`route fade ${tag}: each section switch dims and rises, no blank frame, no flash, nothing moves, opens at the top`,
    one.every((r) => r.ok && r.min >= 0.45 && r.firstNew !== null && r.dim && r.rise && r.drop <= 0.02 && !r.moved && r.top === 0), JSON.stringify(one));

  // 2. Rapid switches: three presses ~60ms apart land on the last one, settle once, never blank.
  await start();
  for (const key of ["pool", "meta", "comps"]) { await press(ROUTES[key]); await page.waitForTimeout(60); }
  await page.waitForFunction(() => /\/comps\/?$/.test(location.pathname) && document.querySelector("main.main h1")?.textContent?.includes("Comp"), null, { timeout: 15000 }).catch(() => {});
  const rapidOk = await settled();
  const rapid = await stop();
  const rr = { path: await page.evaluate(() => location.pathname), ok: rapidOk, min: Math.min(...rapid.map((x) => x.op)), lingering: await page.evaluate(() => document.querySelector("main.main")?.getAnimations().length ?? -1) };
  check(`route fade ${tag}: rapid switches land on the last section pressed and settle with nothing queued`, /\/comps\/?$/.test(rr.path) && rr.ok && rr.min >= 0.45 && rr.lingering === 0, JSON.stringify(rr));

  // 3. Back and Forward crossfade the same way and keep the draft.
  const hist = [];
  for (const dir of ["back", "back", "forward"]) {
    const before = await page.evaluate(() => document.querySelector("main.main h1")?.textContent?.trim() ?? "");
    await start();
    await (dir === "back" ? page.goBack({ waitUntil: "commit" }) : page.goForward({ waitUntil: "commit" })).catch(() => {});
    await page.waitForFunction((h) => { const t = document.querySelector("main.main h1")?.textContent?.trim(); return t && t !== h; }, before, { timeout: 15000 }).catch(() => {});
    const ok = await settled();
    const rec = await stop();
    hist.push({ dir, ok, path: await page.evaluate(() => location.pathname), ...read(rec, before) });
  }
  const board = await page.evaluate(() => localStorage.getItem("draft-room:board") ?? "");
  check(`route fade ${tag}: Back and Forward crossfade without a blank frame or flash, and the draft is kept`,
    hist.every((r) => r.ok && r.min >= 0.45 && r.drop <= 0.02) && /"MID":"ahri"/.test(board) && /"JUNGLE":"vi"/.test(board), JSON.stringify({ hist, board }));

  // 4. Filters and moves inside a section never dim.
  await page.goto(`${base}/synergies/bot/`);
  await page.locator("main.main h1").waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);
  await start();
  const tabbed = await page.evaluate(() => { const a = [...document.querySelectorAll("main.main .tabs a[href*='/synergies/']")].find((x) => !x.classList.contains("active")); a?.click(); return a?.getAttribute("href") ?? null; });
  await page.waitForTimeout(500);
  const inSection = await stop();
  await page.goto(`${base}/pool/`);
  await page.locator("main.main h1").waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);
  await start();
  const filtered = await page.evaluate(() => { const b = [...document.querySelectorAll("main.main .seg > button, main.main .seg > a")].find((x) => !x.classList.contains("active")); b?.click(); return b?.textContent?.trim() ?? null; });
  await page.waitForTimeout(400);
  const filter = await stop();
  const minIn = Math.min(...inSection.map((x) => x.op)), minF = Math.min(...filter.map((x) => x.op));
  check(`route fade ${tag}: a tab inside a section and a filter never dim the page`, tabbed && filtered && minIn === 1 && minF === 1, JSON.stringify({ tabbed, filtered, minIn, minF }));

  // 5. Reduced motion: the opacity fade stays, nothing moves.
  await page.emulateMedia({ reducedMotion: "reduce" });
  h1 = await page.evaluate(() => document.querySelector("main.main h1")?.textContent?.trim() ?? "");
  await start();
  await press(ROUTES.meta);
  await page.waitForFunction((h) => { const t = document.querySelector("main.main h1")?.textContent?.trim(); return t && t !== h; }, h1, { timeout: 15000 }).catch(() => {});
  const rmOk = await settled();
  const rm = read(await stop(), h1);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  check(`route fade ${tag}: reduced motion keeps only the opacity crossfade`, rmOk && rm.min >= 0.45 && rm.drop <= 0.02 && !rm.moved, JSON.stringify(rm));
}
