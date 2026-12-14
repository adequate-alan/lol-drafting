// Rendered checks for the bottom bar in the Home Screen app (lib/nav-mode.ts; alan, 2026-12-14). Emulated only
// (Chromium with the iPhone 15 profile; the Home Screen launch is emulated before any page script runs, either as
// matchMedia("(display-mode: standalone)") matching or as iOS's navigator.standalone, because this Chromium's
// DevTools media emulation does not cover display-mode): it proves the rules, not real iOS Safari.
//   node scripts/smoke-standalone-nav.mjs http://127.0.0.1:4173/lol-drafting [screenshot-dir]
// Browser tab keeps the menu; fresh install and an existing install's bare launch get the bar before first paint with
// nothing stored; stored data untouched; ?nav=menu / ?nav=bottom still win and are remembered; navigation between
// sections and More; rotation; the page's last controls clear the bar; desktop standalone unchanged; no install banner.
const { chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const URL0 = process.argv[2].replace(/\/$/, "");
const SHOTS = process.argv[3];
const browser = await chromium.launch();
const results = [];
const ok = (name, cond, extra = "") => { results.push(`${cond ? "PASS" : "FAIL"} ${name}${extra ? " — " + extra : ""}`); };
const iphone = devices["iPhone 15"];
const errs = [];
// html.nav-bottom as the parser reaches <body>, before React runs: proves the pre-paint script, not the Sidebar effect.
const EARLY = `document.addEventListener("readystatechange",()=>{if(document.readyState==="interactive"&&!("__early" in window))window.__early=document.documentElement.classList.contains("nav-bottom")},{once:false});`;
const DISPLAY_MODE = (m) => `{const mm=window.matchMedia.bind(window);window.matchMedia=(q)=>{const x=/\\(display-mode:\\s*([a-z-]+)\\)/.exec(q);if(!x)return mm(q);return ({matches:x[1]===${JSON.stringify(m)},media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){},onchange:null})}}`;
const IOS_STANDALONE = `Object.defineProperty(Navigator.prototype,"standalone",{get:()=>true,configurable:true});`;

async function open({ mode = "browser", viewport, ios = false, storage = null, desktop = false } = {}) {
  const c = await browser.newContext(desktop ? { viewport: viewport ?? { width: 1440, height: 900 } } : { ...iphone, ...(viewport ? { viewport } : {}) });
  await c.addInitScript(EARLY);
  if (mode !== "browser") await c.addInitScript(DISPLAY_MODE(mode));
  if (ios) await c.addInitScript(IOS_STANDALONE);
  if (storage) await c.addInitScript(`try{if(!sessionStorage.getItem("__seed")){${Object.entries(storage).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)},${JSON.stringify(v)});`).join("")}sessionStorage.setItem("__seed","1")}}catch(e){}`);
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(String(e)));
  return { c, p };
}
const settle = (p) => p.waitForTimeout(500);
const visible = (p, sel) => p.locator(sel).first().isVisible().catch(() => false);
const navKey = (p) => p.evaluate(() => localStorage.getItem("da_nav_proto"));
const storageSnapshot = (p) => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k !== "da_nav_proto").sort().map((k) => [k, localStorage.getItem(k)])));

// 1. Safari tab, nothing stored: the menu, as before.
{
  const { c, p } = await open();
  await p.goto(URL0 + "/"); await settle(p);
  ok("browser tab: display-mode is browser", await p.evaluate(() => matchMedia("(display-mode: browser)").matches));
  ok("browser tab: no bar before first paint", (await p.evaluate(() => window.__early)) === false);
  ok("browser tab: menu button shown", await visible(p, ".menu-btn"));
  ok("browser tab: no bottom bar", (await p.locator(".botnav").count()) === 0);
  SHOTS && await p.screenshot({ path: `${SHOTS}/browser-tab-menu.png` });
  await c.close();
}

// 2. Fresh install (display-mode standalone, empty storage), and the iOS navigator.standalone route.
for (const [label, opts] of [["fresh install (display-mode)", { mode: "standalone" }], ["fresh install (navigator.standalone)", { ios: true }]]) {
  const { c, p } = await open(opts);
  await p.goto(URL0 + "/"); await settle(p);
  ok(`${label}: bar class set before first paint`, (await p.evaluate(() => window.__early)) === true);
  ok(`${label}: bottom bar shown`, await visible(p, ".botnav"));
  ok(`${label}: menu button hidden`, !(await visible(p, ".menu-btn")));
  ok(`${label}: five items`, (await p.locator(".botnav-item").count()) === 5, String(await p.locator(".botnav-item").allInnerTexts()));
  ok(`${label}: Draft Room is current`, (await p.locator(".botnav-item.active").innerText()).includes("Draft Room"));
  ok(`${label}: nothing stored for the default`, (await navKey(p)) === null);
  ok(`${label}: no install banner`, (await p.locator(".install-banner").count()) === 0);
  const bar = await p.locator(".botnav").boundingBox(); const vp = p.viewportSize();
  const targets = await p.locator(".botnav-item").evaluateAll((items) => items.map((item) => {
    const r = item.getBoundingClientRect();
    return { height: r.height, clearance: window.innerHeight - r.bottom };
  }));
  ok(`${label}: tabs retain at least 44px of target height`, targets.length === 5 && targets.every((t) => t.height >= 44), JSON.stringify(targets));
  ok(`${label}: only iOS Home Screen has the extra gesture space`,
    opts.ios ? targets.every((t) => t.clearance >= 24) : targets.every((t) => t.clearance < 24), JSON.stringify(targets));
  ok(`${label}: bar sits on the bottom edge, full width`, Math.abs(bar.y + bar.height - vp.height) < 1 && bar.width === vp.width, JSON.stringify(bar));
  if (label.includes("display-mode")) {
    SHOTS && await p.screenshot({ path: `${SHOTS}/standalone-draft-room.png` });
    // Navigation between views: the four tabs, then More → Meta, then back to Draft Room.
    for (const [name, path] of [["Synergies", "/synergies"], ["Pool", "/pool"], ["Pro Drafts", "/pro-drafts"]]) {
      await p.locator(".botnav-item", { hasText: name }).click(); await p.waitForURL((u) => u.pathname.includes(path)); await settle(p);
      ok(`navigate: ${name} opens ${path}`, new URL(p.url()).pathname.startsWith(new URL(URL0).pathname + path));
      ok(`navigate: ${name} is current`, (await p.locator(".botnav-item.active").innerText()).includes(name));
      ok(`navigate: bar still on after ${name}`, await visible(p, ".botnav"));
    }
    SHOTS && await p.screenshot({ path: `${SHOTS}/standalone-pro-drafts.png` });
    await p.locator(".botnav-item", { hasText: "More" }).click(); await settle(p);
    ok("More: sheet opens", await p.locator("#sidebar.open").isVisible());
    SHOTS && await p.screenshot({ path: `${SHOTS}/standalone-more-sheet.png` });
    await p.locator("#sidebar .nav-item", { hasText: "Meta" }).click(); await p.waitForURL(/\/meta/); await settle(p);
    ok("More: Meta opens, sheet closes", !(await p.locator("#sidebar.open").count()));
    ok("More: lit while Meta is open", (await p.locator(".botnav-item.active").innerText()).includes("More"));
    await p.locator(".botnav-item", { hasText: "Draft Room" }).click(); await p.waitForURL((u) => /\/lol-drafting\/?$/.test(u.pathname)); await settle(p);
    ok("navigate: back to Draft Room", (await p.locator(".botnav-item.active").innerText()).includes("Draft Room"));
    ok("navigate: still nothing stored", (await navKey(p)) === null);
    // Rotation: landscape keeps the bar (852px is under the 960px phone breakpoint) and nothing scrolls sideways.
    await p.setViewportSize({ width: 852, height: 393 }); await settle(p);
    const lb = await p.locator(".botnav").boundingBox();
    ok("rotation: landscape keeps the bar on the bottom edge", (await visible(p, ".botnav")) && Math.abs(lb.y + lb.height - 393) < 1 && lb.width === 852, JSON.stringify(lb));
    ok("rotation: landscape has no sideways scroll", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    SHOTS && await p.screenshot({ path: `${SHOTS}/standalone-landscape.png` });
    await p.setViewportSize(iphone.viewport); await settle(p);
    ok("rotation: back to portrait", (await visible(p, ".botnav")) && !(await visible(p, ".menu-btn")));
  }
  await c.close();
}

// 3. Existing install, bare start_url launch: a draft, theme and other keys stored, no nav key.
{
  const seed = { theme: "dark", da_install_banner_dismissed: "dismissed", da_example_keep: "{\"x\":1}" };
  const { c, p } = await open({ mode: "standalone", storage: seed });
  await p.goto(URL0 + "/"); await settle(p);
  const before = await storageSnapshot(p);
  ok("existing install: bar before first paint", (await p.evaluate(() => window.__early)) === true);
  ok("existing install: bar shown, menu hidden", (await visible(p, ".botnav")) && !(await visible(p, ".menu-btn")));
  ok("existing install: dark theme kept", (await p.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  for (const [k, v] of Object.entries(seed)) ok(`existing install: ${k} untouched`, (await p.evaluate((k) => localStorage.getItem(k), k)) === v);
  await p.locator(".botnav-item", { hasText: "Pool" }).click(); await p.waitForURL(/\/pool/); await settle(p);
  const after = await storageSnapshot(p);
  ok("existing install: no stored value changed or removed", Object.entries(before).every(([k, v]) => after[k] === v), JSON.stringify({ before, after }));
  SHOTS && await p.screenshot({ path: `${SHOTS}/existing-install-pool-dark.png` });
  // Safe-area / clearance: at the bottom of each section the footer and its links end above the bar.
  for (const path of ["/", "/synergies/", "/pool/", "/pro-drafts/", "/meta/"]) {
    await p.goto(URL0 + path); await settle(p);
    // Scroll as far as the footer's end can go above the bar; then nothing the visitor can reach may sit under the bar.
    await p.evaluate(() => { const f = document.querySelector(".site-foot").getBoundingClientRect(); const bar = document.querySelector(".botnav").getBoundingClientRect(); scrollTo(0, scrollY + f.bottom - bar.top); });
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const bar = document.querySelector(".botnav").getBoundingClientRect();
      const foot = document.querySelector(".site-foot")?.getBoundingClientRect();
      // the part of a control actually shown: clipped by every scrolling or clipping box around it
      const shown = (e) => { let b = e.getBoundingClientRect(), top = b.top, bottom = b.bottom; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY)) { const ar = a.getBoundingClientRect(); top = Math.max(top, ar.top); bottom = Math.min(bottom, ar.bottom); } } return { top, bottom, b }; };
      const ctrls = [...document.querySelectorAll(".main-col a, .main-col button, .main-col input, .main-col select")].filter((e) => { const v = shown(e); return v.b.width && v.bottom - v.top > 1 && v.bottom > bar.top + 1 && v.top < innerHeight && (e.checkVisibility ? e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) : true); });
      const covered = ctrls.map((e) => (e.innerText || e.getAttribute("aria-label") || e.tagName).slice(0, 30));
      return { barTop: bar.top, footBottom: foot?.bottom ?? null, covered };
    });
    ok(`clearance ${path}: footer can scroll fully above the bar`, r.footBottom !== null && r.footBottom <= r.barTop + 1, JSON.stringify(r));
    ok(`clearance ${path}: at the end of the page no shown control is under the bar`, r.covered.length === 0, JSON.stringify(r.covered));
  }
  await c.close();
}

// 4. Explicit overrides still win in the Home Screen app and are remembered there.
{
  const { c, p } = await open({ mode: "standalone" });
  await p.goto(URL0 + "/?nav=menu"); await settle(p);
  ok("override: ?nav=menu shows the menu in the app", (await visible(p, ".menu-btn")) && (await p.locator(".botnav").count()) === 0);
  ok("override: ?nav=menu stored as 0", (await navKey(p)) === "0");
  await p.goto(URL0 + "/"); await settle(p);
  ok("override: later bare launch keeps the menu, before first paint too", (await p.evaluate(() => window.__early)) === false && (await visible(p, ".menu-btn")));
  await p.goto(URL0 + "/?nav=bottom"); await settle(p);
  ok("override: ?nav=bottom brings the bar back", (await visible(p, ".botnav")) && (await navKey(p)) === "1");
  await c.close();
}
// Browser tab: ?nav=bottom still opts in and is remembered; ?nav=menu switches off.
{
  const { c, p } = await open();
  await p.goto(URL0 + "/?nav=bottom"); await settle(p);
  await p.goto(URL0 + "/pool/"); await settle(p);
  ok("browser tab: ?nav=bottom remembered", (await p.evaluate(() => window.__early)) === true && (await visible(p, ".botnav")));
  await p.goto(URL0 + "/?nav=menu"); await settle(p); await p.goto(URL0 + "/"); await settle(p);
  ok("browser tab: ?nav=menu switches it off", (await visible(p, ".menu-btn")) && (await p.locator(".botnav").count()) === 0);
  await c.close();
}

// 5. Desktop installed window: the sidebar, no bar (the bar is phones only).
{
  const { c, p } = await open({ mode: "standalone", desktop: true });
  await p.goto(URL0 + "/"); await settle(p);
  ok("desktop app window: no bottom bar shown", !(await visible(p, ".botnav")));
  ok("desktop app window: sidebar shown", await p.locator("#sidebar").isVisible());
  await c.close();
}

ok("no page errors", errs.length === 0, errs.join(" | "));
await browser.close();
console.log(results.join("\n"));
const fails = results.filter((r) => r.startsWith("FAIL")).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
process.exit(fails ? 1 : 0);
