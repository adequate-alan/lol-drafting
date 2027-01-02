// Production smoke test for the GitHub Pages build. Runs in CI after each deploy (pages.yml) and locally:
//   node scripts/smoke-pages.mjs https://adequate-alan.github.io/lol-drafting/ [screenshot-dir]
// Needs playwright (CI installs it in a separate folder and passes PLAYWRIGHT_MODULE; it is not a project dependency).
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const base = process.argv[2].replace(/\/$/, "");
const shots = process.argv[3];
const browser = await chromium.launch();
const context = await browser.newContext(); // one browser profile, so a second tab shares its storage
const page = await context.newPage();
const problems = [];
page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && problems.push(`console: ${m.text()}`));
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
// The "Last checked" line asks GitHub's public Actions API and falls back to the stored check; shared runner IPs often
// hit its unauthenticated rate limit (403), which is not a site failure.
page.on("response", (r) => r.status() >= 400 && !r.url().includes("ddragon.leagueoflegends.com") && !(r.url().startsWith("https://api.github.com/") && [403, 429].includes(r.status())) && problems.push(`${r.status()} ${r.url()}`));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); };

async function open(path) {
  const res = await page.goto(base + path, { waitUntil: "networkidle" });
  return res;
}
// Shared dropdown (components/Select.tsx): open the trigger, then click the option by value.
async function choose(trigger, value) {
  await page.locator(trigger).click();
  await page.locator(`.select-menu [role=option][data-value="${value}"]`).click();
  await page.waitForTimeout(150);
}
// Pro Builds opens on its overview (alan, 2026-10-13); detailed checks open the champion with the most recorded games
// from the overview's champion browser, across every patch.
async function openBuildsChampion() {
  await open("/pro-builds/");
  const subs = await page.locator(".pick-rail li button .rail-sub:not(.rail-player)").allTextContents();
  const counts = subs.map((t) => Number(/(\d+) game/.exec(t)?.[1] ?? 0));
  await page.locator(".pick-rail li button").nth(counts.indexOf(Math.max(...counts))).click();
  await page.locator(".game-head").waitFor({ timeout: 8000 }).catch(() => {});
}
// Draft Room keeps its board in this browser (lib/draft-persist.ts); checks that need an empty board start from one.
async function openEmptyRoom() {
  await page.evaluate(() => localStorage.removeItem("draft-room:board")).catch(() => {});
  return open("/");
}
async function h1() { return (await page.locator("main h1").first().textContent())?.trim(); }

// Sections, direct loads and refreshes
const sections = [["/", "Draft Room"], ...["top", "jungle", "mid", "bot", "support"].map((t) => [`/synergies/${t}/`, "Champion Synergies"]),
  ["/comps/", "Comp Library"], ["/pool/", "Champion Pool"], ["/pro-drafts/", "Pro Drafts"], ["/pro-builds/", "Pro Builds"], ["/geng/", "Gen.G"], ["/meta/", "Meta / Research"], ["/patch-notes/", "Patch Notes"], ["/insights/", "Draft Insights"]];
for (const [path, title] of sections) {
  const res = await open(path);
  const t = await h1();
  await page.reload({ waitUntil: "networkidle" });
  const t2 = await h1();
  check(`load + refresh ${path}`, res.status() === 200 && t === title && t2 === title, `${res.status()} "${t}" / after refresh "${t2}"`);
}
// Without trailing slash (typed URL)
for (const path of ["/pool", "/meta", "/synergies/bot"]) {
  const res = await open(path);
  check(`no-slash URL ${path}`, res.status() === 200 && !!(await h1()), `${res.status()} -> ${page.url()}`);
}
// Champion Synergies (First Pick until 2026-10-10): the index forwards to the role being researched, Top in a fresh tab
// session (lib/synergy-nav.ts); old /first-pick/ links keep working, query included.
await page.evaluate(() => sessionStorage.clear());
// The combined Mid / Jungle tab (until 2026-10-12) forwards to the champion's own role tab.
for (const [from, to] of [["/synergies/", "/synergies/top/"], ["/first-pick/", "/synergies/top/"], ["/first-pick/support/", "/synergies/support/"],
  ["/first-pick/mid-jungle/?champ=fizz&role=MID", "/synergies/mid/?champ=fizz&role=MID"], ["/synergies/mid-jungle/?champ=vi&role=JUNGLE", "/synergies/jungle/?champ=vi&role=JUNGLE"],
  ["/synergies/mid-jungle/?champ=sejuani", "/synergies/jungle/?champ=sejuani"], ["/synergies/mid-jungle/", "/synergies/mid/"]]) {
  await open(from);
  await page.waitForURL((u) => u.pathname.includes("/synergies/") && u.pathname.endsWith("/") && !u.pathname.endsWith("/synergies/") && !u.pathname.includes("mid-jungle"), { timeout: 5000 }).catch(() => {});
  const u = new URL(page.url());
  check(`${from} forwards to ${to}`, u.pathname + u.search === new URL(base).pathname + to && (await h1()) === "Champion Synergies", page.url());
}
check("Champion Synergies page title names the role", (await page.title()) === "Mid · Champion Synergies · Draft Assistant", await page.title());
// One tab per role, in draft order, and each role's rail holds only that role's records
{
  await open("/synergies/jungle/");
  const tabs = await page.locator("nav.tabs a").allTextContents();
  check("synergies: tabs read Top | Jungle | Mid | Bot | Support", tabs.join("|") === "Top|Jungle|Mid|Bot|Support", tabs.join("|"));
  const jungle = await page.locator(".pick-rail .rail-name").allTextContents();
  check("synergies: Jungle rail lists Jarvan IV, not Akali", jungle.includes("Jarvan IV") && !jungle.includes("Akali"), `${jungle.length} rows`);
  await open("/synergies/mid/?champ=akali");
  const mid = await page.locator(".pick-rail .rail-name").allTextContents();
  check("synergies: Mid rail lists Akali, not Jarvan IV, with jungle partners", mid.includes("Akali") && !mid.includes("Jarvan IV")
    && /Preferred jungle/.test((await page.locator(".scout .layer.clash").first().textContent()) ?? ""), `${mid.length} rows`);
}

// CSS applied (dark navy nav)
await openEmptyRoom();
const navBg = await page.locator("aside.sidebar").evaluate((e) => getComputedStyle(e).backgroundColor);
check("CSS loads under base path", navBg !== "rgba(0, 0, 0, 0)" && navBg !== "rgb(255, 255, 255)", navBg);
{
  const idle = page.locator(".draft-slot.open:not(.enemy):not(.active)").first();
  const active = page.locator(".draft-slot.open.active:not(.enemy)").first();
  const read = (loc) => loc.evaluate((el) => {
    const s = getComputedStyle(el);
    return { border: s.borderTopStyle, color: s.borderTopColor, fill: s.backgroundColor,
      icon: el.querySelector(".champ.empty") ? getComputedStyle(el.querySelector(".champ.empty")).borderTopStyle : null };
  });
  await page.mouse.move(0, 0);
  const before = await read(idle);
  const picked = await read(active);
  await idle.hover();
  await idle.evaluate(async (el) => { await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))); });
  const hover = await read(idle);
  check("Draft Room: idle, hover and active borders stay solid, with distinct fills",
    [before, hover, picked].every((s) => s.border === "solid" && s.icon !== "dashed")
      && new Set([before.fill, hover.fill, picked.fill]).size === 3
      && before.color !== hover.color && hover.color !== picked.color,
    JSON.stringify({ before, hover, picked }));
  await page.mouse.move(0, 0);
}


// Client navigation through the sidebar keeps the base path
// Sidebar label, then the page title it opens (Synergies opens Champion Synergies).
const navTargets = [["Synergies", "Champion Synergies"], "Comp Library", "Champion Pool", "Pro Drafts", "Gen.G", "Meta / Research", "Patch Notes", "Draft Room"];
for (const target of navTargets) {
  const [label, title] = Array.isArray(target) ? target : [target, target];
  await page.locator(".nav a", { hasText: label }).first().click();
  await page.waitForFunction((l) => document.querySelector("main h1")?.textContent?.trim() === l, title, { timeout: 8000 }).catch(() => {});
  const u = new URL(page.url());
  check(`nav click ${label}`, u.pathname.startsWith(new URL(base).pathname + "/") && (await h1()) === title, page.url());
}

