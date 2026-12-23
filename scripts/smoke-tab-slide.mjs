// Rendered checks for the sliding selection on every true tab strip (components/SlideSelection.tsx; alan's motion
// brief, Dec 11, 2026: "test moving indicators beyond lock-in on true tabs"). Run by scripts/smoke-pages.mjs, and on its
// own against any build in any Playwright engine:
//   node scripts/smoke-tab-slide.mjs http://127.0.0.1:4173/lol-drafting [chromium|webkit]
// For each page, each visible strip (.tabs, .seg, .drawer-tabs, .role-tabs) with one selected option: choosing another
// option selects it at once and the copy lands on it; choosing the first again mid-slide starts the copy from where it is
// drawn (no jump back to either end); arrow keys on a tablist slide the same way; reduced motion moves no copy. It
// measures and never changes data.

const STRIP = ".tabs, .seg, .drawer-tabs, .role-tabs";
const ITEM = ":scope > a, :scope > button, :scope > .drawer-tab, :scope > .role-tab";
const PAGES = ["/", "/?top=rumble&jungle=jarvan-iv", "/synergies/top/", "/comps/", "/pool/", "/pro-drafts/", "/pro-builds/", "/insights/", "/geng/", "/meta/", "/patch-notes/"];

// In-page helpers, passed as source so they run in any engine.
const HELPERS = `
  window.__strips = () => [...document.querySelectorAll(${JSON.stringify(STRIP)})].filter((s) => s.getBoundingClientRect().width > 0
    && s.querySelectorAll(${JSON.stringify(ITEM)}).length > 1 && s.querySelectorAll(":scope > .active").length === 1);
  window.__items = (s) => [...s.querySelectorAll(${JSON.stringify(ITEM)})].filter((x) => !x.disabled && x.getAttribute("aria-disabled") !== "true" && x.getBoundingClientRect().width > 0);
  window.__frames = (n) => new Promise((r) => { const f = (i) => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(n); });
  // Waits until the strip labelled like s shows this option (by place) as selected (a long list renders over many frames), then
  // the copy must be there within 3 frames of it. Returns the copy, or null if it never came.
  window.__arrive = async (s, opt) => { const at = [...s.children].indexOf(opt); const l = s.getAttribute("aria-label") ?? ""; const until = performance.now() + 2000;
    const on = () => ((l && document.querySelector('[aria-label="' + CSS.escape(l) + '"]')) || s).children[at]?.classList.contains("active");
    while (!on() && performance.now() < until) await window.__frames(1);
    for (let k = 0; k < 3; k++) { const c = document.querySelector(".sw-ind"); if (c) return c; await window.__frames(1); }
    return document.querySelector(".sw-ind"); };
  window.__box = (it) => { const r = it.getBoundingClientRect(); const pill = it.parentElement.matches(".seg");
    const h = pill ? r.height : (parseFloat(getComputedStyle(it).borderBottomWidth) || 2); return { x: r.left, y: pill ? r.top : r.bottom - h, w: r.width }; };
`;

async function stripCount(page) {
  await page.evaluate(HELPERS);
  return page.evaluate(() => window.__strips().length);
}

/** One strip: pick another option, land; pick the first again mid-slide; continuity measured from the copy's keyframe. */
async function oneStrip(page, i, reduced) {
  return page.evaluate(async ({ i, reduced }) => {
    const s = window.__strips()[i];
    if (!s) return null;
    const label = s.getAttribute("aria-label") || s.className;
    const items = window.__items(s);
    const first = items.findIndex((x) => x.classList.contains("active"));
    if (first < 0 || items.length < 2) return { label, skip: "no selectable second option" };
    const target = items[first === items.length - 1 ? 0 : items.length - 1];
    // Links that leave the page (a sidebar-like strip of routes) are checked on their own page; stay in place here.
    const href = target.getAttribute("href");
    const leaves = target.tagName === "A" && href && !href.startsWith("#") && !href.startsWith("?") && new URL(href, location.href).pathname !== location.pathname;
    target.click();
    let copy = !reduced && !leaves && (await window.__arrive(s, target)) ? true : null, landed = null;
    for (let k = 0; k < 30; k++) {
      await window.__frames(1);
      const ind = document.querySelector(".sw-ind");
      if (ind) copy = true;
      const strip = document.querySelector(`[aria-label="${CSS.escape(s.getAttribute("aria-label") ?? "")}"]`) ?? s;
      const now = strip.querySelector(":scope > .active");
      if (now && !now.isSameNode(items[first]) && !ind && copy) { landed = now; break; }
      if (now && now.textContent === target.textContent && reduced && k > 3) { landed = now; break; }
    }
    const strip = document.querySelector(`[aria-label="${CSS.escape(s.getAttribute("aria-label") ?? "")}"]`) ?? s;
    const on = [...strip.querySelectorAll(":scope > .active")].map((x) => x.textContent.trim());
    const out = { label, leaves, copy: !!copy, selected: on.join("|"), want: target.textContent.trim(), single: on.length === 1 };
    if (reduced || leaves) return out;
    // Mid-slide reversal: start a slide back to the first option, hold it, then go to the target again.
    const items2 = window.__items(strip);
    items2[first]?.click();
    const ind = await window.__arrive(strip, items2[first]);
    if (!ind) return { ...out, reversal: "no copy for the second slide" };
    const a = ind.getAnimations()[0];
    a.currentTime = 30; a.playbackRate = 0;
    await window.__frames(1);
    const drawn = ind.getBoundingClientRect().left;
    window.__items(strip)[items2.indexOf(items2.find((x) => x.textContent === target.textContent))]?.click();
    let start = null;
    for (const until = performance.now() + 2000; performance.now() < until && start === null;) {
      await window.__frames(1);
      const j = document.querySelector(".sw-ind");
      const b = j?.getAnimations()[0];
      if (j && b && b !== a) {
        const sr = strip.getBoundingClientRect();
        const ox = sr.left + strip.clientLeft - strip.scrollLeft;
        start = new DOMMatrixReadOnly(b.effect.getKeyframes()[0].transform).m41 + ox;
      }
    }
    await new Promise((r) => setTimeout(r, 450));
    const end = [...strip.querySelectorAll(":scope > .active")].map((x) => x.textContent.trim());
    return { ...out, drawn: Math.round(drawn), start: start === null ? null : Math.round(start), jump: start === null ? null : Math.abs(start - drawn), endSelected: end.join("|"), leftover: !!document.querySelector(".sw-ind") };
  }, { i, reduced });
}

