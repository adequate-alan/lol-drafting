// Rendered regressions for the stage light concept (alan, Jan 2, 2027; DESIGN.md "Stage light"). Run by
// scripts/smoke-pages.mjs, and on its own against any build in any Playwright engine:
//   node scripts/smoke-stage-light.mjs http://127.0.0.1:4173/lol-drafting [chromium|webkit]
// It measures, it never edits data. The fixture is alan's: Aatrox / Vi / Ahri / Ezreal against Zed and Syndra, then
// enemy Nautilus, then Karma locks support and completes the team.
//   1 final read: the Comp Check headline is real words in every frame after the completing lock (no scramble, mask,
//     transparent or dimmed text), by the Lock button and by a typed pick; a rule draws under it once.
//   2 completion: one inert band crosses my five picks, transform only; names, status, focus and scroll are final
//     from the first frame; never on load, Undo or a second look; a role reopened mid-sweep ends it in the same commit.
//   3 lock-in: the locked portrait carries an inert depth layer; one sheen crosses it (transform), timed to the
//     portrait's landing when the pick travelled from the list; the picture itself is never covered by a loading state.
//   4 enemy pick: rows are lit only when the leader or the top three changed; the fixture's Nautilus changes neither
//     and lights nothing; a weak point the enemy can now exploit is lit in oxblood and announced.
//   5 reduced motion: no band, sheen, drawn rule, flight or glide; the lit washes still fade in place; same state.
//   7 latest input wins: a completion that is reopened and undone inside its window never replays; a removed enemy
//     pick ends its washes in that commit and announces only the removal; two findings on one pick are both announced.
//   6 phone: the same, with the band on the pinned summary when the board is scrolled away, and no sideways scroll.
const FIXTURE = "/?top=aatrox&jungle=vi&mid=ahri&bot=ezreal&vs=zed,syndra";
const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = (i) => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(n); }), n);
const fresh = async (page, base, path) => {
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.locator(".board .draft-slot").first().waitFor();
};
const addEnemy = async (page, name) => {
  const field = page.locator(".enemy-add input[role=combobox]");
  if (await field.count()) await field.first().focus(); else await page.locator(".enemy-add-btn").click();
  await page.keyboard.type(name, { delay: 5 }); await page.keyboard.press("Enter");
};
// Samples the headline every frame for `ms`, from inside the page, starting in the same task as the click.
const watchHeadline = (page, ms, click) => page.evaluate(({ ms, click }) => new Promise((done) => {
  const seen = new Set(), styles = new Set(); let n = 0;
  const read = () => {
    const el = document.querySelector(".cc-headline");
    if (el) { seen.add(el.textContent); const cs = getComputedStyle(el); styles.add(`${cs.color}|${cs.opacity}|${cs.filter}|${el.children.length}`); n++; }
  };
  const t0 = performance.now();
  const tick = () => { read(); if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done({ seen: [...seen], styles: [...styles], n }); };
  document.querySelector(click)?.click();
  requestAnimationFrame(tick);
}), { ms, click });
const lights = (page) => page.evaluate(() => [...document.querySelectorAll(".stage-light")].map((l) => ({ tone: l.dataset.tone, on: l.parentElement.dataset.glideKey ?? l.parentElement.dataset.finding ?? l.parentElement.className,
  hidden: l.getAttribute("aria-hidden"), pe: getComputedStyle(l).pointerEvents, props: [...new Set(l.getAnimations().flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k))))].filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x)).join(",") })));
