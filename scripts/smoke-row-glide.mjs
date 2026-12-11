// Rendered regressions for the row glide on a re-sort (components/useRowFlip.ts; alan's review, 2026-12-11). Run by
// scripts/smoke-pages.mjs, and on its own against any build in any Playwright engine:
//   node scripts/smoke-row-glide.mjs http://127.0.0.1:4173/lol-drafting [chromium|webkit]
// It measures, it never edits data: a filter, search, tournament or patch applied mid-glide must stop every glide
// (surviving rows included) and leave aria-sort as the sort set it; a second sort mid-glide must start each row from
// where it is drawn.

const MAX_SHIFT = 96; // components/useRowFlip.ts

/** Rows of the Champion Pool table, by key, with layout top, drawn offset (from the computed transform) and box top. */
function take() {
  const body = document.querySelector(".pool-table tbody");
  const rows = [...body.querySelectorAll("tr[data-row-key]")].map((tr) => {
    const m = getComputedStyle(tr).transform;
    const ty = m && m !== "none" ? new DOMMatrixReadOnly(m).m42 : 0;
    const g = tr.getAnimations().find((x) => x.id === "row-flip");
    const k0 = g?.effect?.getKeyframes()[0]?.transform;
    const start = k0 ? new DOMMatrixReadOnly(k0).m42 : null; // where its current glide began, relative to its layout
    return { k: tr.dataset.rowKey, at: tr.offsetTop, ty, start, box: tr.getBoundingClientRect().top - body.getBoundingClientRect().top + body.offsetTop };
  });
  return {
    rows,
    glides: document.getAnimations().filter((a) => a.id === "row-flip").length,
    moving: rows.filter((r) => Math.abs(r.ty) > 0.5).length,
    sort: document.querySelector(".pool-table th[aria-sort]")?.textContent?.trim() ?? "",
  };
}
const snapshot = (page) => page.evaluate(take);
// The drawn positions at the instant of the next click, before the page handles it (capture phase on document).
const snapOnClick = (page) => page.evaluate((src) => {
  const take = new Function(`return (${src})`)();
  document.addEventListener("click", () => { window.__glideAtClick = take(); }, { capture: true, once: true });
}, take.toString());
// Slows every running glide 4x (in any engine) so a change made through a menu still lands mid-glide.
const slow = (page) => page.evaluate(() => document.getAnimations().forEach((a) => { if (a.id === "row-flip") a.playbackRate = 0.25; }));
const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = (i) => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(n); }), n);

export async function rowGlideChecks(page, base, check, engine = "chromium") {
  await page.setViewportSize({ width: 1440, height: 900 });
  const sortBtn = (label) => page.locator(".pool-table thead button.sort", { hasText: label });
  const changes = [
    ["role filter", async () => page.locator(".toolbar .seg button", { hasText: "MID" }).click()],
    ["search", async () => page.locator(".toolbar input[type=search]").fill("a")],
    ["tournament", async () => { await page.locator(".toolbar .select-trigger").nth(1).click(); await page.locator(".select-menu [role=option]").nth(1).click(); }],
    ["patch", async () => { await page.locator(".toolbar .select-trigger").nth(2).click(); await page.locator(".select-menu [role=option]").nth(2).click(); }],
  ];
  for (const [name, change] of changes) {
    await page.goto(`${base}/pool/`, { waitUntil: "networkidle" });
    await sortBtn("Picks").click();
    await slow(page);
    await frames(page, 3);
    const mid = await snapshot(page);
    await change();
    await frames(page, 2);
    const after = await snapshot(page);
    const before = new Set(mid.rows.map((r) => r.k));
    const surviving = after.rows.filter((r) => before.has(r.k)).length;
    await page.waitForTimeout(400);
    const settled = await snapshot(page);
    check(`${engine} pool glide: ${name} mid-glide stops every glide, survivors included, aria-sort kept`,
      mid.glides > 0 && after.glides === 0 && after.moving === 0 && settled.moving === 0 && surviving > 0 && after.sort === mid.sort && /^Picks/.test(after.sort),
      `gliding ${mid.glides} → ${after.glides} after, ${after.moving} moving, ${surviving} surviving rows, aria-sort "${mid.sort}" → "${after.sort}"`);
  }
  // A second sort mid-glide starts from where each row is drawn (layout + drawn offset, never a stale box)
  await page.goto(`${base}/pool/`, { waitUntil: "networkidle" });
  const [first, second] = (process.env.GLIDE_PAIR ?? "Presence,Bans").split(",");
  await sortBtn(first).click();
  await slow(page);
  await frames(page, 4);
  await snapOnClick(page);
  await sortBtn(second).click();
  const a = await page.evaluate(() => window.__glideAtClick);
  await frames(page, 1);
  const b = await snapshot(page);
  const drawnA = new Map(a.rows.map((r) => [r.k, r.at + r.ty]));
  const boxGap = Math.max(0, ...a.rows.filter((r) => Math.abs(r.ty) > 0.5).map((r) => Math.abs(r.box - (r.at + r.ty))));
  // rows that glide again within the cap must not jump between the last frame before and the first frame after
  // (compared with where the new glide starts, so the first frame's travel is not counted as a jump)
  const jumps = b.rows.filter((r) => drawnA.has(r.k) && r.start !== null && Math.abs(drawnA.get(r.k) - r.at) <= MAX_SHIFT)
    .map((r) => Math.abs(r.at + r.start - drawnA.get(r.k)));
  const maxJump = jumps.length ? Math.max(...jumps) : 0;
  await page.waitForTimeout(400);
  const end = await snapshot(page);
  check(`${engine} pool glide: a second sort mid-glide continues from the drawn position`,
    a.glides > 0 && jumps.length > 0 && maxJump < 2 && end.moving === 0 && end.sort.startsWith(second),
    `${jumps.length} rows re-glided, largest jump ${maxJump.toFixed(1)}px , box vs drawn gap ${boxGap.toFixed(1)}px, settled ${end.moving} moving`);
}

// Standalone: node scripts/smoke-row-glide.mjs <base> [chromium|webkit]
if (import.meta.url === `file://${process.argv[1]}`) {
  const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
  const engine = process.argv[3] ?? "chromium";
  const browser = await (pw[engine] ?? pw.default[engine]).launch();
  const page = await browser.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  const results = [];
  await rowGlideChecks(page, process.argv[2].replace(/\/$/, ""), (name, ok, detail) => results.push({ name, ok, detail }), engine);
  await browser.close();
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}  [${r.detail}]`);
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
