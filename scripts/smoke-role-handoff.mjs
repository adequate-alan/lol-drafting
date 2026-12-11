// Rendered regressions for the Draft Room's role handoff (lib/role-handoff.ts; alan, 2026-12-11). Run by
// scripts/smoke-pages.mjs, and on its own against any build in any Playwright engine:
//   node scripts/smoke-role-handoff.mjs http://127.0.0.1:4173/lol-drafting [chromium|webkit]
// It measures, it never edits data. Lock In from the list must move the lock, the role and focus at once and only
// decorate the incoming panel; a second lock or a tab mid-handoff continues from the frame on screen; the last pick,
// Undo and reduced motion never animate; nothing scrolls, zooms or overflows on a phone.

const ID = "role-handoff";
const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = (i) => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(n); }), n);
const empty = async (page, base) => {
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.locator(".fit-row .fit-lock-btn").first().waitFor();
};
const state = (page) => page.evaluate((ID) => {
  const p = document.querySelector(".fit-role"), cs = p && getComputedStyle(p);
  const a = p?.getAnimations().find((x) => x.id === ID);
  const kf = a?.effect?.getKeyframes() ?? [];
  return {
    role: document.querySelector(".role-tab.active .role-name")?.textContent ?? "",
    locked: document.querySelectorAll(".board .draft-slot.locked").length,
    op: cs ? +cs.opacity : 1, tf: cs?.transform ?? "none",
    running: !!a, ms: a ? a.effect.getTiming().duration : 0,
    props: [...new Set(kf.flatMap((k) => Object.keys(k).filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x))))].sort().join(","),
    first: kf[0] ? +kf[0].opacity : null,
    y: scrollY, zoom: visualViewport?.scale ?? 1, over: document.documentElement.scrollWidth - innerWidth,
    focus: document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.className ?? "",
  };
}, ID);
// The panel's drawn opacity at the instant of the next click, before the page handles it.
const opacityOnClick = (page) => page.evaluate(() => document.addEventListener("click", () => {
  const p = document.querySelector(".fit-role"); window.__opAtClick = p ? +getComputedStyle(p).opacity : null;
}, { capture: true, once: true }));
// Holds a running handoff near its start (25ms in, then 50x slower) so a second input lands mid-flight in any engine;
// the decelerating curve covers most of the distance in its first frames.
const slow = (page) => page.evaluate((ID) => document.getAnimations().forEach((a) => { if (a.id === ID) { a.currentTime = 25; a.playbackRate = 0.02; } }), ID);
// force: Playwright otherwise waits for a moving panel to come to rest, which is the opposite of the test.
const preview = (page, force = false) => page.locator(".fit-row .fit-lock").first().click({ force });
const lockBtn = (page) => page.locator(".fit-row .fit-lock-btn").first();

