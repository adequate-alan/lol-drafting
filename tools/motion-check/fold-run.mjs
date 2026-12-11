// Throwaway: WebKit run of scripts/smoke-disclosure-fold.mjs from the PR checkout in $PR_DIR.
const pw = await import(process.env.PLAYWRIGHT_MODULE);
const { foldChecks } = await import(`${process.env.PR_DIR}/scripts/smoke-disclosure-fold.mjs`);
const engine = process.argv[2] || "webkit", base = "http://127.0.0.1:4173/lol-drafting";
const br = await (pw.default ?? pw)[engine].launch(); const res = [];
const check = (n, ok, d = "") => { res.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${n} ${ok ? "" : d}`.slice(0, 600)); };
for (const [w, h] of [[1440, 900], [390, 844]]) { const p = await br.newPage({ viewport: { width: w, height: h } }); await foldChecks(p, base, check, engine, w); await p.close(); }
await br.close(); console.log(`${engine} ${res.filter(Boolean).length}/${res.length}`);
