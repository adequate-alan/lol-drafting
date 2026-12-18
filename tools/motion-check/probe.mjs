// Throwaway probe: what a mid-wipe press does in this engine.
const pw = await import(process.env.PLAYWRIGHT_MODULE);
const engine = process.argv[2] || "webkit", base = "http://127.0.0.1:4173/lol-drafting";
const br = await (pw.default ?? pw)[engine].launch();
for (const mode of ["mouse", "keyboard"]) {
  const ctx = await br.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("theme", "light"); } catch {} });
  const p = await ctx.newPage();
  await p.goto(base + "/", { waitUntil: "networkidle" }); await p.waitForTimeout(300);
  await p.evaluate(() => {
    window.__log = []; const t0 = performance.now(); window.__t0 = t0;
    for (const ty of ["pointerdown", "mousedown", "mouseup", "click", "keydown"]) addEventListener(ty, (e) => window.__log.push([Math.round(performance.now() - t0), ty, e.target?.tagName + "." + (e.target?.className?.baseVal ?? e.target?.className ?? ""), document.documentElement.dataset.theme]), true);
    const iv = setInterval(() => { const a = document.getAnimations().filter((a) => a.effect?.pseudoElement); window.__log.push([Math.round(performance.now() - t0), "tick", document.documentElement.dataset.theme, document.documentElement.className, a.map((x) => x.effect.pseudoElement + ":" + x.playState + ":" + x.playbackRate + ":" + Math.round(x.currentTime ?? -1)).join("|")]); }, 25);
    setTimeout(() => clearInterval(iv), 1500);
  });
  const box = await p.locator(".theme-toggle").first().boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  if (mode === "mouse") await p.mouse.click(cx, cy); else { await p.locator(".theme-toggle").first().focus(); await p.keyboard.press("Enter"); }
  await p.waitForFunction(() => document.getAnimations().some((a) => a.effect?.pseudoElement === "::view-transition-new(root)"), null, { timeout: 2000 }).catch(() => {});
  await p.waitForTimeout(80);
  await p.evaluate(() => window.__log.push([Math.round(performance.now() - window.__t0), "SECOND PRESS"]));
  if (mode === "mouse") await p.mouse.click(cx, cy); else await p.keyboard.press("Enter");
  await p.waitForTimeout(1500);
  const log = await p.evaluate(() => window.__log);
  console.log(`== ${engine} ${mode}`); for (const l of log) console.log(JSON.stringify(l));
  await ctx.close();
}
await br.close();
