// The champion card's evidence blocks stay apart (alan, 2026-12-29), used by scripts/smoke-pages.mjs. Order: Synergy, measured
// Counters, Lane advice, Pro evidence (and builds), Logic. Returns what is wrong; an empty list passes.
const ORDER = ["clash", "counter dw-counters", "guide dw-against", "pro", "pro", "logic", "logic"];

export async function layerProblems(drawer) {
  const layers = await drawer.locator(".layer").evaluateAll((els) => els.map((e) => ({
    name: e.className.replace("dw-section layer ", ""),
    title: e.querySelector(":scope > .layer-label")?.textContent ?? "",
    nested: !!e.parentElement.closest(".layer"),
    dpm: e.querySelectorAll('a[href*="dpm.lol"]').length, rates: e.querySelectorAll(".oc-rate").length,
    video: e.querySelectorAll('a[href*="youtube.com"]').length,
  })));
  const out = [], names = layers.map((l) => l.name);
  if (names.join() !== ORDER.join()) out.push(`order: ${names.join(" | ")}`);
  for (const l of layers) {
    const counter = l.name.startsWith("counter"), guide = l.name.startsWith("guide");
    if (l.nested) out.push(`${l.name} sits inside another layer`);
    if ((l.dpm > 0 || l.rates > 0) !== counter) out.push(`${l.name}: ${counter ? "no" : "has"} measured matchups`);
    if ((l.video > 0) !== guide) out.push(`${l.name}: ${guide ? "no" : "has"} creator credit`);
  }
  for (const [name, title] of [["clash", /^Synergy/], ["counter", /^Counters/], ["guide", /^Lane advice/], ["pro", /^Pro evidence/], ["logic", /^Patch/]]) {
    if (!title.test(layers.find((l) => l.name.startsWith(name))?.title ?? "")) out.push(`${name}: wrong title`);
  }
  if (!layers.some((l) => l.name === "logic" && /^Logic/.test(l.title))) out.push("logic: no Logic block");
  return out;
}
