// Turns parsed Riot patch-note sections into the structured records in data/patch-notes.json. Categories come from
// Riot's own structure and wording; values are never computed or filled in. See scripts/riot/parse.mjs.
import { allLines, blocks, classifySection, sections, slug, text } from "./parse.mjs";

// Riot's patches are labelled 26.16; the client, Data Dragon and Gol.gg call the same patch 16.16 (lib/patch.ts).
export const shortOf = (patch) => { const [a, b] = patch.split(".").map(Number); return `${a - 10}.${b}`; };
export const isTracked = (patch, first) => { const [a, b] = patch.split(".").map(Number), [c, d] = first.split(".").map(Number); return a > c || (a === c && b >= d); };

// ---------- champions ----------

const squash = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
export function championResolver(champions) {
  const by = new Map();
  for (const c of champions) {
    by.set(squash(c.name), c.id);
    by.set(squash(c.id), c.id);
    for (const a of c.aliases ?? []) if (!by.has(squash(a))) by.set(squash(a), c.id);
  }
  by.set(squash("Nunu"), by.get(squash("Nunu & Willump")) ?? "nunu-willump");
  by.set(squash("Wukong"), by.get(squash("Wukong")) ?? "wukong");
  return (name) => by.get(squash(name));
}

/** Champions named in a sentence, longest names first so "Master Yi" wins over "Yi". */
export function championsIn(sentence, champions) {
  const found = new Set();
  let s = ` ${sentence} `;
  for (const c of [...champions].sort((a, b) => b.name.length - a.name.length)) {
    const re = new RegExp(`(^|[^A-Za-z])${c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[^A-Za-z]|$)`);
    if (re.test(s)) { found.add(c.id); s = s.replace(re, "$1 "); }
  }
  return [...found];
}

