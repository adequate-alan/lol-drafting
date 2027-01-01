// Lane advice and the measured Counters on champion cards, rendered (alan, 2026-12-29). Run by scripts/smoke-pages.mjs, or on its own:
//   node scripts/smoke-lane-advice.mjs <base-url> [screenshot-dir]        (ART=0 where Data Dragon can't be reached)
// The ability tile, the videos' picks and the ranked-only counters open under themselves: route, board, focus, scroll and the control's place never
// change. Also: 44px targets on touch, no sideways scroll, fast repeated taps, a missing icon, reduced motion, Escape, Back.
const WIDTHS = [[320, 700], [390, 844], [430, 932], [1440, 900]];
const CARDS = [["nautilus", "support", "Dredge Line"], ["blitzcrank", "support", "Rocket Grab"], ["xayah", "bot", "Featherstorm"], ["hwei", "support", "Subject: Torment"], ["caitlyn", "bot", "Yordle Snap Trap"], ["jinx", "bot", "Get Excited!"],
  ["jhin", "bot", ""], ["ahri", "mid", "Charm"], ["cassiopeia", "mid", "Twin Fang"], ["hwei", "mid", "Subject: Torment"], ["ziggs", "mid", "Satchel Charge"],
  ["aatrox", "top", "The Darkin Blade"], ["ambessa", "top", "Cunning Sweep"], ["rumble", "top", "Flamespitter"], ["sion", "top", "Decimating Smash"], ["vayne", "top", "Condemn"],
  ["karma", "support", "Focused Resolve"], ["karma", "top", "Focused Resolve"], ["pantheon", "top", "Mortal Will"], ["poppy", "top", "Hammer Shock"], ["varus", "top", "Piercing Arrow"]];
const SHOTS = ["nautilus-support", "caitlyn-bot", "hwei-support", "jhin-bot", "blitzcrank-support", "ahri-mid", "aatrox-top", "ambessa-top", "rumble-top", "sion-top", "vayne-top", "pantheon-top", "karma-top", "poppy-top", "varus-top"];
const ability = ".la-ability", chip = ".oc-video .la-chip", counter = ".oc-data .la-chip", INTO = '[aria-label$="weak against, from the video"]';
const settled = (page) => page.waitForFunction(() => !document.getAnimations().some((a) => a.effect?.target?.closest?.(".la-watch, .dw-counters, .drawer")), null, { timeout: 3000 }).catch(() => {});