// Synergies navigation follows Draft Room's highlighted role, never "I'm playing" (alan, 2026-10-13)
{
  await page.evaluate(() => { localStorage.setItem("draft-room:my-role", "BOT"); sessionStorage.clear(); });
  await open("/?top=aatrox&focus=jungle");
  const side = () => page.locator(".nav a", { hasText: "Synergies" }).first();
  await page.waitForFunction(() => document.querySelector(".nav a[href*='/synergies/jungle']"), null, { timeout: 5000 }).catch(() => {});
  check("synergies nav: highlighted Jungle (playing Bot) links Jungle", /\/synergies\/jungle\/$/.test((await side().getAttribute("href")) ?? ""), await side().getAttribute("href"));
  await page.locator(".role-tab.role-MID").first().click();
  await page.waitForFunction(() => document.querySelector(".nav a[href*='/synergies/mid']"), null, { timeout: 5000 }).catch(() => {});
  check("synergies nav: switching the Draft Room tab to Mid updates the link and the URL", /\/synergies\/mid\/$/.test((await side().getAttribute("href")) ?? "") && page.url().includes("focus=mid"), page.url());
  await page.reload({ waitUntil: "networkidle" });
  check("synergies nav: refresh keeps the highlighted Mid tab", (await page.locator(".role-tab.role-MID.active").count()) === 1, page.url());
  await side().click();
  await page.waitForURL(/\/synergies\/mid\//, { timeout: 8000 }).catch(() => {});
  check("synergies nav: the sidebar opens Mid Synergies", new URL(page.url()).pathname.endsWith("/synergies/mid/"), page.url());
  await page.locator("nav.tabs a", { hasText: "Support" }).click();
  await page.waitForURL(/\/synergies\/support\//, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  check("synergies nav: a manual tab switch is kept", new URL(page.url()).pathname.endsWith("/synergies/support/") && /\/synergies\/support\/$/.test((await side().getAttribute("href")) ?? ""), page.url());
  await page.locator(".nav a", { hasText: "Draft Room" }).first().click();
  await page.waitForFunction(() => document.querySelector("main h1")?.textContent?.trim() === "Draft Room", null, { timeout: 8000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector(".nav a[href*='/synergies/mid']"), null, { timeout: 5000 }).catch(() => {});
  check("synergies nav: back in Draft Room the highlighted Mid tab returns and leads the link", (await page.locator(".role-tab.role-MID.active").count()) === 1 && /\/synergies\/mid\/$/.test((await side().getAttribute("href")) ?? ""), page.url());
  check("synergies nav: My Role is untouched", (await page.evaluate(() => localStorage.getItem("draft-room:my-role"))) === "BOT", "");
  await open("/synergies/jungle/?champ=vi");
  check("synergies nav: an explicit role URL is respected", new URL(page.url()).pathname.endsWith("/synergies/jungle/") && (await h1()) === "Champion Synergies", page.url());
  await page.evaluate(() => { localStorage.removeItem("draft-room:my-role"); sessionStorage.clear(); });
}

// Filters in the URL
await open("/pro-drafts/?team=Gen.G&id=lck26po-finals-g1-geng");
const card = await page.locator("main .panel-head h2").first().textContent();
check("Pro Drafts filter + selected game from URL", /Gen\.G vs/.test(card ?? ""), card);
await open("/synergies/bot/?champ=ziggs");
check("Champion Synergies ?champ=ziggs selects Ziggs", (await page.locator("main").textContent()).includes("Ziggs"), "");

// Draft Room: one candidate list per open role; Synergy, Pro, Fit and Counter are separate labels on each row
const recNames = async (role) => page.locator(`.recs .fit-role.role-${role} .fit-head .name`).allTextContents();
const text = async (sel) => (await page.locator(sel).allTextContents()).join(" ");
// Pro meta starting picks (alan, 2026-10-13): an empty board already lists the role's pro picks with real counts.
// Focus after a list lock (alan, 2026-12-08, UI audit H3): Shift+Enter goes on to the next role's first row, no scroll.
{
  await open("/?mid=ahri");
  await page.locator(".fit-row .fit-lock").first().focus();
  await page.keyboard.press("Shift+Enter");
  await page.waitForTimeout(600);
  const at = await page.evaluate(() => ({ row: document.activeElement?.classList.contains("fit-lock"), y: window.scrollY, locked: document.querySelectorAll(".team-row.ally .slot-name").length }));
  check("focus after a list lock: Shift+Enter lands on the next role's first row without scrolling", at.row === true && at.y === 0 && at.locked === 2, JSON.stringify(at));
  await page.keyboard.press("Shift+Enter");
  await page.waitForTimeout(600);
  check("focus after a list lock: the shortcut chains", (await page.locator(".team-row.ally .slot-name").count()) === 3);
  // The room remembers its highlighted role for this tab (lib/synergy-nav.ts); the chain moved it off Top, and the
  // checks below expect a fresh room.
  await page.evaluate(() => sessionStorage.removeItem("draft-room:active-role"));
}
await openEmptyRoom();
const startRows = await page.locator(".recs .fit-role.role-TOP .fit-row").count();
const startText = await text(".recs .fit-role.role-TOP");
check("empty Draft Room lists pro meta starting picks for Top", startRows > 0 && (await page.locator(".rec-empty.start").count()) === 0
  && /First rotation · \d+\/\d+ \(\d+%\)/.test(startText) && /Patch 26\.\d+/.test(startText) && !/\b16\.\d\d\b/.test(startText), `${startRows} rows`);
check("starting picks carry no score", (await page.locator(".recs .fit-role.role-TOP button.fit-score").count()) === 0, "");
await page.locator(".role-tab.role-MID").click();
check("starting picks follow the selected role (Mid)", (await page.locator(".recs .fit-role.role-MID .fit-row").count()) > 0, "");
for (const [bot, first] of [["sivir", "Lulu"], ["ezreal", "Karma"], ["corki", "Nami"]]) {
  await open(`/?bot=${bot}`);
  const c = await recNames("SUPPORT");
  check(`${bot} → ${first} first (Recommended Picks)`, c[0] === first, c.join(", "));
}
await open("/?bot=ziggs");
const zc = await recNames("SUPPORT");
check("Ziggs: Nautilus / Leona lead the recommendations", zc.slice(0, 2).sort().join() === "Leona,Nautilus", zc.join(", "));
const zigPro = await text(".layer.pro");
check("Pyke / Camille still shown as pro evidence for Ziggs", /Pyke/.test(zigPro) && /Camille/.test(zigPro), zigPro.match(/.{0,40}(Pyke|Camille).{0,40}/g)?.join(" | ") ?? "");
const why = await text(".recs .fit-role.role-SUPPORT .fit-why");
check("recommendations explain why", /Saved pairing|fight starter/.test(why), why.slice(0, 160));
check("no separate Pro Pairings list under the recommendations", (await page.locator(".rec-group").count()) === 0, "");
// Jhin with Support open: Nautilus carries its Pro signal; supports seen with Jhin in pro games get full rows, no Synergy label.
await open("/?bot=jhin");
const proRow = (n) => page.locator(".recs .fit-row", { has: page.locator(".fit-head .name", { hasText: new RegExp(`^${n}$`) }) });
check("Jhin: Nautilus shows its pro games", (await proRow("Nautilus").locator(".sig.pro").count()) === 1, await text(".recs .fit-row .sig-line"));
const proOnly = [];
for (const n of ["Leona", "Camille"]) if ((await proRow(n).locator(".sig.pro").count()) === 1 && (await proRow(n).locator(".sig.syn").count()) === 0) proOnly.push(n);
check("Jhin: pro-only supports are full rows without a Synergy label", proOnly.length === 2, proOnly.join(", "));
await page.locator(".fit-filters button", { hasText: /^Pro\d*$/ }).click();
const proRows = await page.locator(".recs .fit-row").count();
check("Pro filter shows only rows with pro games", proRows > 0 && (await page.locator(".recs .fit-row .sig.pro").count()) === proRows, `${proRows} rows`);
await page.locator(".fit-filters button", { hasText: "All" }).click();
// Pro evidence card (components/EvidenceCards.tsx on components/Popover.tsx): hovering "Pro · N games" names the games.
{
  const trigger = proRow("Nautilus").locator("button.sig.pro");
  const label = Number(((await trigger.textContent()) ?? "").match(/(\d+) game/)?.[1] ?? 0);
  await trigger.hover();
  const card = page.locator(".popover.pe");
  await card.waitFor({ timeout: 3000 }).catch(() => {});
  const games = await card.locator(".pe-game").count();
  const body = (await card.textContent().catch(() => "")) ?? "";
  check("Pro evidence card lists the counted games (up to 3) with teams, result or none, and a Gol.gg link",
    label > 0 && games === Math.min(label, 3) && / vs /.test(body) && /Win|Loss|Result not recorded|Pending/.test(body)
      && (await card.locator("a[href*='gol.gg']").count()) > 0 && (label <= 3 || /View all \d+ games/.test(body)),
    `${games} of ${label} · ${body.slice(0, 120)}`);
  check("Pro evidence card says it is observed, never part of the order", /never part of the order/.test(body) && !/counter(pick)? (proven|confirmed)/i.test(body), "");
  await card.locator("a").first().hover();
  await page.waitForTimeout(400);
  check("Pro evidence card stays open while the pointer moves into it", await card.isVisible(), "");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  check("Escape closes the Pro evidence card", (await card.count()) === 0, "");
  // Plain hints render in the themed tip, not the browser's bubble.
  await page.mouse.move(2, 2);
  const syn = proRow("Nautilus").locator("span.sig.syn").first();
  await syn.hover();
  await page.waitForTimeout(600);
  check("title hints render as the themed tip", (await page.locator(".popover.tip:not(.leaving)").count()) === 1 && (await syn.getAttribute("title")) === null,
    (await page.locator(".popover.tip:not(.leaving)").textContent().catch(() => "")) ?? "");
  await page.mouse.move(2, 2);
}
await open("/?bot=jinx&vs=ornn,jarvan-iv");
const enemyText = await text(".draft-slot.enemy .slot-name");
const vsWhy = await text(".recs .fit-why");
check("enemy picks from ?vs= load and add matchup reasons", /Ornn/.test(enemyText) && /Matchup/i.test(vsWhy), enemyText);
// Counters: a separate block for the role being picked once its lane opponent is known; enemy roles are detected from bare ids.
const enemyTop = await text('.draft-slot.enemy[data-role="TOP"] .slot-name');
const enemyJungle = await text('.draft-slot.enemy[data-role="JUNGLE"] .slot-name');
check("enemy roles detected from ?vs= (Ornn top, Jarvan IV jungle)", /Ornn/.test(enemyTop) && /Jarvan IV/.test(enemyJungle), `${enemyTop} / ${enemyJungle}`);
await page.locator(".role-tab.role-TOP").click();
const vsLine = await text(".recs .fit-context .vs");
check("open role is linked to its lane opponent (Top vs Ornn)", /vs Ornn/.test(vsLine), vsLine);
await page.locator(".fit-filters button", { hasText: "Counters" }).click();
const counterText = await text(".recs .fit-note");
// An empty list says why and never that no counter exists (lib/counters.ts emptyText).
check("Counters filter reads the lane opponent and never invents a counter", /Ornn/.test(counterText)
  && ((await page.locator(".recs .fit-row .sig.counter").count()) > 0 || /not proof that Ornn has no counters/.test(counterText)), counterText.slice(0, 160));
// Real DPM rows: Top into Aatrox has stored matchups that clear the thresholds (Fiora, Gwen, Gragas, Ornn).
await open("/?vs=top:aatrox");
await page.locator(".role-tab.role-TOP").click();
const dpmCounters = await page.locator(".recs .fit-row .sig.counter").count();
check("Counters show stored DPM matchups (Top vs Aatrox)", dpmCounters > 0 && !/not proof that .* has no counters/.test(await text(".recs")), `${dpmCounters} counters`);
const counterLabels = await page.locator(".recs .fit-row .sig.counter").allInnerTexts();
check("a confirmed lane opponent's counters read \"Counter\" (top:aatrox)", counterLabels.length > 0 && counterLabels.every((t) => t.trim() === "Counter"), counterLabels.slice(0, 3).join(", "));
await open("/?vs=aatrox");
await page.locator(".role-tab.role-TOP").click();
const autoLabels = await page.locator(".recs .fit-row .sig.counter").allInnerTexts();
check("an automatically placed opponent's counters are not plain \"Counter\" (bare aatrox)", autoLabels.length > 0 && autoLabels.every((t) => /^(Potential|Conditional) counter$/.test(t.trim())), autoLabels.slice(0, 3).join(", "));
check("no Clash wording on the Draft Room", !/Clash/.test(await text("body")), "");
// Enemy flex picks (alan, 2026-11-10; lib/enemy-roles.ts): an enemy added without a role is placed with the whole
// lineup and marked "likely"; a later pick re-places it; a confirmed role is kept and goes in the link.
{
  await open("/?bot=jinx&vs=poppy");
  const slot = (r) => page.locator(`.team-row.enemy .draft-slot[data-role="${r}"]`);
  check("flex: an enemy without a role is placed automatically and not shown as confirmed",
    /Poppy/.test(await slot("JUNGLE").innerText()) && (await slot("JUNGLE").getAttribute("class"))?.includes("provisional") && /likely/.test(await slot("JUNGLE").innerText()), await slot("JUNGLE").innerText());
  check("flex: \"+ Add champion\" sits in the enemy header", (await page.locator(".team-row.enemy .enemy-head .enemy-add-btn").innerText()).trim() === "+ Add champion", "");
  await page.locator(".enemy-add-btn").click();
  await page.keyboard.type("Vi");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("flex: adding an only-jungle champion moves Poppy to support", /Vi/.test(await slot("JUNGLE").innerText()) && /Poppy/.test(await slot("SUPPORT").innerText()) && page.url().includes("vs=poppy,vi"), page.url());
  await slot("SUPPORT").locator(".slot-change").click();
  await page.locator(".role-menu-roles button", { hasText: "TOP" }).click();
  await page.waitForTimeout(300);
  check("flex: confirming a role keeps it and writes it in the link", /Poppy/.test(await slot("TOP").innerText()) && !(await slot("TOP").getAttribute("class"))?.includes("provisional") && page.url().includes("vs=top:poppy,vi"), page.url());
  await page.evaluate(() => localStorage.removeItem("draft-room:board"));
  // Add champion is a visible header action: explained on an empty enemy team, opened by keyboard, Escape returns focus
  await open("/?bot=jinx");
  check("flex: an empty enemy team explains Add champion", /Unsure of their role\? Add a champion/.test(await text(".team-row.enemy .enemy-head")), await text(".team-row.enemy .enemy-head"));
  await page.locator(".enemy-add-btn").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Poppy");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  // The list stays shut after an add (alan, 2026-12-08, UI audit H6): the placement is visible, focus stays, typing reopens it.
  const shut = await page.evaluate(() => ({ list: !!document.querySelector("#enemy-add-list"), field: document.activeElement?.getAttribute("role") === "combobox" }));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  const stray = page.url();
  await page.keyboard.type("y");
  await page.waitForTimeout(100);
  const reopened = await page.locator("#enemy-add-list li").count();
  await page.keyboard.press("Backspace");
  check("enemy add: the list stays shut after an add, focus stays in the field, a second Enter adds nothing and typing reopens it",
    !shut.list && shut.field && /vs=poppy$/.test(stray) && reopened > 0, `${JSON.stringify(shut)} ${stray} ${reopened}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("flex: Add champion works from the keyboard and Escape returns to the button",
    page.url().includes("vs=poppy") && await page.evaluate(() => document.activeElement?.classList.contains("enemy-add-btn")) && (await page.locator(".enemy-add-hint").count()) === 0, page.url());
  await page.evaluate(() => localStorage.removeItem("draft-room:board"));
}
// Draft Room workspace: the open role drives the list, one row per champion, Comp Check rail, pinned draft bar
await open("/?bot=sivir&vs=renekton,,,ezreal,karma");
check("Bot locked: Support is the active role", (await page.locator(".draft-slot.role-SUPPORT.active").count()) === 1
  && /Support/.test(await text(".role-tab.active")), await text(".role-tab.active"));
// Bare ids in ?vs= are placed automatically, so each opponent is read as the likely one (lib/enemy-roles.ts).
check("Support recommendations read vs the enemy bot lane", /vs Ezreal( \(likely\))? \+ Karma/.test(await text(".recs .fit-context .vs")), await text(".recs .fit-context .vs"));
const rowNames = await page.locator(".recs .fit-head .name").allTextContents();
check("each champion appears once in the recommendation list", rowNames.length > 0 && new Set(rowNames).size === rowNames.length, rowNames.join(", "));
const recBox = await page.locator("section.recs").boundingBox();
const ccBox = await page.locator("aside.comp-check").boundingBox();
check("desktop: Comp Check is a right rail beside the recommendations", !!recBox && !!ccBox && ccBox.x > recBox.x + recBox.width - 1 && ccBox.width < recBox.width, JSON.stringify({ recBox, ccBox }));
// The plan-aware read is the default Comp Check (alan, 2026-10-14): one assessment, no old rule list beside it
{
  await open("/?top=jayce&jungle=lee-sin&mid=viktor&bot=caitlyn&vs=renekton,,,ezreal,karma");
  const cc = (await text("aside.comp-check")).replace(/\s+/g, " ");
  check("Comp Check: the plan read is the default (plan, jobs, what the support should bring)", /Plan/.test(cc) && (await page.locator("aside.comp-check .cc-jobs li").count()) > 0 && /Support should bring/.test(cc), cc.slice(0, 200));
  check("Comp Check: the ranking's picks say where they come from", !/Best fix|Best overall/.test(cc) || /From the recommendation ranking/.test(cc), "");
  check("Comp Check: no old rule checks or preview label by default", !/Rule checks|Plan check · preview/.test(cc), "");
  // Timing (alan, 2026-12-08, audit T2): only the strongest phase is gold and bold; ties both, all equal none; the
  // values stay, the word "peak" is not shown and the same fact is said in words for screen readers.
  const tm = await page.$$eval("aside.comp-check .cc-phase", (els) => els.map((e) => ({ v: parseInt(e.querySelector(".cc-v").textContent, 10), peak: e.classList.contains("peak"), w: getComputedStyle(e.querySelector(".cc-k")).fontWeight, bar: getComputedStyle(e.querySelector(".cc-bar span")).backgroundColor, text: e.textContent })));
  if (tm.length) {
    const top = Math.max(...tm.map((x) => x.v)), flat = tm.every((x) => x.v === top);
    const said = (await page.locator("aside.comp-check .cc-timing + .sr-only").textContent().catch(() => "")) ?? "";
    const gold = new Set(tm.filter((x) => x.peak).map((x) => x.bar)), plain = new Set(tm.filter((x) => !x.peak).map((x) => x.bar));
    check("Comp Check timing: only the strongest phase is marked, by weight as well as colour, and said in words", tm.length === 3 && tm.every((x) => x.peak === (!flat && x.v === top) && (x.peak ? Number(x.w) >= 600 : Number(x.w) < 600) && !/peak/i.test(x.text))
      && (flat ? /No phase is stronger/.test(said) : /^Strongest phases? for this composition/.test(said)) && [...gold].every((c) => !plain.has(c)), JSON.stringify({ tm, said }));
  }
  check("Draft Room header badge reads the same plan read", !/\d+ caution/.test(await text(".draft-head .actions")), await text(".draft-head .actions"));
  await open("/?bot=sivir&vs=renekton,,,ezreal,karma");
}
await page.evaluate(() => window.scrollTo(0, 900));
await page.waitForTimeout(400);
check("scrolled: condensed draft bar stays visible", await page.locator(".draft-mini.show").isVisible(), "");
check("no repeated layer-explainer line", !/stay separate on every page/.test(await text("body")), "");
// Candidate rows in two groups (alan, 2026-12-08, audit H4): decision tags beside the name, the reason, then the pro
// record on its own line; every tag is still there, rows with a pro record stay under 61px on desktop, and tags that
// do not fit are counted on a "+N" button that opens the line.
{
  await open("/?top=ambessa&jungle=vi&bot=ziggs&vs=top:renekton,bot:sivir,support:lulu&focus=support");
  await page.locator(".recs .fit-row").first().waitFor({ timeout: 8000 }).catch(() => {});
  const rowsH4 = await page.$$eval(".recs .fit-row", (rs) => rs.map((r) => ({ h: Math.round(r.getBoundingClientRect().height), rec: !!r.querySelector(".sig-line.record"),
    mixed: [...r.querySelectorAll(".sig-line.decide > *")].some((c) => /\b(pro|prio|rot|blind|usage|mate|comp|meta)\b/.test(c.className)) || [...r.querySelectorAll(".record-items > *")].some((c) => /\b(tier|syn|fix|fit|counter|risk|theory)\b/.test(c.className)),
    order: [...r.children].map((c) => c.className.split(" ")[0]).join(), lines: [...r.querySelector(".fit-head").children].map((c) => c.className.split(" ").slice(0, 2).join(".")).join() })));
  check("candidate rows: decision tags beside the name, then the reason, then the pro record; Lock keeps its column", rowsH4.length > 3 && rowsH4.some((r) => r.rec) && rowsH4.every((r) => !r.mixed && /^fit-line,fit-reason\.truncate(,sig-line\.record)?$/.test(r.lines) && /(fit-score|pop-trigger),btn,fit-toggle/.test(r.order)), JSON.stringify(rowsH4.slice(0, 2)));
  check("candidate rows: a row with a pro record is 61px or less on desktop", rowsH4.every((r) => r.h <= 61), rowsH4.map((r) => r.h).join());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const moreBtn = page.locator(".recs .fit-row .record-more").first();
  if (await moreBtn.count()) {
    const n = Number(((await moreBtn.textContent()) ?? "").replace("+", ""));
    const row = moreBtn.locator("xpath=ancestor::div[contains(@class,'fit-row')]");
    const cut = await row.evaluate((r) => { const box = r.querySelector(".record-items").getBoundingClientRect(); return [...r.querySelectorAll(".record-items > *")].filter((c) => c.getBoundingClientRect().top >= box.bottom - 1).length; });
    const shut = await row.evaluate((r) => { const box = r.querySelector(".record-items").getBoundingClientRect(); const items = [...r.querySelectorAll(".record-items > *")];
      return { cutInert: items.filter((c) => c.getBoundingClientRect().top >= box.bottom - 1).every((c) => c.inert), seenInert: items.filter((c) => c.getBoundingClientRect().top < box.bottom - 1).some((c) => c.inert) }; });
    check("candidate rows: clipped pro record tags are out of the tab order until opened", shut.cutInert && !shut.seenInert, JSON.stringify(shut));
    await moreBtn.click();
    check("candidate rows: opened pro record tags can be reached again", (await row.locator(".record-items > [inert]").count()) === 0, "");
    const all = await row.evaluate((r) => { const box = r.querySelector(".record-items").getBoundingClientRect(); return { shown: [...r.querySelectorAll(".record-items > *")].every((c) => c.getBoundingClientRect().bottom <= box.bottom + 1), exp: r.querySelector(".record-more").getAttribute("aria-expanded"), prev: r.classList.contains("previewed") }; });
    check("candidate rows: hidden pro record tags are counted and one press shows them all", n > 0 && n === cut && all.shown && all.exp === "true" && !all.prev, JSON.stringify({ n, cut, all }));
  } else check("candidate rows: hidden pro record tags are counted and one press shows them all", false, "no +N button at 390px");
  await page.setViewportSize({ width: 1280, height: 720 });
}
// Comp Check leads at 5/5 (alan, 2026-12-08, audit H1): with every role locked the empty recommendation column goes and
// Comp Check takes the page with the same sections; reopening a role brings the rail back.
{
  await open("/?top=gangplank&jungle=vi&mid=ahri&bot=kaisa&support=nautilus");
  await page.locator(".comp-check.lead").waitFor({ timeout: 8000 }).catch(() => {});
  const shape = () => page.evaluate(() => {
    const cc = document.querySelector(".comp-check"), main = document.querySelector(".draft-main"), board = document.querySelector(".board");
    const sim = [...document.querySelectorAll(".draft-research details")].find((d) => /Similar pro drafts/.test(d.querySelector("summary")?.textContent ?? ""));
    return { wide: cc.getBoundingClientRect().width / board.getBoundingClientRect().width, main: main ? getComputedStyle(main).display : "absent",
      labels: [...cc.querySelectorAll(".cc-label")].map((l) => l.textContent).join(), sim: sim ? sim.open : null };
  });
  const full = await shape();
  check("comp check at 5/5: takes the page, the empty list column is gone, similar pro drafts open", full.wide > 0.9 && full.main === "none" && /^Plan,Weak points/.test(full.labels) && full.sim !== false, JSON.stringify(full));
  await page.locator(".draft-slot.role-SUPPORT .slot-change").click();
  await page.locator(".picker-list li.remove").click();
  await page.locator(".recs .fit-row").first().waitFor({ timeout: 8000 }).catch(() => {});
  const back = await shape();
  check("comp check at 5/5: reopening a role brings the list and the rail back", back.wide < 0.5 && back.main !== "none" && /Support should bring/.test(back.labels) && back.sim !== true, JSON.stringify(back));
}
// Comp Check "how to play it" and Similar pro drafts' team marks (alan, 2026-12-11): the fight and timing lines come
// from the read, a kept weakness carries its advice, and each pro row shows its own team's mark (every team has one) beside the full
// name, with the counts that matched it. Nothing overflows sideways.
{
  await open("/?top=ornn&jungle=qiyana&mid=akali&bot=corki&support=nautilus");
  await page.locator(".comp-check .cc-play-lines").waitFor({ timeout: 8000 }).catch(() => {});
  const pb = await page.evaluate(() => {
    const cc = document.querySelector(".comp-check");
    const sim = [...document.querySelectorAll(".draft-research details")].find((d) => /Similar pro drafts/.test(d.querySelector("summary")?.textContent ?? ""));
    const rows = sim ? [...sim.querySelectorAll("tbody tr")].map((tr) => ({ team: tr.children[1].querySelector(".team-name-cell")?.textContent ?? "", marks: [...tr.children[1].querySelectorAll(".team-mark")].map((m) => { const cs = getComputedStyle(m); const img = [...m.querySelectorAll("img")].find((i) => getComputedStyle(i).display !== "none"); return { key: m.dataset.team ?? "", alt: img?.getAttribute("alt") ?? null, hidden: m.getAttribute("aria-hidden"), unboxed: cs.backgroundColor === "rgba(0, 0, 0, 0)" && cs.borderTopWidth === "0px" && cs.boxShadow === "none", shown: !!img && img.getBoundingClientRect().height >= 8, h: m.getBoundingClientRect().height }; }), why: tr.querySelector(".sim-why")?.textContent ?? "" })) : [];
    return { lines: cc.querySelector(".cc-play-lines")?.textContent ?? "", play: cc.querySelectorAll(".cc-play").length, rows, over: document.documentElement.scrollWidth - innerWidth };
  });
  const own = pb.rows.every((r) => r.marks.length <= 1 && r.marks.every((m) => m.hidden === "true" && m.key === r.team && (m.alt === null || m.alt === "")));
  check("comp check: who starts and follows, and when to fight, from the read", /^FightGo in together: Nautilus starts; Qiyana and Akali follow\.When/.test(pb.lines) && pb.play > 0, pb.lines);
  check("similar pro drafts: every row's own team logo, unboxed and 22px+ tall, left of the full name, why it matched", pb.rows.length > 0 && own && pb.rows.every((r) => r.marks.length === 1 && r.marks[0].unboxed && r.marks[0].shown && r.marks[0].h >= 22) && pb.rows.every((r) => /^\d\/5 same-role picks?( · \d in another role)?$|^\d in another role$/.test(r.why)) && pb.over <= 0,
    JSON.stringify(pb.rows.slice(0, 3)));
}
// Locking through the UI keeps the base path in the URL and survives a refresh
await openEmptyRoom();
await page.locator('input[aria-label="BOT champion"]').fill("Sivi");
await page.locator('#champs-BOT [role="option"]').first().waitFor();
await page.keyboard.press("Enter");
await page.waitForTimeout(300);
const afterLock = page.url();
await page.reload({ waitUntil: "networkidle" });
const lockedText = await text(".draft-slot.role-BOT .slot-name");
check("UI lock writes ?bot= under base path and survives refresh", afterLock.includes("/lol-drafting/?bot=sivir") && lockedText.includes("Sivir"), afterLock);

// Persistent Draft Room (alan, 2026-10-18): the board survives other sections, a refresh and reopening the site; an
// explicit draft link replaces it; Clear draft empties it.
{
  const allyNames = async (p = page) => (await p.locator(".team-row.ally .slot-name").allInnerTexts()).join(",");
  const enemyNames = async (p = page) => (await p.locator(".team-row.enemy .slot-name").allInnerTexts()).join(",");
  await openEmptyRoom();
  await open("/?top=aatrox&bot=jhin&vs=top:renekton,mid:ahri");
  await page.locator(".role-tab.role-MID").first().click();
  await page.waitForTimeout(200);
  for (const label of ["Pro Drafts", "Pro Builds", "Comp Library"]) {
    await page.locator(".nav a", { hasText: label }).first().click();
    await page.waitForFunction((l) => document.querySelector("main h1")?.textContent?.trim() === l, label, { timeout: 8000 }).catch(() => {});
  }
  await page.locator(".nav a", { hasText: "Draft Room" }).first().click();
  await page.locator(".team-row.ally .slot-name").first().waitFor({ timeout: 8000 }).catch(() => {});
  check("persistent room: back from other sections, every pick and the highlighted Mid tab remain",
    (await allyNames()) === "Aatrox,Jhin" && (await enemyNames()) === "Renekton,Ahri" && (await page.locator(".role-tab.role-MID.active").count()) === 1 && page.url().includes("top=aatrox"),
    `${await allyNames()} | ${await enemyNames()} | ${page.url()}`);
  await open("/");
  await page.reload({ waitUntil: "networkidle" });
  check("persistent room: a refresh of the bare room URL keeps the draft", (await allyNames()) === "Aatrox,Jhin" && (await enemyNames()) === "Renekton,Ahri", await allyNames());
  const reopened = await context.newPage();
  await reopened.goto(base + "/", { waitUntil: "networkidle" });
  check("persistent room: reopening the site in a new tab brings the draft back", (await allyNames(reopened)) === "Aatrox,Jhin" && (await enemyNames(reopened)) === "Renekton,Ahri", await allyNames(reopened));
  await reopened.close();
  await open("/?support=nautilus");
  check("persistent room: an explicit draft link wins over the stored draft", (await allyNames()) === "Nautilus" && (await enemyNames()) === "", await allyNames());
  // Never lose a draft silently (alan, 2026-12-08, UI audit C1): the replaced draft is offered back, enemy roles included.
  const prior = page.locator(".draft-prior");
  check("replaced draft: the room says which draft the link replaced", (await prior.count()) === 1 && /Aatrox, Jhin, 2 enemy/.test(await prior.textContent()), await prior.textContent().catch(() => "none"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  check("replaced draft: a refresh still offers it", (await prior.count()) === 1);
  await prior.locator("button", { hasText: "Restore my draft" }).click();
  await page.waitForTimeout(300);
  check("replaced draft: Restore brings back every pick on both teams", (await allyNames()) === "Aatrox,Jhin" && (await enemyNames()) === "Renekton,Ahri" && (await prior.count()) === 0, `${await allyNames()} / ${await enemyNames()}`);
  await open("/?add=support:nautilus");
  check("add link: one champion joins the draft in progress, nothing is replaced", (await allyNames()) === "Aatrox,Jhin,Nautilus" && (await enemyNames()) === "Renekton,Ahri" && (await prior.count()) === 0 && !/add=/.test(page.url()), `${await allyNames()} ${page.url()}`);
  await open("/?add=top:nautilus");
  check("add link: taking a locked slot offers the previous draft back", (await prior.count()) === 1 && (await allyNames()) === "Nautilus,Jhin", await allyNames());
  await prior.locator("button", { hasText: "Keep this one" }).click();
  await page.waitForTimeout(200);
  check("replaced draft: Keep this one dismisses the offer", (await prior.count()) === 0);
  await open("/?support=nautilus");
  await open("/");
  check("persistent room: the loaded link becomes the kept draft", (await allyNames()) === "Nautilus", await allyNames());
  await page.locator("button", { hasText: "Clear draft" }).click();
  await page.waitForTimeout(200);
  await open("/");
  check("persistent room: Clear draft empties the kept draft", (await allyNames()) === "" && (await enemyNames()) === "", `${await allyNames()} ${page.url()}`);
  await page.evaluate(() => localStorage.setItem("draft-room:board", JSON.stringify({ ally: { TOP: "aatrox", MID: "aatrox", JUNGLE: "not-a-champion" }, enemy: { BOT: "aatrox", SUPPORT: "lulu" } })));
  await open("/");
  check("persistent room: invalid or duplicate stored champions are dropped", (await allyNames()) === "Aatrox" && (await enemyNames()) === "Lulu", `${await allyNames()} | ${await enemyNames()}`);
  await page.evaluate(() => localStorage.removeItem("draft-room:board"));
}

// One-click lock (alan, 2026-12-08, audit H2): every row shows its Lock without hover or a preview, one click locks,
// and only a previewed row's Lock is gold.
{
  await open("/?bot=jhin&focus=support");
  const rows = page.locator(".recs .fit-role.role-SUPPORT .fit-row");
  await rows.first().waitFor({ timeout: 8000 }).catch(() => {});
  await page.mouse.move(0, 0);
  const state = () => page.evaluate(() => {
    const btns = [...document.querySelectorAll(".recs .fit-row .fit-lock-btn")];
    const seen = btns.filter((b) => { const s = getComputedStyle(b); return s.visibility === "visible" && s.display !== "none" && b.offsetWidth > 0; }).length;
    const gold = btns.filter((b) => getComputedStyle(b).backgroundColor !== "rgba(0, 0, 0, 0)").length;
    return { rows: btns.length, seen, gold };
  });
  const rest = await state();
  check("list lock: every row shows its Lock at rest, none of them gold", rest.rows > 0 && rest.seen === rest.rows && rest.gold === 0, JSON.stringify(rest));
  await rows.nth(1).locator(".fit-head .name").click();
  await page.locator(".fit-row.previewed").first().waitFor({ timeout: 8000 }).catch(() => {});
  // The Lock's fill fades in: at the instant the row becomes previewed it is still transparent, so wait for the colour.
  await page.waitForFunction(() => { const b = document.querySelector(".fit-row.previewed .fit-lock-btn"); return !!b && getComputedStyle(b).backgroundColor !== "rgba(0, 0, 0, 0)"; }, null, { timeout: 3000 }).catch(() => {});
  const shown = await state();
  check("list lock: a preview locks nothing and holds the only gold Lock", shown.gold === 1 && !/[?&]support=/.test(page.url()), `${JSON.stringify(shown)} ${page.url()}`);
  await rows.nth(1).locator(".fit-head .name").click();
  await rows.first().locator(".fit-lock-btn").click();
  await page.waitForFunction(() => /[?&]support=/.test(location.search), null, { timeout: 8000 }).catch(() => {});
  check("list lock: one click on a row's Lock locks it, no preview first", /[?&]support=/.test(page.url()), page.url());
}

// Candidate preview and comparison (alan, 2026-10-19): a row click previews and never locks; Lock, Shift+Enter or the
// comparison's Lock lock; up to three candidates side by side, kept in this tab and emptied by Clear draft.
{
  await page.evaluate(() => sessionStorage.removeItem("draft-room:compare"));
  await open("/?top=ksante&mid=ahri&bot=lucian&support=milio&focus=jungle");
  const rows = page.locator(".recs .fit-role.role-JUNGLE .fit-row");
  await rows.first().waitFor({ timeout: 8000 }).catch(() => {});
  const primary = await page.locator(".fit-filters button").allInnerTexts();
  check("compare: five filters stay buttons, the pro meta ones sit in one menu",
    primary.length === 5 && (await page.locator("[role=combobox][aria-label='Pro meta filters']").count()) === 1, primary.join(" | "));
  await rows.nth(0).locator(".fit-head .name").click();
  await page.locator(".cc-preview .cmp-effect, .fit-row.previewed .cmp-effect").first().waitFor({ timeout: 8000 }).catch(() => {});
  check("compare: a row click previews without locking",
    !/[?&]jungle=/.test(page.url()) && (await page.locator(".fit-row.previewed").count()) === 1 && /Preview · not locked/.test(await text(".cc-preview")) && /Plan/.test(await text(".cc-preview")),
    `${page.url()} | ${(await text(".cc-preview")).slice(0, 120)}`);
  for (const i of [0, 1, 2]) {
    if (i) await rows.nth(i).locator(".fit-head .name").click();
    await page.locator(".fit-row.previewed .fit-preview button", { hasText: /^Compare$/ }).click();
  }
  await page.locator(".cmp-table").waitFor({ timeout: 8000 }).catch(() => {});
  const cols = await page.locator(".cmp-table thead th").count();
  check("compare: three candidates side by side with a Lock each, nothing locked", cols === 4 && (await page.locator(".cmp-table .cmp-lock button").count()) === 3 && !/[?&]jungle=/.test(page.url()),
    `${cols - 1} columns | ${(await page.locator(".cmp-table tbody th").allInnerTexts()).join(", ")}`);
  await page.reload({ waitUntil: "networkidle" });
  check("compare: the comparison survives a refresh in this tab", (await page.locator(".cmp-table thead th").count()) === 4, await text(".cmp-head"));
  const fourth = rows.nth(3).locator(".fit-head .name");
  const who = (await fourth.innerText()).toLowerCase().replace(/[^a-z]/g, "");
  await fourth.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  const previewOnly = !/[?&]jungle=/.test(page.url()) && (await page.locator(".fit-row.previewed").count()) === 1;
  await page.keyboard.press("Shift+Enter");
  await page.waitForTimeout(400);
  check("compare: Enter previews, Shift+Enter locks, and the locked role's comparison closes",
    previewOnly && /[?&]jungle=/.test(page.url()) && (await page.locator(".cmp").count()) === 0, `${who} ${page.url()}`);
  await open("/?top=ksante&mid=ahri&bot=lucian&support=milio&focus=jungle");
  await rows.first().waitFor({ timeout: 8000 }).catch(() => {});
  await rows.nth(0).locator(".fit-head .name").click();
  await page.locator(".fit-row.previewed .fit-preview button", { hasText: /^Compare$/ }).click();
  await page.locator("button", { hasText: "Clear draft" }).click();
  await page.waitForTimeout(200);
  check("compare: Clear draft also clears the comparison", (await page.evaluate(() => sessionStorage.getItem("draft-room:compare"))) === null, "");
  await page.evaluate(() => localStorage.removeItem("draft-room:board"));
}

// Picker: a long list scrolls inside itself, not the page, and arrow keys keep the highlight in view
await open("/?bot=ziggs");
await page.locator('input[aria-label="TOP champion"]').click();
const topList = page.locator("#champs-TOP");
const lb = await topList.boundingBox();
await page.mouse.move(lb.x + 40, lb.y + 40);
await page.mouse.wheel(0, 300);
await page.waitForTimeout(300);
const pick = await topList.evaluate((el) => ({ h: el.clientHeight, sh: el.scrollHeight, top: el.scrollTop }));
check("TOP picker scrolls internally (max height, page stays put)", pick.sh > pick.h && pick.h <= 422 && pick.top > 0 && (await page.evaluate(() => scrollY)) === 0, JSON.stringify(pick));
for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowDown");
await page.waitForTimeout(200);
check("picker keeps the highlighted option visible", await page.evaluate(() => {
  const l = document.querySelector("#champs-TOP"), a = l?.querySelector('[aria-selected="true"]');
  if (!l || !a) return false; const r = a.getBoundingClientRect(), b = l.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
}), "");
await page.keyboard.press("Escape");
// Locked slot: one "Change" control; Escape keeps the pick, the picker's first row removes it
await open("/?jungle=chogath&bot=ziggs");
await page.locator(".draft-slot.role-JUNGLE .slot-change").click();
await page.keyboard.press("Escape");
const kept = await text(".draft-slot.role-JUNGLE .slot-name");
await page.locator(".draft-slot.role-JUNGLE .slot-change").click();
await page.locator(".picker-list li.remove").click();
await page.waitForTimeout(200);
check("Change keeps the pick on Escape; Remove clears it", /Cho'Gath/.test(kept) && (await page.locator(".draft-slot.role-JUNGLE .slot-name").count()) === 0 && !page.url().includes("jungle="), page.url());
// Slot controls (alan, 2026-12-08, audit M1): Change and a one-step remove show without hover; Backspace removes only
// from the focused slot itself, never while typing in a field or from another button.
{
  await open("/?top=aatrox&jungle=chogath&bot=ziggs");
  await page.mouse.move(0, 0);
  const seen = await page.evaluate(() => [...document.querySelectorAll(".draft-slot.locked")].map((s) => [".slot-change", ".slot-remove"].map((q) => {
    const el = s.querySelector(q); const st = el && getComputedStyle(el);
    return !!st && st.opacity === "1" && st.visibility === "visible" && st.display !== "none";
  }).join()).join(" "));
  check("slot: Change and remove show without hover", seen === "true,true true,true true,true", seen);
  await page.locator(".draft-slot.role-JUNGLE .slot-remove").click();
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName);
  check("slot: remove takes one click and focus lands in the emptied slot", !page.url().includes("jungle=") && page.url().includes("top=aatrox") && after === "JUNGLE champion", `${page.url()} ${after}`);
  await page.keyboard.type("ch");
  for (const k of ["Backspace", "Backspace", "Backspace", "Delete"]) await page.keyboard.press(k);
  await page.keyboard.press("Escape");
  await page.locator(".draft-slot.role-BOT .slot-change").focus();
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(150);
  check("slot: Backspace in a field or on another button removes nothing", page.url().includes("top=aatrox") && page.url().includes("bot=ziggs"), page.url());
  await page.keyboard.press("Escape");
  await page.locator(".draft-slot.role-TOP .slot-body").focus();
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(200);
  check("slot: Backspace on the focused slot removes its pick", !page.url().includes("top=") && page.url().includes("bot=ziggs"), page.url());
}
// A name that is already locked (alan, 2026-12-08): "Vi" + Enter with Vi locked used to lock Viktor (Anivia on the enemy
// side). Enter now locks nothing and a dimmed line says where Vi is; arrowing to another option still locks it.
await open("/?jungle=vi");
{
  await page.locator('input[aria-label="MID champion"]').fill("Vi");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const line = await page.locator(".draft-slot.role-MID .picker-list li.taken").textContent().catch(() => "");
  check("picker: Enter on a champion locked elsewhere locks nothing and says where it is",
    (await page.locator(".draft-slot.role-MID .slot-name").count()) === 0 && !page.url().includes("mid=") && /Vi · locked in Jungle/.test(line ?? ""), `${page.url()} ${line}`);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  check("picker: arrowing to another option after a locked name still locks it", page.url().includes("mid=viktor"), page.url());
  await page.locator('input[aria-label="Enemy TOP champion"]').fill("vi");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  check("picker: an enemy slot does not lock another champion for a locked name", !page.url().includes("vs="), page.url());
  await page.keyboard.press("Escape");
}
// Bans (alan, 2026-12-08, audit D1): type a name and press Enter to ban, up to ten; a ban leaves the candidate list and
// the pickers and changes no other row; it is kept in the link and this browser, and Clear draft's Undo brings it back.
{
  await open("/?bot=jhin&focus=support");
  const rows = () => page.$$eval(".recs .fit-role.role-SUPPORT .fit-row", (rs) => rs.map((r) => `${r.querySelector(".fit-lock")?.textContent}:${r.querySelector(".fit-score")?.textContent ?? ""}`));
  await page.locator(".recs .fit-row").first().waitFor({ timeout: 8000 }).catch(() => {});
  const before = await rows();
  const top = before[0]?.split(":")[0] ?? "";
  await page.locator(".ban-add input").click();
  for (const n of [top, "ahri"]) { await page.keyboard.type(n); await page.keyboard.press("Enter"); }
  await page.waitForFunction(() => document.querySelectorAll(".ban-chip").length === 2, null, { timeout: 8000 }).catch(() => {});
  const after = await rows();
  const kept = before.filter((r) => r.split(":")[0] !== top);
  check("bans: type and Enter bans, the field keeps focus, the link carries them", (await page.locator(".ban-chip").count()) === 2 && /[?&]ban=[a-z']+,ahri/.test(page.url())
    && (await page.evaluate(() => document.activeElement?.closest(".ban-add") !== null)), page.url());
  check("bans: a banned champion leaves the list and every other row is unchanged", after.length === before.length - 1 && after.join("|") === kept.join("|"), `${before.length} -> ${after.length}`);
  await page.keyboard.type("jhin");
  const lockedLine = (await page.locator("#ban-add-list li.taken").textContent().catch(() => "")) ?? "";
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await page.keyboard.type("ahri");
  const dupLine = (await page.locator("#ban-add-list li.taken").textContent().catch(() => "")) ?? "";
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  check("bans: a locked or already banned champion is refused and says why", /Jhin · locked in Bot/.test(lockedLine) && /Ahri · banned this draft/.test(dupLine) && (await page.locator(".ban-chip").count()) === 2, `${lockedLine} | ${dupLine}`);
  await page.locator(".draft-slot.role-MID").click();
  await page.locator(".draft-slot.role-MID input").fill("ahri");
  const slotLine = (await page.locator(".draft-slot.role-MID .picker-list li.taken").textContent().catch(() => "")) ?? "";
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  check("bans: a banned champion cannot be locked from a picker", /Ahri · banned this draft/.test(slotLine) && !/[?&]mid=/.test(page.url()), `${slotLine} ${page.url()}`);
  await open("/");
  await page.locator(".ban-chip").first().waitFor({ timeout: 8000 }).catch(() => {});
  check("bans: a bare room brings the bans back", (await page.locator(".ban-chip").count()) === 2 && /[?&]ban=/.test(page.url()), page.url());
  await page.locator(".ban-chip button").first().click();
  await page.waitForFunction(() => document.querySelectorAll(".ban-chip").length === 1, null, { timeout: 8000 }).catch(() => {});
  await page.locator(".role-tab.role-SUPPORT").click();
  await page.locator(".recs .fit-role.role-SUPPORT .fit-row").first().waitFor({ timeout: 8000 }).catch(() => {});
  check("bans: one ban is removed on its own and its champion returns to the list", /[?&]ban=ahri(&|$)/.test(page.url()) && (await rows()).join("|") === before.join("|"), page.url());
  await page.locator(".draft-head button", { hasText: "Clear draft" }).click();
  const cleared = (await page.locator(".ban-chip").count()) === 0 && !/[?&]ban=/.test(page.url());
  await page.locator(".draft-head button", { hasText: "Undo clear" }).click();
  await page.waitForTimeout(150);
  check("bans: Clear draft lifts them and Undo restores them with the picks", cleared && (await page.locator(".ban-chip").count()) === 1 && /bot=jhin/.test(page.url()) && /[?&]ban=ahri/.test(page.url()), page.url());
  await page.evaluate(() => localStorage.removeItem("draft-room:board"));
}
// Bans and the replaced draft together (alan, 2026-12-08): Restore my draft brings back the whole previous state, bans
// included; an add link keeps the bans, and lifts one only when it names that champion (then offers the draft back).
{
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  const ally = async () => (await page.locator(".team-row.ally .slot-name").allInnerTexts()).join(",");
  const foe = async () => (await page.locator(".team-row.enemy .slot-name").allInnerTexts()).join(",");
  const banned = async () => (await page.locator(".ban-chip").count());
  const state = async () => `${await ally()} / ${await foe()} / ${await banned()} banned / ${page.url().split("?")[1] ?? ""}`;
  const prior = page.locator(".draft-prior");
  await open("/?top=aatrox&bot=jhin&vs=mid:ahri,renekton&ban=vi,thresh&focus=support");
  await open("/?support=nautilus");
  check("bans + replaced draft: a shared link replaces the bans too and the offer names them", (await banned()) === 0 && /Aatrox, Jhin, 2 enemy, 2 banned/.test((await prior.textContent().catch(() => "")) ?? ""), (await prior.textContent().catch(() => "none")) ?? "");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  await prior.locator("button", { hasText: "Restore my draft" }).click();
  await page.waitForTimeout(300);
  const tab = (await page.locator(".role-tab[aria-selected='true']").first().textContent().catch(() => "")) ?? "";
  check("bans + replaced draft: Restore brings back both teams, enemy roles, the bans and the role tab", (await ally()) === "Aatrox,Jhin" && (await foe()) === "Renekton,Ahri" && (await banned()) === 2
    && /[?&]ban=vi,thresh/.test(page.url()) && /vs=mid:ahri,renekton/.test(page.url()) && /Support/i.test(tab) && (await prior.count()) === 0, `${await state()} tab=${tab}`);
  await open("/");
  check("bans + replaced draft: the restored draft survives a refresh", (await ally()) === "Aatrox,Jhin" && (await foe()) === "Renekton,Ahri" && (await banned()) === 2, await state());
  await open("/?add=support:nautilus");
  check("bans + add link: a free champion joins, bans stay, nothing is offered", (await ally()) === "Aatrox,Jhin,Nautilus" && (await banned()) === 2 && (await prior.count()) === 0 && /[?&]ban=vi,thresh/.test(page.url()), await state());
  await open("/?add=jungle:vi");
  check("bans + add link: adding a banned champion lifts that ban and offers the draft back", (await ally()) === "Aatrox,Vi,Jhin,Nautilus" && (await banned()) === 1 && (await prior.count()) === 1 && /[?&]ban=thresh(&|$)/.test(page.url()), await state());
  await prior.locator("button", { hasText: "Restore my draft" }).click();
  await page.waitForTimeout(300);
  check("bans + add link: Restore puts the ban back and frees the slot", (await ally()) === "Aatrox,Jhin,Nautilus" && (await banned()) === 2 && /[?&]ban=vi,thresh/.test(page.url()) && !/jungle=/.test(page.url()), await state());
  await open("/?add=mid:orianna,jungle:sejuani");
  check("bans + add link: a pair joins with the bans kept", (await ally()) === "Aatrox,Sejuani,Orianna,Jhin,Nautilus" && (await banned()) === 2 && (await prior.count()) === 0, await state());
  await open("/?top=aatrox&vs=ahri&ban=aatrox,ahri,vi,vi,nope");
  check("bans: a shared link cannot ban a champion it also locks", (await banned()) === 1 && (await page.locator(".ban-chip").first().getAttribute("title").catch(() => null)) !== undefined && (await ally()) === "Aatrox" && (await foe()) === "Ahri", await state());
  await prior.locator("button", { hasText: "Restore my draft" }).click();
  await page.waitForTimeout(300);
  await page.locator(".draft-head button", { hasText: "Clear draft" }).click();
  const empty = (await ally()) === "" && (await foe()) === "" && (await banned()) === 0;
  await page.locator(".draft-head button", { hasText: "Undo clear" }).click();
  await page.waitForTimeout(200);
  check("bans + replaced draft: Clear then Undo restores picks, enemies and bans", empty && (await ally()) === "Aatrox,Sejuani,Orianna,Jhin,Nautilus" && (await foe()) === "Renekton,Ahri" && (await banned()) === 2 && (await prior.count()) === 0, await state());
  await open("/");
  check("bans + replaced draft: the undone draft survives a refresh", (await ally()) === "Aatrox,Sejuani,Orianna,Jhin,Nautilus" && (await banned()) === 2, await state());
  await page.evaluate(() => { localStorage.removeItem("draft-room:board"); sessionStorage.removeItem("draft-room:replaced"); });
}
// Copy link (alan, 2026-12-08): the button confirms on itself and goes back; with nothing locked it explains why.
await open("/?jungle=vi&vs=mid:ahri");
{
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  const btn = page.locator(".copy-link");
  await btn.click();
  await page.waitForTimeout(200);
  const shown = (await btn.locator("span").first().textContent()) ?? "";
  const copied = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  await page.waitForTimeout(1700);
  const back = (await btn.locator("span").first().textContent()) ?? "";
  check("copy link: confirms on the button with the draft's link, then changes back", shown === "Copied" && /jungle=vi&vs=mid:ahri$/.test(copied) && back === "Copy link", `${shown} | ${copied} | ${back}`);
  // The header holds still (alan, 2026-12-08): neither button changes width when its label does.
  const widths = () => page.evaluate(() => [".draft-head .actions", ".copy-link"].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().width * 10) / 10));
  const idle = await widths();
  await btn.click();
  await page.waitForTimeout(100);
  const whileCopied = await widths();
  await page.getByRole("button", { name: "Clear draft", exact: true }).click();
  await page.waitForTimeout(100);
  const undoBtn = page.getByRole("button", { name: "Undo clear", exact: true });
  const offeredUndo = await undoBtn.count();
  // The counter text beside the buttons shortens when the enemy row empties, so compare the buttons themselves.
  const clearW = await page.evaluate(() => [...document.querySelectorAll(".draft-head .actions > button")].map((b) => Math.round(b.getBoundingClientRect().width * 10) / 10));
  if (offeredUndo) await undoBtn.click();
  await page.waitForTimeout(100);
  const afterUndo = await page.evaluate(() => [...document.querySelectorAll(".draft-head .actions > button")].map((b) => Math.round(b.getBoundingClientRect().width * 10) / 10));
  check("header: Copy link and Clear draft keep their width while their labels change",
    offeredUndo === 1 && idle.join() === whileCopied.join() && clearW.join() === afterUndo.join(), `${idle} | ${whileCopied} | ${clearW} | ${afterUndo}`);
}
// Tooltips need a moving mouse (alan, 2026-12-08; lib/hover-intent.ts): when the candidate list re-ranks under a mouse
// that is not moving, nothing opens on the row that arrived; the next movement opens it.
await page.setViewportSize({ width: 1440, height: 900 }); // wide enough that every row is one line, so rows line up
await open("/?jungle=vi&bot=caitlyn");
{
  // Rest the mouse on the second candidate, then add that champion to the enemy team by keyboard: its row leaves the
  // list, so the row below is certain to arrive under the mouse.
  const foe = ((await page.locator(".fit-row .fit-lock").nth(1).textContent()) ?? "").trim();
  const box = await page.locator(".fit-row .fit-toggle").nth(1).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x - 4, y - 4);
  await page.mouse.move(x, y);
  await page.waitForTimeout(600);
  const hovered = await page.locator(".popover.tip").count();
  const rowBefore = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest(".fit-row")?.querySelector(".fit-lock")?.textContent, [x, y]);
  await page.keyboard.press("Escape");
  await page.locator(".enemy-add-btn").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  await page.keyboard.type(foe);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  const rowAfter = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest(".fit-row")?.querySelector(".fit-lock")?.textContent, [x, y]);
  const still = await page.locator(".popover.tip").count();
  // The movement half only counts when a hinted control did arrive under the mouse (fonts can shift a row by a pixel or two).
  const onToggle = await page.evaluate(([px, py]) => !!document.elementFromPoint(px, py)?.closest(".fit-toggle"), [x + 2, y + 1]);
  await page.mouse.move(x + 2, y + 1);
  await page.waitForTimeout(600);
  const nudged = await page.locator(".popover.tip").count();
  check("tooltips: a re-ranked list opens nothing under a still mouse, and the next movement does",
    hovered === 1 && page.url().includes("vs=") && rowBefore === foe && !!rowAfter && rowAfter !== foe && still === 0 && (!onToggle || nudged === 1), `${hovered} | ${rowBefore} > ${rowAfter} | ${still} | ${onToggle} ${nudged} | ${page.url()}`);
  await page.mouse.move(2, 2);
  await page.setViewportSize({ width: 1280, height: 720 });
}
// Phone header (alan, 2026-12-08): Copy link and Clear draft sit in the same place at every pick count, and Undo
// appears exactly where Clear draft was; the header never changes height.
{
  const m = await browser.newPage({ viewport: { width: 320, height: 760 }, hasTouch: true, isMobile: true });
  const where = () => m.evaluate(() => [...document.querySelectorAll(".draft-btns > button"), document.querySelector(".draft-head")].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v)).join(","); }).join(" | "));
  const seen = [];
  for (const q of ["", "?jungle=vi&bot=caitlyn&vs=mid:syndra", "?top=aatrox&jungle=vi&mid=ahri&bot=caitlyn&support=nami&vs=top:gnar,jungle:sejuani,mid:syndra,bot:jhin,support:rell"]) {
    await m.goto(`${base}/${q}`, { waitUntil: "networkidle" });
    seen.push(await where());
  }
  await m.getByRole("button", { name: "Clear draft", exact: true }).click();
  await m.waitForTimeout(150);
  const undo = await m.getByRole("button", { name: "Undo clear", exact: true }).count();
  seen.push(await where());
  check("phone header: the two buttons and the header hold still from 0/5 to 5/5 and through Clear draft", undo === 1 && new Set(seen).size === 1, seen.join(" || "));
  await m.close();
}
// No sideways scroll at 320px (alan, 2026-12-08): the picker's spoken status line stays inside its slot at every pick
// count, and still carries its message.
{
  const m = await browser.newPage({ viewport: { width: 320, height: 760 }, hasTouch: true, isMobile: true });
  const wide = [];
  for (const q of ["", "?jungle=vi&bot=caitlyn&vs=top:gnar,jungle:sejuani,mid:syndra,bot:jhin,support:rell", "?jungle=vi&bot=caitlyn&mid=ahri&ban=zed,yasuo", "?top=aatrox&jungle=vi&mid=ahri&bot=caitlyn", "?top=aatrox&jungle=vi&mid=ahri&bot=caitlyn&support=nami"]) {
    await m.goto(`${base}/${q}`, { waitUntil: "networkidle" });
    const sw = await m.evaluate(() => document.documentElement.scrollWidth);
    if (sw > 320) wide.push(`${q} ${sw}`);
  }
  await m.goto(`${base}/?jungle=vi&bot=caitlyn&mid=ahri`, { waitUntil: "networkidle" });
  await m.locator(".draft-slot input").first().focus();
  await m.keyboard.type("Vi");
  await m.keyboard.press("Enter");
  await m.waitForTimeout(250);
  const said = await m.evaluate(() => [...document.querySelectorAll(".picker > [role=status]")].map((e) => e.textContent).find(Boolean) ?? "");
  check("phone 320: the Draft Room never scrolls sideways, and the picker still announces a locked name", wide.length === 0 && /locked in Jungle/.test(said), `${wide.join(" | ")} :: ${said}`);
  await m.close();
}
// Off buttons say why (alan, 2026-12-08): Clear draft on an empty board is focusable, does nothing, and its tip is the reason.
await open("/");
{
  // The stored board comes back into the address on load, so a reload would keep it: empty the store, then open the plain room.
  await page.evaluate(() => { localStorage.removeItem("draft-room:board"); sessionStorage.removeItem("draft-room:compare"); });
  await open("/");
  const clear = page.getByRole("button", { name: "Clear draft" });
  const off = await clear.getAttribute("aria-disabled");
  await clear.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(400);
  const tipText = await page.locator(".popover.tip").textContent().catch(() => "");
  await page.keyboard.press("Enter");
  check("off buttons: Clear draft on an empty board stays focusable, explains itself and does nothing",
    off === "true" && /Nothing to clear yet/.test(tipText ?? "") && (await page.locator("button", { hasText: "Undo clear" }).count()) === 0, `${off} | ${tipText}`);
  await page.keyboard.press("Escape");
}
// Drawer in the address (alan, 2026-12-08): the open drawer's champion, role and tab sit in the hash; a refresh reopens
// the same tab, and closing leaves the room's own query as it was.
await open("/?jungle=vi");
{
  await page.locator(".draft-slot.role-JUNGLE .slot-body").click();
  await page.locator(".drawer").waitFor({ timeout: 5000 }).catch(() => {});
  await page.locator(".drawer-tab", { hasText: "Pro" }).click();
  await page.waitForTimeout(300);
  const withTab = page.url();
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".drawer").waitFor({ timeout: 5000 }).catch(() => {});
  const reopened = await page.evaluate(() => { const d = document.querySelector(".drawer"); return d ? `${d.dataset.champ}/${d.dataset.tab}` : "closed"; });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  check("drawer: its champion and tab are in the address, a refresh reopens them and closing restores the page's own",
    /\?jungle=vi#champion=vi&role=jungle&tab=pro$/.test(withTab) && reopened === "vi/pro" && /\?jungle=vi$/.test(page.url()) && (await page.locator(".drawer").count()) === 0, `${withTab} | ${reopened} | ${page.url()}`);
  await page.evaluate(() => localStorage.removeItem("draft-room:board"));
}
// Alt+P goes to the board (alan, 2026-12-08, audit M6): it focuses the field of the role being picked and never fires
// while typing; "/" stays the browser's (Firefox quick find); "I'm playing" is one Tab stop whose arrows move focus
// without choosing a role.
{
  await open("/?top=aatrox&focus=mid");
  await page.locator(".draft-slot.locked").first().waitFor({ timeout: 8000 }).catch(() => {});
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  const at = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
  const slash = await page.evaluate(() => { const e = new KeyboardEvent("keydown", { key: "/", code: "Slash", bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return { taken: e.defaultPrevented, on: document.activeElement?.tagName }; });
  check("board key: / is left to the browser", !slash.taken && slash.on === "BODY", JSON.stringify(slash));
  await page.keyboard.press("Alt+p");
  check("board key: Alt+P focuses the field of the role being picked", (await at()) === "MID champion", await at());
  await page.keyboard.type("a/b");
  await page.keyboard.press("Alt+p");
  const typed = await page.evaluate(() => (document.activeElement instanceof HTMLInputElement ? document.activeElement.value : ""));
  check("board key: keys typed in a field stay in the field", typed.startsWith("a/b") && (await at()) === "MID champion", typed);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.evaluate(() => localStorage.removeItem("draft-room:my-role"));
  await page.locator(".my-role .seg button").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const moved = await page.evaluate(() => ({ on: document.activeElement?.textContent, role: localStorage.getItem("draft-room:my-role"), stops: [...document.querySelectorAll(".my-role .seg button")].filter((b) => b.tabIndex === 0).length }));
  check("I'm playing: one Tab stop, arrows move focus and choose nothing", moved.on === "Mid" && moved.role === null && moved.stops === 1, JSON.stringify(moved));
}
// My Role (alan, 2026-10-12): marks my slot, a teammate's lock stays put, my lock opens Pro Builds and the way back
// restores the draft. The preference is cleared afterwards.
await open("/?top=aatrox&vs=mid:ahri");
await page.locator(".my-role .seg button", { hasText: "Bot" }).click();
await page.locator(".my-role .check input").check();
await page.locator('input[aria-label="SUPPORT champion"]').fill("Bard");
await page.keyboard.press("Enter");
await page.waitForTimeout(500);
check("My Role: a teammate's lock stays in Draft Room", !page.url().includes("pro-builds") && (await page.locator(".draft-slot.mine.role-BOT").count()) === 1, page.url());
await page.locator(".draft-slot.role-BOT").click();
await page.locator('input[aria-label="BOT champion"]').fill("Jhin");
await page.keyboard.press("Enter");
await page.waitForURL(/pro-builds/, { timeout: 15000 }).catch(() => {});
const arrived = new URL(page.url());
await page.locator(".game-head").first().waitFor({ timeout: 15000 }).catch(() => {});
check("My Role: locking my champion opens its Pro Builds on every patch", arrived.pathname.endsWith("/pro-builds/")
  && arrived.searchParams.get("champion") === "jhin" && arrived.searchParams.get("role") === "BOT" && !arrived.searchParams.has("patch")
  && (await text(".builds-head h2")) === "Jhin", page.url());
await page.locator("a", { hasText: "Back to Draft Room" }).first().click();
await page.locator(".my-role").waitFor();
await page.waitForTimeout(400);
const backNames = (await page.locator(".team-row.ally .slot-name").allInnerTexts()).join(",");
check("My Role: Back to Draft Room restores the draft", backNames === "Aatrox,Jhin,Bard" && page.url().includes("vs=mid:ahri"), `${backNames} ${page.url()}`);
await page.evaluate(() => { localStorage.removeItem("draft-room:my-role"); localStorage.removeItem("draft-room:auto-builds"); });
// Champion icons load from Data Dragon in both themes; a failed icon falls back to initials
for (const theme of ["light", "dark"]) {
  await page.evaluate((t) => localStorage.setItem("theme", t), theme);
  await open("/?top=ambessa&jungle=skarner&mid=locke&bot=ziggs");
  await page.waitForTimeout(1500);
  // Icons inside a collapsed section load lazily when it opens, so only visible ones are checked.
  const icons = await page.evaluate(() => [...document.querySelectorAll(".champ[data-icon]")].filter((t) => !t.closest("details:not([open])")).map((t) => {
    const img = t.querySelector("img");
    return { champ: t.dataset.champ, ok: !!img && img.complete && img.naturalWidth > 0, fallback: t.dataset.icon === "failed" && !!t.querySelector(".mono")?.textContent };
  }));
  const bad = icons.filter((i) => !i.ok);
  check(`champion icons load (${theme})`, icons.length > 8 && bad.length === 0,
    `${icons.length - bad.length}/${icons.length} loaded${bad.length ? `; not loaded: ${[...new Set(bad.map((b) => b.champ))].join(", ")}` : ""}`);
  check(`icons that fail show initials (${theme})`, bad.every((b) => b.fallback), `${bad.filter((b) => b.fallback).length}/${bad.length} fell back`);
  if (shots) await page.screenshot({ path: `${shots}/draft-${theme}.png`, fullPage: true });
}
await page.evaluate(() => localStorage.removeItem("theme"));
// Theme toggle persists across reloads
await openEmptyRoom();
const before = await page.evaluate(() => document.documentElement.dataset.theme);
await page.locator(".theme-toggle").click();
// the theme flips inside a View Transition, a frame after the click
await page.waitForFunction((b) => document.documentElement.dataset.theme !== b, before, { timeout: 3000 }).catch(() => {});
const after = await page.evaluate(() => document.documentElement.dataset.theme);
await page.reload({ waitUntil: "networkidle" });
const persisted = await page.evaluate(() => document.documentElement.dataset.theme);
check("theme toggle switches and persists", before !== after && persisted === after, `${before} -> ${after}, after reload ${persisted}`);
await page.locator(".theme-toggle").click();
// Table states (alan, 2026-12-08, audit T1): the row whose drawer is open stays marked, a striped row still shows
// hover, and the sorted column's figures are strong all the way down.
{
  await open("/meta/");
  const row = page.locator(".priority-table tr.click-row").nth(1); // an even, striped row
  const surface = () => row.evaluate((tr) => `${getComputedStyle(tr.children[1]).backgroundColor} | ${getComputedStyle(tr.children[0]).boxShadow}`);
  const rest = await surface();
  await row.locator("td").nth(2).hover();
  await page.mouse.move(700, 401);
  await row.locator("td").nth(2).hover();
  await page.waitForTimeout(250);
  const hovered = await surface();
  check("tables: a striped row shows hover", hovered.split(" | ")[0] !== rest.split(" | ")[0], `${rest} / ${hovered}`);
  await row.locator(".champ-btn").first().click();
  await page.waitForSelector("[role=dialog]");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  const marked = await surface();
  const count = await page.$$eval(".priority-table tr.click-row", (rs) => rs.filter((tr) => getComputedStyle(tr.children[0]).boxShadow !== "none").length);
  check("tables: the row whose drawer is open keeps the selected surface and its rule, alone", marked !== rest && /1px 0px 0px 0px inset/.test(marked) && count === 1, `${marked} · ${count} marked`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  check("tables: closing the drawer clears the row", (await surface()) === rest && (await page.locator("style[data-drawer-row]").count()) === 0, await surface());
  const weights = await page.$$eval(".priority-table", ([t]) => { const th = t.querySelector("thead th:has(button.sort.active)"); const i = [...th.parentElement.children].indexOf(th); return [...t.querySelectorAll("tr.click-row")].slice(0, 5).map((tr) => [...tr.children].map((td, j) => (j === i ? "S" : "") + getComputedStyle(td).fontWeight).join(",")); });
  check("tables: only the sorted column's figures are strong", weights.length > 0 && weights.every((w) => w.split(",").every((x) => x.startsWith("S") ? x === "S600" : x !== "600")), weights[0]);
}
// Champion Pool stats and the Demacia Cup evidence set
{
  const rows = () => page.$$eval("tr.pool-row", (rs) => rs.map((r) => [...r.querySelectorAll("td")].map((td) => td.textContent.trim())));
  const rank = { Core: 0, Depth: 1, "Prepared / flex": 2 };
  await open("/pool/");
  let r = await rows();
  check("pool: default sort is pool tier", r.length > 50 && r.every((x, i) => i === 0 || rank[r[i - 1][2]] <= rank[x[2]]), `${r.length} rows`);
  await page.click(".seg button:has(.role-tag:text-is('MID'))"); r = await rows();
  check("pool: role filter", r.length > 0 && r.every((x) => x[1] === "MID"), `${r.length} MID rows`);
  await choose("[role=combobox][aria-label='Pool tier']", "core"); r = await rows();
  check("pool: tier filter", r.length > 0 && r.every((x) => x[2] === "Core"), `${r.length} rows`);
  await open("/pool/?event=demacia-cup-2026");
  r = (await rows()).filter((x) => !/No verified data/.test(x[8]));
  // Every row names Demacia and carries one status: "Ongoing" until the final is in, then none (the Cup finished Oct 17).
  const ongoing = r.filter((x) => /ongoing/i.test(x[8])).length;
  check("pool: tournament filter shows Demacia with one status on every row", r.length > 0 && r.every((x) => /Demacia Cup/.test(x[8])) && (ongoing === 0 || ongoing === r.length), `${r.length} rows, ${ongoing} ongoing`);
  await open("/pool/?patch=16.16");
  r = (await rows()).filter((x) => x[9] !== "—");
  check("pool: patch filter (old 16.16 link shows 26.16)", r.length > 0 && r.every((x) => x[9] === "26.16"), `${r.length} rows`);
  await open("/pool/");
  await page.fill("input[type=search]", "locke"); r = await rows();
  check("pool: search", r.length === 1 && r[0][0].replace(/, (press Enter for details|details shown)$/, "").endsWith("Locke"), r.map((x) => x[0]).join(", "));
  await page.fill("input[type=search]", "");
  for (const [label, i] of [["Picks", 3], ["Bans", 4], ["Presence", 5], ["Win rate", 6]]) {
    await page.click(`th button.sort:has-text("${label}")`);
    const n = (await rows()).map((x) => (x[i] === "—" ? null : parseFloat(x[i])));
    const k = n.findIndex((x) => x == null), vals = n.slice(0, k < 0 ? n.length : k);
    check(`pool: sort by ${label}`, vals.length > 0 && vals.every((x, j) => j === 0 || vals[j - 1] >= x) && n.slice(vals.length).every((x) => x == null), vals.slice(0, 4).join(", "));
  }
  await open("/pool/?q=braum");
  r = await rows();
  check("pool: no verified stats shows —", r.length === 1 && r[0][3] === "—" && r[0][6] === "—", r[0]?.join(" | "));
  await open("/pool/?q=ahri");
  r = await rows();
  // Demacia role picks are verified on Gol.gg since the daily refresh, so Ahri's total sits under MID, not "all roles".
  check("pool: a total placed in a role by its source is not marked all roles (Ahri MID)", r.length === 1 && r[0][1] === "MID" && /^\d/.test(r[0][3]) && !/all roles/.test(r[0][3]), r[0]?.join(" | "));
  await open("/pool/?q=galio");
  r = await rows();
  check("pool: role-specific rows stay separate (Galio top / mid)", r.length === 2 && new Set(r.map((x) => x[1])).size === 2, r.map((x) => x[1]).join(", "));
  await open("/pool/?q=locke");
  await page.click("tr.pool-row");
  const mine = await page.locator("tr.pool-detail .layer.clash").textContent();
  const pro = await page.locator("tr.pool-detail .layer.pro").textContent();
  check("pool: row detail keeps my pool apart from pro evidence", /Skarner/.test(mine) && !/Gol\.gg/.test(mine) && /Demacia Cup/.test(pro), "");
  check("pool: tournament stats, recorded games and observed pairings render apart", /Tournament stats/.test(pro) && /Recorded games/.test(pro) && /Observed pairings/.test(pro), "");
  await open("/meta/");
  const ev = await page.$$eval(".hub-events tbody tr", (rs) => rs.map((r) => r.textContent));
  // New tournaments (Worlds 2026 Play-In since 2026-10-16) join above: the archive stays last, completed.
  const evDem = ev.findIndex((t) => /Demacia Cup/.test(t)), evLck = ev.findIndex((t) => /LCK Playoffs/.test(t));
  check("meta: tournaments listed newest first, the LCK archive last and completed", ev.length >= 2 && evDem >= 0 && evDem < evLck && evLck === ev.length - 1 && /Completed/.test(ev[evLck]) && /Ongoing|Completed/.test(ev[0]), ev.map((t) => t.slice(0, 40)).join(" | "));
  // Pro priority (alan, 2026-10-12): one patch at a time, newest by default, presence first.
  const patchSel = (await page.locator(".priority .hub-tools [role=combobox]").first().textContent()) ?? "";
  check("meta: Pro priority defaults to the newest patch, never combined", /\(newest\)/.test(patchSel) && /only/.test(await text(".priority .section-header")), patchSel);
  const prioRows = () => page.$$eval(".priority-table tbody tr.click-row", (rs) => rs.map((r) => [...r.querySelectorAll("td")].map((td) => td.textContent.trim())));
  const games = Number(((await text(".priority-coverage")).match(/(\d+) games/) ?? [])[1]);
  // Sorted column (alan, 2026-12-08, audit L2): the column header carries aria-sort, never the button inside it.
  const sorted = await page.$$eval(".priority-table [aria-sort]", (els) => els.map((e) => `${e.tagName}:${e.getAttribute("aria-sort")}:${e.textContent.trim().slice(0, 8)}`));
  check("meta: the sorted Pro priority column is announced on its header", sorted.length === 1 && /^TH:descending:Presence/.test(sorted[0]), sorted.join(" | "));
  let pr = await prioRows();
  const presIdx = (await page.$$eval(".priority-table thead th", (ths) => ths.map((t) => t.textContent.trim()))).findIndex((h) => h.startsWith("Presence"));
  const pres = pr.map((c) => parseInt(c[presIdx], 10)).filter((x) => !Number.isNaN(x));
  check("meta: Pro priority sorted by presence, highest first", pres.length > 10 && pres.every((x, i) => i === 0 || x <= pres[i - 1]), pres.slice(0, 6).join(", "));
  const first = pr[0] ?? [];
  const [fp, fb] = [parseInt(first[2], 10), parseInt(first[3], 10)];
  check("meta: presence = (picks + bans) / games on the patch", games > 0 && Math.abs(Math.round(((fp + fb) / games) * 100) - parseInt(first[presIdx], 10)) <= 1, `${first.slice(0, 5).join(" | ")} of ${games}`);
  await page.click(".priority .seg.scroll button:has(.role-tag:text-is('JUNGLE'))");
  const jHead = await page.$$eval(".priority-table thead th", (ths) => ths.map((t) => t.textContent.trim()));
  check("meta: role tabs show role picks apart from champion-wide bans and presence", jHead.some((h) => /^Jungle picks/.test(h)) && jHead.some((h) => /Presence · all/.test(h)) && (await prioRows()).length > 0, jHead.join(", "));
  await open("/meta/?patch=26.16");
  const renata = (await prioRows()).find((c) => c[0].endsWith("Renata Glasc"));
  check("meta: LCK playoffs patch 26.16 from the Gol.gg table (Renata 8 picks, 1 ban, 22%, 63%)", /^8\b/.test(renata?.[2] ?? "") && /^1\b/.test(renata?.[3] ?? "") && renata?.includes("22%") && renata?.includes("63%"), renata?.join(" | "));
  check("meta: a tournament-table patch shows no side split or dates", /Gol\.gg table/.test(await text(".priority-coverage")), "");
  // Secondary research is folded, each section naming its count; Pro priority stays open
  await open("/meta/");
  const folded = await page.$$eval(".meta-hub > details.disclosure.section", (ds) => ds.map((d) => ({ open: d.open, s: d.querySelector("summary").textContent })));
  check("meta: comparison, pairings, recent drafts and notes are folded with counts", folded.length >= 5 && folded.every((d) => !d.open && /\d/.test(d.s)) && (await page.locator(".priority-table").isVisible()), folded.map((d) => d.s).join(" | "));
  await open("/meta/?view=changes");
  const moves = await text(".priority-changes");
  const span = (await text(".priority .toolbar .count")).match(/26\.(\d+).*→.*26\.(\d+)/);
  check("meta: Priority changes compare with the previous patch in percentage points", /pp/.test(moves) && !!span && Number(span[1]) < Number(span[2]), moves.slice(0, 80));
  await open("/meta/?patch=all");
  check("meta: All patches is an explicit, labelled choice", /All patches combined/.test(await text(".priority .section-header")), "");
// Data status (alan, 2026-12-08, audit M5): one line with the coverage counts and a chevron while every tracked
// tournament is finished; its breakdown opens from it. A live or pending tournament brings the full line back.
{
  await open("/pool/");
  const one = page.locator(".pro-freshness.one .fresh-line");
  if (await one.count()) {
    const line = ((await one.textContent()) ?? "").trim();
    await one.click();
    const card = page.locator(".popover .pop-kv").last();
    await card.waitFor({ timeout: 4000 }).catch(() => {});
    const rows = await card.locator("dt").allTextContents().catch(() => []);
    const n = Number((line.match(/(\d+) tournaments?/) ?? [])[1]);
    check("data status: one line with tournaments and games recorded, and a chevron", /^Data through \w{3} \d{1,2}, \d{4} · \d+ tournaments?, (all )?finished · \d+ of \d+ games recorded$/.test(line) && (await one.locator("svg").count()) === 1 && (await one.getAttribute("aria-expanded")) === "true", line);
    check("data status: the breakdown lists every tournament with its games", rows.includes("Last updated") && rows.length >= n + 1 && /\d+\/\d+ games recorded/.test((await card.textContent()) ?? ""), rows.join(" | "));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    check("data status: Escape closes the breakdown", (await one.getAttribute("aria-expanded")) === "false", "");
  } else {
    const full = (await text(".pro-freshness")) ?? "";
    check("data status: a live or pending tournament shows the full line", /Last updated: /.test(full) && /Ongoing|Not on Gol\.gg yet|games recorded/.test(full), full.slice(0, 160));
  }
}
  await open("/meta/");
  await page.locator(".priority-table .champ-link").first().click();
  const drawer = await page.locator(".drawer").textContent().catch(() => "");
  check("meta: champion drawer opens on Overview with Synergy, Pro evidence, Pro builds, Patch and Logic apart", /Synergy/.test(drawer) && /Pro evidence/i.test(drawer) && /Pro builds/.test(drawer) && /Patch/.test(drawer) && /Logic/.test(drawer) && /Open in Draft Room/.test(drawer), drawer.slice(0, 80));
  check("meta: the drawer has five tabs with counts", (await page.locator(".drawer-tab").allTextContents()).join("|").replace(/\d+/g, "").trim() === "Overview|Synergies|Pro|Builds|Patch", (await page.locator(".drawer-tab").allTextContents()).join("|"));
  await page.keyboard.press("Escape");
  // Pinned players in the drawer (alan, 2026-10-13): Ruler (Gol.gg id 685) has archived LCK Ashe bot games.
  await page.evaluate(() => localStorage.setItem("pro-builds:pinned-players", JSON.stringify(["685"])));
  await open("/meta/?patch=all");
  await page.locator(".priority-table .champ-link", { hasText: "Ashe" }).first().click();
  await page.locator(".dw-pinned").waitFor({ timeout: 8000 }).catch(() => {});
  const labels = await page.locator(".drawer .layer-label").allTextContents();
  const pinIdx = labels.findIndex((l) => /Pinned players/.test(l)), proIdx = labels.findIndex((l) => /Pro evidence/.test(l));
  check("drawer: a pinned player with games on the champion shows before Pro evidence (Ruler, Ashe)", pinIdx >= 0 && pinIdx < proIdx && /Ruler/.test(await text(".dw-pinned")), labels.join(" | "));
  // Creator lane tips on the card (alan, 2026-12-07): its own block after pinned players, credited with the moment.
  const against = await text(".dw-against");
  const againstHref = await page.locator(".dw-against .dw-tip-credit a").first().getAttribute("href").catch(() => null);
  const againstIdx = labels.findIndex((l) => /^Lane advice/.test(l));
  check("drawer: Ashe shows Lane advice (against: Watch, Window, Trick; playing: type and support) before Pro evidence, linked to its moment in the video", againstIdx > pinIdx && againstIdx < proIdx && /Playing against Ashe[\s\S]*Watch for[\s\S]*Volley[\s\S]*Window[\s\S]*Trick[\s\S]*Playing Ashe[\s\S]*Lane type[\s\S]*Support style/.test(against) && /TheRealRaven/.test(against) && /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+&t=127s$/.test(againstHref ?? ""), `${againstIdx} ${againstHref}`);
  await page.locator(".dw-pin .dw-row").first().click().catch(() => {});
  const pinGame = await page.locator(".dw-pin.open .dw-detail a.dw-row").first().getAttribute("href").catch(() => "");
  check("drawer: a pinned player's game opens that exact build (champion, role, game, player)", /champion=ashe&role=BOT&game=\d+&player=685/.test(pinGame ?? ""), pinGame);
  await page.keyboard.press("Escape");
  await page.evaluate(() => localStorage.removeItem("pro-builds:pinned-players"));
  await open("/synergies/bot/?champ=ezreal&view=pro");
  const karmaRow = await page.locator(".pro-table tr", { hasText: "Karma" }).first().innerText().catch(() => "");
  // Counted from every recorded game since alan's Synergies audit (2026-11-13): games, teams, W–L, each event with its patch, latest date.
  check("pro pairings show games, teams, events with patch and date (Ezreal + Karma)", /Karma\s+\d+\s+\d+\s+\d+–\d+\s+.*Demacia Cup 26\.18.*\s+\w{3} \d+/.test(karmaRow), karmaRow.replace(/\s+/g, " "));
}
// Dotted runs (alan, 2026-12-08, audit M4): at a width where tag lines wrap, no wrapped line opens with a "·", dots
// between items on a line still show, and the shifted runs add no sideways scroll.
{
  await page.setViewportSize({ width: 1024, height: 800 });
  await open("/comps/?kind=all");
  const dots = await page.evaluate(() => {
    const out = { runs: 0, wrapped: 0, leading: 0, clippedMid: 0 };
    for (const c of document.querySelectorAll(".shell-tags, .shell-evidence, .pro-freshness, .sig-line, .pn-meta")) {
      if (!c.offsetParent) continue;
      const kids = [...c.children].filter((k) => k.offsetParent && getComputedStyle(k, "::before").content !== "none");
      if (!kids.length) continue;
      out.runs++;
      const cs = getComputedStyle(c);
      const edge = c.getBoundingClientRect().left - parseFloat(cs.marginLeft);
      let prevTop = null;
      for (const k of kids) {
        const kr = k.getBoundingClientRect();
        const lineStart = prevTop === null || Math.abs(kr.top - prevTop) > 4;
        if (lineStart && prevTop !== null) out.wrapped++;
        prevTop = kr.top;
        const dotRight = kr.left + parseFloat(getComputedStyle(k, "::before").width);
        if (lineStart && (cs.clipPath === "none" || dotRight > edge + 0.6)) out.leading++;
        if (!lineStart && kr.left < edge - 0.5) out.clippedMid++;
      }
    }
    out.sideways = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return out;
  });
  check("dotted runs: no line opens with a separator dot", dots.runs > 0 && dots.leading === 0, JSON.stringify(dots));
  check("dotted runs: dots between items on a line are not clipped, and nothing scrolls sideways", dots.clippedMid === 0 && dots.sideways <= 0, JSON.stringify(dots));
  await page.setViewportSize({ width: 1280, height: 720 });
}
// Comp Library champion drawer
{
  await open("/comps/?kind=all");
  await page.evaluate(() => window.scrollTo(0, 400));
  const naut = page.locator("#mage-bot-siege .lu-champ", { hasText: "Nautilus" });
  await naut.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY);
  const rowBoxes = () => page.$$eval(".lu-slot", (rs) => rs.map((r) => { const b = r.getBoundingClientRect(); return `${Math.round(b.top + scrollY)},${Math.round(b.height)}`; }).join("|"));
  const rows0 = await rowBoxes();
  for (const b of await page.locator("#mage-bot-siege .lu-champ, #classic-front-to-back .lu-champ").all()) { await b.hover(); await page.waitForTimeout(30); }
  await naut.hover();
  await page.waitForTimeout(350);
  const nb = await naut.boundingBox(), cb = await page.locator(".hovercard:not(.leaving)").boundingBox().catch(() => null);
  // The card opens below (or above) the lineup: it must not cover the hovered champion or any comp-mate's portrait.
  const lineupBox = await page.locator("#mage-bot-siege .lineup").boundingBox();
  check("comps: hover card opens clear of the lineup, inside the viewport", !!cb && !!nb && (cb.y >= nb.y + nb.height || cb.y + cb.height <= lineupBox.y) && cb.y >= 0 && cb.y + cb.height <= 900, JSON.stringify(cb));
  check("comps: hovering champions never moves the lineup", (await rowBoxes()) === rows0, "");
  // Regression: the cursor resting exactly on the boundary between two champions must not open and close the card in a loop.
  const slots = page.locator("#mage-bot-siege .lu-slot");
  const r2 = await slots.nth(2).boundingBox();
  await page.evaluate(() => { window.__hc = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of [...m.addedNodes, ...m.removedNodes]) if (n.classList?.contains("hovercard")) window.__hc++; }).observe(document.body, { childList: true }); });
  const flips = [];
  for (const dy of [30, 50]) for (const dx of [-0.5, 0, 0.5]) {
    await page.mouse.move(r2.x + dx, r2.y + dy);
    await page.waitForTimeout(300);
    const a = await page.evaluate(() => window.__hc);
    await page.waitForTimeout(900);
    flips.push((await page.evaluate(() => window.__hc)) - a);
  }
  check("comps: cursor on a slot boundary never flickers the card", flips.every((n) => n === 0) && (await rowBoxes()) === rows0, flips.join(","));
  await page.mouse.move(r2.x + r2.width / 2, r2.y + 40);
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(250);
  check("comps: scrolling closes an open hover card", (await page.locator(".hovercard:not(.leaving)").count()) === 0, "");
  await page.evaluate((v) => window.scrollTo(0, v), y);
  await page.waitForTimeout(150);
  await naut.click();
  const drawer = page.locator(".drawer");
  await drawer.waitFor({ timeout: 5000 }).catch(() => {});
  const marks = await page.locator("#mage-bot-siege .lu-slot.has-saved .lu-name").allTextContents();
  check("comps: clicking Nautilus opens the drawer and marks Ziggs as Synergy", (await drawer.locator("h2").textContent()) === "Nautilus" && marks.includes("Ziggs"), marks.join(", "));
  // Each evidence block is its own, in order, and holds only its own source (alan, 2026-12-29): scripts/smoke-drawer-layers.mjs
  const { layerProblems } = await import("./smoke-drawer-layers.mjs");
  const mixed = await layerProblems(drawer);
  check("comps: drawer keeps Synergy, Counters, Lane advice, Pro and Logic separate", mixed.length === 0, mixed.join(" | "));
  await drawer.locator("[aria-label='Next champion']").click();
  check("comps: next moves through the comp in place", (await drawer.locator("h2").textContent()) === "Gnar" && page.url().endsWith("/comps/?kind=all"), page.url());
  await page.keyboard.press("Escape");
  // The drawer plays a short exit (--dur-panel-out) before it unmounts.
  await drawer.waitFor({ state: "detached", timeout: 1000 }).catch(() => {});
  const escDrawers = await drawer.count(), escY = await page.evaluate(() => scrollY);
  check("comps: Escape closes and keeps the scroll position", escDrawers === 0 && escY === y, `${escDrawers} drawer, scrollY ${escY} vs ${y}`);
  await naut.click();
  await page.goBack();
  await page.waitForTimeout(400);
  check("comps: Back closes the drawer without leaving the page", (await drawer.count()) === 0 && page.url().endsWith("/comps/?kind=all"), page.url());
  await naut.click();
  await drawer.locator("a", { hasText: "Open in Draft Room" }).click();
  await page.waitForURL(/\?support=nautilus/, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  check("comps: Open in Draft Room loads the champion in its role", /\/lol-drafting\/\?support=nautilus$/.test(page.url()) && /Nautilus/.test(await page.locator(".draft-slots").first().textContent()), page.url());
  await open("/comps/?kind=all");
  await page.locator("#mage-bot-siege .lu-champ", { hasText: "Nautilus" }).click();
  await page.locator(".drawer a", { hasText: "View in Champion Pool" }).click();
  await page.waitForURL(/champ=nautilus/, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  check("comps: View in Champion Pool opens that row", (await page.locator("tr.pool-row.open").textContent())?.includes("Nautilus") ?? false, page.url());
  // Draft-board cards: swaps stay hidden until asked for; a swap previews in place and resets.
  await open("/comps/");
  const yp = page.locator("#yunara-protect");
  check("comps: opens on Pro comps, with All and Template one click away",
    (await page.locator("[aria-label='Type'] button.active").textContent()) === "Pro" && (await page.locator(".shell.generalized").count()) === 0, "");
  check("comps: filters read Type All/Pro/Template and Difficulty All/Easy/Medium/Hard",
    (await page.locator("[aria-label='Type'] button").allTextContents()).join() === "All,Pro,Template"
    && (await page.locator("[aria-label='Difficulty'] button").allTextContents()).join() === "All,Easy,Medium,Hard", "");
  // Archetype rows (alan, 2026-10-26): every row shows its five champions without a click; details stay folded.
  const archRows = page.locator("article.archetype .arch-item");
  const fives = await archRows.evaluateAll((els) => els.map((e) => e.querySelectorAll(".arch-lineup .arch-pick").length));
  check("comps: every archetype row shows its five champions at once", fives.length > 1 && fives.every((n) => n === 5)
    && (await page.locator("article.archetype .arch-detail").count()) === 0, fives.join(","));
  check("comps: each card names its evidence sample", (await page.locator(".shell-grid > .shell .shell-evidence").count()) === (await page.locator(".shell-grid > .shell").count()), "");
  await page.fill(".comp-search", "anivia");
  await page.waitForTimeout(200);
  check("comps: champion search finds a champion inside an archetype's variations", (await page.locator("article.archetype").count()) === 1 && /q=anivia/.test(page.url()), page.url());
  await page.fill(".comp-search", "");
  await open("/comps/?kind=generalized#pro-83450-red");
  await page.waitForTimeout(400);
  const nested = await page.locator("#pro-83450-red").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight; }).catch(() => false);
  check("comps: a link to a comp inside an archetype opens its row even when a filter hides the card",
    nested && (await page.locator("#pro-83450-red .arch-detail").count()) === 1 && /kind=all/.test(page.url()), page.url());
  await open("/comps/");
  check("comps: five champions across, no swap lists or source links shown by default",
    (await yp.locator(".lu-slot").count()) === 5 && (await page.locator(".swap-menu").count()) === 0 && (await yp.locator(".shell-sources").count()) === 0, "");
  const rows = await page.locator(".shell-grid > .shell").evaluateAll((els) => {
    const by = {};
    for (const e of els) (by[Math.round(e.getBoundingClientRect().top)] ??= new Set()).add(Math.round(e.querySelector(".shell-actions").getBoundingClientRect().bottom));
    return Object.values(by).map((x) => [...x]);
  });
  check("comps: action rows line up across each grid row", rows.length > 0 && rows.every((r) => r.length === 1), JSON.stringify(rows));
  // Swaps count (alan, 2026-12-08, audit L3): faint at rest, never dimmed with opacity.
  check("comp library: the swaps count rests at full opacity", (await yp.locator(".lu-top .lu-swaps").evaluate((el) => getComputedStyle(el).opacity)) === "1");
  await yp.locator(".lu-top .lu-swaps").click();
  await yp.locator(".swap-menu .swap-item", { hasText: "Ambessa" }).click();
  await page.waitForTimeout(200);
  const variation = await yp.locator("a.btn", { hasText: "Open in Draft Room" }).getAttribute("href").catch(() => "");
  check("comps: picking a swap previews it with its own Draft Room link",
    (await yp.locator(".lu-top .lu-name").textContent()) === "Ambessa" && (await yp.locator(".shell-preview").count()) === 1 && /top=ambessa&jungle=pantheon/.test(variation ?? ""), variation ?? "");
  await yp.locator(".shell-preview button", { hasText: "Reset" }).click();
  check("comps: Reset restores the original comp", (await yp.locator(".lu-top .lu-name").textContent()) === "Rumble" && (await yp.locator(".shell-preview").count()) === 0, "");
  await yp.locator(".src-toggle", { hasText: "Details" }).click();
  check("comps: Details expands the full why plus the exact evidence and refresh status",
    /Gol\.gg game/.test((await yp.locator(".shell-sources").textContent()) ?? "") && /Why it works/.test((await yp.locator(".shell-details").textContent()) ?? ""), "");
  check("comps: the library shows its last addition", /Last addition: (\w{3} \d{1,2}, \d{4}|—)/.test((await page.locator(".pro-freshness").first().textContent()) ?? ""), "");
  const vt = page.locator(".var-toggle").first();
  if (await vt.count()) {
    await vt.click();
    const vs = page.locator(".shell-variations").first();
    check("comps: observed variations expand with their Gol.gg games", (await vs.count()) === 1 && (await vs.locator("a[href*='gol.gg/game/stats/']").count()) > 0, "");
    await vt.click();
  }
  check("comps: short job labels on the card, the full job kept in its title",
    (await yp.locator(".lu-top .lu-job").textContent()) === "Zone control" && (await yp.locator(".lu-top .lu-job").getAttribute("title")) === "Zone space and cut off exits", "");
}
// Champion Synergies: a champion with no saved record gets a Proposed profile (alan, 2026-10-10), notes inside their column
{
  await open("/synergies/mid/?champ=fizz");
  const prop = page.locator(".scout .layer.clash.proposed");
  const text = (await prop.first().textContent().catch(() => "")) ?? "";
  check("synergies: Fizz mid gets proposed jungle partners, labelled Proposed · kit-based", (await page.locator(".pick-rail a.active .rail-name").textContent().catch(() => "")) === "Fizz"
    && /Proposed jungle/.test(text) && /Proposed · kit-based/.test(text), text.slice(0, 120));
  const spill = await page.locator(".scout .prop-partner .chip-note").evaluateAll((els) => els.filter((e) => {
    const sec = e.closest(".scout-sec").getBoundingClientRect(), r = e.getBoundingClientRect();
    return r.right > sec.right + 1 || e.scrollWidth > e.clientWidth + 1;
  }).length);
  check("synergies: proposed reasons wrap inside their column", spill === 0, `${spill} overflowing`);
  await open("/synergies/support/?champ=nami");
  const conf = (await page.locator(".scout .layer.clash:not(.proposed)").first().textContent().catch(() => "")) ?? "";
  check("synergies: Support tab keeps Saved synergy (Nami with Corki) apart from Proposed", /Saved synergy/.test(conf) && /Corki/.test(conf) && (await page.locator(".scout .layer.clash.proposed").count()) === 1, conf.slice(0, 80));
}
// Top draft usage (alan, 2026-10-13): blind / response from the rebuilt draft order, matchups open their game in place,
// saved grade and pro usage side by side, Draft Room labels only.
{
  await open("/synergies/top/?champ=jax&view=matchups&patch=26.18");
  const head = (await page.locator(".top-report .scout-meta").textContent().catch(() => "")) ?? "";
  check("top: header shows the saved grade beside observed usage", /Saved blind grade/.test(head) && /(Blind|Response) \d+\/\d+/.test(head), head.slice(0, 120));
  await page.locator(".pair-list > li > button", { hasText: "Olaf" }).first().click();
  await page.locator(".pair-list .top-games > li > button", { hasText: "LGD" }).first().click();
  const game = (await page.locator(".top-game").first().textContent().catch(() => "")) ?? "";
  check("top: Jax into Olaf opens BNK FearX vs LGD with first pick, both picks and no counter claim",
    /BNK FearX.*picked first/.test(game) && /pick 7 of 10/.test(game) && (await page.locator(".top-game .draft-seq li").count()) === 10 && !/Supported counter/.test(game), game.slice(0, 160));
  check("top: the open game links to its builds", (await page.locator(".top-game a[href*='/pro-builds/']").count()) === 2, "");
  // Which tops lean response moves as games arrive, so the filters are checked against each other: Response and Blind
  // never share a champion, and Rumble (blind-leaning on 26.18) is never a response.
  const railFor = async (label) => {
    await page.locator(".top-use button", { hasText: label }).first().click();
    await page.waitForTimeout(300);
    return page.locator(".pick-rail .rail-name").allTextContents();
  };
  const responses = await railFor("Response"), blinds = await railFor("Blind");
  check("top: Response and Blind filters split the tops (Rumble never a response)", responses.length > 0 && blinds.length > 0 && !responses.some((n) => blinds.includes(n)) && !responses.includes("Rumble"), `${responses.join(",")} | ${blinds.join(",")}`);
  // Draft Room labels read the newest patch with 10+ classified top selections (defaultTopPatch), and which top was
  // picked into which enemy changes as pro games are imported (the fixed Rumble / Jayce / Olaf fixtures went stale when
  // 26.20 became that patch, alan 2026-10-23). So the expectation is read from the site's own Synergies Top report on
  // that patch: a recorded response with its full draft, which the Draft Room must label exactly, and an enemy no team
  // answered, which must get no label. The list shows 12 rows before "Show all", so every visit reads the whole list.
  // A live smoke check verifies behaviour against the current data; fixed champion scenarios belong in the unit tests
  // with synthetic fixtures.
  const openTop = async (q) => {
    await open(`/?jungle=vi&focus=TOP${q}`);
    const more = page.locator(".fit-more");
    if (await more.count()) {
      const shown = await page.locator(".fit-row").count();
      await more.first().click();
      await page.waitForFunction((n) => document.querySelectorAll(".fit-row").length > n, shown, { timeout: 5000 }).catch(() => {});
    }
  };
  await openTop("");
  const tip = (await page.locator(".fit-row .sig.usage").first().getAttribute("title").catch(() => "")) ?? "";
  const labelPatch = /Patch (\d+\.\d+)/.exec(tip)?.[1];
  check("draft room: TOP usage labels name the pro-game patch they read", !!labelPatch, tip.slice(0, 120));
  await open(`/synergies/top/?patch=${labelPatch}`);
  const railTops = await page.locator(".pick-rail ul li a").evaluateAll((as) => as.map((a) => ({ id: new URL(a.href).searchParams.get("champ"), name: a.querySelector(".rail-name")?.textContent?.trim() })));
  const byName = (name) => railTops.find((r) => r.name === name)?.id;
  const responders = await railFor("Response");
  let found;
  for (const name of responders.slice(0, 8)) {
    const id = byName(name);
    if (!id) continue;
    await open(`/synergies/top/?champ=${id}&view=matchups&patch=${labelPatch}`);
    const li = page.locator(".scout-sec").filter({ hasText: new RegExp(`^\\s*${name} picked into`) }).locator(".pair-list > li").first();
    if (!(await li.count())) continue;
    const enemyName = ((await li.locator(".pl-name").textContent()) ?? "").trim();
    const games = Number(/(\d+) games?/.exec((await li.textContent()) ?? "")?.[1]);
    await li.locator("> button").click();
    await li.locator(".top-games > li > button").first().click();
    const evidence = (await page.locator(".top-game").first().textContent().catch(() => "")) ?? "";
    found = { top: name, enemy: enemyName, enemyId: byName(enemyName), games, picks: await page.locator(".top-game .draft-seq li").count(), turn: /pick \d+ of 10/.test(evidence) };
    break;
  }
  check(`top: on patch ${labelPatch} the report records a top picked into a revealed enemy top, with its full draft`,
    !!found && found.picks === 10 && found.turn && found.games > 0 && !!found.enemyId, JSON.stringify(found ?? responders));
  if (found?.enemyId) {
    await openTop(`&vs=top:${found.enemyId}`);
    const rows = await page.locator(".fit-row").evaluateAll((els) => els.map((r) => ({ name: r.querySelector(".name")?.textContent?.trim(), usage: [...r.querySelectorAll(".sig.usage")].map((s) => s.textContent.trim()) })));
    const mine = rows.find((r) => r.name === found.top);
    const shown = rows.filter((r) => r.usage.length);
    check("draft room: with that enemy top locked, the top's row says Picked into it with the recorded game count",
      !!mine && mine.usage.includes(`Picked into ${found.enemy} · ${found.games}`), `${found.top} into ${found.enemy} · ${found.games}: ${JSON.stringify(shown)}`);
    check("draft room: every Picked into label names the locked enemy top and nothing else",
      rows.every((r) => r.usage.every((u) => !/^Picked into/.test(u) || u.startsWith(`Picked into ${found.enemy} ·`))), JSON.stringify(shown));
  }
  // An enemy top no team answered on that patch: the report says so and the Draft Room invents no label for it.
  let quiet;
  for (const r of railTops.filter((x) => x.id && x.id !== found?.enemyId).slice(0, 10)) {
    await open(`/synergies/top/?champ=${r.id}&view=matchups&patch=${labelPatch}`);
    const sec = (await page.locator(".scout-sec").filter({ hasText: new RegExp(`^\\s*Picked into ${r.name}`) }).textContent().catch(() => "")) ?? "";
    if (/No team picked its top after this champion was revealed/.test(sec)) { quiet = r; break; }
  }
  if (quiet) {
    await openTop(`&vs=top:${quiet.id}`);
    const usage = await page.locator(".fit-row .sig.usage").allTextContents();
    check(`draft room: ${quiet.name}, whom no team answered on ${labelPatch}, gets no Picked into label`,
      (await page.locator(".fit-row").count()) > 0 && usage.every((u) => !/^Picked into/.test(u)), usage.join("|") || "(no usage labels)");
  } else check("top: the report lists at least one enemy top no team answered on the label patch", false, railTops.slice(0, 10).map((r) => r.name).join(","));
}
// Mid, Bot and Support draft usage (alan, 2026-10-13): All patches by default, a chosen patch kept while browsing, an
// explicit URL patch wins; Mid shows the enemy jungler as context; Bot and Support read the bot lane as a duo.
{
  await open("/synergies/mid/?champ=ryze&view=usage");
  const usage = (await page.locator(".top-report").textContent().catch(() => "")) ?? "";
  check("mid: Ryze opens on All patches with blind counts, the enemy jungler as context and a per-patch table",
    (await page.locator(".top-tools [aria-label=Patch]").getAttribute("data-value")) === "all" && /All patches \(26\.\d+–26\.\d+\)/.test(usage)
    && /Blind\s*\d+\/\d+/.test(usage) && /After enemy jungler/.test(usage) && (await page.locator(".by-patch tbody tr").count()) >= 2, usage.slice(0, 160));
  await choose(".top-tools [aria-label=Patch]", "26.18");
  await page.locator("nav.tabs a", { hasText: "Support" }).click();
  await page.waitForURL(/synergies\/support\//);
  await page.waitForTimeout(300);
  check("synergies: a chosen patch is kept when switching roles", /patch=26\.18/.test(page.url()), page.url());
  await open("/synergies/bot/?champ=yunara&view=duo&patch=26.16");
  check("synergies: an explicit URL patch wins over the kept one", /patch=26\.16/.test(page.url()) && (await page.locator(".top-tools [aria-label=Patch]").getAttribute("data-value")) === "26.16", page.url());
  await choose(".top-tools [aria-label=Patch]", "all");
  await open("/synergies/bot/?champ=yunara&view=duo");
  const duo = (await page.locator(".top-report").textContent().catch(() => "")) ?? "";
  check("bot: Yunara's Duo drafting lists Yunara + Lulu and a repeated response into Lucian + Milio, never a counter",
    /Yunara \+ Lulu/.test(duo) && (await page.locator(".duo-list > li", { hasText: "Lucian + Milio" }).filter({ hasText: "Repeated response" }).count()) >= 1 && !/Supported counter/.test(duo) && !/patch=/.test(page.url()), page.url());
  await page.locator(".duo-btn", { hasText: "Yunara + Lulu" }).click();
  await page.locator(".duo-games > li > button").first().click();
  const g = (await page.locator(".duo-games .top-game").first().textContent().catch(() => "")) ?? "";
  check("bot: a duo game opens with first pick, the ten picks and what the pick could see", /picked first|not marked/.test(g) && /Enemy ADC/.test(g), g.slice(0, 160));
  check("bot: the open duo game lists the bot lane in draft order with each duo's construction", (await page.locator(".duo-games .bot-seq li").count()) >= 2 && /Bot lane in draft order/.test(g), g.slice(0, 160));
  // Draft Room labels read the newest patch with 10+ classified selections, so the duo that shows depends on the data:
  // try a known response on each recent patch (26.18 Demacia, 26.20 Worlds Play-In); a label only ever names the locked duo.
  const supSeen = [];
  for (const [bot, adc, support, label] of [["yunara", "lucian", "milio", "Lucian \\+ Milio"], ["xayah", "yunara", "lulu", "Yunara \\+ Lulu"]]) {
    await open(`/?bot=${bot}&vs=bot:${adc},support:${support}&focus=SUPPORT`);
    const more = page.locator(".fit-more");
    if (await more.count()) { await more.first().click(); await page.waitForTimeout(200); }
    const sup = (await page.locator(".fit-row .sig.usage").allTextContents()).join("|");
    supSeen.push({ sup, ok: new RegExp(`Picked into ${label} · \\d+`).test(sup), clean: (sup.match(/Picked into [^|·]+ \+ [^|·]+/g) ?? []).every((t) => new RegExp(label).test(t)) });
  }
  check("draft room: with the enemy bot lane locked, SUPPORT rows say which duos were picked into it", supSeen.some((x) => x.ok) && supSeen.every((x) => x.clean), supSeen.map((x) => x.sup).join(" || "));
}
// Jungle: Mid/Jungle order (who was picked first), partners open their games, the enemy board at the pick
{
  await open("/synergies/jungle/?champ=jarvan-iv&view=mates");
  const line = (await page.locator(".mate-table").first().locator("xpath=..").locator("p.small").textContent().catch(() => "")) ?? "";
  check("jungle: Mid/Jungle says how often the jungler was picked before its mid", /Picked before its mid in \d+\/\d+/.test(line), line.slice(0, 120));
  await page.locator(".mate-table .duo-btn").first().click();
  check("jungle: a Mid/Jungle pair opens its games", (await page.locator(".mate-table .duo-open .top-games > li").count()) >= 2, "");
  await open("/synergies/jungle/?champ=chogath&view=matchups");
  check("jungle: Matchups lists the enemy board at the pick as composition context", /potential composition responses/.test((await page.locator("main").textContent()) ?? ""), "");
  await open("/?mid=syndra&focus=JUNGLE");
  const mate = (await page.locator(".fit-row .sig.mate").allTextContents()).join("|");
  check("draft room: with a mid locked, Jungle rows link their pro games with that mid", /With Syndra · \d+ games?/.test(mate), mate.slice(0, 120));
  const href = (await page.locator(".fit-row .sig.mate").first().getAttribute("href").catch(() => "")) ?? "";
  check("draft room: the Mid/Jungle label opens the pair on the Jungle page", /synergies\/jungle\/\?champ=[a-z-]+&view=mates&mate=syndra/.test(href), href);
  // The themed tip parks a title while its element is hovered or focused: move the pointer off the rows first (the
  // previous page's click can leave it resting on this label).
  await page.mouse.move(0, 0);
  await page.locator(".fit-row .sig.mate").first().evaluate((el) => el.blur());
  await page.waitForTimeout(150);
  const tip = (await page.locator(".fit-row .sig.mate").first().getAttribute("title").catch(() => "")) ?? "";
  check("draft room: the Mid/Jungle hover separates every recorded game from the narrower Pro label", /^Every recorded pro game with Syndra at mid/.test(tip) && tip.includes("The Pro label is narrower"), tip.slice(0, 120));
}
// Champion Synergies: hover card on desktop, drawer on click
{
  await open("/synergies/bot/?champ=caitlyn&view=pro");
  check("synergies: rail marks the selected pick", (await page.locator(".pick-rail a.active .rail-name").textContent().catch(() => "")) === "Caitlyn", "");
  check("synergies: sources start collapsed", (await page.locator(".scout-sources").count()) === 1 && !(await page.locator(".scout-sources").evaluate((d) => d.open)), "");
  await page.locator(".pick-rail input[type=search]").fill("nami");
  const railNames = await page.locator(".pick-rail .rail-name").allTextContents();
  check("synergies: rail search matches partners (nami -> Corki)", railNames.includes("Corki") && !railNames.includes("Caitlyn"), railNames.join(","));

  await open("/synergies/bot/?champ=sivir");
  const lulu = page.locator(".pick-card .champ-btn", { hasText: "Lulu" }).first();
  await lulu.hover();
  // The pointer can cross a neighbouring champion on its way (hover cards swap in place): wait for Lulu's own card.
  const card = await page.locator(".hovercard", { hasText: "Lulu" }).waitFor({ timeout: 3000 }).then(() => page.locator(".hovercard:not(.leaving)").textContent()).catch(() => page.locator(".hovercard:not(.leaving)").textContent().catch(() => ""));
  check("synergies: hovering Lulu shows Synergy · Default with Sivir", /Lulu/.test(card) && /Synergy · Default/.test(card) && /Peel 3/.test(card), card.slice(0, 120));
  await lulu.click();
  await page.locator(".drawer").waitFor({ timeout: 3000 }).catch(() => {});
  check("synergies: clicking a champion opens the drawer", (await page.locator(".drawer h2").textContent().catch(() => "")) === "Lulu" && (await page.locator(".hovercard:not(.leaving)").count()) === 0, "");
  await page.keyboard.press("Escape");
}
// Mobile navigation
await page.setViewportSize({ width: 390, height: 844 });
await open("/pool/");
const hiddenBefore = await page.locator("aside.sidebar").evaluate((e) => getComputedStyle(e).visibility);
await page.locator(".menu-btn").click();
await page.waitForTimeout(250);
await page.locator(".nav a", { hasText: "Meta / Research" }).click();
await page.waitForFunction(() => document.querySelector("main h1")?.textContent?.trim() === "Meta / Research", null, { timeout: 8000 }).catch(() => {});
check("mobile menu opens and navigates", hiddenBefore === "hidden" && (await h1()) === "Meta / Research", `sidebar ${hiddenBefore} -> ${page.url()}`);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("no horizontal page scroll at 390px", overflow <= 0, `${overflow}px`);
await open("/pool/");
await page.locator("tr.pool-row").first().click();
const poolOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("pool at 390px with a row open: any scroll stays inside the table", poolOverflow <= 0, `${poolOverflow}px`);
await open("/?top=ambessa&bot=ziggs&vs=renekton,,,sivir,lulu");
const draftOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("draft room at 390px: slots scroll inside their rows, no page overflow", draftOverflow <= 0, `${draftOverflow}px`);
// Phone Comp Check summary: one line naming what the draft is missing, pinned while scrolling, jumps to the full read
{
  await open("/?top=ambessa&jungle=skarner&mid=ahri&bot=sivir&vs=renekton,,,ezreal,karma");
  const line = (await text(".cc-summary-board")).replace(/\s+/g, " ");
  check("phone Comp Check summary names the open role's needs, never a score", /^Comp Check.*Needs /.test(line) && !/\d+\s*\/\s*\d+/.test(line.replace(/AD \/ AP/, "")), line);
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(400);
  const pinned = await page.locator(".draft-mini.show .cc-summary-mini").isVisible();
  check("phone Comp Check summary stays pinned while scrolling candidates", pinned, "");
  await page.locator(".draft-mini.show .cc-summary-mini").click();
  await page.waitForTimeout(900);
  const cc = await page.locator("#comp-check").boundingBox();
  check("tapping the summary jumps to the full Comp Check", !!cc && cc.y < 300, JSON.stringify(cc));
  await open("/?bot=sivir");
  check("phone Comp Check summary waits for two picks", /Read starts at two picks/.test(await text(".cc-summary-board")), await text(".cc-summary-board"));
}
{
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await m.goto(base + "/synergies/bot/?champ=sivir", { waitUntil: "networkidle" });
  await m.locator(".pick-card .champ-btn", { hasText: "Lulu" }).first().tap();
  await m.waitForTimeout(400);
  check("synergies at 390px: a tap opens the drawer directly", (await m.locator(".drawer").count()) === 1 && (await m.locator(".hovercard:not(.leaving)").count()) === 0, "");
  // Phone tap targets (alan, 2026-12-08, audit M7): a tap at the edge of a sort header's cell sorts, the swaps count
  // and lane links are at least 24px tall to a finger, and the Comp Library search field is 32px.
  await m.keyboard.press("Escape");
  await m.goto(base + "/meta/", { waitUntil: "networkidle" });
  const head = m.locator(".priority-table th", { hasText: "Picks" }).first();
  await head.scrollIntoViewIfNeeded();
  const hb = await head.boundingBox();
  await m.touchscreen.tap(hb.x + hb.width - 4, hb.y + 3);
  await m.waitForTimeout(400);
  check("phone targets: a tap in the corner of a header cell sorts by that column", /Picks ↓/.test(await m.locator(".priority-table thead").innerText()), await m.locator(".priority-table thead").innerText());
  await m.goto(base + "/comps/?kind=all", { waitUntil: "networkidle" });
  const reach = (sel) => m.locator(sel).first().evaluate((el) => { const a = getComputedStyle(el, "::after"); const b = el.getBoundingClientRect(); return a.content !== "none" && a.position === "absolute" ? b.height - parseFloat(a.top) - parseFloat(a.bottom) : b.height; });
  const targets = { swaps: await reach(".lu-swaps"), search: await reach(".comp-search") };
  await m.goto(base + "/?top=jax&vs=renekton", { waitUntil: "networkidle" });
  // Unconfirmed enemy role on phones (alan, 2026-12-08, audit L4): the role line is hidden at this width, so the slot
  // carries a "?" and says so in its name; a confirmed slot has neither. Not a border style alone.
  const unsure = await m.$$eval(".team-row.enemy .draft-slot.locked", (els) => els.map((s) => { const q = s.querySelector(".slot-unsure"); return { prov: s.classList.contains("provisional"), mark: !!q && getComputedStyle(q).display !== "none" && q.getBoundingClientRect().width >= 12, said: /role not confirmed/.test(s.querySelector(".slot-body").textContent), h: Math.round(s.getBoundingClientRect().height) }; }));
  check("phone enemy slots: an unconfirmed role shows a ? and says so, a confirmed one does not", unsure.length === 1 && unsure.every((x) => x.prov === x.mark && x.prov === x.said && x.h <= 60), JSON.stringify(unsure));
  targets.lane = await reach(".lane-read");
  targets.link = await reach(".lane-reads-more a");
  check("phone targets: swaps, search, lane reads and lane links are 24px or taller", Object.values(targets).every((h) => h >= 24) && targets.search >= 32, JSON.stringify(targets));
  // A champion's name never loses its first letter (alan, 2026-12-08): on phones a full enemy row used to sit 12px left
  // of its slots, which cut "Renekton" to "enekton". Every name and portrait starts inside its slot, on both teams and
  // for confirmed and likely roles; a name too long for the slot ends in an ellipsis.
  await m.goto(base + "/?mid=heimerdinger&vs=top:renekton,jarvan-iv,yone,bot:ezreal,karma", { waitUntil: "networkidle" });
  const slots = await m.$$eval(".team-row .draft-slot.locked", (els) => els.map((s) => {
    const n = s.querySelector(".slot-name"), sr = s.getBoundingClientRect(), nr = n.getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents(n);
    const ir = (s.querySelector("img") ?? n).getBoundingClientRect();
    return { name: n.textContent, in: nr.left >= sr.left && range.getBoundingClientRect().left >= nr.left - 0.5 && ir.left >= sr.left && ir.right <= sr.right, cut: n.scrollWidth > n.clientWidth, dots: getComputedStyle(n).textOverflow };
  }));
  check("phone slots: every champion name and portrait starts inside its slot, long names end in an ellipsis", slots.length === 6 && slots.every((x) => x.in && (!x.cut || x.dots === "ellipsis")) && slots.some((x) => x.name === "Renekton" && !x.cut),
    JSON.stringify(slots.filter((x) => !x.in || x.cut)));
  await m.close();
}
await open("/comps/");
await page.locator(".lu-champ").first().click();
await page.waitForTimeout(400); // let the slide-up finish
const sheet = await page.locator(".drawer").boundingBox().catch(() => null);
const sheetOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("comps at 390px: drawer is a bottom sheet with no page overflow", !!sheet && sheet.width === 390 && sheet.y > 100 && Math.round(sheet.y + sheet.height) === 844 && sheetOverflow <= 0, JSON.stringify(sheet));
await page.setViewportSize({ width: 1440, height: 900 });
// Fonts: Space Grotesk (titles, nav, champion names) and Inter (body) load from this site, never from a font CDN
await openEmptyRoom();
const fonts = await page.evaluate(async () => {
  await document.fonts.ready;
  const h1 = getComputedStyle(document.querySelector("main h1")).fontFamily;
  const body = getComputedStyle(document.body).fontFamily;
  // next/font gives the self-hosted face a generated family name; read it from the variable the layout sets
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-grotesk").split(",")[0].trim().replace(/['"]/g, "");
  const grotesk = [...document.fonts].filter((f) => f.status === "loaded" && f.family.replace(/['"]/g, "") === family).map((f) => f.family);
  const cdn = [...document.querySelectorAll('link[rel="stylesheet"], link[rel="preconnect"]')].map((l) => l.href).filter((h) => /typekit|fonts\.googleapis|fonts\.gstatic/.test(h));
  const preload = [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => l.href);
  return { family, h1, body, grotesk, cdn, preload };
});
check("Space Grotesk is self-hosted, preloaded and used for titles; Inter for body", !!fonts.family && fonts.h1.replace(/['"]/g, "").startsWith(fonts.family) && fonts.grotesk.length > 0 && /^"?Inter Variable/.test(fonts.body) && fonts.cdn.length === 0 && fonts.preload.some((h) => h.includes("/lol-drafting/")), JSON.stringify(fonts).slice(0, 300));
// Refresh prompt: no prompt while the open tab matches the deploy; a newer version.json shows it
await openEmptyRoom();
const ver = await page.evaluate(async (b) => (await fetch(`${b}/version.json`, { cache: "no-store" })).status, new URL(base).pathname.replace(/\/$/, ""));
await page.waitForTimeout(800);
const noPrompt = (await page.locator(".update-notice").count()) === 0;
await page.route("**/version.json*", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ id: "newer-deploy" }) }));
await page.evaluate(() => window.dispatchEvent(new Event("focus")));
const prompt = await page.locator(".update-notice", { hasText: "Site updated" }).waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
await page.unroute("**/version.json*");
check("refresh prompt only appears after a new deploy", ver === 200 && noPrompt && prompt, `version.json ${ver}, prompt before ${!noPrompt}, after ${prompt}`);
// Branding: custom mark and name in the sidebar, the fan-project notice in the footer
await page.setViewportSize({ width: 1440, height: 900 });
await openEmptyRoom();
check("sidebar brand is the custom Draft Assistant mark", /^Draft Assistant/.test((await text("aside.sidebar .brand-name")) ?? "") && (await page.locator("aside.sidebar svg.brand-mark").count()) === 1, "");
check("fan-project notice in the footer", /Legal Jibber Jabber/.test((await text("footer.site-foot")) ?? "") && /does not endorse or sponsor/.test(await text("footer.site-foot")), "");
check("Gen.G trademark line in the footer", /Gen\.G and GenRang are trademarks of Gen\.G Esports/.test((await text("footer.site-foot")) ?? ""), "");
const mascotOk = async () => page.$$eval("img.genrang", (ims) => ims.length > 0 && ims.every((i) => i.complete && i.naturalWidth > 0 && i.getAttribute("src").startsWith("/lol-drafting/")));
check("GenRang loads in the sidebar under the base path", await mascotOk(), "");
// Dropdowns: one shared component, no native selects, keyboard and screen-reader behaviour, viewport-aware
{
  let natives = 0;
  for (const path of ["/pool/", "/meta/", "/pro-drafts/", "/comps/"]) { await open(path); natives += await page.locator("main select").count(); }
  check("dropdowns: no native <select> on filter pages", natives === 0, `${natives} native`);
  await open("/pro-drafts/");
  // Role is a shared Select there; Team, Champion, Tournament and Series are pinnable pickers (checked below).
  const team = page.locator(".select-field", { hasText: "Role" }).locator("[role=combobox]");
  await team.focus();
  await page.keyboard.press("ArrowDown");
  const opened = await page.locator(".select-menu[role=listbox]").isVisible();
  const look = await page.evaluate(() => {
    const m = document.querySelector(".select-menu"), sel = m?.querySelector("[aria-selected=true]");
    const cs = (e) => e && getComputedStyle(e);
    return { font: cs(m)?.fontFamily, selBg: cs(sel)?.backgroundColor, check: cs(sel?.querySelector(".select-check"))?.visibility, label: m?.getAttribute("aria-labelledby") };
  });
  await page.keyboard.press("ArrowDown");
  const activeId = await team.getAttribute("aria-activedescendant");
  await page.keyboard.press("Enter");
  // The filter lives in the URL; router.replace lands asynchronously.
  await page.waitForURL(/[?&]role=/, { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  const picked = new URL(page.url()).searchParams.get("role");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("role") === "combobox" && document.activeElement.closest(".select-field")?.textContent.startsWith("Role"));
  const menuOpen = await page.locator(".select-menu:not(.leaving)").count();
  check("dropdowns: arrows + Enter choose an option, focus stays on the trigger", opened && !!activeId && !!picked && focused && menuOpen === 0, JSON.stringify({ opened, activeId: !!activeId, picked, focused, menuOpen }));
  check("dropdowns: menu uses the display font, tinted selected row with a check, labelled for screen readers", /grotesk/i.test(look.font ?? "") && look.selBg && look.selBg !== "rgba(0, 0, 0, 0)" && look.check === "visible" && !!look.label, JSON.stringify(look));
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  const afterEsc = new URL(page.url()).searchParams.get("role");
  check("dropdowns: Escape closes without changing the value", (await page.locator(".select-menu:not(.leaving)").count()) === 0 && afterEsc === picked, "");
  await team.click();
  await page.locator("main h1").click();
  check("dropdowns: clicking outside closes the menu", (await page.locator(".select-menu:not(.leaving)").count()) === 0, "");
  await open("/pro-drafts/");
  const champ = page.locator(".select-field", { hasText: "Champion" }).locator("[role=combobox]");
  const tb = await champ.boundingBox();
  await page.setViewportSize({ width: 1440, height: Math.round(tb.y + tb.height + 60) });
  await champ.click();
  const flip = await page.evaluate(() => { const m = document.querySelector(".select-menu"); const r = m.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight, scrolls: m.scrollHeight > m.clientHeight }; });
  check("dropdowns: menu flips above the trigger near the bottom and scrolls inside", flip.bottom <= tb.y + 1 && flip.top >= 0 && flip.scrolls, JSON.stringify(flip));
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await open("/meta/");
  await page.locator(".hub-tools [role=combobox]").first().click();
  const mb = await page.locator(".select-menu:not(.leaving)").boundingBox();
  check("dropdowns at 390px: menu stays inside the viewport", !!mb && mb.x >= 0 && mb.x + mb.width <= 390 && mb.y >= 0 && mb.y + mb.height <= 844, JSON.stringify(mb));
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 900 });
}
// Pro Drafts match browser (alan, 2026-10-13): one game is one <tbody class="game-rows"> holding its blue row then its
// red row under one shared game cell; a one-sided view keeps the game cell and each row's recorded side (blue / red,
// neutral when unrecorded). The team cell carries the side strip and ends with a W / L result tag.
{
  await open("/pro-drafts/");
  const games = await page.$$eval(".drafts-table tbody.game-rows", (gs) => gs.map((g) => ({
    label: g.getAttribute("aria-label") ?? "", game: g.querySelector(".game-cell")?.textContent.trim() ?? "", gameCells: g.querySelectorAll(".game-cell").length,
    rows: [...g.querySelectorAll("tr")].map((r) => ({ cls: r.className, side: r.dataset.side, title: r.title, sr: r.querySelector(".team-cell .sr-only")?.textContent.trim() ?? "", team: r.querySelector(".team-name")?.textContent.trim(), vs: r.querySelector(".team-vs")?.textContent.trim() ?? "", picks: r.querySelectorAll(".pick-cell .champ").length, res: r.querySelector(".res")?.textContent.trim() })),
  })));
  const pairs = games.filter((g) => g.rows.length === 2);
  const ok = pairs.length > 0 && pairs.every((g) => g.gameCells === 1 && g.game && /pair-a/.test(g.rows[0].cls) && /pair-b/.test(g.rows[1].cls) && g.rows.every((r) => r.picks === 5 && !r.vs) && (g.label.includes(`${g.rows[0].team} vs ${g.rows[1].team}`) || g.label.includes(`${g.rows[1].team} vs ${g.rows[0].team}`)));
  check("pro drafts: both sides of a game share one game cell, five picks each, no repeated opponent", ok, `${pairs.length} games of ${games.length}`);
  const sided = pairs.filter((g) => g.rows[0].side !== "none");
  const oneEach = sided.length > 0 && sided.every((g) => g.rows[0].side === "blue" && g.rows[1].side === "red");
  check("pro drafts: a recorded game shows its blue row then its red row", oneEach, `${sided.length} sided games`);
  const results = pairs.filter((g) => g.rows.every((r) => r.res));
  check("pro drafts: a recorded game shows one W and one L", results.length > 0 && results.every((g) => g.rows.map((r) => r.res).sort().join("") === "LW"), `${results.length} with results`);
  const strip = async (side) => page.$eval(`.drafts-table tr.side-${side} .team-cell`, (td) => getComputedStyle(td).boxShadow).catch(() => "");
  const [blue, red] = [await strip("blue"), await strip("red")];
  // Computed style reads "rgb(…) 3px 0px 0px 0px inset".
  const threePx = /(^|\s)3px 0px 0px( 0px)? inset|inset 3px/;
  check("pro drafts: blue and red side strips are 3px and differ", threePx.test(blue) && threePx.test(red) && blue !== red, `${blue} | ${red}`);
  const rows = games.flatMap((g) => g.rows);
  // No hover tooltip on the strips (alan, 2026-10-13); the side is named for screen readers and in the open game.
  check("pro drafts: no side tooltip on rows, side named for screen readers", rows.every((r) => !r.title && r.sr === `${({ blue: "Blue side", red: "Red side", none: "Side not recorded" })[r.side]}:`), "");
  const icon = await page.$eval(".drafts-table .pick-cell .champ", (c) => c.getBoundingClientRect().width).catch(() => 0);
  const wl = await page.$eval(".drafts-table .res.win", (e) => { const cs = getComputedStyle(e); return { color: cs.color, bg: cs.backgroundColor, size: parseFloat(cs.fontSize) }; }).catch(() => null);
  const wlL = await page.$eval(".drafts-table .res.loss", (e) => getComputedStyle(e).color).catch(() => "");
  check("pro drafts: 28px portraits and readable W / L tags in two colours", icon === 28 && !!wl && wl.size >= 11 && wl.color !== wlL, JSON.stringify({ icon, wl, wlL }));
  // Gol.gg-style rows (alan, 2026-10-16): five small ban portraits per team under its name, smaller than the picks, and
  // at most one 1st Pick tag per game (Gol.gg's mark; unmarked games show none).
  const bans = await page.$$eval(".drafts-table tbody.game-rows", (gs) => gs.map((g) => ({ firsts: g.querySelectorAll(".first-pick").length, bans: [...g.querySelectorAll("tr")].map((r) => r.querySelectorAll(".ban-row .ban").length) })));
  const banIcon = await page.$eval(".drafts-table .ban .champ", (c) => c.getBoundingClientRect().width).catch(() => 0);
  check("pro drafts: bans show as five small portraits per team, smaller than picks", bans.some((g) => g.bans.every((n) => n === 5)) && bans.every((g) => g.bans.every((n) => n === 0 || n === 5)) && banIcon > 0 && banIcon < icon, `ban ${banIcon}px, pick ${icon}px`);
  check("pro drafts: at most one 1st Pick tag per game, and some games have one", bans.every((g) => g.firsts <= 1) && bans.some((g) => g.firsts === 1), `${bans.filter((g) => g.firsts).length} games marked`);
  check("pro drafts: no source links or read notes in the table", (await page.locator(".drafts-table .source-links, .drafts-table td.wrap").count()) === 0, "");
  check("pro drafts: the toolbar counts games", /^\d+ of \d+ games$/.test((await page.locator(".drafts-tools .count").textContent()) ?? ""), "");
  // Page views are tabs (alan, 2026-12-08, audit M8): Games | Pick order is an underlined tab row like Synergies, not a
  // boxed segment; filters stay segments and menus.
  const viewTabs = await page.$$eval(".drafts-tabs", ([t]) => ({ tabs: t.classList.contains("tabs") && !t.classList.contains("seg"), on: [...t.querySelectorAll("button.active")].map((b) => `${b.textContent}:${b.getAttribute("aria-pressed")}:${getComputedStyle(b).borderBottomWidth}`).join(), n: t.querySelectorAll("button").length }));
  check("pro drafts: Games | Pick order is a tab row with the open view underlined", viewTabs.tabs && viewTabs.n === 2 && viewTabs.on === "Games:true:2px", JSON.stringify(viewTabs));
  // Speed (alan, 2026-12-08, audit H5): each game is its own grid so games off screen skip layout and paint; the header
  // and every game share the same column edges, and every game stays in the page for browser find.
  const fast = await page.evaluate(() => {
    const gs = [...document.querySelectorAll(".drafts-table tbody.game-rows")];
    const edges = (cells) => cells.map((c) => Math.round(c.getBoundingClientRect().left)).join();
    const head = edges([...document.querySelectorAll(".drafts-table thead th")]);
    const first = edges([...gs[0].querySelectorAll("tr:first-child td")]);
    const last = gs[gs.length - 1];
    return { skip: getComputedStyle(gs[0]).contentVisibility, head, first, games: gs.length, count: document.querySelector(".drafts-tools .count")?.textContent ?? "",
      lastText: (last.querySelector(".team-name")?.textContent ?? "").length, roles: [document.querySelector(".drafts-table table")?.getAttribute("role"), gs[0].getAttribute("role"), gs[0].querySelector("tr")?.getAttribute("role"), gs[0].querySelector("td")?.getAttribute("role")].join() };
  });
  check("pro drafts speed: games off screen skip layout, columns line up with the header", fast.skip === "auto" && fast.head === fast.first, JSON.stringify(fast));
  check("pro drafts speed: every game stays in the page and the table keeps its roles", fast.count.startsWith(`${fast.games} of `) && fast.lastText > 0 && fast.roles === "table,rowgroup,row,cell", JSON.stringify(fast));
  // A team seen on both sides, so the filtered view must show both colours.
  const team = [...new Set(rows.map((r) => r.team))].find((t) => ["blue", "red"].every((sd) => rows.some((r) => r.team === t && r.side === sd))) ?? "";
  await open(`/pro-drafts/?team=${encodeURIComponent(team)}`);
  const one = await page.$$eval(".drafts-table tbody.game-rows", (gs) => gs.map((g) => ({ rows: g.querySelectorAll("tr").length, side: g.querySelector("tr")?.dataset.side, vs: g.querySelector(".team-vs")?.textContent.trim() ?? "", game: !!g.querySelector(".game-cell") })));
  check("pro drafts: a one-sided view keeps each game's cell, names the opponent and keeps each row's side", one.length > 0 && one.every((g) => g.rows === 1 && g.game && /^vs /.test(g.vs)) && one.some((g) => g.side === "blue") && one.some((g) => g.side === "red"), `${team}: ${one.map((g) => g.side).join(",")}`);
}
// The pinned filter uses a content-width menu, not the regular Select's explicit width.
{
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await open("/pro-drafts/");
    const field = page.locator(".drafts-tools .select-field", { hasText: "Team" }).locator("[role=combobox]");
    if (width < 600) await page.locator(".filters-toggle").click();
    await field.click();
    const layout = await page.locator(".player-menu:not(.leaving)").evaluate(menu => {
      const r = menu.getBoundingClientRect();
      return { left: r.left, right: r.right, viewport: innerWidth,
        pins: [...menu.querySelectorAll(".pin-btn")].every(pin => {
          const p = pin.getBoundingClientRect();
          return p.left >= r.left && p.right <= r.right;
        }) };
    });
    check(`pro drafts Team menu at ${width}px keeps pin buttons inside the popup and viewport`,
      layout.left >= 0 && layout.right <= layout.viewport && layout.pins, JSON.stringify(layout));
    await field.press("Escape");
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}
// Pro Drafts pins (alan, 2026-10-13): teams, champions, tournaments and series can be pinned in their menus; a pin is
// listed first, shows as a one-click filter under the menus, and a pinned team is starred in the table.
{
  await open("/pro-drafts/");
  await page.evaluate(() => ["pro-builds:pinned-teams", "pro-builds:pinned-tournaments", "pro-drafts:pinned-champions", "pro-drafts:pinned-series"].forEach((k) => localStorage.removeItem(k)));
  await open("/pro-drafts/");
  const kinds = [];
  for (const label of ["Team", "Champion", "Tournament", "Series"]) {
    await page.locator(".drafts-tools .select-field", { hasText: label }).locator("[role=combobox]").click();
    const opt = page.locator(".player-menu .select-option[data-value]:not([data-value=''])").last();
    const value = await opt.getAttribute("data-value").catch(() => null);
    await opt.locator(".pin-btn").click().catch(() => {});
    // An open menu keeps its order while pinning (nothing moves under the pointer); the pin leads once it reopens.
    await page.keyboard.press("Escape");
    await page.locator(".drafts-tools .select-field", { hasText: label }).locator("[role=combobox]").click();
    const first = await page.locator(".player-menu .select-option[data-value]:not([data-value=''])").first().getAttribute("data-value").catch(() => null);
    await page.keyboard.press("Escape");
    kinds.push({ label, value, first });
  }
  check("pro drafts pins: a pinned team, champion, tournament and series is listed first in its menu", kinds.every((k) => k.value && k.first === k.value), JSON.stringify(kinds));
  const chips = await page.locator(".pinned-filters button").count();
  check("pro drafts pins: pinned items show as one-click filters", chips === 4, `${chips} chips`);
  const team = kinds[0].value;
  await page.locator(".pinned-filters button", { hasText: team }).click();
  await page.waitForURL(/[?&]team=/, { timeout: 4000 }).catch(() => {});
  check("pro drafts pins: a pinned chip filters the table and the team is starred", new URL(page.url()).searchParams.get("team") === team && (await page.locator(".drafts-table .team-line .pin-icon.on").count()) > 0, page.url());
  await page.evaluate(() => ["pro-builds:pinned-teams", "pro-builds:pinned-tournaments", "pro-drafts:pinned-champions", "pro-drafts:pinned-series"].forEach((k) => localStorage.removeItem(k)));
}
// Pro Drafts on phones (alan, 2026-10-24, "very clunky on mobile"): the games scroll with the page, never inside a box of
// their own; the menus fold behind one Filters button; opening a game below an open one keeps the tapped game in place.
{
  await page.setViewportSize({ width: 390, height: 844 });
  await open("/pro-drafts/");
  const box = await page.$eval(".drafts-table", (w) => ({ ov: getComputedStyle(w).overflowY, inner: w.scrollHeight - w.clientHeight }));
  check("pro drafts at 390px: the games scroll with the page, not in a box", box.ov === "visible" && box.inner <= 1, JSON.stringify(box));
  const folded = await page.locator(".drafts-tools .select-field").first().isVisible();
  await page.locator(".filters-toggle").click();
  const unfolded = await page.locator(".drafts-tools .select-field").first().isVisible();
  check("pro drafts at 390px: the menus fold behind the Filters button", !folded && unfolded, JSON.stringify({ folded, unfolded }));
  await page.locator(".drafts-table tbody.game-rows .team-name").first().click();
  await page.locator(".game-expand .game-panel").waitFor({ timeout: 4000 }).catch(() => {});
  const before = await page.evaluate(() => { const t = document.querySelectorAll(".drafts-table tbody.game-rows")[6]; t.scrollIntoView(); window.scrollBy(0, -200); return t.getBoundingClientRect().top; });
  await page.evaluate(() => document.querySelectorAll(".drafts-table tbody.game-rows")[6].querySelector(".team-name").click());
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => document.querySelectorAll(".drafts-table tbody.game-rows")[6].getBoundingClientRect().top);
  check("pro drafts at 390px: opening a game below the open one keeps it in place", Math.abs(after - before) <= 2 && (await page.locator(".game-expand").count()) === 1, `${Math.round(before)} -> ${Math.round(after)}`);
  await page.setViewportSize({ width: 1440, height: 900 });
}
// Pro Builds page (/pro-builds/, components/views/ProBuildsView.tsx) and the links into it
{
  await open("/meta/?role=TOP");
  await page.locator(".hub-table .champ-link").first().click();
  await page.locator(".drawer-tab", { hasText: "Builds" }).click();
  const link = page.locator(".drawer .drawer-panel a", { hasText: "View Pro Builds" });
  await link.waitFor({ timeout: 5000 }).catch(() => {});
  const champ = await page.locator(".drawer h2").first().textContent().catch(() => "");
  const href = await link.getAttribute("href").catch(() => null);
  check("builds: the drawer's Builds tab counts builds, names recent players and links to the page with champion and role", !!href && /\/pro-builds\/\?champion=[\w-]+&role=TOP/.test(href) && /build/.test(await page.locator(".drawer .drawer-panel").innerText()) && (await page.locator(".drawer .dw-build").count()) >= 1, href ?? "no link");
  if (href) {
    await link.click();
    await page.waitForURL(/\/pro-builds\//, { timeout: 8000 }).catch(() => {});
    await page.locator(".game-head").waitFor({ timeout: 8000 }).catch(() => {});
    check("builds: the drawer link opens that champion in that role", (await h1()) === "Pro Builds" && (await page.locator(".builds-title h2").textContent()) === champ && /TOP/.test(await page.locator(".pick-rail li button.active").innerText()), `${champ} → ${await page.locator(".builds-title h2").textContent().catch(() => "")}`);
  }
  // The overview: /pro-builds/ with nothing asked selects no champion (alan, 2026-10-13)
  await page.evaluate(() => localStorage.removeItem("pro-builds:recently-viewed"));
  await open("/pro-builds/");
  await page.locator(".recent-builds tbody tr").first().waitFor({ timeout: 8000 }).catch(() => {});
  const home = { head: await page.locator(".builds-head").count(), active: await page.locator(".pick-rail li button.active").count(), url: page.url(),
    rows: await page.locator(".recent-builds tbody tr").count(), pinned: await page.locator(".home-section[aria-label='Pinned players']").count(),
    search: await page.locator(".builds-home-tools input[type=search]").count(), roles: await page.locator(".builds-home-tools .seg button").count(),
    patch: await page.locator(".builds-home-tools [role=combobox][aria-label='Patch']").innerText().catch(() => "") };
  // The two views are tabs in the title row, not an extra row (alan, 2026-12-08, audit M8)
  const btabs = await page.evaluate(() => { const n = document.querySelector("nav.tabs.builds-views"); const row = n?.closest(".title-row"); const h1 = row?.querySelector("h1");
    if (!n || !row || !h1) return null; const a = n.getBoundingClientRect(), b = h1.getBoundingClientRect(); const act = n.querySelector("a.active");
    return { sameRow: a.top < b.bottom && a.bottom > b.top, links: n.querySelectorAll("a").length, current: act?.getAttribute("aria-current"), text: act?.textContent ?? "" }; });
  check("builds: Champions | Pinned players is a tab row beside the title, with the open view marked", !!btabs && btabs.sameRow && btabs.links === 2 && btabs.current === "page" && /Champions/.test(btabs.text), JSON.stringify(btabs));
  check("builds overview: /pro-builds/ opens the overview with no champion selected", home.head === 0 && home.active === 0 && !/champion=/.test(home.url), JSON.stringify(home));
  check("builds overview: search, five roles plus All, every patch by default, pinned players and recent builds", home.search === 1 && home.roles === 6 && /All patches/.test(home.patch) && home.pinned === 1 && home.rows > 0, JSON.stringify(home));
  const dates = await page.$$eval(".recent-builds tbody tr", (trs) => trs.map((tr) => tr.children[5].textContent + " " + tr.children[6].textContent));
  const rowPatches = dates.map((d) => Number(d.split(" ")[0].split(".")[1]));
  check("builds overview: recent builds list every patch, newest patch first", rowPatches.length > 0 && rowPatches.every((p, i) => i === 0 || p <= rowPatches[i - 1]), dates.slice(0, 3).join(" | "));
  const firstRow = page.locator(".recent-builds tbody tr").first();
  const rowPlayer = (await firstRow.locator("td").first().locator("b").textContent())?.trim();
  const rowChamp = (await firstRow.locator(".champ-cell .champ-name").textContent())?.trim();
  await firstRow.locator("td").nth(5).click(); // the patch cell: the Opponent cell is its own matchup link
  await page.locator(".game-head").waitFor({ timeout: 8000 }).catch(() => {});
  const opened = new URL(page.url()).searchParams;
  check("builds overview: a recent build opens that exact game and player", !!opened.get("champion") && !!opened.get("game") && !!opened.get("player") && (await page.locator(".builds-title h2").textContent()) === rowChamp && (await page.locator(".game-head .game-player").innerText()).includes(rowPlayer), `${rowPlayer} ${rowChamp} → ${page.url()}`);
  const exact = page.url();
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".game-head").waitFor({ timeout: 8000 }).catch(() => {});
  check("builds: refreshing a build URL keeps the champion, game and player", page.url() === exact && (await page.locator(".builds-title h2").textContent()) === rowChamp && (await page.locator(".build-pick.active").count()) === 1, page.url());
  await page.goBack();
  await page.locator(".recent-builds").waitFor({ timeout: 8000 }).catch(() => {});
  check("builds overview: Back returns to the overview", (await page.locator(".builds-head").count()) === 0 && (await page.locator(".recent-builds tbody tr").count()) > 0, page.url());
  await page.goForward();
  await page.locator(".game-head").waitFor({ timeout: 8000 }).catch(() => {});
  await page.locator(".sidebar a, aside a, nav a", { hasText: "Pro Builds" }).first().click();
  await page.waitForTimeout(400);
  check("builds overview: the sidebar opens the overview from a champion, nothing carried over", (await page.locator(".builds-head").count()) === 0 && (await page.locator(".pick-rail li button.active").count()) === 0 && !/champion=/.test(page.url()), page.url());
  check("builds overview: the champion just viewed is a recently viewed shortcut, not reopened", (await page.locator(".home-viewed a .champ-name").first().textContent().catch(() => "")) === rowChamp, await page.locator(".home-viewed").innerText().catch(() => "none"));
  await page.locator(".pick-rail li button").first().click();
  await page.locator(".builds-head").waitFor({ timeout: 8000 }).catch(() => {});
  await page.locator(".builds-home-link").click();
  await page.waitForTimeout(400);
  check("builds: the overview link returns from a champion", (await page.locator(".builds-head").count()) === 0 && (await page.locator(".recent-builds").count()) === 1, page.url());
  // Matchups (alan, 2026-11-12): the Opponent cell names the verified lane opponent; a click opens this champion's builds
  // against it, every listed game faces that champion, the count shows, and Clear filters drops the matchup.
  const opp = page.locator(".recent-builds tbody tr .opp-cell").first();
  const oppName = (await opp.locator("b").textContent().catch(() => ""))?.trim();
  const oppChamp = (await opp.locator("xpath=ancestor::tr").locator(".champ-cell .champ-name").textContent().catch(() => ""))?.trim();
  await opp.click();
  await page.locator(".build-pick").first().waitFor({ timeout: 8000 }).catch(() => {});
  const vsUrl = new URL(page.url()).searchParams;
  const strip = await page.$$eval(".build-pick .build-pick-vs", (xs) => xs.map((x) => x.textContent?.trim()));
  const count = await page.locator(".builds-count").textContent().catch(() => "");
  check("matchups: an opponent portrait opens that champion's builds against that opponent", !!vsUrl.get("vs") && (await page.locator(".builds-vs").textContent().catch(() => ""))?.trim().endsWith(oppName ?? "?") && strip.length > 0 && strip.every((x) => x === oppName) && /^\d+ of \d+ builds$/.test(count ?? ""), `${oppChamp} vs ${oppName} → ${page.url()} · ${strip.length} games · ${count}`);
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".build-pick").first().waitFor({ timeout: 8000 }).catch(() => {});
  check("matchups: a matchup link survives a reload", new URL(page.url()).searchParams.get("vs") === vsUrl.get("vs") && (await page.$$eval(".build-pick .build-pick-vs", (xs) => xs.map((x) => x.textContent?.trim()))).every((x) => x === oppName), page.url());
  await page.locator(".builds-tools button", { hasText: "Clear filters" }).click();
  await page.waitForTimeout(300);
  check("matchups: Clear filters drops the matchup", !new URL(page.url()).searchParams.get("vs") && (await page.locator(".builds-vs").count()) === 0, page.url());
  await open("/pro-builds/?champion=jhin&role=BOT");
  await page.locator(".builds-head, .builds-empty").first().waitFor({ timeout: 8000 }).catch(() => {});
  check("builds: an explicit champion URL opens that champion and role", (await page.locator(".builds-title h2").textContent().catch(() => "")) === "Jhin" && /BOT/.test(await page.locator(".pick-rail li button.active").innerText().catch(() => "")), page.url());
  // Item changes on historical builds (alan, 2026-11-10): a Demacia Cup game (26.18) names its patch and the live one,
  // marks the items Riot changed since, and a mark opens what changed with Riot's source.
  await open("/pro-builds/?champion=yunara&role=BOT&game=83447");
  await page.locator(".item-notice").first().waitFor({ timeout: 8000 }).catch(() => {});
  const notice = await page.locator(".game-detail .item-notice").first().innerText().catch(() => "");
  const marked = await page.locator(".game-detail .bicon.has-mark").count();
  await page.locator(".game-detail .pop-trigger.item-mark-trigger").first().click().catch(() => {});
  const card = await page.locator(".popover .item-change-card").first().innerText().catch(() => "");
  await page.keyboard.press("Escape");
  check("builds: an older game says its patch, the live patch and its changed items; a mark opens Riot's change", /Historical build · Played on 26\.18 · Current patch 26\.\d+/.test(notice) && marked > 0 && /Riot patch 26\.\d+ notes/.test(card), `${notice} · ${marked} marks`);
  // Pinned players first (alan, 2026-10-13): with Ruler (Gol.gg 685) pinned, Ashe Bot opens his newest Ashe game (the
  // first of his in the newest-first strip) on any patch; a chosen player, an explicit patch and unpinning are respected.
  // Relationships only: Ruler keeps playing Ashe, so which patch his newest game is on changes with the data.
  {
    const keep = await page.evaluate(() => localStorage.getItem("pro-builds:pinned-players"));
    await page.evaluate(() => localStorage.setItem("pro-builds:pinned-players", JSON.stringify(["685"])));
    const shown = async (q) => {
      await open(`/pro-builds/?champion=ashe&role=BOT${q}`);
      await page.locator(".game-head").waitFor({ timeout: 8000 }).catch(() => {});
      const names = await page.locator(".build-pick").evaluateAll((els) => els.map((e) => ({ name: e.querySelector("b")?.textContent?.trim() ?? "", active: e.classList.contains("active") })));
      return { player: (await page.locator(".build-pick.active b").first().textContent().catch(() => ""))?.trim(), active: names.findIndex((n) => n.active), firstRuler: names.findIndex((n) => n.name === "Ruler"), head: (await page.locator(".game-head").innerText().catch(() => "")).replace(/\s+/g, " "), games: await page.locator(".build-pick").count(), url: page.url() };
    };
    const ruler = await shown("");
    check("builds: a pinned player's newest game opens first, on any patch, others still listed", ruler.player === "Ruler" && /Ruler/.test(ruler.head) && ruler.active === ruler.firstRuler && ruler.games > 2 && !/game=/.test(ruler.url), JSON.stringify(ruler));
    const chosen = await shown("&player=1931");
    check("builds: a chosen player is never replaced by a pinned one", chosen.player === "GALA", JSON.stringify(chosen));
    const patch = await shown("&patch=26.18");
    check("builds: an explicit patch stays; the pinned player's older games don't override it", patch.player !== "Ruler" && /26\.18/.test(patch.head) && /patch=26\.18/.test(patch.url), JSON.stringify(patch));
    await page.evaluate(() => localStorage.setItem("pro-builds:pinned-players", "[]"));
    const unpinned = await shown("");
    const unpinnedPatch = Number(unpinned.head.match(/26\.(\d+)/)?.[1]);
    check("builds: unpinned, the newest recorded game opens", unpinned.active === 0 && unpinnedPatch >= 18, JSON.stringify(unpinned));
    await page.evaluate((v) => { if (v == null) localStorage.removeItem("pro-builds:pinned-players"); else localStorage.setItem("pro-builds:pinned-players", v); }, keep);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open("/pro-builds/");
  await page.locator(".recent-builds tbody tr").first().waitFor({ timeout: 8000 }).catch(() => {});
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("builds overview at 390px: no sideways page scroll", over <= 0, `${over}px`);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBuildsChampion();
  check("builds: the rail lists every champion and role with recorded builds", (await page.locator(".pick-rail li button").count()) > 30, `${await page.locator(".pick-rail li button").count()} entries`);
  const games = await page.locator(".build-pick").count();
  // Gol.gg publishes a fresh game's stats before its skill order and purchase timeline (the refresh re-reads such a
  // game), so the exact-setup checks run on the newest game whose purchase log is recorded, and a partial record
  // must say what the source did not give rather than show a filled-in build.
  let partialNote = null;
  // The shop visits fold (alan, 2026-12-25): its presence says the log is recorded; opened below.
  const visits = page.locator(".build-fold", { hasText: "All shop visits" });
  for (let i = 0; i < Math.min(games, 15) && !(await visits.count()); i++) {
    if (i > 0) { await page.locator(".build-pick").nth(i).click(); await page.waitForTimeout(150); }
    if (!(await visits.count())) partialNote ??= await page.locator(".game-detail").innerText().catch(() => "");
  }
  if (partialNote != null) check("builds: a game whose timeline Gol.gg has not published says so, nothing filled in", /Partial record: .*not given by the source/.test(partialNote) && /Purchase log not recorded/.test(partialNote), partialNote.replace(/\s+/g, " ").slice(0, 120));
  const active = games ? await page.locator(".build-pick").evaluateAll((els) => els.findIndex((e) => e.classList.contains("active"))) : -1;
  const other = active === 1 ? 0 : 1;
  const head = await page.locator(".game-head").innerText().catch(() => "");
  const src = await page.locator(".game-head a[href*='gol.gg/game/stats/']").getAttribute("href").catch(() => null);
  check("builds: a game names player, opponent, tournament, patch, date, side, result and its Gol.gg source", games > 0 && /\bvs\b/.test(head) && /26\.\d+/.test(head) && /(Blue|Red) side/.test(head) && /Win|Loss/.test(head) && !!src, head.replace(/\s+/g, " ").slice(0, 160));
  check("builds: two summoner spells with names and casts", (await page.locator(".game-spells .build-spell").count()) === 2 && /casts/.test(await page.locator(".game-spells").innerText()), "");
  const picks = await page.$$eval(".rune-page .rune-picks li", (xs) => xs.map((x) => x.textContent?.trim() ?? ""));
  await page.locator(".build-fold > summary", { hasText: "All rune options" }).click();
  const chosen = await page.locator(".rune-options .bicon.chosen").count(), dim = await page.locator(".rune-options .bicon.dim").count();
  check("builds: every rune taken is named (keystone + 3 + 2 + 3 shards); the fold holds every option, the rest dimmed", picks.length === 9 && picks.every(Boolean) && chosen === 6 && dim > 8 && (await page.locator(".rune-options .rune-row.keystone .bicon.chosen").count()) === 1, `${picks.join(", ")} · ${chosen} chosen, ${dim} dimmed`);
  const runeTips = await page.locator(".rune-options .bicon").evaluateAll((els) => els.filter((e) => (e.getAttribute("title") ?? "").includes("\n")).length);
  check("builds: every rune has a name and description tip", runeTips === chosen + dim, `${runeTips} tips`);
  const cols = await page.locator(".skill-row.head .skill-cell").count(), ups = await page.locator(".skill-cell.up").count(), unreached = await page.locator(".skill-row.head .skill-cell.unreached").count();
  check("builds: level grid shows 18 levels, one mark per recorded point, unreached levels empty", cols >= 18 && ups === cols - unreached, `${cols} columns, ${ups} marks, ${unreached} not reached`);
  const flow = await page.locator(".item-groups").innerText().catch(() => "");
  check("builds: items read as starting items, completed items and boots, final inventory", ["Starting items", "Completed items and boots", "Final inventory"].every((l) => flow.includes(l)), flow.replace(/\s+/g, " ").slice(0, 120));
  await visits.locator("> summary").click();
  check("builds: purchase timeline lists shop visits in order", (await page.locator(".build-timeline > li").count()) > 2, "");
  await page.waitForTimeout(800);
  const loaded = await page.locator(".game-detail .bicon img").evaluateAll((els) => els.filter((e) => e.complete && e.naturalWidth > 0).length);
  check("builds: item, rune, spell and ability icons load from Data Dragon", loaded > 20, `${loaded} icons`);
  if (games > 1) {
    await page.locator(".build-pick").nth(other).click();
    await page.waitForTimeout(200);
    check("builds: picking another game updates the whole setup and the URL", (await page.locator(".game-head").innerText()) !== head && /[?&]game=\d+/.test(page.url()), page.url());
    const shared = page.url();
    await open(shared.replace(base, ""));
    await page.locator(".game-head").waitFor({ timeout: 8000 }).catch(() => {});
    check("builds: a shared URL reopens the same game", (await page.locator(".build-pick.active").count()) === 1 && (await page.locator(".build-pick").nth(other).getAttribute("aria-selected")) === "true", "");
  }
  // Player filter: type to find a player, pin them (saved in this browser), pinned players first
  {
    const picker = page.locator(".player-picker input[aria-label='Player']");
    const first = await page.locator(".build-pick b").first().textContent();
    await picker.fill(first.slice(0, 3));
    const opts = await page.locator(".player-menu [role=option]").allTextContents();
    check("builds: typing in the player filter lists matching players", opts.length > 0 && opts.every((o) => o.toLowerCase().includes(first.slice(0, 3).toLowerCase())), opts.join(", "));
    const last = page.locator(".player-menu [role=option]").last();
    const pinned = (await last.textContent()).trim();
    await last.locator(".pin-btn").click();
    await page.keyboard.press("Escape");
    await picker.click();
    const firstOpt = (await page.locator(".player-menu [role=option]").nth(1).textContent()).trim();
    const saved = await page.evaluate(() => localStorage.getItem("pro-builds:pinned-players"));
    check("builds: a pinned player is saved by player id and listed first", firstOpt === pinned && /^\["\d+"\]$/.test(saved ?? ""), `${pinned} · first: ${firstOpt} · saved ${saved}`);
    await page.locator(".player-menu [role=option]").nth(1).click();
    await page.waitForTimeout(200);
    check("builds: choosing a player filters the games to that player", (await page.locator(".build-pick b").allTextContents()).every((p) => p === pinned) && page.url().includes("player="), page.url());
    // Pinned Players hub: the pinned player is listed, their profile shows champions and match history, a game opens
    // the exact Pro Builds view, and the pin survives a reload.
    const ids = JSON.parse(saved ?? "[]");
    await open("/pro-builds/pinned/");
    await page.locator(".pinned-table tbody tr").first().waitFor({ timeout: 8000 }).catch(() => {});
    check("pinned: the hub lists the pinned player with recorded games", (await page.locator(".pinned-table tbody tr").count()) === 1 && (await page.locator(".pinned-table tbody tr").first().innerText()).includes(pinned), "");
    await page.locator(".pinned-table tbody tr").first().click();
    await page.locator(".match-history tbody tr").first().waitFor({ timeout: 8000 }).catch(() => {});
    check("pinned: a profile shows facts, champions and the match history", page.url().includes(`player=${ids[0]}`) && (await page.locator(".player-facts").count()) === 1 && (await page.locator(".champ-history tbody tr").count()) > 0 && (await page.locator(".match-history tbody tr").count()) > 0, page.url());
    // Identity first (alan, 2026-10-12): portrait, a large name, team and role, totals in one line, in a 170-220px header
    const head = await page.$eval(".player-head", (h) => ({ height: Math.round(h.getBoundingClientRect().height), name: parseFloat(getComputedStyle(h.querySelector(".player-name")).fontSize), line: h.querySelector(".player-line")?.textContent, facts: h.querySelectorAll(".player-facts dt").length, avatar: Math.round(h.querySelector(".player-avatar").getBoundingClientRect().width) }));
    check("pinned: the profile header leads with the portrait and a large name, team and role, five totals, 170-220px tall", head.height >= 170 && head.height <= 220 && head.name >= 30 && /·/.test(head.line ?? "") && head.facts === 5 && head.avatar >= 120, JSON.stringify(head));
    const tabs = page.locator(".player-views [role=tab]");
    check("pinned: Overview | Champions | Match history | Builds tabs, Overview first", (await tabs.allInnerTexts()).map((t) => t.replace(/\s*\d+$/, "")).join("|") === "Overview|Champions|Match history|Builds" && (await tabs.first().getAttribute("aria-selected")) === "true", "");
    await tabs.nth(2).click();
    await page.waitForTimeout(150);
    // Every recorded game, however many the chosen player has (the newest game decides who that is).
    const recorded = Number(await page.locator(".player-facts dd").first().innerText());
    const listed = await page.locator(".match-history tbody tr.match-row").count();
    check("pinned: Match history keeps the player and lists every recorded game with its filters", page.url().includes(`player=${ids[0]}`) && /view=matches/.test(page.url()) && listed > 0 && listed === recorded && (await page.locator(".builds-tools.inner .select-trigger").count()) === 2, `${page.url()} · ${listed}/${recorded}`);
    await tabs.nth(3).click();
    await page.waitForTimeout(150);
    check("pinned: Builds opens the most played champion's build lines", /view=builds/.test(page.url()) && (await page.locator(".build-lines li").count()) > 0, page.url());
    await tabs.first().click();
    await page.waitForTimeout(150);
    await page.locator(".champ-history tbody tr").first().click();
    await page.waitForTimeout(200);
    check("pinned: picking a champion opens Champions with that champion's builds and games", (await page.locator(".build-lines li").count()) > 0 && page.url().includes("champion=") && /view=champions/.test(page.url()) && (await page.locator(".match-history tbody tr.match-row").count()) > 0, page.url());
    // A match expands in place into the same build view as Pro Builds (runes, skill grid, item progression), keyed by game id
    const matchRows = page.locator(".match-history tr.match-row");
    const matchCount = await matchRows.count();
    await matchRows.first().click();
    await page.locator(".match-detail .game-detail").waitFor({ timeout: 5000 }).catch(() => {});
    // The skill grid shows only when the source gave the order; a partial record says so instead (never filled in).
    const skillsShown = (await page.locator(".match-detail .skill-grid").count()) === 1 || /Skill order was not recorded/.test(await page.locator(".match-detail").innerText().catch(() => ""));
    const expandedOk = (await page.locator(".match-detail .game-detail").count()) === 1 && (await page.locator(".match-detail .rune-page").count()) === 1
      && skillsShown && (await page.locator(".match-detail .game-player").innerText()).includes(pinned)
      && (await matchRows.first().getAttribute("aria-expanded")) === "true" && /[?&]game=\d+/.test(page.url());
    check("pinned: a match row expands into that game's exact build under the row", expandedOk, page.url());
    const pageWide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    check("pinned: an expanded build never widens the page", pageWide, "");
    if (matchCount > 1) {
      await matchRows.nth(1).click();
      await page.waitForTimeout(200);
      check("pinned: opening another match switches the one expanded build", (await page.locator(".match-detail").count()) === 1 && (await matchRows.nth(1).getAttribute("aria-expanded")) === "true" && (await matchRows.first().getAttribute("aria-expanded")) === "false", "");
    }
    await page.locator(".match-history tr.match-row[aria-expanded='true']").first().focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    check("pinned: Enter on the open row collapses it and clears the game from the URL", (await page.locator(".match-detail").count()) === 0 && !/[?&]game=/.test(page.url()), page.url());
    await matchRows.first().click();
    await page.locator(".match-detail a:has-text('Open full Pro Builds')").click();
    await page.locator(".build-pick").first().waitFor({ timeout: 8000 }).catch(() => {});
    check("pinned: Open full Pro Builds opens the exact game for that player", /\/pro-builds\/\?champion=.+&game=\d+&player=\d+/.test(page.url()) && (await page.locator(".build-pick").count()) >= 1 && (await page.locator(".game-player").innerText()).includes(pinned), page.url());
    await page.goBack();
    await page.waitForTimeout(400);
    check("pinned: Back returns to the profile, pin kept", page.url().includes("/pro-builds/pinned/") && (await page.evaluate(() => localStorage.getItem("pro-builds:pinned-players"))) === saved, page.url());
    await page.evaluate(() => localStorage.removeItem("pro-builds:pinned-players"));
    await open("/pro-builds/pinned/");
    await page.waitForTimeout(300);
    check("pinned: with no pins the hub explains how to pin", /No pinned players yet/.test(await page.locator(".builds-main").innerText()), "");
    // Player portraits: credited Commons photos load for Chovy and Ruler; a player without one shows initials, never a champion icon
    await open("/geng/");
    await page.waitForTimeout(500);
    const portraits = await page.$$eval(".team-players .player-avatar img", (xs) => xs.map((i) => ({ alt: i.alt, ok: i.complete && i.naturalWidth > 0, title: i.parentElement.getAttribute("title") })));
    const named = (n) => portraits.find((p) => p.alt.includes(n));
    check("portraits: Chovy and Ruler load, with no tooltip repeating the name or credit", ["Chovy", "Ruler"].every((n) => named(n)?.ok && named(n).title === null), JSON.stringify(portraits.map((p) => [p.alt, p.ok])));
    check("portraits: every roster avatar is a loaded photo or initials, never a champion icon", await page.$$eval(".team-players .player-avatar", (xs) => xs.length > 0 && xs.every((x) => x.classList.contains("initials") ? /^[A-Z0-9]{1,2}$/i.test(x.dataset.initials ?? "") : (x.querySelector("img")?.naturalWidth ?? 0) > 0)), "");
    // A player without a checked photo (Cryogen, FlyQuest: dpm.lol has only its placeholder for him) shows initials
    await open("/pro-builds/pinned/?player=6344");
    await page.locator(".player-head .player-avatar").waitFor({ timeout: 8000 }).catch(() => {});
    const noPhoto = await page.$eval(".player-head .player-avatar", (x) => ({ initials: x.dataset.initials, img: !!x.querySelector("img") })).catch(() => ({}));
    check("portraits: a player without a photo shows initials, no image", noPhoto.initials === "CR" && !noPhoto.img, JSON.stringify(noPhoto));
    await openBuildsChampion();
    // Teams and tournaments pin the same way (one list each, saved in this browser); a pinned team is starred in the strip.
    const teamPicker = page.locator(".player-picker input[aria-label='Team']");
    await teamPicker.click();
    const teamOpt = page.locator(".player-menu [role=option]").last();
    const team = (await teamOpt.textContent()).trim();
    await teamOpt.locator(".pin-btn").click();
    await page.keyboard.press("Escape");
    await teamPicker.click();
    const firstTeam = (await page.locator(".player-menu [role=option]").nth(1).textContent()).trim();
    await page.keyboard.press("Escape");
    const savedTeams = await page.evaluate(() => localStorage.getItem("pro-builds:pinned-teams"));
    check("builds: a pinned team is saved and listed first", firstTeam === team && (savedTeams ?? "").includes(team), `${team} · first: ${firstTeam}`);
    const eventPicker = page.locator(".player-picker input[aria-label='Tournament']");
    await eventPicker.click();
    await page.locator(".player-menu [role=option]").last().locator(".pin-btn").click();
    await page.keyboard.press("Escape");
    const savedEvents = await page.evaluate(() => localStorage.getItem("pro-builds:pinned-tournaments"));
    check("builds: a tournament can be pinned", (JSON.parse(savedEvents ?? "[]")).length === 1, savedEvents ?? "none");
    await page.evaluate(() => { localStorage.removeItem("pro-builds:pinned-teams"); localStorage.removeItem("pro-builds:pinned-tournaments"); });
  }
  await page.locator(".builds-tools [role=tab]", { hasText: "Common build" }).click();
  await page.waitForTimeout(200);
  check("builds: common build counts games with its sample, rune setups from complete pages, item frequencies", /recorded game/.test(await page.locator(".common-scope").innerText().catch(() => "")) && (await page.locator(".rune-setups li").count()) > 0 && (await page.locator(".item-freq li").count()) > 0, "");
  await page.locator(".builds-tools [role=tab]", { hasText: "Compare" }).click();
  await page.waitForTimeout(200);
  check("builds: compare shows two games side by side with their differences", games < 2 || ((await page.locator(".compare-col").count()) === 2 && (await page.locator(".diff").count()) === 1), "");
  // Pro Drafts (alan, 2026-10-12): a row opens the whole game, both teams with picks and bans; each champion is a button
  // that opens that player's exact build for that game in the panel, named by team row and role in the URL.
  await open("/pro-drafts/?tournament=" + encodeURIComponent("Demacia Cup Global Invitational 2026"));
  await page.locator(".drafts-table tbody.game-rows tr[data-side] .team-cell").first().click();
  await page.locator(".game-panel .game-team").first().waitFor({ timeout: 5000 }).catch(() => {});
  const teams = await page.$$eval(".game-panel .game-team", (ts) => ts.map((t) => ({ side: t.className.match(/side-(\w+)/)?.[1], name: t.querySelector(".game-team-name")?.textContent, picks: t.querySelectorAll(".pick-btn:not(:disabled)").length, bans: t.querySelectorAll(".ban-row .ban").length === 5 })));
  check("pro drafts: the open game shows both teams, blue first, five pick buttons and bans each", teams.length === 2 && teams[0].side === "blue" && teams[1].side === "red" && teams.every((t) => t.picks === 5 && t.bans && t.name), JSON.stringify(teams));
  const pick = page.locator(".game-panel .game-team").nth(1).locator(".pick-btn").nth(3);
  const pickName = (await pick.locator(".slot-name").textContent()) ?? "";
  await pick.click();
  await page.locator(".game-build .game-detail").waitFor({ timeout: 8000 }).catch(() => {});
  const bu = new URL(page.url()).searchParams.get("build") ?? "";
  const bhead = await page.locator(".game-build .game-meta").innerText().catch(() => "");
  const pressed = await page.locator(".game-panel .pick-btn[aria-pressed='true']").count();
  check("pro drafts: a champion opens that player's build for this game in the panel (red side, BOT)", /^golgg-\d+-red:BOT$/.test(bu) && pressed === 1 && /Red side/.test(bhead) && (await page.locator(".game-build .rune-page, .game-build .skill-grid").count()) > 0, `${bu} | ${bhead.slice(0, 80)}`);
  check("pro drafts: the build header names the champion's opponent and links Gol.gg and the full Pro Builds view", /Gol\.gg source/.test(bhead) && /\/pro-builds\/\?champion=.+&role=BOT&game=\d+/.test(await page.locator(".game-build .game-meta a:last-child").getAttribute("href") ?? ""), bhead.slice(0, 80));
  const champHead = await page.locator(".game-build .game-player").innerText().catch(() => "");
  await page.locator(".game-panel .game-team").nth(0).locator(".pick-btn").nth(2).click();
  await page.waitForTimeout(250);
  const bu2 = new URL(page.url()).searchParams.get("build") ?? "";
  check("pro drafts: another champion swaps only the build, the game stays open", /^golgg-\d+-blue:MID$/.test(bu2) && (await page.locator(".game-build").count()) === 1 && (await page.locator(".game-panel > .panel-head h2").count()) === 1 && (await page.locator(".game-build .game-player").innerText()) !== champHead, `${bu2} ${pickName}`);
  await page.locator(".game-panel .pick-btn[aria-pressed='true']").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  check("pro drafts: Enter on the open champion closes its build", !new URL(page.url()).searchParams.get("build") && (await page.locator(".game-build").count()) === 0, page.url());
  // Draft order (alan, 2026-10-24): Composition stays the default; the toggle shows the picks in time order (seven turns,
  // ten picks, both ban phases) from Gol.gg's pick order and First Pick mark, or says the order is unavailable.
  await page.locator(".game-view-seg button", { hasText: "Draft order" }).click();
  await page.locator(".draft-order, .order-unavailable").first().waitFor({ timeout: 4000 }).catch(() => {});
  const order = { steps: await page.locator(".order-step").count(), picks: await page.locator(".order-pick").count(), bans: await page.locator(".order-bans").count(), none: await page.locator(".order-unavailable").count() };
  check("pro drafts: Draft order shows seven turns and ten picks with both ban phases, or says the order is unavailable", new URL(page.url()).searchParams.get("view") === "order" && (order.none === 1 || (order.steps === 7 && order.picks === 10 && order.bans === 2)) && (await page.locator(".game-panel .game-team").count()) === 0, JSON.stringify(order));
  await page.locator(".game-view-seg button", { hasText: "Composition" }).click();
  await page.waitForTimeout(150);
  check("pro drafts: Composition returns the role layout", (await page.locator(".game-panel .game-team").count()) === 2 && !new URL(page.url()).searchParams.get("view"), page.url());
  // Pick order tab (alan, 2026-10-24): verified chronological picks only, rotation by default, exact positions on demand,
  // every count with its sample; a row opens its breakdown.
  await open("/pro-drafts/?tab=order");
  await page.locator(".order-table tbody tr.click-row").first().waitFor({ timeout: 5000 }).catch(() => {});
  const cov = await page.locator(".order-coverage").innerText().catch(() => "");
  const [ordered, picksN] = [/(\d+) games? with a verified pick order/.exec(cov)?.[1], /(\d+) picks/.exec(cov)?.[1]].map(Number);
  check("pro drafts: Pick order counts ten picks per verified game and names the games left out", ordered > 0 && picksN === ordered * 10 && /Win–loss is context only/.test(cov), cov);
  await page.locator(".order-table tbody tr.click-row").first().click();
  await page.waitForTimeout(200);
  check("pro drafts: a Pick order row opens its positions and a breakdown by patch", new URL(page.url()).searchParams.get("open") && (await page.locator(".order-detail .order-slots").count()) === 1 && (await page.locator(".order-breakdown tbody tr").count()) > 0, page.url());
  await open("/pro-drafts/?tab=order&pos=slot:1");
  await page.locator(".order-table tbody tr.click-row").first().waitFor({ timeout: 5000 }).catch(() => {});
  const atPick1 = await page.$$eval(".order-table tbody tr.click-row td:nth-child(2)", (tds) => tds.map((t) => Number(t.textContent.split("/")[0])));
  check("pro drafts: the first-pick drill-down lists one first pick per verified game", atPick1.length > 0 && atPick1.reduce((a, b) => a + b, 0) === ordered && atPick1.every((n, i) => i === 0 || n <= atPick1[i - 1]), String(atPick1.slice(0, 5)));
  await open("/pro-drafts/?id=lck26po-finals-g3-geng");
  check("pro drafts: a game without recorded builds says so and offers no build buttons", (await page.locator(".game-panel .game-team").count()) === 2 && (await page.locator(".game-panel .pick-btn:disabled").count()) === 10 && /No builds recorded/.test(await page.locator(".game-hint").textContent().catch(() => "")), "");
  check("analyst: a game without commentary shows no Analyst perspectives row", (await page.locator(".analyst-perspectives").count()) === 0, "");
  // Analyst perspectives (alan, 2026-11-01): collapsed by default, opens on demand, grouped by analyst, every
  // observation linked to its video moment, disagreements shown.
  await open("/pro-drafts/?id=golgg-83692-blue");
  const ap = page.locator(".game-panel .analyst-perspectives");
  await ap.locator("summary").waitFor({ timeout: 5000 }).catch(() => {});
  const apSummary = (await ap.locator("summary").innerText().catch(() => "")).replace(/\s+/g, " ");
  check("analyst: BLG vs HLE G1 shows a collapsed Analyst perspectives row with its count", /Analyst perspectives 11/.test(apSummary) && !(await ap.evaluate((d) => d.open).catch(() => true)), apSummary);
  await ap.locator("summary").click();
  await ap.locator(".ap-item").first().waitFor({ timeout: 5000 }).catch(() => {});
  const apNames = await ap.locator(".ap-name").allInnerTexts();
  const apLinks = await ap.locator(".ap-time").evaluateAll((as) => as.map((a) => a.href));
  const apText = await ap.innerText().catch(() => "");
  check("analyst: opening lists both analysts, each observation linked to its moment", apNames.length === 2 && /YamatoCannon/.test(apNames[0]) && /Caedrel/.test(apNames[1]) && apLinks.length === 11 && apLinks.every((h) => /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+&t=\d+s$/.test(h)), `${apNames.join("|")} ${apLinks.length}`);
  check("analyst: a disagreement is shown, and Jarvan IV is an option for BLG picked by HLE", /Caedrel differs · Which team drafted better\?/.test(apText) && /Option for Bilibili Gaming · picked by Hanwha Life Esports/.test(apText), "");
}
// Patch Notes: Riot's official values, patch navigation, filters, anchors, compare, and the drawer link.
await open("/patch-notes/");
{
  const desc = await text("main .page-header .desc");
  check("patch notes: latest patch by default in Riot's spelling only, with release date", /Patch 26\.\d+/.test(desc) && !/\b16\.\d+/.test(desc) && /Released/.test(desc), desc.slice(0, 120));
  const shown = async () => (await text(".pn-meta b")).replace("Patch ", "");
  const latest = await shown();
  await page.locator(".pn-step button[aria-label='Previous patch']").click();
  await page.waitForTimeout(200);
  const prev = await shown();
  check("patch notes: previous patch button", !!prev && prev !== latest && new URL(page.url()).searchParams.get("patch") === prev, `${latest} -> ${prev}`);
  await open("/patch-notes/?patch=16.16");
  const azir = await text("#champion-azir");
  check("patch notes: 16.16 reads as 26.16 and Azir's Q shows Riot's exact before and after", (await shown()) === "26.16"
    && azir.includes("60 / 80 / 100 / 120 / 140 (+35 / 40 / 45 / 50 / 55% AP)") && azir.includes("75 / 95 / 115 / 135 / 155"), azir.slice(0, 160));
  check("patch notes: champion icons load", (await page.locator(".pn-entry .champ[data-icon='image']").count()) > 0, "");
  await page.locator(".pn-tools .seg button", { hasText: "Items" }).click();
  await page.waitForTimeout(150);
  const kinds = await page.$$eval(".pn-entry", (es) => [...new Set(es.map((e) => e.dataset.kind))]);
  check("patch notes: Items filter shows items only", kinds.join() === "item", kinds.join());
  await open("/patch-notes/?patch=26.18#champion-nautilus");
  await page.waitForTimeout(300);
  check("patch notes: an entry link scrolls to and marks the entry", (await page.locator("#champion-nautilus.pn-target").count()) === 1 && await page.locator("#champion-nautilus").isVisible(), "");
  // A link to Patch Notes while it is open replaces the view (alan's site audit, 2026-11-05): a champion history's
  // patch tag opens that patch, and Back returns to the history.
  await open("/patch-notes/?champion=varus");
  const tag = page.locator("a.pn-patch").first();
  if (await tag.count()) {
    const want = new URL(await tag.evaluate((a) => a.href)).searchParams.get("patch");
    await tag.click();
    await page.waitForTimeout(400);
    const desc2 = await text("main .page-header .desc");
    const opened = await shown();
    await page.goBack();
    await page.waitForTimeout(400);
    const back = await text("main .page-header .desc");
    check("patch notes: an in-page patch link replaces the champion history, Back restores it", opened === want && !/Every recorded change/.test(desc2) && /Every recorded change/.test(back), `${want} | ${desc2.slice(0, 60)} | ${back.slice(0, 60)}`);
  } else check("patch notes: an in-page patch link replaces the champion history, Back restores it", false, "no patch tag on Varus's history");
  await open("/patch-notes/?view=compare");
  check("patch notes: compare lists changed champions since the first patch", (await page.locator(".pn-compare tbody tr").count()) > 10, "");
  await open("/pool/?role=SUPPORT&champ=nautilus");
  await page.locator("#pool-SUPPORT-nautilus .champ-btn").first().click();
  await page.locator(".drawer-tab", { hasText: "Patch" }).click();
  await page.locator(".drawer .dw-change .dw-row").first().click();
  await page.locator(".drawer .dw-change.open a[href*='patch-notes']").first().waitFor({ timeout: 5000 }).catch(() => {});
  const dp = await text(".drawer .drawer-panel");
  check("drawer: Patch tab expands a change to Riot's values with a link to the patch notes", /since 26\.16/.test(dp) && /→/.test(dp) && (await page.locator(".drawer .dw-change.open a[href*='patch-notes']").count()) > 0, dp.slice(0, 120));
  // Nested pairing: a partner opens inside the drawer, Back returns to the champion without closing it
  await page.locator(".drawer-tab", { hasText: "Synergies" }).click();
  await page.locator(".drawer .dw-partner").first().click();
  await page.locator(".drawer .dw-pairing").waitFor({ timeout: 3000 }).catch(() => {});
  const pairTitle = await text(".drawer .dw-pair-title");
  await page.goBack();
  await page.waitForTimeout(300);
  check("drawer: a partner opens its pairing in place and Back returns to Nautilus", /Nautilus \+ /.test(pairTitle) && (await page.locator(".drawer").count()) === 1 && (await page.locator(".drawer .dw-pairing").count()) === 0 && (await text(".drawer h2")) === "Nautilus", pairTitle);
  await page.keyboard.press("Escape");
}
// Draft Insights (alan, 2026-11-12): lessons from approved videos, filters in the URL, every lesson linked to its moment,
// a lesson link opens and marks the lesson, and the Videos view lists each video's lessons in order.
// Reorganised (alan, 2026-11-14): the Pairing Explorer is the landing view with quick-start pairs and no open picker;
// Learn Concepts and Video Library are explicit views, older lesson links still open Lessons, lessons open in place.
await open("/insights/");
{
  // Page views are tabs (alan, 2026-12-08, audit M8): the three views are an underlined tab row above the content, and
  // the filter bar shows only when the open view has something to filter.
  const insTabs = await page.$$eval(".ins-nav", ([t]) => ({ tabs: t.classList.contains("tabs") && !t.classList.contains("seg") && !t.closest(".toolbar"), n: t.querySelectorAll("button").length, on: t.querySelector("button.active")?.getAttribute("aria-current") }));
  check("insights: the views are a tab row, with no empty filter bar on Explore Pairings", insTabs.tabs && insTabs.n === 3 && insTabs.on === "page" && (await page.locator(".ins-tools").count()) === 0, JSON.stringify(insTabs));
  check("insights: opens on Explore Pairings with quick-start pairs and no open picker", /Explore Pairings/.test(await text(".ins-nav button.active")) && (await page.locator(".px-quick-pair").count()) >= 6 && (await page.locator(".px-picker").count()) === 0, "");
  await page.locator(".px-quick-pair").first().click();
  await page.waitForSelector(".px-split .px-right .px-detail", { timeout: 8000 }).catch(() => {});
  const pairUrl = page.url();
  check("insights: a quick-start pair opens beside the partner lists", (await page.locator(".px-split .px-left .px-group").count()) === 3, "");
  const link = page.locator(".px-lessons .px-lesson-links a").first();
  if (await link.count()) {
    await link.click();
    await page.waitForSelector(".ins-entry.pn-target", { timeout: 8000 }).catch(() => {});
    check("insights: a pairing's lesson opens in place and offers the way back", /Learn Concepts/.test(await text(".ins-nav button.active")) && /^← Back to /.test(await text(".ins-back")), await text(".ins-back"));
    await page.goBack();
    await page.waitForSelector(".px-detail", { timeout: 8000 }).catch(() => {});
    check("insights: Back returns to the same pair", page.url() === pairUrl, page.url());
  }
}
await open("/insights/?view=lessons");
{
  const lessons = await page.locator(".ins-entry").count();
  const links = await page.$$eval(".ins-sources a", (as) => as.map((a) => a.href));
  check("insights: lessons listed, each linked to a video moment", lessons >= 10 && links.length >= lessons && links.every((h) => /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+&t=\d+s$/.test(h)), `${lessons} lessons, ${links.length} links`);
  check("insights: the sidebar marks Draft Insights", (await text(".nav-item.active")) === "Draft Insights", "");
  await open("/insights/?champion=jax");
  const titles = await page.$$eval(".ins-entry h3", (hs) => hs.map((h) => h.textContent));
  check("insights: the champion filter narrows the lessons", titles.length > 0 && titles.length < lessons && titles.some((t) => /abilities work against theirs/.test(t)), titles.join(" | "));
  await open("/insights/?lesson=disengage-is-a-cooldown");
  await page.waitForTimeout(300);
  check("insights: a lesson link opens and marks the lesson", (await page.locator("#lesson-disengage-is-a-cooldown.pn-target details[open]").count()) === 1 && await page.locator("#lesson-disengage-is-a-cooldown").isVisible(), "");
  // Visual pass (alan, 2026-11-12): one video's lessons in video order under its intro, archetype groups with portraits,
  // duo-versus-duo comparisons, and a portrait opens the champion drawer.
  await open("/insights/?video=is1BFqUWweQ");
  await page.locator("#lesson-adc-archetypes .ins-row").click();
  const groups = await page.$$eval("#lesson-adc-archetypes .ins-group h4", (hs) => hs.map((h) => h.childNodes[0].textContent.trim()));
  check("insights: the ADC guide shows its five archetypes with portraits", groups.join("|") === "Scalers|Lane bullies|Poke / casters|Skirmishers|Mage bots"
    && (await page.locator("#lesson-adc-archetypes .ins-group .champ[data-icon='image']").count()) >= 20, groups.join("|"));
  check("insights: a video opens with its intro and a learning list", (await page.locator(".ins-intro .ins-learn-list li").count()) >= 5 && (await page.locator(".ins-main > .pn-section").count()) === 0, "");
  check("insights: a lesson offers its champions in Pairings", (await page.locator("#lesson-adc-archetypes .ins-try-champ").count()) >= 3, "");
  check("insights: Kalista + Alistar vs Ezreal + Bard shows four portraits", (await page.locator("#lesson-adc-archetypes .ins-matchup.wide .champ").count()) === 4, "");
  await page.locator("#lesson-adc-archetypes .ins-group .ins-portrait").first().click();
  await page.locator(".drawer").waitFor({ timeout: 4000 }).catch(() => {});
  check("insights: a portrait opens the champion drawer", (await text(".drawer h2")) === "Jinx", await text(".drawer h2"));
  await page.keyboard.press("Escape");
  await open("/insights/?view=videos");
  check("insights: the Videos view lists every video with its lessons", (await page.locator(".ins-video").count()) === 4 && (await page.locator(".ins-video .ins-moments li").count()) >= 17
    && (await page.locator(".ins-video a", { hasText: "Watch on YouTube" }).count()) === 4, "");
}
// Pairing Explorer (alan, 2026-11-13): an ADC + support by portrait, three separate partner groups, one pair open with its
// read and recorded games, two partners side by side; Synergies Bot / Partners and the Pro pairings table count every game.
await open("/insights/?view=pairings&bot=ezreal&support=nautilus");
{
  const groups = await page.locator(".px-group").count();
  check("pairings: three partner groups for Ezreal", groups === 3, `${groups}`);
  check("pairings: Ezreal + Nautilus opens with a lane plan and pro games", /Ezreal \+ Nautilus/.test(await text(".px-detail h3")) && (await page.locator(".px-read dt").count()) >= 4 && /\d+ games? · \d+ teams?/.test(await text(".px-detail .layer.pro .layer-label")), await text(".px-detail .layer.pro .layer-label"));
  check("pairings: Ezreal's saved default leads its saved group", /^Karma/.test((await page.locator(".px-group").first().locator(".px-card-name").first().textContent()) ?? ""), "");
  await page.locator(".px-group").first().locator(".px-cmp").nth(0).click();
  await page.locator(".px-group").first().locator(".px-cmp").nth(1).click();
  check("pairings: two partners compare side by side", (await page.locator(".px-compare-table thead th[scope=col]").count()) === 2, "");
}
// An observed pairing that is not saved opens beside the saved preferred support in one click, with events and patches.
await open("/insights/?view=pairings&bot=ezreal&support=leona");
{
  await page.locator(".px-detail .layer.clash button", { hasText: "Compare with Ezreal + Karma" }).click();
  await page.waitForSelector("#px-compare");
  const cmp = await text("#px-compare");
  check("pairings: an observed pair compares with the saved preferred", /Karma/.test(cmp) && /Leona/.test(cmp) && /Saved preferred/.test(cmp) && /Not saved/.test(cmp) && /Events and patches/.test(cmp) && /26\.\d+/.test(cmp), cmp.slice(0, 80));
}
// Mid + Jungle explorer (alan, 2026-11-14): the same three groups; an observed pair is never saved and compares with the
// saved preferred jungler; Synergies Mid has the Partners tab; a one-sided saved link names whose record holds it.
await open("/insights/?view=pairings&lane=mid-jungle&mid=syndra&jungle=lee-sin");
{
  check("pairings: three partner groups for Syndra's junglers", (await page.locator(".px-group").count()) === 3, "");
  const syn = await text(".px-detail .layer.clash");
  check("pairings: Syndra + Lee Sin is observed, not saved, with its recorded games", /Syndra \+ Lee Sin/.test(await text(".px-detail h3")) && /Not one of your saved pairings/.test(syn) && /\d+ games? · \d+ teams?/.test(await text(".px-detail .layer.pro .layer-label")) && (await page.locator(".px-read dt").count()) >= 4, syn.slice(0, 80));
  await page.locator(".px-detail .layer.clash button", { hasText: "your saved preferred" }).click();
  await page.waitForSelector("#px-compare");
  const cmp = await text("#px-compare");
  check("pairings: an observed mid + jungle pair compares with the saved preferred", /Lee Sin/.test(cmp) && /Saved preferred/.test(cmp) && /Not saved/.test(cmp) && /Events and patches/.test(cmp), cmp.slice(0, 80));
}
// Top + Jungle (alan, 2026-11-14): the third pairing type on the same explorer; a top's saved junglers, recorded pro
// pairs with games and teams, a gank plan read from the kits.
await open("/insights/?view=pairings&lane=top-jungle&top=jax&jungle=sejuani");
{
  const seg = await text(".ins-lane");
  check("pairings: three pairing types, Top + Jungle chosen", /Bot \+ Support/.test(seg) && /Mid \+ Jungle/.test(seg) && /Top \+ Jungle/.test(await text(".ins-lane button.active")), seg);
  check("pairings: three partner groups for Jax's junglers", (await page.locator(".px-group").count()) === 3, "");
  const syn = await text(".px-detail .layer.clash");
  check("pairings: Jax + Sejuani is a saved pairing with a gank plan", /Jax \+ Sejuani/.test(await text(".px-detail h3")) && /Saved pairing/.test(syn) && /Gank plan/.test(await text(".px-read")) && (await page.locator(".px-read dt").count()) >= 4, syn.slice(0, 80));
  const obs = await text(".px-group.pro");
  check("pairings: observed top + jungle pairs show games and teams", /Pro · \d+ games? · \d+ teams?/.test(obs), obs.slice(0, 80));
  await page.locator(".ins-lane button", { hasText: "Mid + Jungle" }).click();
  check("pairings: switching the pairing type keeps the jungler", /lane=mid-jungle/.test(page.url()) && /jungle=sejuani/.test(page.url()) && /top=jax/.test(page.url()), page.url());
}
// Top-lane matchups (alan, 2026-11-14): the Counter data by opponent on Synergies Top, one matchup opened in place with
// the statistic, the kit read, what a jungler changes and the pro games in separate blocks; Draft Room links for a locked top.
await open("/synergies/top/?champ=jax&view=matchups");
{
  const tm = await text(".tm");
  check("matchups: Jax's lanes are grouped from ranked data, counts and no rating", /Picked blind: of \d+ lanes with 300\+ games/.test(tm) && /not a safety rating/.test(tm) && /DPM\.LOL · Emerald\+, patch 26\.\d+/.test(tm) && (await page.locator(".tm-chip.difficult").count()) > 0 && (await page.locator(".tm-chip.favourable").count()) > 0, tm.slice(0, 120));
  await page.locator(".tm-chip.difficult").first().click();
  await page.waitForSelector("#tm-detail", { timeout: 8000 }).catch(() => {});
  const labels = await page.locator("#tm-detail .layer-label").allTextContents();
  check("matchups: an opened lane keeps statistic, kit read, jungler and pro evidence apart", /vs=/.test(page.url()) && ["Ranked statistic", "Kit read", "With a jungler", "Pro evidence"].every((l) => labels.some((x) => x.includes(l))) && /Difficult/.test(await text(".tm-verdict")) && /won \d+\.\d% of [\d,]+ games at top/.test(await text("#tm-detail .layer.counter")), labels.join(" | "));
  check("matchups: the opened lane links to the junglers", (await page.locator("#tm-detail a[href*='lane=top-jungle'][href*='top=jax']").count()) >= 1, "");
}
await open("/synergies/top/?champ=jax&view=partners&partner=sejuani");
check("matchups: Synergies Top lists its junglers in the explorer", (await page.locator(".top-report .px-slot[disabled]").count()) === 1 && (await page.locator(".px-group").count()) === 3 && /Jax \+ Sejuani/.test(await text(".px-detail h3")) && (await page.locator(".px-detail a[href*='view=matchups']").count()) === 1, "");
await open("/?top=jax");
check("matchups: Draft Room links a locked top to its lane matchups and junglers", (await page.locator(".lane-reads-more a[href*='view=matchups']").count()) === 1 && (await page.locator(".lane-reads-more a[href*='lane=top-jungle']").count()) === 1, await text(".lane-reads"));
await open("/?top=jax&vs=renekton");
{
  const line = await text(".lane-reads");
  await page.locator(".lane-read").first().click();
  const card = await text(".ce-card").catch(() => "");
  check("matchups: an automatically placed enemy top is not treated as confirmed", /Lane matchups/.test(line) && /role not confirmed/.test(card) && /if Renekton is their top/.test(card), card.slice(0, 160));
}
// Lane matchups under their slots (alan, 2026-12-08, audit M2): each read lines up with its lane's enemy slot, a caveat
// true of all five lanes is said once, and a partly filled board keeps each lane's own caveats.
{
  const lanes = () => page.evaluate(() => {
    const slots = [...document.querySelectorAll(".team-row.enemy .draft-slot")].map((s) => Math.round(s.getBoundingClientRect().left));
    const cells = [...document.querySelectorAll(".lane-cell")].map((c) => ({ col: Number(c.style.gridColumn), left: Math.round(c.getBoundingClientRect().left), caveats: [...c.querySelectorAll(".lane-cav")].filter((x) => x.offsetParent).length }));
    const note = document.querySelector(".lane-shared");
    return { off: cells.filter((c) => Math.abs(c.left - slots[c.col - 1]) > 1).length, n: cells.length, caveats: cells.reduce((a, c) => a + c.caveats, 0), every: cells.every((c) => c.caveats > 0), note: note && note.offsetParent ? note.textContent : "" };
  });
  await open("/?top=gangplank&jungle=vi&mid=ahri&bot=kaisa&support=nautilus&vs=ksante,jarvan-iv,yone,ezreal,karma");
  const full = await lanes();
  check("lane matchups: five reads sit under their own lanes", full.n === 5 && full.off === 0, JSON.stringify(full));
  check("lane matchups: a caveat shared by all five lanes is said once, never both ways", /likely opponents/.test(full.note) ? !(await page.locator(".lane-cav.likely").first().isVisible()) : true, JSON.stringify(full));
  await open("/?top=gangplank&mid=ahri&vs=ksante,yone");
  const part = await lanes();
  check("lane matchups: a partly filled board keeps each lane's own caveats and no row note", part.n === 2 && part.off === 0 && part.every && part.note === "", JSON.stringify(part));
}
await open("/synergies/jungle/?champ=vi&view=partners&partner=vex");
check("pairings: Synergies Jungle partners says whose record saves Vex + Vi", /on Vex.s record/.test(await text(".px-detail .layer.clash")) && /Vi.s record does not list Vex/.test(await text(".px-detail .layer.clash")), await text(".px-detail .layer.clash"));
await open("/synergies/bot/?champ=yunara&view=pro");
{
  const lulu = await page.locator(".pro-table tbody tr", { hasText: "Lulu" }).first().locator("td.num").first().textContent();
  check("synergies: Yunara + Lulu is counted from every recorded game", Number(lulu) >= 20, `${lulu}`);
  check("synergies: the LCK read is labelled as the archive", /LCK playoffs read \(26\.16\)/.test(await text(".scout-read")) || (await page.locator(".scout-read").count()) === 0, "");
}
await open("/synergies/bot/?champ=caitlyn&view=partners");
check("synergies: Bot Partners shows the explorer anchored on the rail champion", (await page.locator(".top-report .px-slot[disabled]").count()) === 1 && (await page.locator(".px-group").count()) === 3, "");
// One patch label (alan, 2026-10-12): the site writes Riot's 26.xx; Gol.gg's 16.xx stays in data and source URLs only.
for (const path of ["/", "/pool/", "/meta/", "/pro-drafts/", "/pro-builds/", "/comps/", "/synergies/bot/", "/patch-notes/", "/insights/"]) {
  await open(path);
  // Riot's own change lines are left out: a value such as "17 / 16.5 / 16" (26.23 Syndra) is not a patch label.
  const shown = await page.evaluate(() => {
    const lines = [...document.querySelectorAll(".pn-lines")];
    for (const l of lines) l.style.display = "none";
    const body = document.body.innerText;
    for (const l of lines) l.style.display = "";
    return [body, ...[...document.querySelectorAll("[title],[aria-label]")].filter((e) => !e.closest(".pn-lines")).map((e) => `${e.getAttribute("title") ?? ""} ${e.getAttribute("aria-label") ?? ""}`)].join("\n");
  });
  const hit = shown.match(/(^|[^\d.\/])1[56]\.\d{1,2}(?![\d.])/);
  check(`patch labels: ${path} shows Riot's 26.xx only`, !hit, hit?.[0] ?? "");
}
await open("/geng/");
check("GenRang on the Gen.G page", (await page.locator(".brand-band img.genrang").count()) === 1 && await mascotOk(), "");
{
  // Finals hub (alan, 2026-11-14): Worlds 2026 is the default view with the final's header, Gen.G's road from the
  // records, the comparison and the Draft Lab; the LCK archive is its own view. Relationships only: the data changes.
  await page.waitForSelector(".finals-head");
  const head = await page.locator(".finals-head").innerText();
  check("finals: the header names the Grand Final and both teams, and never calls the match live", /Grand Final/.test(head) && /Gen\.G/.test(head) && /Bilibili Gaming/.test(head) && !/\blive\b/i.test(head), head.slice(0, 160));
  const logos = await page.locator(".finals-head .team-logo img").evaluateAll((imgs) => imgs.map((i) => ({ alt: i.alt, ok: i.complete && i.naturalWidth > 0, w: i.width, h: i.height })));
  check("finals: both team logos load in the header at a fixed size", logos.length === 2 && logos.every((l) => l.ok && l.w > 0 && l.h > 0) && /Gen\.G/.test(logos[0]?.alt ?? "") && /Bilibili/.test(logos[1]?.alt ?? ""), JSON.stringify(logos));
  check("finals: champions are named only with a recorded result", /champions/.test(head) === /final result/.test(head), head.slice(0, 160));
  const rows = await page.locator("#road > .table-wrap tbody tr:not(.road-head)").count();
  const series = await page.locator("#road > .table-wrap .road-series:not(.upcoming)").count();
  check("finals: Road to the Finals lists Gen.G's recorded series and games, each game linking to Pro Drafts", rows >= 11 && series >= 5
    && (await page.locator("#road > .table-wrap .road-game a[href*='pro-drafts']").count()) === rows, `${series} series · ${rows} games`);
  check("finals: five player matchups, each count with its sample", (await page.locator(".matchups .mu-row").count()) === 5
    && (await page.$$eval(".matchups .count", (xs) => xs.length > 20 && xs.every((x) => /^\d+\/\d+$/.test(x.textContent ?? "")))), "");
  check("finals: the LCK archive is a separate, hidden view until chosen", await page.locator("#geng-view-lck").isHidden() && await page.locator("#geng-view-worlds").isVisible(), "");
  await page.locator(".lab-side").first().locator(".lab-pick").first().click();
  await page.locator(".lab-side").nth(1).locator(".lab-pick").first().click();
  const lab = await page.locator(".lab-actions a").getAttribute("href");
  check("finals: the Draft Lab builds a Draft Room link from the chosen champions, Gen.G as the team and BLG as the enemy", /[?&]top=[a-z-]+/.test(lab ?? "") && /vs=top:[a-z-]+/.test(lab ?? ""), lab ?? "");
  await page.getByRole("tab", { name: /LCK 2026 Playoffs/ }).click();
  await page.waitForTimeout(200);
  const heads = await page.$$eval("#geng-view-lck .section-header h2", (hs) => hs.map((h) => h.textContent ?? ""));
  check("Gen.G: the LCK archive keeps its patterns and drafts in its own view", page.url().includes("view=lck") && await page.locator("#geng-view-worlds").isHidden()
    && heads.includes("LCK 2026 Playoffs · archive") && (await page.locator("#geng-view-lck .pattern").count()) > 5, heads.join(" | "));
  await open("/");
  const notice = await page.locator(".finals-notice").count();
  check("finals: the Draft Room points to the hub only while no result is recorded", notice === (/final result/.test(head) ? 0 : 1), `${notice}`);
}
// Review screenshots: desktop and mobile, light and dark
if (shots) {
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => localStorage.setItem("theme", t), theme);
    for (const [w, h, tag] of [[1440, 900, "desk"], [390, 844, "mob"]]) {
      await page.setViewportSize({ width: w, height: h });
      for (const [path, name] of [["/?top=ambessa&jungle=vi&bot=ziggs&vs=top:renekton,bot:sivir,support:lulu", "draft"], ["/", "empty"], ["/geng/", "geng"], ["/synergies/bot/?champ=sivir", "synergies"], ["/pool/", "pool"], ["/meta/", "meta"], ["/pro-drafts/", "prodrafts"], ["/patch-notes/", "patchnotes"]]) {
        await open(path);
        await page.waitForTimeout(700);
        await page.screenshot({ path: `${shots}/review-${name}-${tag}-${theme}.png` });
      }
      await open("/comps/");
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${shots}/review-comps-${tag}-${theme}.png` });
      await page.locator(".lu-champ").first().click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${shots}/review-drawer-${tag}-${theme}.png` });
      await page.keyboard.press("Escape");
      for (const [q, name] of [["?champion=jarvan-iv&role=JUNGLE", "builds"], ["?champion=jarvan-iv&role=JUNGLE&mode=common", "builds-common"], ["?champion=jarvan-iv&role=JUNGLE&mode=compare", "builds-compare"]]) {
        await open(`/pro-builds/${q}`);
        await page.locator(".game-head, .common-build").first().waitFor({ timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(700);
        await page.screenshot({ path: `${shots}/review-${name}-${tag}-${theme}.png`, fullPage: true });
      }
      await open("/pool/?event=demacia-cup-2026");
      await page.locator("[role=combobox][aria-label='Tournament']").click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${shots}/review-dropdown-${tag}-${theme}.png` });
    }
  }
  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.setViewportSize({ width: 1440, height: 900 });
}
// ---------- Interaction and motion audit (alan, 2026-10-12): regressions for the bugs it found ----------
{
  await page.setViewportSize({ width: 1440, height: 900 });
  // A lock keeps the same room: role tab, filter and focus survive (the room used to rebuild on every lock)
  await open("/?bot=caitlyn");
  await page.locator(".role-tab", { hasText: "Mid" }).click();
  await page.locator(".fit-filters button", { hasText: "Synergy" }).click();
  await page.evaluate(() => { document.querySelector(".draft-room").dataset.probe = "1"; });
  const enemyTop = page.locator("input[aria-label='Enemy TOP champion']");
  await enemyTop.click();
  await enemyTop.fill("Aatrox");
  await enemyTop.press("Enter");
  await page.waitForTimeout(300);
  const kept = await page.evaluate(() => ({
    same: document.querySelector(".draft-room")?.dataset.probe === "1",
    tab: document.querySelector(".role-tab.active .role-name")?.textContent,
    filter: document.querySelector(".fit-filters button.active")?.textContent ?? "",
    focus: !!document.activeElement?.closest(".draft-slot.enemy.locked"),
  }));
  check("draft room: a lock keeps the room, its tab, filter and keyboard focus", kept.same && kept.tab === "Mid" && kept.filter.startsWith("Synergy") && kept.focus, JSON.stringify(kept));
  // Clear draft offers its undo, and Undo brings the board back
  await page.locator("button", { hasText: "Clear draft" }).click();
  const undo = page.locator("button", { hasText: "Undo clear" });
  const offered = await undo.count();
  if (offered) await undo.click();
  await page.waitForTimeout(200);
  check("draft room: Clear draft offers Undo, which restores the board", offered === 1 && /bot=caitlyn/.test(page.url()) && /vs=top:aatrox/.test(decodeURIComponent(page.url())), page.url());
  // A champion already on either team is never locked again by typing its exact name
  await open("/?bot=caitlyn&vs=mid:ahri");
  const mid = page.locator("input[aria-label='MID champion']");
  await mid.click();
  await mid.fill("Ahri");
  await mid.press("Enter");
  await page.waitForTimeout(200);
  check("draft room: typing a taken champion's name never locks it twice", !/[?&]mid=ahri/.test(page.url()), page.url());
  // Role tabs are one tab stop with arrow keys
  await open("/?bot=caitlyn");
  await page.locator(".role-tab.active").focus();
  const before = await page.locator(".role-tab.active .role-name").textContent();
  await page.keyboard.press("ArrowRight");
  const after = await page.evaluate(() => ({ tab: document.querySelector(".role-tab.active .role-name")?.textContent, focused: document.activeElement?.classList.contains("active") }));
  check("draft room: arrow keys move between role tabs", after.tab !== before && after.focused, `${before} -> ${JSON.stringify(after)}`);
  // Closing the drawer gives focus back to what opened it, after a short exit
  await open("/?bot=caitlyn&support=lulu");
  const opener = page.locator(".draft-slot.locked .slot-body").first();
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.locator(".drawer").waitFor();
  const entering = await page.locator(".drawer").evaluate((d) => getComputedStyle(d).animationName);
  await page.keyboard.press("Escape");
  const closingCls = await page.locator(".drawer").evaluate((d) => d.className).catch(() => "gone");
  await page.locator(".drawer").waitFor({ state: "detached", timeout: 1000 }).catch(() => {});
  const back = await page.evaluate(() => !!document.activeElement?.closest(".draft-slot.locked"));
  check("drawer: opens with drawer-in, exits, and returns focus to its opener", entering === "drawer-in" && /closing|gone/.test(closingCls) && back && (await page.locator(".drawer").count()) === 0, `${entering} · ${closingCls} · focus back ${back}`);
  await opener.click();
  await page.locator(".drawer").waitFor();
  const roomActions = await page.locator(".drawer-foot a").allTextContents();
  check("drawer: inside the Draft Room the actions never offer Open in Draft Room", roomActions.length > 0 && !roomActions.includes("Open in Draft Room"), roomActions.join("|"));
  await page.keyboard.press("Escape");
  await page.locator(".drawer").waitFor({ state: "detached", timeout: 1000 }).catch(() => {});
  // Motion tokens: one system, reduced motion drops movement but keeps the fade
  const tokens = await page.evaluate(() => { const c = getComputedStyle(document.documentElement); return ["--dur-hover", "--dur-select", "--dur-pop", "--dur-panel"].map((t) => { const v = c.getPropertyValue(t).trim(); return Math.round(parseFloat(v) * (v.endsWith("ms") ? 1 : 1000)); }); });
  check("motion: shared duration tokens are in place", tokens.join() === "100,140,140,220", tokens.join());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await opener.click();
  await page.locator(".drawer").waitFor();
  const rm = await page.locator(".drawer").evaluate((d) => ({ name: getComputedStyle(d).animationName, dur: getComputedStyle(d).animationDuration }));
  await page.keyboard.press("Escape");
  await page.locator(".drawer").waitFor({ state: "detached", timeout: 1000 }).catch(() => {});
  await page.emulateMedia({ reducedMotion: "no-preference" });
  check("motion: reduced motion keeps a short fade for the drawer", rm.name === "drawer-in" && parseFloat(rm.dur) <= 0.15, JSON.stringify(rm));
  // Pro Builds: the typeable filters open like the shared dropdown (not on focus) in a portalled, viewport-placed menu
  await openBuildsChampion();
  const player = page.locator("input[aria-label='Player']");
  await player.focus();
  await page.waitForTimeout(150);
  const onFocus = await page.locator(".player-menu:not(.leaving)").count();
  await player.click();
  const menu = await page.locator(".player-menu:not(.leaving)").evaluate((m) => ({ parent: m.parentElement?.tagName, pos: getComputedStyle(m).position })).catch(() => null);
  await page.keyboard.press("Escape");
  check("pro builds: player filter opens on click, not focus, in a fixed portalled menu", onFocus === 0 && menu?.parent === "BODY" && menu?.pos === "fixed", `${onFocus} on focus · ${JSON.stringify(menu)}`);
  // Game strip: arrow keys move between games and the detail follows
  const firstGame = page.locator(".build-pick").first();
  if (await page.locator(".build-pick").count() > 1) {
    await firstGame.focus();
    const g0 = await page.locator(".game-head .game-player b").first().textContent();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const g1 = await page.evaluate(() => ({ sel: document.activeElement?.getAttribute("aria-selected"), url: location.search }));
    check("pro builds: arrow keys move through the game strip and select the game", g1.sel === "true" && /game=/.test(g1.url), `${g0} · ${JSON.stringify(g1)}`);
  }
  // Phones: the drawer sheet never scrolls sideways and the page behind it holds still
  await page.setViewportSize({ width: 390, height: 844 });
  await open("/?bot=caitlyn&support=lulu");
  await page.locator(".draft-slot.locked .slot-body").first().click();
  await page.locator(".drawer").waitFor();
  const sheetX = await page.evaluate(() => { const b = document.querySelector(".drawer-body"); return { over: b.scrollWidth - b.clientWidth, lock: getComputedStyle(document.documentElement).overflow, scrim: getComputedStyle(document.querySelector(".drawer-scrim")).display }; });
  check("drawer at 390px: no sideways overflow, page locked behind a scrim", sheetX.over <= 0 && sheetX.lock === "hidden" && sheetX.scrim === "block", JSON.stringify(sheetX));
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 900 });
  // Sliding selection on every true tab strip (alan, 2026-12-11): scripts/smoke-tab-slide.mjs, desktop and 390px
  {
    const { tabSlideChecks } = await import("./smoke-tab-slide.mjs");
    for (const w of [1440, 390]) await tabSlideChecks(page, base, check, "chromium", w);
  }
  // Draft Room role handoff after Lock In (alan, 2026-12-11): scripts/smoke-role-handoff.mjs
  {
    const { roleHandoffChecks } = await import("./smoke-role-handoff.mjs");
    await roleHandoffChecks(page, base, check);
  }
  // One game's build in every place it opens (alan, 2026-12-25): scripts/smoke-build-details.mjs
  {
    const { buildDetailChecks } = await import("./smoke-build-details.mjs");
    await buildDetailChecks(page, base, check);
  }
  // Disclosure fold: closing folds, a toggle mid-motion turns around (alan's motion brief, Dec 11): scripts/smoke-disclosure-fold.mjs
  {
    const { foldChecks } = await import("./smoke-disclosure-fold.mjs");
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await browser.newPage({ viewport: { width: w, height: h } });
      await foldChecks(p, base, check, "chromium", w);
    }
  }
  // Lane advice: the ability tile and the creator's picks open in place (alan, 2026-12-29): scripts/smoke-lane-advice.mjs
  {
    const { laneAdviceChecks } = await import("./smoke-lane-advice.mjs");
    await laneAdviceChecks(browser, base, check, { shots });
    const { duoPlanChecks } = await import("./smoke-duo-plan.mjs");
    await duoPlanChecks(browser, base, check, { shots });
  }
  // The ten motion patterns (alan's motion brief, Dec 18; the odometer replaced the Dec 11 count tick): scripts/smoke-motion-patterns.mjs
  {
    const { motionPatternChecks } = await import("./smoke-motion-patterns.mjs");
    await motionPatternChecks(browser, base, check, "chromium");
  }
  // The Jan 2, 2027 motion refinement (lock-in handoff, re-rank glide, loading line, recorded game frame, Comp Check
  // changed values, hover for hover-capable pointers): scripts/smoke-motion-refine.mjs
  {
    const { motionRefineChecks } = await import("./smoke-motion-refine.mjs");
    await motionRefineChecks(browser, base, check, "chromium");
  }
  // The stage light concept (alan, 2027-01-02: lit board, lock-in sheen, completion band, real-word final read, light
  // on what an enemy pick changed): scripts/smoke-stage-light.mjs
  {
    const { stageLightChecks } = await import("./smoke-stage-light.mjs");
    await stageLightChecks(browser, base, check, "chromium");
  }
  // Pro Builds recorded-games strip slides from the side of the picked game (alan's motion brief, Dec 11): scripts/smoke-games-slide.mjs
  {
    const { gamesSlideChecks } = await import("./smoke-games-slide.mjs");
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await browser.newPage({ viewport: { width: w, height: h } });
      await gamesSlideChecks(p, base, check, "chromium", w);
      await p.close();
    }
  }
  // Local undo of a removed pick or ban (alan's motion brief, Dec 11): scripts/smoke-local-undo.mjs
  {
    const { localUndoChecks } = await import("./smoke-local-undo.mjs");
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const u = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 });
      const p = await u.newPage();
      await localUndoChecks(p, base, check, "chromium", w);
      await u.close();
    }
  }
  // Section switches crossfade, no blank frame or flash, rapid switches and Back / Forward (alan, Dec 12): scripts/smoke-route-fade.mjs
  {
    const { routeFadeChecks } = await import("./smoke-route-fade.mjs");
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const u = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 });
      const p = await u.newPage();
      await routeFadeChecks(p, base, check, "chromium", w);
      await u.close();
    }
  }
  // Every section names itself in the tab
  await open("/pro-builds/");
  check("page titles: sections name themselves", (await page.title()) === "Pro Builds · Draft Assistant", await page.title());
}
check("no failed requests / console errors", problems.length === 0, problems.slice(0, 10).join(" | "));
// ---------- Row glide on a re-sort (alan's review, 2026-12-11): scripts/smoke-row-glide.mjs ----------
{
  const { rowGlideChecks } = await import("./smoke-row-glide.mjs");
  await rowGlideChecks(page, base, check);
}
await browser.close();
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  [${r.detail}]` : ""}`);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
