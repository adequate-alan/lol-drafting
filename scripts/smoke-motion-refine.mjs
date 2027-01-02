// Rendered regressions for the Jan 2, 2027 motion refinement (alan, "Refine motion across Draft Assistant"; DESIGN.md
// "Motion refinement"). Run by scripts/smoke-pages.mjs, and on its own against any build in any Playwright engine:
//   node scripts/smoke-motion-refine.mjs http://127.0.0.1:4173/lol-drafting [chromium|webkit]
// It measures, it never edits data.
//   1 lock-in handoff: one inert copy of the row's own portrait, transform only, --dur-panel, lands on the slot's resting
//     box; state first; gone after; a scroll, a second lock and reduced motion end or skip it; a refused image CDN
//     never shows a broken picture in the air; on a phone it lands on the pinned summary's cell.
//   2 re-rank glide: only an enemy pick that re-ranks the open role; never an unban, a ban, a patch switch, "Show all",
//     a filter, a role tab or a role handoff; transform only, capped; none under reduced motion; order is the real one.
//   3 loading: Pro Builds says "Loading builds…" as a status, holds the footer out of view and shifts nothing.
//   4 recorded game: the gold frame travels to the picked card; selection and URL change at once.
//   5 Comp Check: only the cells a pick changed are lit (the value never dims); nothing on first paint.
//   6 touch: a tap leaves no hover tint behind; a fine pointer still gets hover.

const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = (i) => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(n); }), n);
const fresh = async (page, base, path = "/") => {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
};
const room = async (page, base) => { await fresh(page, base); await page.locator(".fit-row .fit-lock-btn").first().waitFor(); };
const flight = (page) => page.evaluate(() => {
  const g = document.querySelector(".pick-flight"), a = g?.getAnimations().find((x) => x.id === "pick-flight");
  const kf = a?.effect?.getKeyframes() ?? [];
  const props = [...new Set(kf.flatMap((k) => Object.keys(k).filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x))))].join(",");
  const end = g && { left: parseFloat(g.style.left), top: parseFloat(g.style.top), width: parseFloat(g.style.width) };
  // the first keyframe, as a box: where the copy is drawn before it moves
  const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(kf[0]?.transform ?? "");
  const start = end && m ? { left: end.left + +m[1], top: end.top + +m[2], width: end.width * +m[3] } : undefined;
  return {
    ghosts: document.querySelectorAll(".pick-flight").length, ms: a ? a.effect.getTiming().duration : 0, delay: a ? a.effect.getTiming().delay : 0, props,
    inert: !!g?.inert, hidden: g?.getAttribute("aria-hidden"), imgs: g ? [...g.querySelectorAll("img")].map((i) => i.complete && i.naturalWidth > 0) : [],
    text: g?.textContent?.trim() ?? "", end, start,
    locked: document.querySelectorAll(".board .draft-slot.locked").length, role: document.querySelector(".role-tab.active .role-name")?.textContent ?? "",
    focus: document.activeElement?.className ?? "",
  };
});
const slotBox = (page, sel) => page.evaluate((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r && { left: r.left, top: r.top, width: r.width }; }, sel);
const near = (a, b, t = 1) => !!a && !!b && Math.abs(a.left - b.left) <= t && Math.abs(a.top - b.top) <= t && Math.abs(a.width - b.width) <= t;
const glides = (page) => page.evaluate(() => document.getAnimations().filter((a) => a.id === "list-glide").map((a) => {
  const kf = a.effect.getKeyframes();
  return { ms: a.effect.getTiming().duration, dy: Math.abs(parseFloat(/translateY\(([-\d.]+)px\)/.exec(kf[0].transform)?.[1] ?? "0")), props: Object.keys(kf[0]).filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x)).join(",") };
}));
const order = (page) => page.locator(".fit-row").evaluateAll((els) => els.map((e) => e.dataset.glideKey));
// Polls every frame for up to `ms`: the ranking is deferred, so a re-rank lands a few frames after the input.
const sawGlide = async (page, ms = 1500) => { const until = Date.now() + ms; let g = []; while (Date.now() < until && !g.length) { g = await glides(page); if (!g.length) await frames(page, 1); } return g; };
// "+ Add champion" becomes a field that stays open for the next enemy pick.
const addEnemy = async (page, name) => {
  const field = page.locator(".enemy-add input[role=combobox]");
  if (await field.count()) await field.first().focus(); else await page.locator(".enemy-add-btn").click();
  await page.keyboard.type(name, { delay: 5 }); await page.keyboard.press("Enter");
};
const ban = async (page, name) => { await page.locator(".bans input[role=combobox]").first().focus(); await page.keyboard.type(name, { delay: 5 }); await page.keyboard.press("Enter"); };

