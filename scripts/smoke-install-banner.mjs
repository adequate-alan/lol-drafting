// Rendered checks for the Add to Home Screen banner and install identity (components/InstallBanner.tsx; alan,
// 2026-12-14). Emulated devices only (Chromium with iPhone and Pixel profiles): it proves the rules, not real Safari.
//   node scripts/smoke-install-banner.mjs http://127.0.0.1:4173/lol-drafting [screenshot-dir]
// First view quiet, banner after a second section or use plus 40 s, iOS copy only in iOS Safari, native Install only
// from a real beforeinstallprompt, dismissal kept across reloads, standalone suppression, bottom-bar and menu layering,
// field focus, 375/320 px overflow, manifest and icon URLs under the base path, no service worker.
const { chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const URL0 = process.argv[2].replace(/\/$/, "");
const ORIGIN = new URL(URL0).origin;
const base = new URL(URL0).pathname.replace(/\/$/, "");
const SHOTS = process.argv[3];
const browser = await chromium.launch();
const results = [];
const ok = (name, cond, extra = "") => { results.push(`${cond ? "PASS" : "FAIL"} ${name}${extra ? " — " + extra : ""}`); };
const iphone = devices["iPhone 15"];
async function ctx(opts = {}, init = "") {
  const c = await browser.newContext({ ...iphone, ...opts });
  if (init) await c.addInitScript(init);
  return c;
}
const theme = (t) => `try{if(!sessionStorage.getItem("__t")){localStorage.setItem("theme","${t}");sessionStorage.setItem("__t","1")}}catch(e){}`;
const banner = (p) => p.locator(".install-banner");
const errs = [];
const settle = (p) => p.waitForTimeout(600);

// 1. iPhone Safari, both themes: first view quiet, second section shows the banner; screenshots.
for (const t of ["light", "dark"]) {
  const c = await ctx({}, theme(t)); const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(URL0 + "/"); await settle(p);
  ok(`${t}: no banner on the first page view`, (await banner(p).count()) === 0);
  await p.goto(URL0 + "/pool/"); await settle(p);
  ok(`${t}: banner after a second section`, await banner(p).isVisible());
  ok(`${t}: iOS copy`, (await banner(p).innerText()).includes("Tap Share") && (await banner(p).innerText()).includes("then Add to Home Screen."), JSON.stringify(await banner(p).innerText()));
  const bb = await banner(p).boundingBox(); const vw = p.viewportSize();
  ok(`${t}: banner within the viewport`, bb.x >= 0 && bb.x + bb.width <= vw.width && bb.y + bb.height <= vw.height, JSON.stringify(bb));
  const close = await p.locator(".install-close").boundingBox();
  ok(`${t}: dismiss target ≥44px`, close.width >= 44 && close.height >= 44);
  ok(`${t}: no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  SHOTS && await p.screenshot({ path: `${SHOTS}/pool-${t}-banner.png` });
  await p.goto(URL0 + "/"); await settle(p);
  SHOTS && await p.screenshot({ path: `${SHOTS}/draft-room-${t}-banner.png` });
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(300);
  // the last row of the page ends above the banner
  const lastBottom = await p.evaluate(() => { const f = document.querySelector(".site-foot"); return f.getBoundingClientRect().bottom; });
  const bTop = (await banner(p).boundingBox()).y;
  ok(`${t}: page can scroll its footer above the banner`, lastBottom <= bTop + 1, `foot ${lastBottom} banner ${bTop}`);
  SHOTS && await p.screenshot({ path: `${SHOTS}/draft-room-${t}-banner-bottom.png` });
  await p.evaluate(() => scrollTo(0, 0));
  await p.locator(".install-close").click(); await p.waitForTimeout(500);
  ok(`${t}: dismiss hides it`, (await banner(p).count()) === 0);
  SHOTS && await p.screenshot({ path: `${SHOTS}/draft-room-${t}-dismissed.png` });
  ok(`${t}: dismissal stored under the app's key`, (await p.evaluate(() => localStorage.getItem("da_install_banner_dismissed"))) === "dismissed");
  await p.reload(); await settle(p); await p.goto(URL0 + "/meta/"); await settle(p);
  ok(`${t}: dismissal holds across reloads and sections`, (await banner(p).count()) === 0);
  await c.close();
}

// 2. Client-side navigation (no reload) also counts as a second section.
{ const c = await ctx(); const p = await c.newPage();
  await p.goto(URL0 + "/"); await settle(p);
  await p.locator('.site-foot a[href$="/about/"]').first().click(); await p.waitForURL(/about/); await settle(p);
  ok("client navigation to a second section shows it", await banner(p).isVisible()); await c.close(); }

// 3. Use plus 40 seconds on one page.
{ const c = await ctx(); const p = await c.newPage(); await p.clock.install();
  await p.goto(URL0 + "/"); await settle(p);
  await p.mouse.click(5, 300); await p.clock.fastForward(20_000);
  ok("not before 40 s", (await banner(p).count()) === 0);
  await p.clock.fastForward(21_000); await p.waitForTimeout(300);
  ok("after a tap and 40 s on one page", await banner(p).isVisible()); await c.close(); }

// 4. Standalone suppression (iOS navigator.standalone, and display-mode standalone).
for (const [name, init] of [["navigator.standalone", "Object.defineProperty(navigator,'standalone',{value:true})"],
  ["display-mode standalone", "const mm=window.matchMedia.bind(window);window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:true,media:q,addEventListener(){},removeEventListener(){}}:mm(q)"]]) {
  const c = await ctx({}, init); const p = await c.newPage();
  await p.goto(URL0 + "/"); await settle(p); await p.goto(URL0 + "/pool/"); await settle(p);
  ok(`standalone (${name}) never shows it`, (await banner(p).count()) === 0); await c.close(); }

// 5. Unsupported surfaces: Chrome on iPhone, Instagram in-app, desktop Chromium, Android without an install prompt.
for (const [name, opts] of [["Chrome on iPhone", { userAgent: iphone.userAgent.replace(/Version\/[\d.]+/, "CriOS/131.0.0.0") }],
  ["Instagram in-app", { userAgent: iphone.userAgent.replace(/Version\/[\d.]+ /, "") + " Instagram 360.0" }],
  ["Android without a prompt", devices["Pixel 7"]]]) {
  const c = await ctx(opts); const p = await c.newPage();
  await p.goto(URL0 + "/"); await settle(p); await p.goto(URL0 + "/pool/"); await settle(p);
  ok(`${name}: nothing shown`, (await banner(p).count()) === 0); await c.close(); }
{ const c = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage();
  await p.goto(URL0 + "/"); await settle(p); await p.goto(URL0 + "/pool/"); await settle(p);
  await p.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => {}; e.userChoice = Promise.resolve({ outcome: "dismissed" }); window.dispatchEvent(e); window.__bip = e; });
  await p.waitForTimeout(300);
  ok("desktop: nothing shown, browser's own prompt left alone", (await banner(p).count()) === 0 && !(await p.evaluate(() => window.__bip.defaultPrevented))); await c.close(); }