// Riot's direction for a champion entry, from its own note. Two readings, wording first:
//  1. Riot's stated intent ("riot-wording"): what Riot says it is doing in this patch. Only present or forward intent
//     counts; "his buffs from 26.21", "despite our prior nerf" and "the Hubris nerf this patch" describe history or
//     another subject. Both directions stated ("tap down his jungle while compensating lane") is an adjustment, and
//     so is wording beside a line that reads the other way (a shift of power, not one direction).
//  2. Riot silent on direction ("stat-lines"): a buff or a nerf only when every line is a before ⇒ after on a value
//     whose direction is known (damage, health, cooldown, cost, …) and all of them move the same way. One line that
//     can't be read, a mixed set, or a note that calls the change a fix or quality of life stays an adjustment.
// Until 2026-11-28 only a short list of phrases counted and everything else fell to "adjustment", which mislabelled
// plain buffs ("give a little more fire-power", "we're giving him a few buffs", curly-apostrophe "we’re buffing").
// A reviewed category (categoryBasis "reviewed") is kept by the refresh as long as the entry's lines are unchanged.
const WE = String.raw`\bwe(?:'re| are| will be|'ll| want to| wanted to)?(?: also| now| just| are)?(?: \w+){0,3}? `;
const OBJ = String.raw`(?:him|her|them|it|his|their|its|this|that|the|a|an|some)`;
const BUFF = new RegExp([
  String.raw`${WE}(?:buffing|buff ${OBJ}|tuning ${OBJ} up|tapping up|tapping ${OBJ} up|bringing ${OBJ} up|helping out|helping ${OBJ} out|restoring some)`,
  String.raw`\bgiv(?:e|ing) (?:${OBJ} )?(?:\w+ ){0,4}?(?:buffs?|bump|boost|helping hand|love|strength|fire-?power|power|help|compensation)\b`,
  String.raw`\b(?:moderate|small|slight|light|minor|another|generic) buff\b`,
  String.raw`\b(?:space|room) for (?:a buff|buffs|power)\b|\bright time to buff\b|\btime to buff\b|\b(?:can|to) (?:just )?buff ${OBJ}\b`,
  String.raw`\bcompensat(?:e|ed|ion|ing)\b|\binject (?:a bit )?more power\b|\bfollowing up with (?:a|another) buff\b|\bbuffing ${OBJ} back\b`,
  String.raw`\bso we(?:'re| are) buffing\b|\bmore space to be better\b|\bhelp(?:s|ing)? out\b`,
].join("|"), "i");
const NERF = new RegExp([
  String.raw`${WE}(?:nerfing|nerf ${OBJ}|toning|tapping (?:${OBJ} )?down|tamping|pulling back|pulling some power|hitting|going after|putting some restraints|slowing ${OBJ} roll|bringing ${OBJ} down|reverting the buff|partially reverting the buff|looking to tap down|targeting ${OBJ} (?:durability|flexibility))`,
  String.raw`\b(?:moderate|small|slight|light|minor) nerf\b|\bdue a (?:\w+ )?nerf\b|\btime to nerf\b|\bwith a nerf\b|\bto nerf ${OBJ}\b`,
  String.raw`\btap(?:ping)? (?:${OBJ} )?(?:\w+ )?down\b|\btamping down\b|\breverting the buff\b|\bgetting the same treatment\b`,
  String.raw`\btoo (?:strong|reliable|performant|available)\b|\ba bit too much power\b|\boverbuffed\b|\bconstrain`,
  String.raw`\bput(?:ting)? some restraints\b|\bmore vulnerable\b|\bless oppressive\b|\bbring ${OBJ} down\b`,
].join("|"), "i");
// Riot naming the change something other than a power move: never read from the lines alone.
const NEUTRAL = /\bQoL\b|quality of life|\bbug ?fix|\bfixing (?:a|that|the) bug\b|\b(?:small|minor) error\b|won't have any (?:realistic|real|meaningful) impact|\bminimal impact\b|\bpower neutral\b|\bstandardiz/i;
const REWORK = /\b(?:is|are) (?:getting|receiving) (?:a|an) (?:\w+ )?(?:rework|midscope|mid-scope|update)\b|\bmidscope (?:adjustment|update)\b|\bvisual and gameplay update\b|\bVGU\b|\b(?:we're|we are) reworking\b/i;

// Values where more costs the champion, and values where more helps. A label outside both is not read.
const LESS_IS_BETTER = /cooldown|mana cost|energy cost|health cost|\bcost\b|cast time|wind ?up|\bdelay\b|lockout|recharge/i;
const MORE_IS_BETTER = /damage|health|heal|shield|armor|magic resist|\bmana\b|attack speed|move(?:ment)? speed|\bratio\b|\brange\b|duration|\bslow\b|\bstun\b|\broot\b|growth|regen|refund|ability power|attack damage|lethality|modifier|\bAD\b|\bAP\b|\bAR\b|\bMR\b|\bAS\b|per stack|monster cap/i;
const AMBIGUOUS = /reduction|penalty|\bself\b|taken|enemy|against you|calculation|behavior|tooltip|bugfix|targeting/i;
const nums = (s) => (s.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/** One line's direction for the champion: 1 better, -1 worse, 0 unchanged, null when it can't be read. */
export function lineDirection(change, groupTitle = "") {
  const label = change.label ?? "";
  if (!change.before || !change.after || !label || AMBIGUOUS.test(label)) return null;
  const refund = /refund/i.test(label);
  // "Mana: 45 / 50 ⇒ 45" under an ability is its cost; under Base Stats it is the pool.
  const cost = !refund && (LESS_IS_BETTER.test(label) || (/^mana$/i.test(label.trim()) && !/base stats/i.test(groupTitle)));
  if (!cost && !MORE_IS_BETTER.test(label)) return null;
  // "1% per 5% bonus Attack Speed ⇒ 1% per 4%": a smaller divisor is more, so a rate written this way is not read.
  if (/\bper \d/i.test(`${change.before} ${change.after}`)) return null;
  const a = nums(change.before), b = nums(change.after);
  if (!a.length || !b.length) return null;
  let up = false, down = false;
  if (a.length === b.length) a.forEach((x, i) => { if (b[i] > x) up = true; else if (b[i] < x) down = true; });
  else if (b.length === 1 || a.length === 1) {
    // A per-rank value flattened to one (or the reverse): readable only when the single value sits at one end.
    const one = a.length === 1 ? a[0] : b[0], many = a.length === 1 ? b : a, sign = a.length === 1 ? 1 : -1;
    for (const x of many) { if (sign * (x - one) > 0) up = true; else if (sign * (x - one) < 0) down = true; }
  } else return null;
  if (up && down) return null;
  if (!up && !down) return 0;
  return (up ? 1 : -1) * (cost ? -1 : 1);
}

/** { category, basis } for one champion entry. `groups` are the entry's line groups. */
export function championRead(context, summary = "", groups = []) {
  const s = `${summary} ${context}`.replace(/[’‘]/g, "'");
  if (REWORK.test(s) || groups.some((g) => /\breworked\b/i.test(g.title ?? ""))) return { category: "rework", basis: "riot-wording" };
  const dirs = groups.flatMap((g) => (g.changes ?? []).map((c) => lineDirection(c, g.title ?? "")));
  const read = dirs.filter((d) => d === 1 || d === -1);
  const anyUp = read.includes(1), anyDown = read.includes(-1), allUp = anyUp && !anyDown, allDown = anyDown && !anyUp;
  const b = BUFF.test(s), n = NERF.test(s);
  if (b && n) return { category: "adjustment", basis: "riot-wording" };
  if (b) return { category: anyDown ? "adjustment" : "buff", basis: "riot-wording" };
  if (n) return { category: anyUp ? "adjustment" : "nerf", basis: "riot-wording" };
  if (NEUTRAL.test(s) || !dirs.length || dirs.some((d) => d === null)) return { category: "adjustment", basis: "riot-wording" };
  if (allUp) return { category: "buff", basis: "stat-lines" };
  if (allDown) return { category: "nerf", basis: "stat-lines" };
  return { category: "adjustment", basis: "riot-wording" };
}
export const championVerdict = (context, summary = "", groups = []) => championRead(context, summary, groups).category;

// ---------- items, runes, systems ----------

const STAT = /^(?:t\d\s+)?(?:bonus\s+)?(?:attack damage|ability power|attack speed|health|mana|armor|magic resist(?:ance)?|ability haste|move(?:ment)? speed|critical strike(?: chance)?|lethality|armor penetration|magic penetration|omnivamp|life ?steal|health regen(?:eration)?|base health regen(?:eration)?|mana regen(?:eration)?|tenacity|heal and shield power|stats?)$/i;
const COST = /cost|gold|recipe|build path|combine|sell/i;
export function itemCategories(subject) {
  const cats = new Set();
  for (const g of subject.groups) for (const c of g.changes) {
    if (c.tag === "new" && !c.label) cats.add("new");
    else if (c.tag === "removed" && !c.after) cats.add("removed");
    else if (c.label && COST.test(c.label)) cats.add("cost");
    else if (c.label && STAT.test(c.label.replace(/\s*\(.*\)$/, ""))) cats.add("stats");
    else cats.add("effect");
  }
  if (/\(new\)|^new item/i.test(subject.summary ?? "")) cats.add("new");
  if (/\(removed\)|^removed/i.test(subject.summary ?? "")) cats.add("removed");
  return ["new", "removed", "stats", "cost", "effect"].filter((c) => cats.has(c));
}

// The keystones on Summoner's Rift: game structure, not values.
const KEYSTONES = new Set(["press the attack", "lethal tempo", "fleet footwork", "conqueror", "electrocute", "dark harvest", "hail of blades",
  "summon aery", "arcane comet", "phase rush", "grasp of the undying", "aftershock", "guardian", "glacial augment", "unsealed spellbook", "first strike", "predator"]);
export function runeCategory(name) {
  if (KEYSTONES.has(name.toLowerCase())) return "keystone";
  return /shard/i.test(name) ? "shard" : "minor";
}

const SYSTEM_RULES = [
  ["jungle", /jungle|camp|smite|\bpets?\b|scuttle|gromp|krug|raptor|wolves|blue buff|red buff/i],
  ["objectives", /dragon|drake|baron|nashor|herald|grub|atakhan|elder|\bvoid\b|objective/i],
  ["minions", /minion|wave|cannon|super minion/i],
  ["turrets", /turret|tower|plating|\bplates?\b|inhibitor|nexus|structure/i],
  ["summoners", /flash|teleport|ignite|exhaust|barrier|cleanse|ghost|\bheal\b|summoner/i],
  ["role-quests", /role quest|\bquests?\b/i],
  ["map-economy", /gold|bount|experience|\bxp\b|\bmap\b|brush|ward|vision|economy|income|starting item|support item|world atlas/i],
];
export function systemCategory(subject) {
  for (const [cat, re] of SYSTEM_RULES) if (re.test(subject.name)) return cat;
  const all = subject.groups.flatMap((g) => g.changes.map((c) => c.text)).join(" ");
  for (const [cat, re] of SYSTEM_RULES) if (re.test(all)) return cat;
  return "other";
}

// Bug fixes: kept only when they change Summoner's Rift gameplay. Client, cosmetic, audio, store and mode fixes stay out.
const COSMETIC = /classic|\bskins?\b|chroma|practice tool|\bstore\b|collection|client|sort(ing)? (option|effect)|replay|spectator|debug|tab buttons?|rune page|portrait|homepage|icons? fail|sound|audio|volume|camera|tooltip|description|\bVFX\b(?![^.]*hitbox)|aram|arena|mayhem|swarm|\btft\b/i;
const GAMEPLAY = /\bitems?\b|rune|dragon|baron|herald|grub|atakhan|minion|turret|ward|smite|jungle|damage|cooldown|shield|heal|stack|hitbox|omnivamp|teleport|recall|flash|role quest|boots|homeguard|attack|ability|\b[QWER]\b|\(\s*[QWER]\s*\)|passive/i;
export function gameplayFix(line, champions) {
  if (COSMETIC.test(line.text)) return false;
  return championsIn(line.text, champions).length > 0 || GAMEPLAY.test(line.text);
}

const DATE = /(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(?:, \d{4})?)/;
function isoDay(s, year) {
  const m = s?.match(DATE)?.[1];
  if (!m) return null;
  const d = /\//.test(m) ? new Date(`${year}/${m.split("/").slice(0, 2).join("/")}`) : new Date(/\d{4}/.test(m) ? m : `${m}, ${year}`);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ---------- the patch ----------

/**
 * One patch record from an article ({ title, url, published, rev, body }). `now` stamps new entries; `previous` (the
 * stored record) keeps its timestamps and reviewed categories for entries whose content is unchanged.
 * Returns { patch, warnings }.
 */
export function buildPatch(patchLabel, article, champions, { now, previous } = {}) {
  const resolve = championResolver(champions);
  const year = Number(article.published?.slice(0, 4)) || 2000 + Number(patchLabel.split(".")[0]);
  const warnings = [], excluded = [], midPatch = [], entries = [];
  let bugfixLeftOut = 0;
  const add = (e) => {
    let id = e.id, n = 2;
    while (entries.some((x) => x.id === id)) id = `${e.id}-${n++}`;
    entries.push({ ...e, id });
  };

  const fromSubject = (kind, s, mid) => {
    const base = {
      kind, subject: s.name, ...(s.anchor ? { anchor: s.anchor } : {}), ...(s.icon ? { icon: s.icon } : {}),
      ...(s.context.length ? { context: s.context.join("\n\n") } : {}),
      groups: s.groups.map((g) => ({ ...(g.title ? { title: g.title } : {}), ...(g.icon ? { icon: g.icon } : {}), changes: g.changes })),
      ...(mid ? { midPatch: mid } : {}),
    };
    if (kind === "champion") {
      const ref = resolve(s.name);
      if (!ref) warnings.push(`${patchLabel}: champion "${s.name}" is not in data/champions.json; kept without a link.`);
      return { id: `champion-${ref ?? slug(s.name)}`, ...base, ...(ref ? { ref } : {}), ...(({ category, basis }) => ({ category, categoryBasis: basis }))(championRead(base.context ?? "", s.summary, base.groups)) };
    }
    if (kind === "item") {
      // Items are keyed by name (Riot's own label); the Data Dragon id is kept when the page's icon carries it.
      const itemId = s.icon?.match(/\/img\/item\/(\d+)\.png/)?.[1];
      return { id: `item-${slug(s.name)}`, ...base, ref: slug(s.name), ...(itemId ? { itemId } : {}), categories: itemCategories(s) };
    }
    if (kind === "rune") return { id: `rune-${slug(s.name)}`, ...base, ref: slug(s.name), category: runeCategory(s.name) };
    const affects = s.groups.flatMap((g) => g.changes).filter((c) => /affected champions?/i.test(c.label ?? ""))
      .flatMap((c) => (c.value ?? "").split(/,\s*/)).map((n) => resolve(n.trim())).filter(Boolean);
    return { id: `system-${slug(s.name)}`, ...base, category: systemCategory(s), ...(affects.length ? { affects } : {}) };
  };

  for (const sec of sections(article.body)) {
    const kind = classifySection(sec.title);
    if (kind === "skip") { if (sec.title) excluded.push(sec.title); continue; }
    if (kind === "unknown") { excluded.push(sec.title); warnings.push(`${patchLabel}: section "${sec.title}" is not a known Summoner's Rift section; left out.`); continue; }
    if (kind === "bugfix") {
      const lines = allLines(sec.html);
      const kept = lines.filter((l) => gameplayFix(l, champions));
      bugfixLeftOut += lines.length - kept.length;
      if (kept.length) add({ id: "system-bug-fixes", kind: "system", subject: "Bug fixes", category: "bugfix",
        groups: [{ changes: kept }], affects: [...new Set(kept.flatMap((l) => championsIn(l.text, champions)))] });
      continue;
    }
    if (kind === "midpatch") {
      const mid = { title: sec.title, date: isoDay(sec.title, year) ?? isoDay(text(sec.html).slice(0, 300), year) };
      midPatch.push(mid);
      for (const s of blocks(sec.html)) {
        const k = resolve(s.name) ? "champion" : /\/img\/item\//.test(s.icon ?? "") ? "item" : KEYSTONES.has(s.name.toLowerCase()) ? "rune" : "system";
        add(fromSubject(k, s, mid));
      }
      continue;
    }
    for (const s of blocks(sec.html, { champions: kind === "champion" })) add(fromSubject(kind, s));
  }

  // Timestamps and reviewed categories survive while an entry's content is unchanged.
  const prev = new Map((previous?.entries ?? []).map((e) => [e.id, e]));
  const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === "object"
    ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, canon(v[k])])) : v;
  const content = (e) => JSON.stringify(canon([e.subject, e.groups, e.context ?? null, e.midPatch ?? null]));
  for (const e of entries) {
    const p = prev.get(e.id);
    const same = p && content(p) === content(e);
    e.updatedAt = same ? p.updatedAt : now;
    if (same && p.categoryBasis === "reviewed") { e.category = p.category; e.categoryBasis = "reviewed"; }
    if (p && !same) e.corrected = true; // Riot edited this entry after it was first stored
    else if (same && p.corrected) e.corrected = true;
  }

  return {
    warnings,
    patch: {
      patch: patchLabel, short: shortOf(patchLabel), title: article.title, url: article.url,
      published: article.published ? article.published.slice(0, 10) : null, rev: article.rev,
      midPatch, excluded, ...(bugfixLeftOut ? { bugfixesLeftOut: bugfixLeftOut } : {}), entries,
    },
  };
}
