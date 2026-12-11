// Throwaway: WebKit + Chromium run of scripts/smoke-games-slide.mjs from the PR checkout in $PR_DIR.
const pw = await import(process.env.PLAYWRIGHT_MODULE);
const { gamesSlideChecks } = await import(`${process.env.PR_DIR}/scripts/smoke-games-slide.mjs`);
const engine = process.argv[2] || "webkit", base = "http://127.0.0.1:4173/lol-drafting";
const br = await (pw.default ?? pw)[engine].launch(); const res = [];
const check = (n, ok, d = "") => { res.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${n} ${ok ? "" : d}`.slice(0, 600)); };
for (const [w, h] of [[1440, 900], [390, 844]]) { const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }); const p = await ctx.newPage(); try { await gamesSlideChecks(p, base, check, engine, w); } catch (e) { check(`${engine} ${w} threw`, false, String(e).slice(0, 400)); } await ctx.close(); }
await br.close(); console.log(`${engine} ${res.filter(Boolean).length}/${res.length}`);