// 6. Android Chromium with a native prompt: Install button, prompt called.
for (const t of ["light", "dark"]) {
  const c = await ctx(devices["Pixel 7"], theme(t)); const p = await c.newPage();
  await p.goto(URL0 + "/"); await settle(p); await p.goto(URL0 + "/pool/"); await settle(p);
  await p.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: "accepted" }); window.dispatchEvent(e); });
  await p.waitForTimeout(400);
  ok(`android ${t}: Install banner from the native prompt`, (await banner(p).isVisible()) && (await banner(p).innerText()).includes("Install") && !(await banner(p).innerText()).includes("Tap Share"));
  SHOTS && await p.screenshot({ path: `${SHOTS}/android-${t}-install.png` });
  await p.locator(".install-banner .btn").click(); await p.waitForTimeout(200);
  ok(`android ${t}: Install calls the browser prompt`, await p.evaluate(() => window.__prompted === true));
  await p.evaluate(() => window.dispatchEvent(new Event("appinstalled"))); await p.waitForTimeout(300);
  ok(`android ${t}: installed hides it for good`, (await banner(p).count()) === 0 && (await p.evaluate(() => localStorage.getItem("da_install_banner_dismissed"))) === "installed");
  await c.close(); }

// 7. Bottom navigation prototype: banner sits above the bar; default menu unchanged; focus hides it.
for (const t of ["light", "dark"]) {
  const c = await ctx({}, theme(t)); const p = await c.newPage();
  await p.goto(URL0 + "/?nav=bottom"); await settle(p); await p.goto(URL0 + "/pool/"); await settle(p);
  const nav = await p.locator(".botnav").boundingBox(); const b = await banner(p).boundingBox();
  ok(`${t}: banner above the bottom bar`, b.y + b.height <= nav.y, `banner bottom ${b.y + b.height}, bar top ${nav.y}`);
  SHOTS && await p.screenshot({ path: `${SHOTS}/pool-${t}-bottomnav-banner.png` });
  await p.locator(".botnav-item").last().click(); await p.waitForTimeout(400);
  const scrimCovers = await p.evaluate(() => { const b = document.querySelector(".install-banner").getBoundingClientRect(); const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !el.closest(".install-banner"); });
  ok(`${t}: More sheet / scrim sits over the banner`, scrimCovers);
  await c.close(); }
{ const c = await ctx(); const p = await c.newPage();
  await p.goto(URL0 + "/?nav=menu"); await settle(p); await p.goto(URL0 + "/pool/"); await settle(p);
  await p.locator(".menu-btn").click(); await p.waitForTimeout(400);
  const covered = await p.evaluate(() => { const b = document.querySelector(".install-banner").getBoundingClientRect(); const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !el.closest(".install-banner"); });
  ok("default menu: open menu and scrim sit over the banner", covered);
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await p.goto(URL0 + "/"); await settle(p);
  const field = p.locator(".draft-slot input").first();
  await field.focus(); await p.waitForTimeout(100);
  ok("Draft Room: banner steps aside while a champion field has focus", !(await banner(p).isVisible()));
  SHOTS && await p.screenshot({ path: `${SHOTS}/draft-room-light-field-focus.png` });
  await field.blur(); await p.waitForTimeout(100);
  ok("…and returns after", await banner(p).isVisible());
  // saved draft untouched: lock a champion, banner dismissal doesn't affect board
  const board0 = await p.evaluate(() => localStorage.getItem("draft-room:board"));
  await p.locator(".install-close").click(); await p.waitForTimeout(400);
  ok("dismissal leaves the saved board alone", (await p.evaluate(() => localStorage.getItem("draft-room:board"))) === board0);
  await c.close(); }