export async function roleHandoffChecks(page, base, check, engine = "chromium") {
  await page.setViewportSize({ width: 1440, height: 900 });
  // 1. One lock: the state changes at once, the incoming panel arrives with transform and opacity only.
  await empty(page, base);
  const s0 = await state(page);
  await preview(page);
  await lockBtn(page).click();
  const s1 = await state(page);
  await page.waitForTimeout(450);
  const s2 = await state(page);
  check(`${engine} role handoff: Lock In moves lock, role and focus at once; only the incoming panel animates`,
    s1.locked === s0.locked + 1 && s1.role && s1.role !== s0.role && s1.running && s1.props === "opacity,transform" && s1.ms >= 160 && s1.ms <= 220
      && !s2.running && s2.op === 1 && s2.tf === "none" && s2.y === s0.y && s2.zoom === 1 && /recommendations/.test(s2.focus),
    `${s0.role} → ${s1.role} · ${s1.props} ${s1.ms}ms · settled op ${s2.op} ${s2.tf} · focus "${s2.focus}" · scrollY ${s0.y}→${s2.y}`);

  // 2. A second lock mid-handoff continues from the frame on screen.
  await preview(page);
  await lockBtn(page).click();
  await slow(page);
  await frames(page, 2);
  await preview(page, true);
  await opacityOnClick(page);
  await lockBtn(page).click({ force: true });
  const r = await state(page);
  const atClick = await page.evaluate(() => window.__opAtClick);
  await page.waitForTimeout(450);
  const rEnd = await state(page);
  check(`${engine} role handoff: a second lock mid-handoff retargets from the drawn frame`,
    r.running && atClick !== null && atClick < 1 && Math.abs(r.first - atClick) < 0.08 && !rEnd.running && rEnd.op === 1,
    `drawn ${atClick?.toFixed(2)} at the click, new handoff starts at ${r.first?.toFixed(2)} · ${r.role}`);

  // 3. A role tab mid-handoff: that role at once, the panel settles from where it is.
  await empty(page, base);
  await preview(page);
  await lockBtn(page).click();
  await slow(page);
  await frames(page, 2);
  const tab = page.locator(".role-tab:not(.active)").last();
  const want = (await tab.locator(".role-name").textContent())?.trim();
  await opacityOnClick(page);
  await tab.click({ force: true });
  const m = await state(page);
  const mAt = await page.evaluate(() => window.__opAtClick);
  await page.waitForTimeout(300);
  const mEnd = await state(page);
  check(`${engine} role handoff: a manual tab mid-handoff takes effect at once and settles without a jump`,
    m.role === want && (!m.running || Math.abs(m.first - mAt) < 0.08) && !mEnd.running && mEnd.op === 1 && mEnd.tf === "none",
    `tab ${want} · drawn ${mAt?.toFixed(2)} → settle from ${m.first?.toFixed(2) ?? "-"} · end ${mEnd.op}`);

  // 4. The last pick never animates; focus goes to Comp Check.
  while (await page.locator(".role-tab").count() > 1) { await preview(page); await lockBtn(page).click(); await page.waitForTimeout(250); }
  await preview(page);
  await lockBtn(page).click();
  const last = await page.evaluate((ID) => ({ any: document.getAnimations().some((a) => a.id === ID), empty: !!document.querySelector(".rec-empty") }), ID);
  await page.waitForTimeout(300);
  const lastFocus = await page.evaluate(() => document.activeElement?.id ?? "");
  check(`${engine} role handoff: the last pick never animates`, !last.any && last.empty && lastFocus === "comp-check", `${JSON.stringify(last)} focus #${lastFocus}`);

  // 5. Clear then Undo restores the room with no handoff.
  await page.getByRole("button", { name: /Clear draft/ }).first().click();
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: /Undo clear/ }).first().click();
  await frames(page, 2);
  const u = await page.evaluate((ID) => document.getAnimations().some((a) => a.id === ID), ID);
  check(`${engine} role handoff: Undo clear never animates a handoff`, !u, "");

  // 6. Keyboard: Shift+Enter on a row locks it and focuses the next list's first row.
  await empty(page, base);
  await page.locator(".fit-row .fit-lock").first().focus();
  await page.keyboard.press("Shift+Enter");
  const k = await state(page);
  await page.waitForTimeout(300);
  const kf = await page.evaluate(() => ({ cls: document.activeElement?.className ?? "", panel: document.activeElement?.closest(".fit-role")?.className ?? "" }));
  check(`${engine} role handoff: Shift+Enter hands focus to the next role's first row`,
    k.running && /fit-lock/.test(kf.cls) && new RegExp(`role-${k.role.toUpperCase()}`).test(kf.panel), `${k.role} · ${JSON.stringify(kf)}`);

  // 7. Reduced motion: instant.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await empty(page, base);
  const q0 = await state(page);
  await preview(page);
  await lockBtn(page).click();
  const q = await state(page);
  check(`${engine} role handoff: reduced motion moves the role instantly`, q.role !== q0.role && !q.running && q.op === 1 && q.tf === "none", `${q0.role} → ${q.role}`);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // 8. Phone: no sideways scroll, zoom or scroll jump during the handoff; the Lock keeps its tap size.
  await page.setViewportSize({ width: 390, height: 844 });
  await empty(page, base);
  await preview(page);
  const tap = await lockBtn(page).boundingBox();
  const p0 = await state(page);
  const worst = page.evaluate(() => new Promise((res) => { let o = 0, t = performance.now(); const f = () => { o = Math.max(o, document.documentElement.scrollWidth - innerWidth); performance.now() - t < 300 ? requestAnimationFrame(f) : res(o); }; f(); }));
  await lockBtn(page).click();
  const over = await worst;
  const p1 = await state(page);
  await preview(page);
  const tap2 = await lockBtn(page).boundingBox();
  check(`${engine} role handoff at 390px: no sideways scroll, zoom or scroll jump; Lock keeps its tap size`,
    over <= 0 && p1.zoom === 1 && p1.y === p0.y && tap2.height >= tap.height - 0.5 && tap2.width >= tap.width - 0.5,
    `overflow ${over}px · scrollY ${p0.y}→${p1.y} · Lock ${Math.round(tap.width)}x${Math.round(tap.height)} → ${Math.round(tap2.width)}x${Math.round(tap2.height)}`);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.setViewportSize({ width: 1440, height: 900 });
}

// Standalone: node scripts/smoke-role-handoff.mjs <base> [chromium|webkit]
if (import.meta.url === `file://${process.argv[1]}`) {
  const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const engine = process.argv[3] ?? "chromium";
  const browser = await (pw[engine] ?? pw.default[engine]).launch();
  const page = await browser.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  const results = [];
  await roleHandoffChecks(page, process.argv[2].replace(/\/$/, ""), (name, ok, detail) => results.push({ name, ok, detail }), engine);
  await browser.close();
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}  [${r.detail}]`);
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