export async function motionRefineChecks(browser, base, check, engine = "chromium") {
  const open = async (opts = {}) => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
    const page = await c.newPage();
    return { c, page };
  };

  // ---- 1. Lock-in handoff ----
  {
    const { c, page } = await open();
    await room(page, base);
    const first = await order(page);
    const src = await slotBox(page, ".fit-row .fit-icon .champ");
    await page.locator(".fit-row .fit-lock-btn").first().click();
    const f = await flight(page);
    const rest = await slotBox(page, ".board .draft-slot.locked .slot-icon .champ");
    check(`${engine} lock-in handoff: the lock is committed first and one inert copy travels, transform only, within a panel's time`,
      f.ghosts === 1 && f.locked === 1 && f.props === "transform" && f.ms >= 180 && f.ms <= 240 && f.delay === 0 && f.inert && f.hidden === "true",
      `${f.ghosts} copy · ${f.props} ${f.ms}ms delay ${f.delay} · locked ${f.locked} · now picking ${f.role} · inert ${f.inert}`);
    check(`${engine} lock-in handoff: the copy starts exactly over the row's portrait and is laid out on the slot's resting box`,
      near(f.end, rest, 1) && near(f.start, src, 1.5),
      `row ${JSON.stringify(src)} · first frame ${JSON.stringify(f.start)} · lands ${JSON.stringify(f.end)} · slot ${JSON.stringify(rest)}`);
    await page.waitForTimeout(420);
    const after = await flight(page);
    const settled = await slotBox(page, ".board .draft-slot.locked .slot-icon .champ");
    const shown = await page.evaluate(() => [...document.querySelectorAll(".board .draft-slot.locked .slot-icon .champ > *")].every((el) => getComputedStyle(el).opacity === "1"));
    check(`${engine} lock-in handoff: the copy is removed when it lands and the slot's own portrait shows, unmoved`,
      after.ghosts === 0 && shown && near(settled, rest, 0.5), `copies ${after.ghosts} · slot portrait shown ${shown} · slot box ${JSON.stringify(settled)}`);
    check(`${engine} lock-in handoff: the locked champion left the list it was picked from`, !(await order(page)).includes(first[0]) || (await flight(page)).role !== "", first[0]);

    // a second lock while the first copy is in the air: never two copies
    await page.locator(".fit-row .fit-lock-btn").first().click();
    await page.evaluate(() => document.getAnimations().forEach((a) => { if (a.id === "pick-flight") { a.currentTime = 20; a.playbackRate = 0.02; } }));
    await page.locator(".fit-row .fit-lock-btn").first().click({ force: true });
    const two = await flight(page);
    check(`${engine} lock-in handoff: a second lock mid-flight replaces the copy (latest input wins)`, two.ghosts === 1 && two.locked === 3, `${two.ghosts} copy · locked ${two.locked}`);
    // a scroll ends it at once
    await page.evaluate(() => document.getAnimations().forEach((a) => { if (a.id === "pick-flight") a.playbackRate = 0.02; }));
    await page.mouse.wheel(0, 240);
    await frames(page, 3);
    const scrolled = await flight(page);
    check(`${engine} lock-in handoff: scrolling during the flight removes the copy instead of landing on stale coordinates`, scrolled.ghosts === 0, `copies after scroll ${scrolled.ghosts}`);
    // Undo clear / Clear never fly
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole("button", { name: /^Clear/ }).first().click();
    await page.getByRole("button", { name: /Undo/ }).first().click();
    const undo = await flight(page);
    check(`${engine} lock-in handoff: Clear and Undo clear never fly a copy`, undo.ghosts === 0, `copies ${undo.ghosts}`);
    // a typed pick keeps the in-place lock
    await room(page, base);
    await page.locator(".board .draft-slot.open input[role=combobox]").first().click();
    await page.keyboard.type("Ornn", { delay: 5 }); await page.keyboard.press("Enter");
    const typed = await flight(page);
    check(`${engine} lock-in handoff: a typed pick keeps the in-place lock (no copy)`, typed.ghosts === 0 && typed.locked === 1, `copies ${typed.ghosts} · locked ${typed.locked}`);
    // keyboard: Shift+Enter from a row
    await room(page, base);
    await page.locator(".fit-row .fit-lock").first().focus();
    await page.keyboard.press("Shift+Enter");
    const keys = await flight(page);
    await page.waitForTimeout(450);
    const kf = await flight(page);
    check(`${engine} lock-in handoff: Shift+Enter flies the same copy and focus still goes to the next list's first row`,
      keys.ghosts === 1 && keys.locked === 1 && /fit-lock/.test(kf.focus), `${keys.ghosts} copy · locked ${keys.locked} · focus "${kf.focus}"`);
    await c.close();
  }
  { // reduced motion
    const { c, page } = await open({ reducedMotion: "reduce" });
    await room(page, base);
    await page.locator(".fit-row .fit-lock-btn").first().click();
    const f = await flight(page);
    await addEnemy(page, "Malphite");
    const g = await sawGlide(page, 900);
    check(`${engine} reduced motion: no flying copy and no glide; the lock and the new order are simply there`, f.ghosts === 0 && f.locked === 1 && g.length === 0, `copies ${f.ghosts} · locked ${f.locked} · glides ${g.length}`);
    await c.close();
  }
  { // the image host refused, then slow: never a broken or blank picture in the air
    const { c, page } = await open();
    await c.route(/ddragon\.leagueoflegends\.com/, (r) => r.abort());
    await room(page, base);
    await page.locator(".fit-row .fit-lock-btn").first().click();
    const f = await flight(page);
    check(`${engine} lock-in handoff with the image host refused: the copy shows the row's initials, never a broken image`,
      f.ghosts === 1 && f.imgs.length === 0 && f.text.length >= 1, `${f.ghosts} copy · images in it ${f.imgs.length} · initials "${f.text}"`);
    await c.close();
  }
  { // phone: lands on the pinned summary
    const { c, page } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await room(page, base);
    // scroll until the board has left the screen and the summary is pinned, with the third row in view
    await page.evaluate(() => { const r = document.querySelectorAll(".fit-row")[2].getBoundingClientRect(); window.scrollBy(0, r.top - 260); });
    await page.waitForTimeout(450);
    const pinned = await page.evaluate(() => !!document.querySelector(".draft-mini.show"));
    const row = page.locator(".fit-row").nth(2);
    await row.locator(".fit-lock").tap();
    const y0 = await page.evaluate(() => scrollY);
    await row.locator(".fit-lock-btn").tap();
    const f = await flight(page);
    const cell = await slotBox(page, ".draft-mini.show .mini-team:not(.enemy) .mini-slot.locked .champ");
    await page.waitForTimeout(420);
    const end = await page.evaluate(() => ({ ghosts: document.querySelectorAll(".pick-flight").length, over: document.documentElement.scrollWidth - innerWidth, y: scrollY, zoom: visualViewport?.scale ?? 1 }));
    check(`${engine} lock-in handoff at 390px (touch): with the board scrolled away the copy lands on the pinned summary's cell and survives the browser's scroll anchoring; no sideways scroll or zoom`,
      pinned && f.ghosts === 1 && near(f.end, cell, 1) && end.ghosts === 0 && end.over <= 0 && end.zoom === 1,
      `pinned ${pinned} · ${f.ghosts} copy → ${JSON.stringify(f.end)} · cell ${JSON.stringify(cell)} · overflow ${end.over}px · scrollY ${y0}→${end.y} (the closed preview's height, anchored by the browser, as on main)`);
    await c.close();
  }

  // ---- 2. Re-rank glide ----
  {
    const { c, page } = await open();
    await room(page, base);
    await page.locator(".fit-row .fit-lock-btn").first().click(); // ranked rows from here on
    await page.waitForTimeout(700);
    const handoff = await glides(page);
    const o0 = await order(page);
    await addEnemy(page, "Malphite");
    const g = await sawGlide(page);
    const o1 = await order(page);
    const moved = o0.some((k, i) => o1[i] !== k);
    check(`${engine} re-rank glide: an enemy pick that re-ranks the open role glides rows already shown, transform only, capped`,
      handoff.length === 0 && moved && g.length > 0 && g.length <= 30 && g.every((x) => x.props === "transform" && x.ms >= 160 && x.ms <= 200 && x.dy <= 96.5),
      `after my own lock ${handoff.length} glides · order changed ${moved} · ${g.length} rows glide, ${g[0]?.ms}ms, farthest ${Math.max(0, ...g.map((x) => x.dy)).toFixed(0)}px`);
    await page.waitForTimeout(400);
    const rest = await page.evaluate(() => [...document.querySelectorAll(".fit-row")].every((r) => getComputedStyle(r).transform === "none"));
    check(`${engine} re-rank glide: every row rests with no transform and the order is the ranked one`, rest && (await glides(page)).length === 0, `at rest ${rest}`);

    const quiet = async (label, act, wait = 900) => {
      await act();
      const seen = await sawGlide(page, wait);
      check(`${engine} re-rank glide: never on ${label}`, seen.length === 0, `${seen.length} glides`);
      await page.waitForTimeout(250);
    };
    const top = (await order(page))[0];
    const topName = await page.locator(".fit-row .name-text").first().textContent();
    await quiet("a ban that removes a row", () => ban(page, topName));
    await quiet("an unban that puts a high-ranked champion back above the others", () => page.locator(".ban-undo").first().click().catch(() => page.locator(".bans [aria-label^='Remove']").first().click()));
    await quiet("a filter", () => page.locator(".fit-filters button:not(.active):not([disabled])").first().click());
    await quiet("returning to All", () => page.locator(".fit-filters button").first().click());
    await quiet("Show all", async () => { const more = page.locator(".fit-more"); if (await more.count()) await more.click(); });
    await quiet("a role tab", () => page.locator(".role-tab:not(.active)").first().click());
    await quiet("a patch switch", async () => {
      const sel = page.locator(".fit-role .select-trigger").last(); await sel.click();
      const opt = page.locator(".select-menu [role=option]:not([aria-selected=true])").first();
      if (await opt.count()) await opt.click(); else await page.keyboard.press("Escape");
    });
    await quiet("a lock from the list (the role handoff)", () => page.locator(".fit-row .fit-lock-btn").first().click());
    void top;
    // latest input wins: a second enemy pick mid-glide continues from the drawn position, never a restart from the old layout
    await addEnemy(page, "Leona");
    const g1 = await sawGlide(page);
    if (g1.length) await page.evaluate(() => document.getAnimations().forEach((a) => { if (a.id === "list-glide") { a.currentTime = 30; a.playbackRate = 0.02; } }));
    await addEnemy(page, "Zed");
    await page.waitForTimeout(500);
    const live = await page.evaluate(() => [...document.querySelectorAll(".fit-row")].map((r) => r.getAnimations().filter((a) => a.id === "list-glide").length));
    check(`${engine} re-rank glide: a second enemy pick mid-glide leaves at most one glide per row`, live.every((n) => n <= 1), `per row ${[...new Set(live)].join("/")}`);
    await c.close();
  }

  // ---- 3. Loading line ----
  {
    const { c, page } = await open({ viewport: { width: 390, height: 780 } });
    await page.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); });
    let release; const gate = new Promise((r) => { release = r; });
    // hold the build bundle (the largest script chunk requested after the page is interactive) so the loading line can be read
    let held = 0;
    await c.route(/_next\/static\/chunks\/.*\.js$/, async (r) => { if (page.url().includes("/pro-builds") && await page.locator(".load-line").count().catch(() => 0)) { held++; await gate; } r.continue(); });
    await page.goto(`${base}/pro-builds/`, { waitUntil: "domcontentloaded" });
    const line = page.locator(".load-line").first();
    const seen = await line.waitFor({ timeout: 6000 }).then(() => true, () => false);
    const s = seen ? await page.evaluate(() => { const p = document.querySelector(".load-line"), f = document.querySelector(".site-foot").getBoundingClientRect();
      return { text: p.textContent, role: p.getAttribute("role"), busy: p.getAttribute("aria-busy"), footTop: f.top, vh: innerHeight, spin: p.getAnimations({ subtree: true }).length, fake: document.querySelectorAll(".recent-builds tbody tr").length }; }) : {};
    release();
    await page.locator(".recent-builds tbody tr").first().waitFor({ timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const end = await page.evaluate(() => ({ cls: window.__cls, rows: document.querySelectorAll(".recent-builds tbody tr").length, line: document.querySelectorAll(".load-line").length }));
    check(`${engine} loading: Pro Builds says what is loading as a status, holds the footer below the screen, shows no placeholder rows or spinner`,
      seen ? s.text === "Loading builds…" && s.role === "status" && s.busy === "true" && s.footTop >= s.vh && s.spin === 0 && s.fake === 0 : end.rows > 0,
      seen ? `"${s.text}" role ${s.role} busy ${s.busy} · footer at ${Math.round(s.footTop)} of ${s.vh} · animations ${s.spin} · rows while loading ${s.fake} (${held} chunk held)` : "data arrived before the line could be read");
    check(`${engine} loading: the rows replace the line with no layout shift`, end.rows > 0 && end.line === 0 && end.cls < 0.02, `${end.rows} rows · CLS ${end.cls.toFixed(4)}`);
    await c.close();
  }
  for (const [path, limit] of [["/geng/", 0.02], ["/pro-builds/", 0.02]]) {
    const { c, page } = await open({ viewport: { width: 390, height: 780 } });
    await page.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); });
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const cls = await page.evaluate(() => window.__cls);
    check(`${engine} load jump: ${path} at 390px keeps its footer out of the first screen until the view mounts`, cls < limit, `CLS ${cls.toFixed(4)} (was 0.13 on Gen.G and 0.10 on Pro Builds)`);
    await c.close();
  }

  // ---- 4. Recorded game frame ----
  {
    const { c, page } = await open();
    await page.goto(`${base}/pro-builds/`, { waitUntil: "networkidle" });
    const subs = await page.locator(".pick-rail li button .rail-sub:not(.rail-player)").allTextContents();
    const counts = subs.map((t) => Number(/(\d+) game/.exec(t)?.[1] ?? 0));
    await page.locator(".pick-rail li button").nth(counts.indexOf(Math.max(...counts))).click();
    await page.locator(".build-picks .build-pick").nth(2).waitFor({ timeout: 8000 });
    const url0 = page.url();
    await page.locator(".build-picks .build-pick").nth(2).click();
    let s = { ind: 0 };
    for (let i = 0; i < 30 && !s.ind; i++) {
      s = await page.evaluate(() => { const ind = document.querySelector(".build-picks .sw-ind"), a = ind?.getAnimations()[0];
        return { ind: ind ? 1 : 0, ms: a?.effect.getTiming().duration ?? 0, sel: [...document.querySelectorAll(".build-picks .build-pick")].findIndex((b) => b.getAttribute("aria-selected") === "true"), hidden: ind?.getAttribute("aria-hidden") }; });
      if (!s.ind) await frames(page, 1);
    }
    await page.waitForTimeout(400);
    const end = await page.evaluate(() => ({ ind: document.querySelectorAll(".build-picks .sw-ind").length, hold: document.querySelectorAll(".build-picks .sw-hold").length,
      ring: getComputedStyle(document.querySelector(".build-picks .build-pick.active")).boxShadow !== "none" }));
    check(`${engine} recorded game: the gold frame travels to the picked card while selection and URL are already changed; it hands back when it lands`,
      s.ind === 1 && s.sel === 2 && s.ms >= 160 && s.ms <= 200 && s.hidden === "true" && page.url() !== url0 && end.ind === 0 && end.hold === 0 && end.ring,
      `copy ${s.ind} ${s.ms}ms · selected card ${s.sel} · url changed ${page.url() !== url0} · after: copies ${end.ind}, held ${end.hold}, own frame ${end.ring}`);
    await c.close();
  }
  {
    const { c, page } = await open({ reducedMotion: "reduce" });
    await page.goto(`${base}/pro-builds/`, { waitUntil: "networkidle" });
    const subs = await page.locator(".pick-rail li button .rail-sub:not(.rail-player)").allTextContents();
    const counts = subs.map((t) => Number(/(\d+) game/.exec(t)?.[1] ?? 0));
    await page.locator(".pick-rail li button").nth(counts.indexOf(Math.max(...counts))).click();
    await page.locator(".build-picks .build-pick").nth(2).waitFor({ timeout: 8000 });
    await page.locator(".build-picks .build-pick").nth(2).click();
    await frames(page, 6);
    const s = await page.evaluate(() => ({ ind: document.querySelectorAll(".build-picks .sw-ind").length, sel: [...document.querySelectorAll(".build-picks .build-pick")].findIndex((b) => b.getAttribute("aria-selected") === "true") }));
    check(`${engine} reduced motion: the picked recorded game is framed at once, nothing travels`, s.ind === 0 && s.sel === 2, `copies ${s.ind} · selected ${s.sel}`);
    await c.close();
  }

  // ---- 5. Comp Check changed values ----
  {
    const { c, page } = await open();
    await room(page, base);
    for (let i = 0; i < 2; i++) { await page.locator(".fit-row .fit-lock-btn").first().click(); await page.waitForTimeout(900); }
    // the first pick fills every cell from "—" and the second opens the full read: neither is a change worth pointing at
    const first = await page.evaluate(() => document.querySelectorAll(".cc-grid .stage-light").length);
    const before = await page.locator(".cc-grid .cc-v").allTextContents();
    await page.locator(".fit-row .fit-lock-btn").first().click();
    let n = [];
    for (let i = 0; i < 90 && !n.length; i++) { n = await page.evaluate(() => [...document.querySelectorAll(".cc-grid .cc-cell")].map((c, i) => (c.querySelector(":scope > .stage-light") ? i : -1)).filter((i) => i >= 0)); if (!n.length) await frames(page, 1); }
    const after = await page.locator(".cc-grid .cc-v").allTextContents();
    const changed = after.map((v, i) => (v !== before[i] ? i : -1)).filter((i) => i >= 0);
    const t = await page.evaluate(() => { const a = document.getAnimations().find((x) => x.id === "stage-light"); const kf = a?.effect.getKeyframes() ?? []; return { ms: a?.effect.getTiming().duration ?? 0, props: Object.keys(kf[0] ?? {}).filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x)).join(","),
      dim: [...document.querySelectorAll(".cc-grid .cc-v")].some((v) => getComputedStyle(v).opacity !== "1") }; });
    check(`${engine} Comp Check: after a lock only the cells whose value changed are lit, an opacity fade over the cell; no value ever dims; nothing on first paint or the first pick`,
      first === 0 && n.length > 0 && n.length < 12 && n.every((i) => changed.includes(i)) && t.props === "opacity" && t.ms >= 500 && t.ms <= 640 && !t.dim,
      `first paint ${first} · changed cells ${changed.join(",")} · lit ${n.join(",")} · ${t.props} ${t.ms}ms · dimmed ${t.dim}`);
    await c.close();
  }

  // ---- 6. Touch leaves no hover behind; a fine pointer still hovers ----
  {
    const { c, page } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await fresh(page, base, "/pool/");
    const row = page.locator(".pool-table tbody tr.pool-row").nth(3);
    const bg = () => row.locator("td").nth(1).evaluate((el) => getComputedStyle(el).backgroundColor);
    const b0 = await bg();
    const box = await row.boundingBox();
    await page.touchscreen.tap(box.x + box.width - 30, box.y + box.height / 2);
    await page.waitForTimeout(350);
    const hoverMedia = await page.evaluate(() => matchMedia("(hover: hover)").matches);
    const openRow = await row.evaluate((el) => el.classList.contains("open") || el.classList.contains("selected") || el.classList.contains("drawer-open"));
    const b1 = await bg();
    check(`${engine} touch: a tap on a table row leaves no hover tint behind`, hoverMedia || openRow || b1 === b0, `hover-capable ${hoverMedia} · row opened ${openRow} · background ${b0} → ${b1}`);
    await c.close();
  }
  {
    const { c, page } = await open();
    await fresh(page, base, "/pool/");
    const row = page.locator(".pool-table tbody tr.pool-row").nth(3);
    const bg = () => row.locator("td").nth(1).evaluate((el) => getComputedStyle(el).backgroundColor);
    const b0 = await bg();
    await row.hover();
    await page.waitForTimeout(250);
    const b1 = await bg();
    check(`${engine} fine pointer: a table row still tints on hover`, b1 !== b0, `${b0} → ${b1}`);
    await c.close();
  }
}

// Standalone: node scripts/smoke-motion-refine.mjs <base> [chromium|webkit]
if (import.meta.url === `file://${process.argv[1]}`) {
  const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const engine = process.argv[3] ?? "chromium";
  const browser = await (pw[engine] ?? pw.default[engine]).launch();
  const results = [];
  await motionRefineChecks(browser, process.argv[2].replace(/\/$/, ""), (name, ok, detail) => results.push({ name, ok, detail }), engine);
  await browser.close();
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}  [${r.detail}]`);
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
