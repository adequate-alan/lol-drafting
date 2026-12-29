// TEMPORARY (PR 301 review): real champion art on a runner. Removed before review.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
const base = process.argv[2].replace(/\/$/, ""), out = process.argv[3];
const FULL = { ally: { TOP: "mordekaiser", JUNGLE: "nunu-willump", MID: "aurelion-sol", BOT: "miss-fortune", SUPPORT: "renata-glasc" }, enemy: {},
  foes: ["heimerdinger", "fiddlesticks", "twisted-fate", "tristana", "blitzcrank"].map((id) => ({ id })), bans: ["cassiopeia", "tahm-kench", "tryndamere", "ahri", "vi", "jinx", "leblanc", "ksante", "kaisa", "dr-mundo"] };
const browser = await chromium.launch();
let bad = 0;
for (const theme of ["light", "dark"]) for (const w of [320, 375, 414, 768, 1024, 1280, 1440, 1920]) for (const hash of ["", "#champion=miss-fortune&role=bot"]) {
  if (hash && ![375, 1440].includes(w)) continue;
  const c = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: w <= 768, isMobile: w <= 768, colorScheme: theme, reducedMotion: "reduce" });
  await c.addInitScript(([b, t]) => { localStorage.setItem("draft-room:board", b); localStorage.setItem("theme", t); }, [JSON.stringify(FULL), theme]);
  const p = await c.newPage();
  await p.goto(`${base}/${hash}`, { waitUntil: "networkidle" });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const imgs = [...document.querySelectorAll(".board img, .drawer-head img")];
    const tiles = [...document.querySelectorAll(".team-row .draft-slot.locked")].map((t) => { const i = t.querySelector("img"), b = i?.getBoundingClientRect(), s = t.getBoundingClientRect(); return i && i.naturalWidth > 0 && Math.abs(b.width - b.height) < 1 && b.left >= s.left && b.right <= s.right + 0.5; });
    return { imgs: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, hosts: [...new Set(imgs.map((i) => new URL(i.currentSrc || i.src).hostname))], tiles: tiles.length, tilesOk: tiles.filter(Boolean).length, over: document.documentElement.scrollWidth - innerWidth };
  });
  const ok = r.imgs > 0 && r.loaded === r.imgs && r.tiles === 10 && r.tilesOk === 10 && r.over <= 0;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} art ${w} ${theme} ${hash ? "card" : "board"} ${JSON.stringify(r)}`);
  await p.screenshot({ path: `${out}/${hash ? "card" : "board"}-${w}-${theme}.png` });
  await c.close();
}
await browser.close();
console.log(`art: ${bad} failed`);
process.exit(bad ? 1 : 0);