const sawLights = async (page, ms = 1500) => { const until = Date.now() + ms; let l = []; while (Date.now() < until && !l.length) { l = await lights(page); if (!l.length) await frames(page, 1); } return l; };
const sweep = (page) => page.evaluate(() => {
  const s = [...document.querySelectorAll(".stage-sweep")].filter((e) => getComputedStyle(e).display !== "none" && e.getClientRects().length);
  const a = s[0] && document.getAnimations().find((x) => x.animationName === "stage-sweep" && x.effect.target === s[0]);
  const kf = a?.effect.getKeyframes() ?? [];
  return { n: s.length, hidden: s[0]?.getAttribute("aria-hidden"), pe: s[0] && getComputedStyle(s[0]).pointerEvents, ms: a?.effect.getTiming().duration ?? 0, delay: a?.effect.getTiming().delay ?? 0,
    props: [...new Set(kf.flatMap((k) => Object.keys(k)))].filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x)).join(","),
    complete: !!document.querySelector(".board .team-row.ally.complete"), names: [...document.querySelectorAll(".board .team-row.ally .slot-name")].map((e) => e.textContent).join(","),
    locked: document.querySelectorAll(".board .team-row.ally .draft-slot.locked").length, count: document.querySelector(".draft-count .sr-only")?.textContent, y: scrollY };
});