export async function tabSlideChecks(page, base, check, engine = "chromium", width = 1440) {
  await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
  const tag = `${engine} ${width}px`;
  const rows = [];
  for (const p of PAGES) {
    await page.goto(`${base}${p}`, { waitUntil: "networkidle" });
    const n = await stripCount(page);
    for (let i = 0; i < n; i++) {
      await page.goto(`${base}${p}`, { waitUntil: "networkidle" });
      await page.evaluate(HELPERS);
      const r = await oneStrip(page, i, false);
      if (r && !r.skip) rows.push({ page: p, ...r });
    }
  }
  const moved = rows.filter((r) => !r.leaves);
  const bad = moved.filter((r) => !r.copy || !r.single || r.selected !== r.want || r.jump === null || r.jump > 2 || r.endSelected !== r.want || r.leftover);
  check(`${tag} tab slide: every in-page strip selects at once, the copy lands, a mid-slide change continues from the drawn spot`,
    moved.length >= 15 && !bad.length,
    `${moved.length} strips; ${bad.length ? `bad: ${JSON.stringify(bad.slice(0, 3))}` : `largest jump ${Math.max(...moved.map((r) => r.jump ?? 0)).toFixed(1)}px`}`);

  // Arrow keys on the Draft Room's role tabs and a drawer's tabs move the selection and slide.
  await page.goto(`${base}/?top=rumble`, { waitUntil: "networkidle" });
  await page.locator(".role-tabs .role-tab.active").focus();
  await page.keyboard.press("ArrowRight");
  const key = await page.evaluate(async () => { let c = false; for (let k = 0; k < 20; k++) { await new Promise((r) => requestAnimationFrame(r)); if (document.querySelector(".sw-ind")) c = true; } return { c, focus: document.activeElement?.getAttribute("role") }; });
  check(`${tag} tab slide: arrow keys on a tablist slide the copy and keep focus on the tabs`, key.c && key.focus === "tab", JSON.stringify(key));

  // A second tap made before the first tab has rendered counts: the last one tapped is the one that shows.
  const ends = [];
  for (const gap of [0, 40, 120]) {
    await page.goto(`${base}/pro-drafts/`, { waitUntil: "networkidle" });
    ends.push(await page.evaluate(async (gap) => {
      const tabs = () => [...document.querySelector('[aria-label="Pro Drafts view"]').querySelectorAll(":scope > button")];
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const out = [];
      for (const last of [0, 1]) { // tap away and back, then away, back and away
        for (const k of last ? [1, 0, 1] : [1, 0]) { tabs()[k].click(); await wait(gap); }
        // read it once the tab has stayed the same for 1.5s (an older tab can land first), at most 8s
        const on = () => tabs().findIndex((t) => t.classList.contains("active"));
        for (let t0 = performance.now(), since = t0, was = on(); performance.now() - since < 1500 && performance.now() - t0 < 8000;) {
          await wait(30);
          if (on() !== was) { was = on(); since = performance.now(); }
        }
        out.push(tabs()[last].classList.contains("active") && !document.querySelector(".sw-ind, .sw-run, .sw-hold"));
      }
      return out;
    }, gap));
  }
  check(`${tag} tab slide: tapping Pro Drafts tabs faster than they render ends on the last one tapped`, ends.flat().every(Boolean), JSON.stringify(ends));

  // Reduced motion: the selection still changes at once and no copy travels.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/pool/`, { waitUntil: "networkidle" });
  await page.evaluate(HELPERS);
  const rm = await oneStrip(page, 0, true);
  check(`${tag} tab slide: reduced motion selects at once and moves no copy`, !!rm && !rm.copy && rm.single && rm.selected === rm.want, JSON.stringify(rm));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 900 });
}

// Standalone: node scripts/smoke-tab-slide.mjs <base> [chromium|webkit]
if (import.meta.url === `file://${process.argv[1]}`) {
  const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const engine = process.argv[3] ?? "chromium";
  const browser = await (pw[engine] ?? pw.default[engine]).launch();
  const page = await browser.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  const results = [];
  const base = process.argv[2].replace(/\/$/, "");
  for (const w of [1440, 390]) await tabSlideChecks(page, base, (name, ok, detail) => results.push({ name, ok, detail }), engine, w);
  await browser.close();
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}  [${r.detail}]`);
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