// 8. Narrow phones: no overflow at 375 and 320.
for (const w of [375, 320]) {
  const c = await ctx({ viewport: { width: w, height: 640 } }); const p = await c.newPage();
  await p.goto(URL0 + "/"); await settle(p); await p.goto(URL0 + "/pool/"); await settle(p);
  const b = await banner(p).boundingBox();
  ok(`${w}px: banner fits, no sideways scroll`, b.x >= 0 && b.x + b.width <= w && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), JSON.stringify(b));
  if (w === 320 && SHOTS) await p.screenshot({ path: `${SHOTS}/pool-light-320.png` });
  await c.close(); }

// 9. Manifest, icons and scope.
{ const c = await ctx(); const p = await c.newPage(); await p.goto(URL0 + "/");
  const href = await p.locator('link[rel="manifest"]').getAttribute("href");
  const apple = await p.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  ok("manifest link under base path", href === base + "/manifest.webmanifest", href);
  const mres = await p.request.get(ORIGIN + href); const m = await mres.json();
  ok("manifest 200", mres.ok());
  ok("id/start_url/scope under /lol-drafting/", m.id === "/lol-drafting/" && m.start_url === "/lol-drafting/" && m.scope === "/lol-drafting/");
  for (const i of m.icons) { const r = await p.request.get(ORIGIN + i.src); ok(`icon ${i.src} ${i.purpose} 200 png`, r.ok() && r.headers()["content-type"] === "image/png"); }
  const ar = await p.request.get(ORIGIN + apple); ok(`apple-touch-icon ${apple} 200`, ar.ok());
  const sr = await p.request.get(ORIGIN + m.start_url); ok("start_url loads the Draft Room", sr.ok() && (await sr.text()).includes("Draft Room"));
  ok("no service worker registered", await p.evaluate(async () => (await navigator.serviceWorker?.getRegistrations?.() ?? []).length === 0));
  await c.close(); }

ok("no page errors", errs.length === 0, errs.join(" | "));
console.log(results.join("\n"));
console.log(`\n${results.filter((r) => r.startsWith("PASS")).length}/${results.length} passed`);
await browser.close();
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