export async function stageLightChecks(browser, base, check, engine = "chromium") {
  const open = async (opts = {}) => { const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts }); return { c, page: await c.newPage() }; };

  // ---- 1 + 2 + 3. The completing lock, from the list ----
  {
    const { c, page } = await open();
    await fresh(page, base, FIXTURE);
    await page.locator('.fit-row[data-glide-key="karma"] .fit-lock-btn').waitFor();
    const y0 = await page.evaluate(() => scrollY);
    const h = await watchHeadline(page, 700, '.fit-row[data-glide-key="karma"] .fit-lock-btn');
    const words = h.seen.every((t) => /^[A-Z][a-z]+( [a-z]+)*( · [A-Z][a-z-]+( [a-z-]+)*)*$/.test(t));
    check(`stage ${engine}: the completing lock shows one real-word headline in every frame, never scrambled, masked or dimmed`,
      h.n >= 10 && h.seen.length === 1 && words && h.styles.length === 1 && /\|1\|none\|0$/.test(h.styles[0]), JSON.stringify(h));
    await fresh(page, base, FIXTURE);
    await page.locator('.fit-row[data-glide-key="karma"] .fit-lock-btn').click();
    const s = await sweep(page);
    const draw = await page.evaluate(() => ({ cls: document.querySelector(".cc-headline")?.className, rule: document.getAnimations().filter((a) => a.animationName === "stage-rule").length, focus: document.activeElement?.tagName }));
    check(`stage ${engine}: completion is one inert band over my five picks, transform only, with the state already final`,
      s.n === 1 && s.hidden === "true" && s.pe === "none" && s.props === "transform" && s.ms >= 500 && s.ms <= 640 && s.delay === 0 && s.complete && s.locked === 5 && s.count === "5" && /Karma$/.test(s.names) && s.y === y0,
      JSON.stringify(s));
    check(`stage ${engine}: the final read's rule and the row's rule draw once with it`, /final drawing/.test(draw.cls) && draw.rule === 2, JSON.stringify(draw));
    const sheen = await page.evaluate(() => {
      const slot = document.querySelector(".board .draft-slot.role-SUPPORT"), l = slot?.querySelector(".slot-light");
      const a = slot?.getAnimations({ subtree: true }).find((x) => x.animationName === "stage-sheen");
      return { layer: !!l, hidden: l?.getAttribute("aria-hidden"), pe: l && getComputedStyle(l).pointerEvents, ms: a?.effect.getTiming().duration ?? 0, at: a?.currentTime ?? null, flight: document.querySelectorAll(".pick-flight").length,
        props: a ? [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x)).join(",") : "" };
    });
    check(`stage ${engine}: the locked portrait's sheen is inert, transform and opacity only, and waits for the travelling portrait to land`,
      sheen.layer && sheen.hidden === "true" && sheen.pe === "none" && sheen.ms >= 380 && sheen.ms <= 460 && /transform/.test(sheen.props) && (sheen.flight === 0 || sheen.at < 0), JSON.stringify(sheen));
    await page.waitForTimeout(1100);
    const after = await sweep(page);
    const settled = await page.evaluate(() => ({ cls: document.querySelector(".cc-headline")?.className, running: document.getAnimations().filter((a) => /^stage-/.test(a.animationName ?? "") && a.playState === "running").length, ghosts: document.querySelectorAll(".pick-flight, .stage-light").length }));
    check(`stage ${engine}: everything ends by itself within a second and leaves only the settled state`, after.n === 0 && after.complete && settled.cls === "cc-headline final" && settled.running === 0 && settled.ghosts === 0, JSON.stringify({ after, settled }));
    // Never on load, and never when Undo puts a completed team back.
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(200);
    const loaded = await sweep(page);
    await page.locator(".board .team-row.ally .draft-slot.role-SUPPORT .slot-remove").click();
    const reopened = await sweep(page);
    await page.locator(".board .team-row.ally .draft-slot.role-SUPPORT .slot-undo").click();
    await frames(page, 2);
    const undone = await sweep(page);
    const cls = await page.evaluate(() => document.querySelector(".cc-headline")?.className);
    check(`stage ${engine}: a complete board that loads, and one that Undo restores, never replays the completion`,
      loaded.n === 0 && loaded.complete && !reopened.complete && undone.n === 0 && undone.complete && cls === "cc-headline final", JSON.stringify({ loaded: loaded.n, reopened: reopened.complete, undone: undone.n, cls }));
    await c.close();
  }

  // ---- 1 + 2. A typed pick completes the team the same way; reopening a role mid-sweep ends it at once ----
  {
    const { c, page } = await open();
    await fresh(page, base, FIXTURE);
    await page.locator(".board .team-row.ally .draft-slot.role-SUPPORT input").fill("Karma");
    await page.keyboard.press("Enter");
    const s = await sweep(page);
    const head = await page.evaluate(() => document.querySelector(".cc-headline")?.textContent);
    await page.evaluate(() => document.querySelector(".board .team-row.ally .draft-slot.role-MID .slot-remove").click());
    const cut = await sweep(page);
    await page.waitForTimeout(100);
    const state = await page.evaluate(() => ({ mid: !!document.querySelector(".board .team-row.ally .draft-slot.role-MID.open"), tab: document.querySelector(".role-tab.active .role-name")?.textContent, undo: !!document.querySelector(".slot-undo") }));
    check(`stage ${engine}: a typed pick completes the same way, and removing a pick mid-sweep ends the band in that commit`,
      s.n === 1 && s.complete && /^[A-Z]/.test(head ?? "") && cut.n === 0 && !cut.complete && state.mid && state.undo, JSON.stringify({ s: s.n, head, cut: cut.n, state }));
    // Rapid input: five locks in a row from an empty board never stack bands or copies, and end on the real state.
    await fresh(page, base, "/");
    await page.locator(".fit-row .fit-lock-btn").first().waitFor();
    let most = 0;
    for (let i = 0; i < 5; i++) {
      await page.locator(".fit-row .fit-lock-btn").first().click({ force: true });
      most = Math.max(most, await page.evaluate(() => document.querySelectorAll(".pick-flight").length + document.querySelectorAll(".stage-sweep").length));
      await page.locator(i < 4 ? ".fit-row .fit-lock-btn" : ".comp-check.lead").first().waitFor();
    }
    const end = await sweep(page);
    check(`stage ${engine}: five rapid locks never stack copies or bands and end on five locked picks`, most <= 2 && end.locked === 5 && end.complete && end.count === "5", JSON.stringify({ most, end }));
    await c.close();
  }

  // ---- 4. Enemy picks: light only where the output changed ----
  {
    const { c, page } = await open();
    await fresh(page, base, FIXTURE);
    await page.locator(".fit-row .fit-lock-btn").first().waitFor();
    const top0 = await page.locator(".fit-row").evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.glideKey));
    await addEnemy(page, "Nautilus");
    await page.waitForTimeout(700);
    const top1 = await page.locator(".fit-row").evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.glideKey));
    const quiet = await lights(page);
    check(`stage ${engine}: an enemy pick that leaves the leader and the top three as they were lights nothing`, top0.join() === top1.join() && quiet.length === 0, `${top0} → ${top1} · lit ${quiet.length}`);
    await addEnemy(page, "Caitlyn");
    const ex = await sawLights(page);
    const said = (await page.locator(".sr-only[role=status]").allTextContents()).join(" ");
    const tag = await page.evaluate(() => [...document.querySelectorAll(".cc-exposure.exploited")].map((e) => e.textContent).join(" "));
    check(`stage ${engine}: a weak point the enemy pick can now exploit is lit once in the enemy colour and announced, from the read's own tag`,
      ex.length >= 1 && ex.every((l) => l.tone === "enemy" && l.hidden === "true" && l.pe === "none" && l.props === "opacity") && /The enemy pick exposes a weak point: /.test(said) && /Against this enemy/.test(tag), JSON.stringify({ ex, said: said.slice(0, 160), tag: tag.slice(0, 80) }));
    await page.waitForTimeout(800);
    check(`stage ${engine}: the light is gone after its fade and the finding is unchanged`, (await lights(page)).length === 0 && /Against this enemy/.test(await page.evaluate(() => document.querySelector(".cc-exposure.exploited")?.textContent ?? "")), "");
    // A re-rank that changes the leader lights the new leader in gold.
    await fresh(page, base, "/?mid=yone&jungle=maokai&bot=ziggs&top=gnar");
    await page.locator(".fit-row .fit-lock-btn").first().waitFor();
    const b = await page.locator(".fit-row").evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.glideKey));
    await addEnemy(page, b[0].replace(/-/g, " "));
    const lit = await sawLights(page);
    const a = await page.locator(".fit-row").evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.glideKey));
    const note = (await page.locator(".sr-only[role=status]").allTextContents()).join(" ");
    const risen = a.filter((k) => !b.includes(k));
    check(`stage ${engine}: when the enemy takes the leading recommendation, the new leader and the row new to the top three are lit in gold and announced`,
      a[0] !== b[0] && lit.some((l) => l.on === a[0] && l.tone === "gold") && risen.every((k) => lit.some((l) => l.on === k)) && lit.every((l) => l.props === "opacity" && l.hidden === "true") && / is now first\./.test(note),
      JSON.stringify({ b, a, lit: lit.map((l) => l.on), note: note.slice(0, 140) }));
    // My own lock never lights the list (the role handoff already says it).
    await fresh(page, base, "/?mid=yone&jungle=maokai&bot=ziggs");
    await page.locator(".fit-row .fit-lock-btn").first().click();
    await page.waitForTimeout(400);
    check(`stage ${engine}: my own lock never lights the recommendation list`, (await page.evaluate(() => document.querySelectorAll(".fit-row .stage-light").length)) === 0, "");
    await c.close();
  }

  // ---- 5. Reduced motion ----
  {
    const { c, page } = await open({ reducedMotion: "reduce" });
    await fresh(page, base, FIXTURE);
    await page.locator('.fit-row[data-glide-key="karma"] .fit-lock-btn').click();
    const s = await sweep(page);
    const moving = await page.evaluate(() => ({ t: document.getAnimations().filter((a) => a.effect.getKeyframes().some((k) => "transform" in k) && a.playState === "running").map((a) => a.animationName ?? a.id), flight: document.querySelectorAll(".pick-flight").length,
      sheen: getComputedStyle(document.querySelector(".board .slot-light"), "::after").display, head: document.querySelector(".cc-headline")?.textContent }));
    check(`stage reduced ${engine}: no band, sheen, drawn rule or travelling portrait; the team is complete and the headline is there`,
      s.n === 0 && s.complete && s.locked === 5 && moving.t.length === 0 && moving.flight === 0 && moving.sheen === "none" && /^[A-Z]/.test(moving.head ?? ""), JSON.stringify({ s: s.n, moving }));
    await fresh(page, base, FIXTURE);
    await addEnemy(page, "Nautilus"); await page.waitForTimeout(300);
    await addEnemy(page, "Caitlyn");
    const ex = await sawLights(page);
    check(`stage reduced ${engine}: the exposed weak point is still lit, as a fade in place`, ex.length >= 1 && ex.every((l) => l.props === "opacity"), JSON.stringify(ex));
    await c.close();
  }

  // ---- 6. Phone ----
  {
    const { c, page } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await fresh(page, base, FIXTURE);
    const karma = page.locator('.fit-row[data-glide-key="karma"] .fit-lock-btn');
    await karma.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 320));
    await page.waitForTimeout(350);
    const pinned = await page.evaluate(() => document.querySelector(".draft-mini")?.classList.contains("show"));
    await karma.tap();
    const mini = await page.evaluate(() => { const s = document.querySelector(".draft-mini.show .mini-team .stage-sweep"); return { band: !!s, hidden: s?.getAttribute("aria-hidden"), over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      head: document.querySelector(".cc-headline")?.textContent, locked: document.querySelectorAll(".draft-mini .mini-team:not(.enemy) .mini-slot.locked").length }; });
    check(`stage phone ${engine}: with the board scrolled away the band crosses the pinned summary; no sideways scroll; real headline`,
      pinned && mini.band && mini.hidden === "true" && mini.over <= 0 && mini.locked === 5 && /^[A-Z]/.test(mini.head ?? ""), JSON.stringify({ pinned, mini }));
    await page.waitForTimeout(1100);
    check(`stage phone ${engine}: the band is gone afterwards`, (await page.evaluate(() => document.querySelectorAll(".stage-sweep").length)) === 0, "");
    await c.close();
  }
  // ---- 7. Latest input wins (alan's review of 1a99f85) ----
  // a. Karma locks, MID is removed and put back inside the completion window: nothing of the completion returns.
  for (const [label, opts] of [["", {}], [" reduced", { reducedMotion: "reduce" }], [" phone", { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }]]) {
    const { c, page } = await open(opts);
    await fresh(page, base, FIXTURE);
    await page.locator('.fit-row[data-glide-key="karma"] .fit-lock-btn').waitFor();
    const t0 = Date.now();
    await page.evaluate(() => document.querySelector('.fit-row[data-glide-key="karma"] .fit-lock-btn').click());
    await page.evaluate(() => document.querySelector(".board .team-row.ally .draft-slot.role-MID .slot-remove").click());
    await page.locator(".board .team-row.ally .draft-slot.role-MID .slot-undo").waitFor();
    await page.evaluate(() => document.querySelector(".board .team-row.ally .draft-slot.role-MID .slot-undo").click());
    const read = () => page.evaluate(() => ({ cls: document.querySelector(".cc-headline")?.className, head: document.querySelector(".cc-headline")?.textContent,
      rule: document.getAnimations().filter((a) => a.animationName === "stage-rule").length, band: document.querySelectorAll(".stage-sweep").length,
      drawing: document.querySelectorAll(".completing, .drawing").length, locked: document.querySelectorAll(".board .team-row.ally .draft-slot.locked").length }));
    await page.locator(".board .team-row.ally.complete").waitFor();
    const at0 = await read(), took = Date.now() - t0;
    await page.waitForTimeout(150);
    const at150 = await read();
    const still = (r) => r.cls === "cc-headline final" && r.rule === 0 && r.band === 0 && r.drawing === 0 && r.locked === 5 && /^[A-Z]/.test(r.head ?? "");
    check(`stage${label} ${engine}: lock, remove and Undo inside the completion window never bring the band or the drawn rule back`,
      took < 600 && still(at0) && still(at150), JSON.stringify({ took, at0, at150 }));
    await c.close();
  }
  // b. An enemy pick lights the list; removing it at once ends those washes and says nothing about an enemy pick.
  {
    const { c, page } = await open();
    const notes = async () => (await page.locator(".sr-only[role=status]").allTextContents()).filter(Boolean);
    const top = () => page.locator(".fit-row").evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.glideKey));
    await fresh(page, base, "/?mid=yone&jungle=maokai&bot=ziggs&top=gnar");
    await page.locator(".fit-row .fit-lock-btn").first().waitFor();
    const b = await top();
    await addEnemy(page, b[0].replace(/-/g, " "));
    const lit = await sawLights(page);
    const said = await notes();
    await page.locator(".board .team-row.enemy .draft-slot.locked .slot-body").focus();
    await page.keyboard.press("Delete");
    const gone = await lights(page), after = await notes();
    await page.waitForTimeout(120);
    const later = await lights(page), later2 = await notes(), back = await top();
    const quiet = (n) => !n.some((t) => /enemy pick/.test(t));
    check(`stage ${engine}: removing the enemy pick ends its washes in that commit and announces only the removal`,
      lit.length >= 1 && said.some((t) => / is now first\./.test(t)) && gone.length === 0 && later.length === 0 && back.join() === b.join() && quiet(after) && quiet(later2) && after.some((t) => / removed\. Undo is available\./.test(t)),
      JSON.stringify({ b, lit: lit.map((l) => l.on), said, gone: gone.length, later: later.length, back, after, later2 }));
    // Undo puts the enemy champion back: the list re-ranks without light or "enemy pick" words (nothing was picked).
    await page.locator(".board .team-row.enemy .slot-undo").click();
    await page.waitForTimeout(150);
    const undone = await lights(page), un = await notes(), t2 = await top();
    check(`stage ${engine}: Undo of an enemy removal re-ranks without light or an enemy pick announcement`, t2[0] !== b[0] && undone.length === 0 && quiet(un), JSON.stringify({ t2, undone: undone.length, un }));
    // c. One pick that both re-ranks and exposes a weak point announces both, each in its own status line.
    await fresh(page, base, `${FIXTURE},nautilus`);
    await page.locator(".fit-row .fit-lock-btn").first().waitFor();
    await addEnemy(page, "Ziggs");
    const both = await sawLights(page);
    await page.waitForTimeout(200);
    const two = await notes();
    check(`stage ${engine}: a pick that re-ranks the role and exposes a weak point announces both`,
      two.some((t) => /recommendations changed after the enemy pick/.test(t)) && two.some((t) => /The enemy pick exposes a weak point/.test(t)) && both.length >= 1, JSON.stringify({ two, both: both.map((l) => `${l.tone}:${l.on}`) }));
    // A further pick while those washes are still up: what stays lit is only what this pick changed, and nothing stale.
    await addEnemy(page, "Caitlyn");
    await page.waitForTimeout(120);
    const l3 = await lights(page), t3 = await top(), n3 = await notes();
    const findings = await page.evaluate(() => [...document.querySelectorAll("[data-finding]")].map((e) => e.dataset.finding));
    check(`stage ${engine}: a further enemy pick leaves no wash from the earlier one on a row outside the top three or on a second status line`,
      l3.filter((l) => l.tone === "gold").every((l) => t3.includes(l.on)) && l3.filter((l) => l.tone === "enemy").every((l) => findings.includes(l.on) || /cc-summary/.test(l.on)) && n3.filter((t) => /recommendations changed/.test(t)).length <= 1 && n3.filter((t) => /exposes/.test(t)).length <= 1,
      JSON.stringify({ t3, l3: l3.map((l) => `${l.tone}:${l.on}`), n3 }));
    await c.close();
  }
}

// Standalone: node scripts/smoke-stage-light.mjs <base> [chromium|webkit]
if (import.meta.url === `file://${process.argv[1]}`) {
  const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const engine = process.argv[3] ?? "chromium";
  const browser = await (pw[engine] ?? pw.default[engine]).launch();
  const results = [];
  await stageLightChecks(browser, process.argv[2].replace(/\/$/, ""), (name, ok, detail) => results.push({ name, ok, detail }), engine);
  await browser.close();
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}  [${r.detail}]`);
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