export async function laneAdviceChecks(browser, base, check, { shots, art = true } = {}) {
  const context = async (w, h, theme, extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000, deviceScaleFactor: shots ? 2 : 1, ...extra });
    if (!art) await ctx.route(/ddragon\.leagueoflegends\.com/, (r) => r.abort());
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    return ctx;
  };
  const openCard = async (page, id, role) => {
    await page.goto("about:blank");
    await page.goto(`${base}/pool/#champion=${id}&role=${role}`, { waitUntil: "load" });
    await page.locator(`.drawer[data-champ="${id}"] .dw-against ${ability}`).waitFor({ timeout: 10000 });
    await settled(page);
  };
  const state = (page, sel) => page.evaluate((s) => {
    const el = document.querySelector(s), body = document.querySelector(".drawer-body");
    return { url: location.href, len: history.length, champ: document.querySelector(".drawer")?.dataset.champ, top: Math.round(el.getBoundingClientRect().top), scroll: Math.round(body.scrollTop), board: localStorage.getItem("draft-room:board"), open: el.getAttribute("aria-expanded") };
  }, sel);

  // ---------- The video-informed read inside a ranked chip (alan, 2026-12-29: Karma support into Twitch) ----------
  const ranked = (page, who) => page.locator(".oc-data .la-chip", { has: page.locator(`[data-champ="${who}"]`) });
  await Promise.all(WIDTHS.flatMap(([w, h]) => ["light", "dark"].map(async (theme) => {
    const ctx = await context(w, h, theme), page = await ctx.newPage(), bad = [];
    const open = async (id, role, who) => {
      await page.goto("about:blank"); await page.goto(`${base}/pool/#champion=${id}&role=${role}`, { waitUntil: "load" });
      const c = ranked(page, who).first(); await c.waitFor({ timeout: 10000 }); await settled(page);
      const rate = await c.locator(".oc-rate").innerText();
      await (w < 1000 ? c.tap() : c.click()); await settled(page);
      const read = page.locator(".oc-data .fold.open .oc-informed");
      const links = await read.locator("a").evaluateAll((l) => l.map((a) => ({ to: a.href.replace(/.*v=/, ""), name: a.textContent, h: a.getBoundingClientRect().height })));
      if (!(await page.locator(".oc-data .fold.open").innerText()).includes(`wins ${rate}`)) bad.push([id, "rate changed"]);
      if (w < 1000 && links.some((l) => l.h < 44)) bad.push([id, "small links", links]);
      if (await page.evaluate(() => { const b = document.querySelector(".drawer-body"); return b.scrollWidth > b.clientWidth; })) bad.push([id, "sideways"]);
      if (shots && (w === 390 || w === 1440)) {
        await page.locator(".oc-data .fold.open img, .dw-counters img").evaluateAll((l) => Promise.all(l.map((i) => { i.loading = "eager"; return i.decode().catch(() => {}); })));
        await page.setViewportSize({ width: w, height: 2400 }); await page.waitForTimeout(250);
        await page.locator(".dw-counters").screenshot({ path: `${shots}/informed-${id}-into-${who}-${w}-${theme}.png` });
        await page.setViewportSize({ width: w, height: h });
      }
      return [await read.innerText(), links.map((l) => l.to).join(), links.map((l) => l.name).join()];
    };
    const [text, to, credit] = await open("karma", "support", "twitch");
    if (!/Video-informed matchup read[\s\S]*Why, from Karma's side:[\s\S]*level 1[\s\S]*How to play it:[\s\S]*Step back[\s\S]*Watch for:[\s\S]*unwarded lane brush[\s\S]*No video names this pair/.test(text) || to !== "ehU7WipcNSQ&t=437s,scd2KLM2KA4&t=1402s" || !/on Karma, 7:17.*on Twitch, 23:22/.test(credit) || !/bot lane guide/.test(text)) bad.push(["karma", text, to, credit]);
    const [back, backTo] = await open("karma", "support", "blitzcrank");
    if (!/Why, from Blitzcrank's side:[\s\S]*Advice others get against Karma:/.test(back) || backTo.split(",").length !== 2) bad.push(["weak side", back, backTo]);
    const first = async (id, role) => { await page.goto("about:blank"); await page.goto(`${base}/pool/#champion=${id}&role=${role}`); await page.locator(".oc-data .la-chip").first().waitFor({ timeout: 10000 }); return page.locator(".oc-data .la-chip [data-champ]").first().getAttribute("data-champ"); };
    const [none, noLinks] = await open("vi", "jungle", await first("vi", "jungle"));
    // A jungler (alan, 2027-01-01): the chip reads the pair by jungle type, says Vi's type comes from the kit, and links only the jungle guide.
    if (!/^Jungle type read[\s\S]*Vi is filed as tempo ganker from the stored kit, and is not named in the reviewed captions[\s\S]*never sees the win rate[\s\S]*on-screen chart was not verified/.test(none) || noLinks.split(",").some((l) => !l.startsWith("jgHpbaX9wYE&t="))) bad.push(["vi", none, noLinks]);
    check(`counters ${w} ${theme}: a ranked chip explains why and how to play from both chapters, turns round on the weak side, and says when no video covers it`, !bad.length, JSON.stringify(bad).slice(0, 900));
    { // The jungle type read (alan, 2027-01-01): leads a jungle card with no figure in it, opens in place, and sits under the board only when both junglers are known.
      const jb = [];
      await page.goto("about:blank"); await page.goto(`${base}/pool/#champion=nunu-willump&role=jungle`, { waitUntil: "load" });
      const jr = page.locator('.drawer[data-champ="nunu-willump"] .jr'); await jr.waitFor({ timeout: 10000 }); await settled(page);
      const type = jr.locator(".la-chip").first(); await type.scrollIntoViewIfNeeded(); await settled(page);
      const y = (await type.boundingBox()).y; await (w < 1000 ? type.tap() : type.click()); await settled(page);
      if (Math.abs((await type.boundingBox()).y - y) > 1) jb.push("the pressed chip moved");
      const said = await jr.innerText();
      if (!/Named in the video[\s\S]*Goal:[\s\S]*How to play it:[\s\S]*Risk:[\s\S]*Ranked data is kept apart[\s\S]*on-screen chart was not verified/.test(said) || /\d%|DPM/.test(said)) jb.push(["card", said.slice(0, 300)]);
      if (w < 1000 && (await jr.locator(".la-chip, .fold.open a").evaluateAll((l) => l.some((e) => e.getBoundingClientRect().height < 44)))) jb.push("small target");
      if (await page.evaluate(() => { const b = document.querySelector(".drawer-body"); return b.scrollWidth > b.clientWidth; })) jb.push("card sideways");
      await page.goto("about:blank"); await page.goto(`${base}/?jungle=lee-sin&vs=jungle:master-yi`, { waitUntil: "load" });
      const line = page.locator(".jungle-type-line"); await line.waitFor({ timeout: 10000 }).catch(() => jb.push("no line under the board"));
      if (!/By type: Tempo ganker into power farmer · Tends ahead/.test(await line.innerText().catch(() => ""))) jb.push("line text");
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) jb.push("board sideways");
      await page.goto("about:blank"); await page.goto(`${base}/?jungle=lee-sin`, { waitUntil: "load" }); await page.locator(".board").waitFor({ timeout: 10000 });
      if (await page.locator(".jungle-type-line").count()) jb.push("a line with one jungler");
      check(`jungle read ${w} ${theme}: the type read leads a jungle card with its source and no figure, opens in place, and shows under the board only with both junglers`, !jb.length, JSON.stringify(jb).slice(0, 700));
    }
    if (w === 1440 && theme === "light") { // the layer check has to catch a mixed-up card, not only pass a good one
      const { layerProblems } = await import("./smoke-drawer-layers.mjs");
      await openCard(page, "karma", "support");
      const clean = await layerProblems(page.locator(".drawer")).then((l) => l.filter((x) => !x.startsWith("order")));
      await page.evaluate(() => { const link = document.querySelector('.oc-informed a[href*="youtube.com"]'); document.querySelector(".layer.pro").append(link.cloneNode(true)); const r = document.querySelector(".oc-rate"); document.querySelector(".oc-informed").append(r.cloneNode(true)); });
      const mixed = await layerProblems(page.locator(".drawer"));
      check("card layers: a creator link in Pro evidence and a ranked figure inside the video read are both caught", !clean.length && mixed.some((m) => /^pro: has creator credit/.test(m)) && mixed.some((m) => /share a line/.test(m)), JSON.stringify([clean, mixed]));
    }
    await ctx.close();
  })));

  // ---------- Every card at every width, both themes ----------
  await Promise.all(WIDTHS.flatMap(([w, h]) => ["light", "dark"].map(async (theme) => {
    const ctx = await context(w, h, theme);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const bad = [];
    const keep = (id, role) => shots && (w === 390 || w === 1440) && SHOTS.includes(`${id}-${role}`);
    const shoot = async (p, name) => {
      await p.locator(".dw-against img, .dw-counters img").evaluateAll((l) => Promise.all(l.map((i) => { i.loading = "eager"; return i.decode().catch(() => {}); })));
      await p.setViewportSize({ width: w, height: 2400 }); await p.waitForTimeout(250);
      await p.locator(".dw-against").screenshot({ path: `${shots}/lane-${name}.png` });
      await p.locator(".dw-counters").screenshot({ path: `${shots}/counters-${name}.png` });
      await p.screenshot({ path: `${shots}/card-${name}.png` });
      await p.setViewportSize({ width: w, height: h });
    };
    for (const [id, role, spell] of CARDS) {
      await openCard(page, id, role);
      if (keep(id, role)) await shoot(page, `${id}-${role}-${w}-${theme}-closed`);
      const press = (sel) => (w < 1000 ? page.locator(sel).first().tap() : page.locator(sel).first().click());
      for (const sel of [ability, chip, `${INTO} .la-chip`, ".oc-more", ".oc-more + .fold .la-chip", counter]) {
        if (!(await page.locator(sel).count()) || (await page.locator(sel).first().getAttribute("aria-expanded")) === "true") continue; // the first pick can be the first weak one
        await page.locator(sel).first().scrollIntoViewIfNeeded();
        const a = await state(page, sel);
        await press(sel); await settled(page);
        const b = await state(page, sel);
        const shown = await page.evaluate((s) => { const p = document.getElementById(document.querySelector(s).getAttribute("aria-controls")); return p.offsetHeight > 30 && getComputedStyle(p).visibility === "visible"; }, sel);
        if (a.open !== "false" || b.open !== "true" || !shown || ["url", "len", "champ", "top", "scroll", "board"].some((k) => a[k] !== b[k])) bad.push([id, sel, a, b, shown]);
      }
      const fit = await page.evaluate(({ touch }) => {
        const boxes = [...document.querySelectorAll(".dw-against, .dw-counters")], body = document.querySelector(".drawer-body");
        const box = boxes[0];
        const out = boxes.flatMap((b) => [...b.querySelectorAll("*")]).filter((e) => e.offsetParent && !e.closest(".fold:not(.open)") && (e.getBoundingClientRect().right > box.getBoundingClientRect().right + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden" && !e.closest(".champ, .bicon")))).map((e) => e.className);
        // Layout height, not the painted box: a card that is still easing in is scaled a little.
        const small = touch ? boxes.flatMap((b) => [...b.querySelectorAll("button, summary, .la-source a, .dw-tip-credit a")]).filter((e) => !e.closest(".fold:not(.open)") && e.offsetHeight < 44).map((e) => `${e.textContent} (${e.offsetHeight}px)`) : [];
        return { side: document.documentElement.scrollWidth > innerWidth || body.scrollWidth > body.clientWidth, out, small };
      }, { touch: w < 1000 });
      if (fit.side || fit.out.length || fit.small.length) bad.push([id, fit]);
      const rates = await page.locator(".dw-counters .oc-rate").allTextContents(); // a closed "more" list has no inner text
      // A rare lane (Karma top) can have no rate to show; then the card has to say why.
      const bare = !rates.length && !/Too few ranked games|No ranked data|Not enough ranked games/.test(await page.locator(".dw-counters").innerText());
      if (bare || rates.some((t) => !/^\d\d\.\d%$/.test(t))) bad.push([id, "counters", rates]);
      const tile = await page.locator(ability).innerText();
      if (!tile.includes(spell)) bad.push([id, "name", tile]);
      if (art) {
        const img = await page.locator(`${ability} img`).evaluate((i) => i.decode().then(() => i.naturalWidth, () => 0)).catch(() => -1);
        if (img < 32) bad.push([id, "icon", img]);
        const faces = await page.locator(`${chip} img, ${counter} img`).evaluateAll((l) => Promise.all(l.map((i) => i.decode().then(() => i.naturalWidth, () => 0))));
        if (faces.some((n) => n < 32)) bad.push([id, "portraits", faces]);
      }
      // The videos lead: their group comes first and ranked-only rows follow, and no opponent is listed in both.
      const order = await page.evaluate(() => [...document.querySelectorAll(".dw-counters .oc-head")].map((e) => e.textContent));
      const twice = await page.evaluate(() => { const n = (s) => [...document.querySelectorAll(`${s} .la-chip [data-champ]`)].map((e) => e.dataset.champ); const v = n(".oc-video"); return n(".oc-data").filter((x) => v.includes(x)); });
      if (order.join() !== (order.length === 2 ? `${role === "top" ? "1King" : "TheRealRaven"}'s read,Ranked data only` : "Ranked data") || twice.length) bad.push([id, "groups", order, twice]);
      if (keep(id, role)) await shoot(page, `${id}-${role}-${w}-${theme}-open`);
    }
    check(`lane advice ${w} ${theme}: the ability, a video pick and a ranked counter open in place (route, board, scroll and the control stay put), nothing clipped, ${w < 1000 ? "44px targets, " : ""}${art ? "Riot's icons load" : "icons not checked"}`, !bad.length && !errors.length, JSON.stringify([bad.slice(0, 3), errors]).slice(0, 900));
    await ctx.close();
  })));

  // ---------- Keyboard, one reason at a time, fast taps, View, Escape and Back ----------
  await Promise.all([(async () => {
    const ctx = await context(1440, 900, "light");
    const page = await ctx.newPage();
    await openCard(page, "blitzcrank", "support");
    const focus = () => page.evaluate(() => [document.activeElement?.className, document.activeElement?.textContent]);
    await page.locator(ability).focus();
    const keys = [];
    for (const k of ["Enter", "Space"]) { await page.keyboard.press(k); keys.push(await page.locator(ability).getAttribute("aria-expanded"), (await focus())[0]); }
    // A closed panel's links are out of the tab order.
    await page.keyboard.press("Tab");
    const next = await focus();
    const skipped = await page.evaluate(() => !document.activeElement.closest(".fold"));
    const pick = page.locator(`${INTO} .la-chip`);
    await pick.first().focus(); await page.keyboard.press("Enter"); await settled(page);
    const byKey = [await pick.first().getAttribute("aria-expanded"), (await focus())[1]];
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).boxShadow);
    check("lane advice keyboard: Enter and Space toggle the ability, Enter opens a video pick, focus stays, closed detail is skipped, focus ring shows", keys.join() === "true,la-ability,false,la-ability" && skipped && byKey[0] === "true" && /Braum/.test(byKey[1]) && ring !== "none", JSON.stringify({ keys, next, byKey, ring }));
    await pick.nth(1).click(); await settled(page);
    const openChips = await page.locator(`.dw-counters .la-chip[aria-expanded="true"]`).allInnerTexts();
    const openFolds = await page.locator(".dw-counters .fold.open").count();
    for (let i = 0; i < 7; i++) await pick.nth(1).click({ delay: 0, force: true, noWaitAfter: true });
    await settled(page);
    const after = [await page.locator(`.dw-counters .la-chip[aria-expanded="true"]`).count(), await page.locator(".dw-counters .fold").evaluateAll((l) => l.map((f) => f.offsetHeight))];
    check("lane advice: one reason at a time, and fast repeated taps end in the last state", openChips.length === 1 && /Leona/.test(openChips[0]) && openFolds === 1 && after[0] === 0 && after[1].every((n) => n === 0), JSON.stringify({ openChips, openFolds, after }));
    await pick.first().click(); await settled(page);
    const both = await page.locator(".dw-counters .fold.open").innerText();
    await page.locator(".dw-counters .fold.open .btn", { hasText: "View Braum" }).click();
    await page.locator('.drawer[data-champ="braum"][data-role="SUPPORT"]').waitFor();
    await page.locator(".dw-trail").click();
    const backTo = await page.locator('.drawer[data-champ="blitzcrank"]').waitFor({ timeout: 3000 }).then(() => true, () => false);
    // Measured counters: one open per list, its panel states rate, games and patch, and View leaves a trail.
    const weak = page.locator('[aria-label$="weak against, ranked games only"] .la-chip'), last = weak.last(), who = (await last.locator(".oc-name").innerText()).trim();
    await weak.first().click(); await last.click(); await settled(page);
    const said = await page.locator(".oc-data .fold.open").allInnerTexts();
    await page.locator(".oc-data .fold.open .btn").click();
    const seen = await page.locator('.drawer:not([data-champ="blitzcrank"])[data-role="SUPPORT"]').waitFor({ timeout: 3000 }).then(() => true, () => false);
    await page.locator(".dw-trail").click(); await page.locator('.drawer[data-champ="blitzcrank"]').waitFor();
    check("counters: a video pick shows its reason and moment first, then the ranked games it is checked against", /^Braum into Blitzcrank\.[\s\S]*Keep in mind:[\s\S]*(Blitzcrank wins \d\d\.\d% into Braum over|No ranked record)[\s\S]*Watch at \d+:\d\d/.test(both), both.slice(0, 500));
    check("counters: one reason at a time with its win rate, games and patch, and View opens that champion with a trail back", seen && said.length === 1 && said[0].includes(who) && /\d\d\.\d%[\s\S]*ranked games[\s\S]*Patch\s+26\.\d+/.test(said[0]), JSON.stringify([seen, who, said]).slice(0, 600));
    await page.locator(ability).click(); await page.keyboard.press("Escape");
    const closed = await page.locator(".drawer").waitFor({ state: "detached", timeout: 3000 }).then(() => true, () => false);
    check("lane advice: only View Braum changes the champion, its trail returns, Escape closes the card", backTo && closed && /\/pool\/$/.test(page.url()), JSON.stringify([backTo, closed, page.url()]));
    await ctx.close();
  })(),

  // ---------- From the Draft Room: the board, the ranking and Back ----------
  (async () => {
    const ctx = await context(390, 844, "light");
    const page = await ctx.newPage();
    await page.goto(`${base}/?bot=jinx&jungle=vi`, { waitUntil: "load" });
    await page.locator(".role-tab").filter({ hasText: /sup/i, visible: true }).first().tap(); await page.waitForTimeout(500);
    const cand = page.locator(".fit-icon").filter({ visible: true });
    await cand.first().waitFor({ timeout: 10000 });
    const board = () => page.evaluate(() => [location.search, localStorage.getItem("draft-room:board"), [...document.querySelectorAll(".fit-icon")].map((b) => b.getAttribute("aria-label")).join()].join("|"));
    const before = await board();
    await cand.first().tap();
    const ok = await page.locator(ability).waitFor({ timeout: 5000 }).then(() => true, () => false);
    if (ok) { await settled(page); await page.locator(ability).tap(); for (const s of [chip, counter]) if (await page.locator(s).count()) await page.locator(s).first().tap(); }
    await page.goBack();
    const gone = await page.locator(".drawer").waitFor({ state: "detached", timeout: 3000 }).then(() => true, () => false);
    check("lane advice in the Draft Room: opening details leaves the board and candidate order alone, and Back closes the card", ok && gone && (await board()) === before, JSON.stringify([ok, gone]));
    await ctx.close();
  })(),

  // ---------- A missing icon, and reduced motion ----------
  (async () => {
    const ctx = await context(390, 844, "dark", { reducedMotion: "reduce" });
    await ctx.route(/ddragon\.leagueoflegends\.com/, (r) => r.abort());
    const page = await ctx.newPage();
    await openCard(page, "nautilus", "support");
    const fallback = await page.locator(`${ability} .bicon-fallback`).waitFor({ timeout: 3000 }).then(() => true, () => false);
    const size = await page.locator(`${ability} .bicon`).evaluate((e) => [e.offsetWidth, e.offsetHeight, e.textContent]);
    const tile = await page.locator(ability).innerText();
    await page.locator(ability).tap();
    const still = await page.evaluate(() => { const f = document.querySelector(".la-watch .fold"); return [f.offsetHeight > 30, getComputedStyle(f).transitionProperty]; });
    check("lane advice: a missing icon leaves the key and name in the same space, and reduced motion opens at full height", fallback && size.join() === "48,48,Q" && /Q\s+Dredge Line/.test(tile) && still[0] && still[1] === "opacity", JSON.stringify({ fallback, size, tile, still }));
    await ctx.close();
  })()]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const browser = await chromium.launch();
  let failed = 0;
  await laneAdviceChecks(browser, process.argv[2].replace(/\/$/, ""), (n, ok, d = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${n}${ok ? "" : `\n     ${d}`}`); }, { shots: process.argv[3], art: process.env.ART !== "0" });
  await browser.close();
  process.exit(failed ? 1 : 0);
}
