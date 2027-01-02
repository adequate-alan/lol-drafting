// Data model for /data/*.json. Three layers are kept in separate fields:
//   Clash Recommendation  -> clashDefault, alternatives, surrounding, blindGrade, pool tiers
//   Observed Pro Evidence -> observedProPairings, pro drafts, meta stats (Gol.gg sources)
//   General Draft Logic   -> champion attributes, logic.* notes, rules with layer "logic"
// A pro pairing never moves into clashDefault/alternatives automatically.
import { z } from "zod";

export const ROLES = ["TOP", "JUNGLE", "MID", "BOT", "SUPPORT"] as const;
export const Role = z.enum(ROLES);
export type Role = z.infer<typeof Role>;

const id = z.string().regex(/^[a-z0-9-]+$/);
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const ChampionId = id;
const SourceId = id;
export type ChampionId = string;

const Confidence = z.enum(["high", "medium-high", "medium", "low"]);
// current-meta: a later, still-running event (Demacia Cup 2026, patch 16.18). Kept apart from the LCK playoff sample.
const Era = z.enum(["current-playoffs", "current-meta", "earlier-2026"]);
const Status = z.enum(["current", "confirmed", "updated", "added", "downgraded", "keep"]);

// ---------- sources.json ----------
export const Source = z.object({
  id: SourceId,
  url: z.string().url(),
  type: z.enum(["golgg-game", "golgg-tournament", "golgg-champion", "golgg-team", "other"]),
  tournament: z.string().optional(),
  team: z.string().optional(),
  opponent: z.string().optional(),
  seriesGame: z.string().optional(),
  patch: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // game date, when known
  // A game's sides and winner as its Gol.gg page shows them, team names as the stored drafts write them. Each stored
  // draft citing the game inherits its side from here (lib/draft-side.ts). Set only from a read of the page.
  sides: z.object({ blue: z.string(), red: z.string(), winner: z.enum(["blue", "red"]) }).optional(),
  lastChecked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  refreshStatus: z.enum(["verified", "not-refreshed"]), // "verified" only when Claude itself re-read the page
  origin: z.enum(["workbook", "golgg-refresh", "externally-provided"]),
  // A link and claim supplied during review that nobody in this project has confirmed on the page yet.
  // It stays not-refreshed until Claude reads the page.
  pendingClaim: z.object({
    claim: z.string(),
    providedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    providedBy: z.string().optional(),
  }).optional(),
});
export type Source = z.infer<typeof Source>;

// ---------- champions.json (General Draft Logic) ----------
const Scale = z.number().int().min(0).max(3);
export const ATTRS = [
  "engage", "frontline", "peel", "sustainedDps", "burst", "poke",
  "scaling", "lanePressure", "sidePressure", "objectiveControl",
] as const;
export type Attr = (typeof ATTRS)[number];
export const Champion = z.object({
  id: ChampionId,
  name: z.string(),
  aliases: z.array(z.string()),
  roles: z.array(Role).min(1),
  damage: z.enum(["AD", "AP", "mixed"]),
  attrs: z.object(Object.fromEntries(ATTRS.map((a) => [a, Scale])) as Record<Attr, typeof Scale>),
  flags: z.array(z.enum(["needs-setup", "needs-peel", "disengage"])),
  reviewed: z.boolean(),
  // Added from the Data Dragon roster (scripts/sync-champions.mjs) with every attribute at 0: lockable and searchable,
  // never recommended, until someone sets its attributes and removes the flag.
  rosterOnly: z.literal(true).optional(),
  note: z.string().optional(),
});
export type Champion = z.infer<typeof Champion>;

// ---------- Observed Pro Evidence ----------
export const ObservedPairing = z.object({
  champion: ChampionId,
  context: z.string(),
  era: Era,
  event: z.string().optional(), // id in meta.json events: gives the patch and dates shown beside the evidence
  proDraftIds: z.array(z.string()),
  backedByGame: z.boolean(), // true only when a recorded pro draft shows the pairing
  sources: z.array(SourceId),
});
export type ObservedPairing = z.infer<typeof ObservedPairing>;

const Duo = z.object({ bot: ChampionId, support: ChampionId });
export type Duo = z.infer<typeof Duo>;

// A bot/support duo seen in pro play, attached to a mid/jungle/top record as Observed Pro Evidence only.
// withAnchor: a cited draft also had the record's champion; otherwise the duo was seen elsewhere.
export const ObservedBotShape = z.object({
  bot: ChampionId,
  support: ChampionId,
  withAnchor: z.boolean(),
  proDraftIds: z.array(z.string()),
  sources: z.array(SourceId).min(1),
});
export type ObservedBotShape = z.infer<typeof ObservedBotShape>;

// ---------- bot-pairings.json ----------
export const BotPairing = z.object({
  champion: ChampionId,
  role: z.literal("BOT"),
  clashDefault: z.array(ChampionId).min(1),
  alternatives: z.array(ChampionId),
  alternativeNotes: z.record(z.string()).default({}),
  proAlternatives: z.array(ChampionId).optional(), // derived at load (lib/pro-alternatives.ts), never stored
  observedProPairings: z.array(ObservedPairing),
  surrounding: z.object({ jungle: z.array(ChampionId), mid: z.array(ChampionId) }),
  logic: z.object({ warning: z.string().optional() }),
  confidence: Confidence,
  identities: z.array(z.string()),
  playoffRead: z.string().optional(),
  notes: z.string().optional(),
  status: Status,
  sources: z.array(SourceId),
});
export type BotPairing = z.infer<typeof BotPairing>;

// ---------- mid-jungle.json ----------
export const MidJunglePairing = z.object({
  anchor: ChampionId,
  role: z.enum(["MID", "JUNGLE"]),
  clashDefault: z.array(ChampionId).min(1),
  alternatives: z.array(ChampionId),
  alternativeNotes: z.record(z.string()).default({}),
  proAlternatives: z.array(ChampionId).optional(), // derived at load (lib/pro-alternatives.ts), never stored
  botShapes: z.array(Duo), // Clash: only duos whose bot has a Clash record that lists the support
  observedBotShapes: z.array(ObservedBotShape),
  observedProPairings: z.array(ObservedPairing),
  history: z.array(z.object({ partner: ChampionId, era: Era, note: z.string() })),
  logic: z.object({ warning: z.string().optional() }),
  confidence: Confidence,
  identities: z.array(z.string()),
  playoffRead: z.string().optional(),
  status: Status,
  sources: z.array(SourceId),
});
export type MidJunglePairing = z.infer<typeof MidJunglePairing>;

// ---------- top.json ----------
const BlindGrade = z.enum(["A", "A-", "B+", "B", "B-", "C+", "C"]);
export const TopPick = z.object({
  champion: ChampionId,
  blindGrade: BlindGrade,
  surrounding: z.object({ jungle: z.array(ChampionId), mid: z.array(ChampionId), botShapes: z.array(Duo) }),
  observedBotShapes: z.array(ObservedBotShape),
  observedProPairings: z.array(ObservedPairing),
  logic: z.object({ gives: z.string(), avoid: z.string() }),
  identities: z.array(z.string()),
  playoffRead: z.string().optional(),
  status: Status,
  sources: z.array(SourceId),
});
export type TopPick = z.infer<typeof TopPick>;

// ---------- proposed-synergy.json (Synergy · Proposed) ----------
// Claude's kit-based partner recommendations for every champion and role (alan, 2026-10-10: "Complete Champion Synergy
// Expansion"). Kept apart from alan's Confirmed records above: never a saved default, never part of the bot → support
// eligibility rule, a smaller draft-fit bonus than any saved link, and always labelled "Proposed · kit-based". A pairing
// already in a confirmed record is dropped at load (lib/proposed.ts), so a pair is never both. Confidence is about the
// kit-based synergy itself; pro evidence is shown beside it from recorded games and never raises it.
export const ProposedConfidence = z.enum(["strong", "moderate", "provisional"]);
export type ProposedConfidence = z.infer<typeof ProposedConfidence>;
const ProposedPartner = z.object({ id: ChampionId, confidence: ProposedConfidence, reason: z.string().min(30).max(200) });
export type ProposedPartner = z.infer<typeof ProposedPartner>;
export const ProposedRecord = z.object({
  champion: ChampionId,
  role: Role,
  identity: z.string().min(20),
  partners: z.array(z.object({
    role: Role,
    preferred: z.array(ProposedPartner).min(1),
    alternatives: z.array(ProposedPartner),
  })).min(1),
});
export type ProposedRecord = z.infer<typeof ProposedRecord>;
export const ProposedSynergy = z.object({
  updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  basis: z.string(), // how the records were made (internal; not shown on the site)
  records: z.array(ProposedRecord),
});
export type ProposedSynergy = z.infer<typeof ProposedSynergy>;

// ---------- pro-drafts.json (Observed only) ----------
export const ProDraft = z.object({
  id: id,
  tournament: z.string(),
  seriesGame: z.string(),
  stage: z.string(),
  team: z.string(),
  opponent: z.string(),
  patch: z.string().optional(),
  picks: z.object({ TOP: ChampionId, JUNGLE: ChampionId, MID: ChampionId, BOT: ChampionId, SUPPORT: ChampionId }),
  read: z.string(), // a hand-written read of the comp; empty on drafts imported from Gol.gg
  note: z.string().optional(),
  sources: z.array(SourceId).min(1),
  // Set on drafts built from data/pro-games.json (lib/pro-games.ts): what the game page shows.
  side: z.enum(["blue", "red"]).optional(),
  won: z.boolean().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  bans: z.array(ChampionId).optional(),
});
export type ProDraft = z.infer<typeof ProDraft>;

// ---------- pro-games.json (Observed only; written by scripts/refresh-pro-data.mjs) ----------
// One record per game, both sides together, read from its Gol.gg game page (teams, sides, result, bans, picks, patch,
// date) and full-stats page (roles). The one dataset that Pro Drafts, Meta, Pool, Synergies, the Draft Room and counter
// corroboration read imported games from (lib/pro-games.ts turns it into drafts, sources and results at load).
const Picks = z.object({ TOP: ChampionId, JUNGLE: ChampionId, MID: ChampionId, BOT: ChampionId, SUPPORT: ChampionId });
// pickOrder: the side's five picks in the order the Gol.gg game page lists them, which is that team's draft order.
// Absent on games stored before 2026-10-12 until the daily refresh re-reads their page. Never derived from the lineup.
const GameSide = z.object({ team: z.string().min(1), picks: Picks, bans: z.array(ChampionId).max(5), pickOrder: z.array(ChampionId).length(5).optional() })
  .refine((s) => !s.pickOrder || [...s.pickOrder].sort().join() === Object.values(s.picks).sort().join(), "pickOrder must be the same five champions as picks");
export const ProGame = z.object({
  id: z.number().int().positive(), // Gol.gg game id: the stable key, so a game is never stored twice
  event: id, // meta.json events id
  tournament: z.string(),
  seriesId: z.number().int().positive(), // Gol.gg id of the series' first game
  series: z.string(),
  game: z.number().int().positive(),
  stage: z.string().optional(),
  date: Day,
  patch: z.string().regex(/^\d+\.\d+$/),
  blue: GameSide,
  red: GameSide,
  winner: z.enum(["blue", "red"]),
  // The side that picked first, read from the "First Pick" mark on the Gol.gg game page. Since 2026 it is not always blue,
  // so draft order is rebuilt from it, never from the side. Absent until the page has been re-read; such a game's
  // interleaved order is unknown.
  firstPick: z.enum(["blue", "red"]).optional(),
  url: z.string().url(),
  rolesUrl: z.string().url(),
  checkedOn: Day,
});
export type ProGame = z.infer<typeof ProGame>;
export const ProGames = z.object({
  // The only tournaments the daily refresh may request, by exact Gol.gg name (alan, 2026-10-11). `discover` (alan,
  // 2026-10-23): a pattern for the later stages of the same tournament (Worlds 2026 knockouts) that Gol.gg may list
  // under a name of their own; a listed name it matches is tracked as its own event (`auto`). `untilFinal`: finished
  // only once a final is played, never because the listed series are a week old (a gap between Swiss and knockouts).
  tracked: z.array(z.object({ event: id, label: z.string(), names: z.array(z.string()).min(1), discover: z.string().optional(),
    untilFinal: z.boolean().optional(), auto: z.boolean().optional() })),
  tournaments: z.array(z.object({
    event: id, golgg: z.string(), status: z.enum(["ongoing", "complete"]),
    series: z.number().int(), seriesPlayed: z.number().int(), games: z.number().int(), recorded: z.number().int(),
    matchlist: z.string().url(),
    lastUpdate: z.string().datetime().nullable(), // last time verified data changed
    lastCheck: z.string().datetime().nullable(), // check that produced the stored data (later checks may have found nothing)
  })),
  games: z.array(ProGame),
});
export type ProGames = z.infer<typeof ProGames>;

// ---------- pro-builds.json + build-assets.json (Observed only; written by scripts/refresh-pro-data.mjs) ----------
// One player's setup in one recorded game (data/pro-games.json id), read from Gol.gg's build answer for that game and
// player: summoner spells, the final inventory, the rune page, the order of ability points and the purchase log in
// game seconds. A field Gol.gg did not give is absent and named in `missing`; nothing is filled in.
const ItemId = z.number().int().nonnegative();
export const ProBuild = z.object({
  game: z.number().int().positive(),
  side: z.enum(["blue", "red"]),
  role: z.enum(ROLES),
  champion: ChampionId,
  player: z.string().min(1),
  playerId: z.number().int().positive(),
  spells: z.tuple([z.number().int().positive(), z.number().int().positive()]).optional(),
  spellCasts: z.tuple([z.number().int(), z.number().int()]).optional(),
  final: z.array(ItemId).length(6).optional(), // inventory slots at the end of the game, 0 = empty slot
  trinket: z.number().int().positive().optional(),
  // A full page has the three minor primary runes, the secondary tree and its two runes. When the source gives only the
  // keystone, the rest stays absent ("full rune page" in `missing`) and the site says the full page is unavailable.
  runes: z.object({
    primary: z.number().int(), keystone: z.number().int(), primaryRunes: z.array(z.number().int()).length(3).optional(),
    secondary: z.number().int().optional(), secondaryRunes: z.array(z.number().int()).length(2).optional(),
    shards: z.array(z.number().int()).length(3).optional(),
  }).optional(),
  // The ability given each point, in order: one per champion level for most champions; some (Viktor, Aphelios) record
  // more points than levels, so this is the order of points, not a level number.
  skills: z.string().regex(/^[QWER]{1,30}$/).optional(),
  skillCasts: z.tuple([z.number().int(), z.number().int(), z.number().int(), z.number().int()]).optional(),
  purchases: z.array(z.tuple([z.number().int().nonnegative(), z.number().int().positive(), z.enum(["buy", "sell"])])).optional(),
  missing: z.array(z.string()).optional(),
  checkedOn: Day,
});
export type ProBuild = z.infer<typeof ProBuild>;
export const ProBuilds = z.object({
  builds: z.array(ProBuild),
  unavailable: z.array(z.object({ game: z.number().int().positive(), checkedOn: Day, reason: z.string() })),
  // Game records for builds from an archive tournament the daily refresh does not track (the LCK 2026 Season Playoffs,
  // backfilled once by scripts/backfill-lck-builds.mjs, alan 2026-10-12). Read by Pro Builds only: they are not in
  // pro-games.json, so they never feed Pro Drafts, Pro Priority, tournament totals or saved pairings.
  games: z.array(ProGame).optional(),
});
export type ProBuilds = z.infer<typeof ProBuilds>;
// Professional player portraits (alan, 2026-10-12), keyed by Gol.gg player id. Only photographs whose license allows
// reuse (Wikimedia Commons free licenses), each with its source page, author and license for attribution, checked by a
// person against the player before it is listed. The image itself is a local crop in assets/players/<playerId>.webp.
// A player without an entry shows initials, never a champion icon or another player's photo.
// Two providers: a Wikimedia Commons file under a free license (author, license and photo context recorded for the
// credit), or a dpm.lol profile photo (alan's decision, 2026-10-12: used at his request; dpm.lol states no reuse
// license, so the credit names dpm.lol and the page it came from and claims nothing more).
const PortraitBase = {
  playerId: z.number().int().positive(),
  name: z.string().min(1),
  team: z.string().min(1), // team when the portrait was checked (context only)
  file: z.string().regex(/^assets\/players\/\d+\.webp$/),
  source: z.string().url(), // the page the photo was taken from (Commons file page, dpm.lol profile)
  original: z.string().url(), // the image file itself
  originalWidth: z.number().int().positive(), // its width in pixels (the crop is in these pixels)
  crop: z.object({ left: z.number().int().nonnegative(), top: z.number().int().nonnegative(), size: z.number().int().positive() }), // square, original pixels
  checkedOn: Day,
};
export const PlayerPortrait = z.discriminatedUnion("provider", [
  z.object({
    ...PortraitBase,
    provider: z.literal("commons"),
    license: z.string().min(1), // e.g. "CC BY-SA 4.0"
    licenseUrl: z.string().url().optional(),
    author: z.string().min(1),
    photo: z.string().optional(), // what the photo shows, from its description (event, year)
  }),
  z.object({ ...PortraitBase, provider: z.literal("dpm.lol") }),
]);
export type PlayerPortrait = z.infer<typeof PlayerPortrait>;
export const PlayerPortraits = z.object({ portraits: z.array(PlayerPortrait) });
export type PlayerPortraits = z.infer<typeof PlayerPortraits>;
// Names, icons and short stats from the game patch's Data Dragon files, for exactly the ids the builds use.
const Named = { name: z.string().min(1), icon: z.string().min(1) };
export const PatchAssets = z.object({
  ddragon: z.string().regex(/^\d+\.\d+\.\d+$/),
  items: z.record(z.object({
    name: z.string().min(1), gold: z.number(), stats: z.array(z.string()).optional(), text: z.string().optional(),
    from: z.array(z.number().int()).optional(), kind: z.enum(["completed", "boots", "component", "starter-or-component", "consumable", "trinket"]),
  })),
  runes: z.record(z.object({ ...Named, short: z.string(), shard: z.boolean().optional() })),
  trees: z.record(z.object({ ...Named, rows: z.array(z.array(z.number().int())) })),
  spells: z.record(z.object({ ...Named, cooldown: z.string().optional() })),
  abilities: z.record(z.object(Object.fromEntries(["Q", "W", "E", "R"].map((k) => [k, z.object({ ...Named, maxrank: z.number().int().positive() })])) as
    Record<"Q" | "W" | "E" | "R", z.ZodObject<{ name: z.ZodString; icon: z.ZodString; maxrank: z.ZodNumber }>>)),
  unnamed: z.array(z.string()).optional(), // ids this patch's files do not name: shown by id, not asked for again
});
export type PatchAssets = z.infer<typeof PatchAssets>;
export const BuildAssets = z.object({ patches: z.record(PatchAssets) });
export type BuildAssets = z.infer<typeof BuildAssets>;

// ---------- comp-shells.json ----------
export const CompShell = z.object({
  id: id,
  name: z.string(),
  kind: z.enum(["observed", "generalized"]),
  observedBy: z.string().optional(),
  proDraftId: z.string().optional(),
  slots: z.object(Object.fromEntries(ROLES.map((r) => [r, z.object({
    champion: ChampionId,
    job: z.string(),
    swaps: z.array(ChampionId),
  })])) as Record<Role, z.ZodObject<{ champion: typeof ChampionId; job: z.ZodString; swaps: z.ZodArray<typeof ChampionId> }>>),
  identities: z.array(z.string()),
  winCondition: z.string(),
  why: z.string(),
  difficulty: z.enum(["easy", "easy-medium", "medium", "hard"]),
  sources: z.array(SourceId),
});
export type CompShell = z.infer<typeof CompShell>;

// ---------- discovered-comps.json (written only by the weekly discovery, scripts/discover-comps.ts) ----------
// Observed Pro Comps the weekly review added (lib/comp-discovery.ts), and observed variations filed under library comps.
// Lineups are Observed Pro Evidence (each game is a data/pro-games.json record, referenced by Gol.gg id and side);
// identity, jobs, win condition, strengths, weak points and difficulty are the comp check's read (General Draft Logic).
const Identity = z.enum(["front-to-back", "dive", "pick", "poke", "protect", "skirmish", "wombo", "split", "tempo", "scaling"]);
const LineupRef = z.object({ game: z.number().int().positive(), side: z.enum(["blue", "red"]) });
export const DiscoveredComp = z.object({
  id: id,
  name: z.string().min(1),
  addedOn: Day,
  primary: Identity,
  secondary: Identity.nullable(),
  tags: z.array(z.string()),
  slots: z.object(Object.fromEntries(ROLES.map((r) => [r, z.object({ champion: ChampionId, job: z.string().min(1).max(16) })])) as Record<Role, z.ZodObject<{ champion: typeof ChampionId; job: z.ZodString }>>),
  winCondition: z.string().min(1),
  why: z.string().min(1),
  timing: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.object({ label: z.string(), severity: z.enum(["major", "moderate", "minor"]) })),
  difficulty: z.enum(["easy", "medium", "hard"]),
  games: z.array(LineupRef).min(1),
});
export type DiscoveredComp = z.infer<typeof DiscoveredComp>;
export const DiscoveredComps = z.object({
  lastAddition: Day.nullable(),
  comps: z.array(DiscoveredComp),
  variations: z.array(z.object({ of: id, picks: Picks, addedOn: Day, games: z.array(LineupRef).min(1) })),
});
export type DiscoveredComps = z.infer<typeof DiscoveredComps>;

// ---------- comp-review.json (alan's reviewed Comp Library decisions; changed only when he approves) ----------
// Pro swaps: champion substitutions pro teams played inside a library comp, approved by alan with the games behind them.
// Observed Pro Evidence, kept apart from a slot's `swaps` (General Draft Logic). Supporting lineups: recorded lineups
// alan accepted as evidence for a comp outside the tracked tournaments (the discovery files the tracked ones itself).
// Historical: slots whose champion pros have stopped picking in that role; the page shows the last patch it was picked.
// Variants: see below.
export const CompReview = z.object({
  proSwaps: z.array(z.object({ comp: id, role: Role, champion: ChampionId, approvedOn: Day, games: z.array(LineupRef).min(2) })),
  supporting: z.array(z.object({ comp: id, approvedOn: Day, games: z.array(LineupRef).min(1) })),
  historical: z.array(z.object({ comp: id, roles: z.array(Role).min(1), approvedOn: Day })),
  // Named variants: a comp shown inside its parent's card (same win condition, different execution), keeping its own
  // lineup, swaps, sources and evidence. Never deleted, never merged into the parent's lineup.
  variants: z.array(z.object({ comp: id, parent: id, name: z.string(), approvedOn: Day })).default([]),
  // Champions whose lineups discovery reads and may attach to existing comps (variations and replays, as Observed Pro
  // Evidence) but never turns into a new comp: new comps from them wait for alan's review (alan, 2026-10-16 after
  // Locke's and Zaahen's kits; attaching allowed 2026-10-17). Swaps only ever come from `proSwaps`.
  heldChampions: z.array(z.object({ champion: ChampionId, since: Day, reason: z.string() })).default([]),
  // New comps alan approved from the weekly report's "Ready for approval" list (2026-10-17: discovery proposes, he
  // adds). Comps added before that rule stay; a held candidate's game never forms one.
  // `name` is alan's name for the comp when he renames it on approval (2026-10-26: "Front-to-back + Zone Control · Viktor").
  // winCondition: alan's own win condition for the card (2026-10-26, Viktor); the comp check's read stays in Details.
  // `limited` (2026-10-27, Dive · Xayah): approved from the drafts alan reviewed, so only those (its lineup, its named
  // variations, exact replays) file under it; any other lineup it would take is listed beside it in the report.
  approvedComps: z.array(z.object({ comp: id, approvedOn: Day, name: z.string().optional(), limited: z.boolean().optional(), winCondition: z.string().optional() })).default([]),
  // Comps an automated run added before that rule that alan sent back to "Ready for approval" (2026-10-21): no card
  // until approved; their games and variations stay recorded and listed in the report.
  pendingComps: z.array(z.object({ comp: id, decidedOn: Day, note: z.string() })).default([]),
  // Named variations (alan, 2026-10-17): one observed lineup filed under a comp with a name and a short note on how it
  // differs (General Draft Logic); `supporting` adds games whose lineup plays the same way. The comp check's read of
  // the lineup is derived at load. Never the comp's lineup, never a saved pairing.
  namedVariations: z.array(z.object({
    comp: id, name: z.string(), game: LineupRef, supporting: z.array(LineupRef).default([]), note: z.string(), approvedOn: Day,
  })).default([]),
  // Held candidates (alan, 2026-10-17): lineups alan reviewed and kept as recorded evidence only. Discovery files them
  // under no comp and opens no comp from them; a later lineup closest to one is listed beside it in the report, so the
  // candidate is reconsidered when new independent series appear. Never deleted.
  held: z.array(z.object({ name: z.string(), games: z.array(LineupRef).min(1), decidedOn: Day, note: z.string() })).default([]),
  // Families (alan, 2026-10-17): a light grouping of distinct comps with one strategic thread. Each comp keeps its own
  // card, lineup, variants and evidence; the card only names its family and links the others.
  families: z.array(z.object({ id, name: z.string(), comps: z.array(id).min(2), note: z.string(), approvedOn: Day })).default([]),
  // Archetypes (alan, 2026-10-25, Protect · Yunara pilot): a parent defined by its win condition, holding named
  // variations that execute it. `core` is the comp whose card becomes the parent; `jobs` are what the plan typically
  // needs (each row shows whether it keeps, replaces, shares or gives one up, from the comp check); `members` are the
  // core's named variations (by game) and whole comps (by id, which keep their id and Draft Room links but no card of
  // their own); `via` names how each enables the carry. `review` lists filed lineups whose plan is ambiguous: shown in
  // the card, flagged, never counted as a variation. Never created by discovery; nothing is merged or deleted.
  archetypes: z.array(z.object({
    id, name: z.string(), core: id, carry: ChampionId, approvedOn: Day, winCondition: z.string(), plan: z.string(),
    coreVia: z.array(z.string()).min(1), coreNote: z.string(),
    members: z.array(z.object({ game: LineupRef.optional(), comp: id.optional(), name: z.string().optional(), note: z.string().optional(),
      via: z.array(z.string()).min(1) }).refine((m) => !!m.game !== !!m.comp, "a member is a game or a comp")),
    review: z.array(z.object({ game: LineupRef, why: z.string() })).default([]),
  })).default([]),
});
export type CompReview = z.infer<typeof CompReview>;

// ---------- pool.json ----------
export const PoolEntry = z.object({
  role: Role,
  core: z.array(ChampionId),
  depth: z.array(ChampionId),
  flex: z.array(ChampionId),
  coreReasons: z.record(z.string()),
  changed: z.string(),
  sources: z.array(SourceId),
});
export type PoolEntry = z.infer<typeof PoolEntry>;

// ---------- meta.json ----------
export const MetaStat = z.object({
  champion: ChampionId,
  // Tournament aggregate (a Gol.gg tournament table), never counted from the drafts stored in this repo. picks, bans,
  // wins and winRate are champion-wide for the event: Gol.gg does not say which role a pick or ban was in. `role` is a
  // role a source names for the champion (the workbook's listing); without it, the champion's roles come from verified
  // rolePicks or from recorded games (lib/pool-stats eventStats). Presence is derived: (picks + bans) / event games.
  role: Role.optional(),
  flexRole: Role.optional(),
  picks: z.number().int(),
  bans: z.number().int().nullable(), // champion-level: a ban has no role
  wins: z.number().int().optional(),
  winRate: z.number().min(0).max(1).nullable(), // null when the champion was only banned
  lowSample: z.boolean(),
  rolePicks: z.record(Role, z.number().int()).optional(), // verified picks per role, only when a source states them
  priorityRead: z.string().optional(),
  note: z.string().optional(),
  sources: z.array(SourceId),
});
export type MetaStat = z.infer<typeof MetaStat>;
// A tournament evidence set. The LCK playoffs are the main sample (meta.tournament + meta.stats); a current-meta event
// such as the Demacia Cup is a separate, newer sample with its own stats and notes. Neither ever edits saved pairings.
export const MetaEvent = z.object({
  id: id,
  name: z.string(),
  short: z.string(),
  kind: z.enum(["playoffs", "current-meta"]),
  patch: z.string(),
  draftMode: z.string(),
  status: z.enum(["complete", "ongoing"]),
  startDate: Day.optional(),
  endDate: Day.optional(),
  scope: z.string(),
  games: z.number().int().optional(), // total games played in the event, when known (needed for pick rates)
  statsComplete: z.boolean().default(false), // true only when stats list every champion picked or banned
  // Facts about the event itself (dates, who plays) supplied during review from a non-Gol.gg page.
  provided: z.object({ url: z.string().url(), claim: z.string(), providedOn: Day, providedBy: z.string() }).optional(),
  stats: z.array(MetaStat).default([]),
  notes: z.array(z.object({ topic: z.string(), note: z.string(), sources: z.array(SourceId) })).default([]),
  sources: z.array(SourceId),
});
export type MetaEvent = z.infer<typeof MetaEvent>;
export const Meta = z.object({
  tournament: z.object({
    name: z.string(), games: z.number().int(), draftMode: z.string(), patch: z.string(),
    final: z.string(), recordedGames: z.number().int(), sources: z.array(SourceId),
  }),
  stats: z.array(MetaStat),
  changes: z.array(z.object({ topic: z.string(), note: z.string() })),
  events: z.array(MetaEvent).min(1),
});
export type Meta = z.infer<typeof Meta>;

// ---------- geng.json ----------
export const GenGPattern = z.object({
  kind: z.enum(["recurring-pick", "combination", "role-flex", "context"]),
  title: z.string(),
  detail: z.string(),
  era: Era,
  proDraftIds: z.array(z.string()),
  sources: z.array(SourceId),
});
export type GenGPattern = z.infer<typeof GenGPattern>;

// ---------- rules.json ----------
export const Rule = z.object({ id: id, layer: z.enum(["clash", "logic"]), text: z.string() });
export type Rule = z.infer<typeof Rule>;

// ---------- counters.json (Counters: a fourth, separate signal) ----------
// Lane counters for an enemy pick. Never scored into the draft-fit ranking, never merged into Synergy, Pro Pairings or
// General Draft Logic. Pro counter evidence is derived from recorded drafts plus per-game results listed here; DPM.LOL
// rows are SoloQ matchup data ingested into the repo (never fetched by the browser) and always labelled DPM.
const DuoPair = z.object({ bot: ChampionId, support: ChampionId });
const DpmFields = {
  winRate: z.number().min(0).max(1), // the counter side's win rate in this matchup, DPM's own figure, never computed here
  delta: z.number().optional(), // the +/- (win-rate points) DPM shows beside the row in its Full List: DPM's own baseline, kept apart from winRate, never a win rate
  shown: z.boolean().optional(), // DPM's visible Full List showed the row (the list applies its own games threshold); false = only in the page's data request
  games: z.number().int().positive(),
  patch: z.string(),
  rank: z.string().optional(), // DPM's rank filter, e.g. "Emerald+"
  url: z.string().url(),
  updated: Day,
  origin: z.enum(["dpm-ingest", "externally-provided"]), // ingested by Claude, or supplied as structured facts
  providedBy: z.string().optional(),
};
export const DpmMatchup = z.object({ role: Role, enemy: ChampionId, champion: ChampionId, ...DpmFields });
export type DpmMatchup = z.infer<typeof DpmMatchup>;
export const DpmDuoMatchup = z.object({ enemy: DuoPair, duo: DuoPair, ...DpmFields });
export type DpmDuoMatchup = z.infer<typeof DpmDuoMatchup>;
// Which team won a recorded game, so a lane result can count. Only from a source that shows the result.
export const ProResult = z.object({ game: SourceId, winner: z.string(), sources: z.array(SourceId).min(1) });
export type ProResult = z.infer<typeof ProResult>;
export const Counters = z.object({
  updated: Day,
  dpmStatus: z.object({ reachable: z.boolean(), checkedOn: Day, note: z.string() }),
  proResults: z.array(ProResult),
  dpm: z.array(DpmMatchup),
  dpmDuos: z.array(DpmDuoMatchup),
});
export type Counters = z.infer<typeof Counters>;

// The export a browser collection writes (scripts/dpm-collect/), checked by scripts/dpm-validate.ts and stored by
// scripts/ingest-dpm.ts (lib/dpm-export.ts). Champion names as DPM writes them; winRate in percent or as a fraction;
// delta as DPM shows it ("+3.2%"); inFullList = the Full List displayed the row. Unknown fields are kept and ignored.
const DpmExportMatchup = z.object({
  enemy: z.string().min(1), winRate: z.number(), games: z.number().int().positive(),
  delta: z.union([z.string(), z.number()]).optional(), inFullList: z.boolean().optional(),
}).passthrough();
export const DpmExportPage = z.object({
  champion: z.string().min(1), role: z.string().min(1), url: z.string().url(), lane: z.string().optional(),
  dataRequest: z.string().url().optional(), fullListRows: z.number().int().nonnegative().optional(), matchups: z.array(DpmExportMatchup),
}).passthrough();
export const DpmExport = z.object({
  source: z.literal("dpm.lol"), collectedOn: Day, patch: z.string().min(1), rank: z.string().min(1), note: z.string().optional(), pages: z.array(DpmExportPage).min(1),
}).passthrough();
export type DpmExport = z.infer<typeof DpmExport>;
export type DpmExportPage = z.infer<typeof DpmExportPage>;


// ---------- patch-notes.json (official facts from Riot's patch notes) ----------
// Riot's own record of what changed, read by scripts/refresh-patch-notes.mjs (daily, .github/workflows/
// refresh-patch-notes.yml) from leagueoflegends.com. Summoner's Rift content only. Every value is copied from the page:
// `before` / `after` are the two sides of Riot's "⇒" and `text` is the whole line as Riot wrote it; a missing value is
// left out, never filled in. Draft implications are analysis and live in lib/patch-changes.ts, never in this file.
const PatchLabel = z.string().regex(/^2\d\.\d{1,2}$/); // Riot's label, "26.16"; the pro-data spelling is `short`, "16.16"
const PatchChangeLine = z.object({
  text: z.string().min(1),
  label: z.string().optional(),
  before: z.string().optional(),
  after: z.string().optional(),
  value: z.string().optional(), // a labelled line without an arrow ("Bug Fix: …", "Affected Champions: …")
  tag: z.enum(["new", "removed", "updated"]).optional(),
});
export const PatchEntry = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(["champion", "item", "rune", "system"]),
  subject: z.string(), // Riot's name for the champion / item / rune / system heading
  ref: z.string().optional(), // champion id (champions.json), item or rune name slug
  itemId: z.string().optional(), // Data Dragon item id, when the page's icon carries it
  anchor: z.string().optional(), // the heading's id on Riot's page
  icon: z.string().url().optional(),
  category: z.enum(["buff", "nerf", "adjustment", "rework", "keystone", "minor", "shard",
    "jungle", "objectives", "minions", "turrets", "summoners", "role-quests", "map-economy", "other", "bugfix"]).optional(),
  categories: z.array(z.enum(["new", "removed", "stats", "cost", "effect"])).optional(), // items
  // Champions: "riot-wording" when read from Riot's note by the daily check, "reviewed" once a person checked it.
  categoryBasis: z.enum(["riot-wording", "stat-lines", "reviewed"]).optional(),
  context: z.string().optional(), // Riot's stated reason, verbatim
  affects: z.array(ChampionId).optional(), // champions a system change or bug fix names
  groups: z.array(z.object({ title: z.string().optional(), icon: z.string().url().optional(), changes: z.array(PatchChangeLine).min(1) })).min(1),
  midPatch: z.object({ title: z.string(), date: Day.nullable() }).optional(),
  corrected: z.boolean().optional(), // Riot edited this entry after it was first stored
  updatedAt: z.string().datetime(),
});
export type PatchEntry = z.infer<typeof PatchEntry>;
export const PatchNote = z.object({
  patch: PatchLabel,
  short: z.string().regex(/^1\d\.\d{1,2}$/),
  title: z.string(),
  url: z.string().url(),
  published: Day.nullable(),
  rev: z.string().nullable(),
  midPatch: z.array(z.object({ title: z.string(), date: Day.nullable() })),
  excluded: z.array(z.string()), // section headings left out (other modes, skins, client)
  bugfixesLeftOut: z.number().int().optional(),
  entries: z.array(PatchEntry),
  updatedAt: z.string().datetime(),
});
export type PatchNote = z.infer<typeof PatchNote>;
export const PatchNotes = z.object({ firstPatch: PatchLabel, source: z.string().url(), patches: z.array(PatchNote) });
export type PatchNotes = z.infer<typeof PatchNotes>;

// ---------- item-changes.json (item history for historical Pro Builds, alan 2026-11-10) ----------
// Every Summoner's Rift item change Riot published, one record per item per patch, so a build played on an older patch can
// say which of its items changed since. `changes` is generated from patch-notes.json by scripts/item-history.ts (run by
// the daily patch-notes workflow; tests/item-history.test.ts keeps the two in step); `external` holds changes from before
// the archive began, each with its source and whether the site's own check has read that page yet; `ids` are Data Dragon
// item ids by name, read on a runner. A change's type follows Riot's stated intent; anything mixed or unstated is "changed".
const ITEM_CHANGE_TYPES = ["removed", "rework", "nerf", "buff", "changed", "new"] as const;
export type ItemChangeType = (typeof ITEM_CHANGE_TYPES)[number];
export const ItemChange = z.object({
  id: z.string().min(1), // "26.22/item-dorans-bow", unique
  item: z.string().min(1), // Riot's item name
  itemId: z.string().regex(/^\d+$/).nullable(), // Data Dragon id on Summoner's Rift, null when not yet resolved
  patch: PatchLabel,
  midPatch: z.object({ title: z.string(), date: Day.nullable() }).optional(),
  type: z.enum(ITEM_CHANGE_TYPES),
  // riot-wording: Riot's first-person intent; stat-lines: Riot silent, every line one stat moving one way; riot-tag:
  // Riot's NEW / REMOVED tag; mixed: Riot's wording or the lines go both ways (type "changed"); unstated: nothing to read.
  basis: z.enum(["riot-wording", "stat-lines", "riot-tag", "mixed", "unstated", "reviewed", "externally-provided"]),
  mode: z.literal("summoners-rift"),
  source: z.object({ url: z.string().url(), anchor: z.string().optional(), entry: z.string().optional() }),
  lines: z.array(z.object({ label: z.string().optional(), before: z.string().optional(), after: z.string().optional(), text: z.string().optional() })),
  context: z.string().optional(), // Riot's reason, verbatim
  origin: z.enum(["riot-patch-notes", "externally-provided"]),
  refreshStatus: z.enum(["verified", "not-refreshed"]),
  lastChecked: Day.nullable(),
  pendingClaim: z.object({ claim: z.string(), providedOn: Day }).optional(),
});
export type ItemChange = z.infer<typeof ItemChange>;
export const ItemChanges = z.object({
  note: z.string(),
  archive: z.object({ first: PatchLabel, latest: PatchLabel, patches: z.array(z.object({ patch: PatchLabel, url: z.string().url(), published: Day.nullable() })) }),
  changes: z.array(ItemChange),
  external: z.array(ItemChange),
  ids: z.record(z.object({ id: z.string().regex(/^\d+$/), source: z.string(), checkedOn: Day })),
});
export type ItemChanges = z.infer<typeof ItemChanges>;

// ---------- kit-review.json (alan's decisions on flagged kits) ----------
// lib/kit-review.ts flags a champion whose crowd control, mobility, range, damage profile or mechanics Riot changed.
// A flag leaves the queue only through a decision recorded here, after alan reviewed it; nothing writes this file on its own.
const KitDecision = z.object({
  champion: ChampionId, patch: z.string(), decision: z.enum(["unchanged", "changed"]), note: z.string().min(1), decidedOn: Day,
});
export const KitReview = z.object({ decisions: z.array(KitDecision) });
export type KitReview = z.infer<typeof KitReview>;

// Analyst Commentary (alan, 2026-11-01, "Analyst perspectives"): attributed opinions of named analysts (creators'
// co-streams and VODs) tied to verified Gol.gg games. Not an evidence layer: it never scores, never ranks, never edits
// Synergies, General Draft Logic, DPM Counters, kits, pool tiers, Comp Library filings or pro draft records, and an
// opinion is never marked right or wrong by the game's result. Each observation is one paraphrase at one timestamp.
// `champions` says what each mention was in that game (a pick or ban of a side, or an option a side did not take), so
// two champions in one sentence are never read as teammates. `check` covers only a factual sub-claim, checked against
// our recorded games; speculation about a team's reasons is its own status, never a failed fact.
const COMMENTARY_KINDS = ["prediction", "preference", "matchup", "interaction", "priority", "win-condition", "tradeoff", "reflection"] as const;
const CommentaryMention = z.object({
  id: ChampionId,
  as: z.enum(["pick", "ban", "option"]), // option: discussed for that side, not picked by it
  side: z.enum(["blue", "red"]),
});
export const CommentaryObservation = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  game: z.number().int().positive(), // Gol.gg game id
  creator: z.string(),
  video: z.string(), // key in `videos`
  t: z.number().int().nonnegative(), // seconds into the video
  phase: z.enum(["draft", "post-game"]),
  kind: z.enum(COMMENTARY_KINDS),
  text: z.string().min(20).max(260),
  champions: z.array(CommentaryMention).default([]),
  topic: z.string().optional(), // a strategic question two analysts both address (key in `topics`)
  stance: z.string().optional(), // the answer given to that question; equal stances agree, different ones differ
  check: z.object({
    status: z.enum(["corroborated", "contradicted", "unverifiable", "speculation"]),
    claim: z.string().min(10),
    evidence: z.string().min(10),
    games: z.array(z.number().int().positive()).default([]),
  }).optional(),
});
export const AnalystCommentary = z.object({
  creators: z.record(z.string(), z.object({ name: z.string() })),
  videos: z.record(z.string(), z.object({
    creator: z.string(), title: z.string(), url: z.string().url(), uploaded: Day,
    captions: z.enum(["manual", "auto"]), note: z.string().optional(),
    duration: z.number().int().positive(), captionsEnd: z.number().int().positive(), // seconds; no observation after the captions end
  })),
  topics: z.record(z.string(), z.object({ game: z.number().int().positive(), question: z.string() })),
  observations: z.array(CommentaryObservation),
  excluded: z.array(z.object({ video: z.string(), t: z.number().int().nonnegative(), reason: z.string() })).default([]),
});
export type AnalystCommentary = z.infer<typeof AnalystCommentary>;
export type CommentaryObservation = z.infer<typeof CommentaryObservation>;

// Draft Insights (alan, 2026-11-12): drafting lessons distilled from approved creator videos, each with its source
// moments. A learning layer, not an evidence layer: never read by scoring, rankings, Synergies, Counters, kits, pool
// tiers or Comp Library. Commentary on one specific pro game belongs in Analyst Perspectives instead. Every claim keeps
// its basis apart (an established mechanic, a creator-reported statistic with its patch, a creator opinion, or our
// interpretation), so an opinion is never shown as a fact. New videos go through a review in the thread first.
const INSIGHT_BASES = ["mechanic", "creator-stat", "opinion", "interpretation"] as const;
const InsightSource = z.object({ video: z.string(), t: z.number().int().nonnegative() });
export const DraftInsight = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(10).max(90),
  category: z.string(),
  principle: z.string().min(40),
  why: z.string().min(40),
  example: z.object({ kind: z.enum(["video", "illustrative"]), text: z.string().min(20) }),
  when: z.string().min(20),
  limits: z.string().min(20),
  related: z.object({
    champions: z.array(ChampionId),
    concepts: z.array(z.string()),
    tools: z.array(z.object({ label: z.string(), href: z.string().regex(/^\//) })),
  }),
  takeaway: z.string().min(20).max(160), // the one actionable line shown at a glance
  caveat: z.string().min(10).max(120), // the most important limit, shown at a glance; `limits` keeps the full text
  // Visual teaching aids (alan, 2026-11-12, visual overhaul). Each one names the moment it comes from, and its champions
  // are the ones the video uses for that point, never a guess from the related list.
  groups: z.array(z.object({
    label: z.string(), champions: z.array(ChampionId).min(1).max(6),
    plan: z.string().min(10), vs: z.string().min(10), note: z.string().optional(), // note: hybrids and exceptions
    source: InsightSource,
  })).optional(),
  matchups: z.array(z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("versus"), a: z.array(ChampionId).min(1).max(2), b: z.array(ChampionId).min(1).max(2),
      aLabel: z.string().optional(), bLabel: z.string().optional(),
      edge: z.enum(["a", "b", "none"]), // who the example favours; "none" when the point is how it changes over time
      text: z.string().min(10), stat: z.object({ text: z.string(), patch: z.string().regex(/^\d+\.\d+$/) }).optional(), source: InsightSource }),
    z.object({ kind: z.literal("pair"), a: z.array(ChampionId).length(2), fit: z.enum(["fits", "clashes"]),
      text: z.string().min(10), stat: z.object({ text: z.string(), patch: z.string().regex(/^\d+\.\d+$/) }).optional(), source: InsightSource }),
  ])).optional(),
  showcase: z.array(ChampionId).max(5).optional(), // representative champions when there is no group or matchup
  siteNote: z.string().optional(), // how Draft Assistant already handles (or doesn't handle) the idea
  disagreement: z.string().optional(), // a tension between sources, shown as it is, never resolved
  claims: z.array(z.object({
    text: z.string().min(10),
    basis: z.enum(INSIGHT_BASES),
    patch: z.string().regex(/^\d+\.\d+$/).optional(), // required for a creator-stat: the patch the figure was shown for
  })).min(1),
  sources: z.array(InsightSource).min(1),
});
export const DraftInsights = z.object({
  reviewed: Day,
  creators: z.record(z.string(), z.object({ name: z.string(), url: z.string().url() })),
  videos: z.record(z.string(), z.object({
    creator: z.string(), title: z.string(), url: z.string().url(), uploaded: Day,
    duration: z.number().int().positive(), // seconds
    role: Role.optional(),
    period: z.string(), // the population and patch the video's statistics come from
    audience: z.string(), summary: z.string().min(40),
    chapters: z.array(z.tuple([z.number().int().nonnegative(), z.string()])),
    skipped: z.string().optional(), // parts of the video left out, and why
  })),
  categories: z.array(z.object({ id: z.string(), title: z.string(), blurb: z.string() })),
  insights: z.array(DraftInsight),
});
export type DraftInsights = z.infer<typeof DraftInsights>;
export type DraftInsight = z.infer<typeof DraftInsight>;

// ---------- champion-tips.json (alan, 2026-12-07: "take the insight for each champion and put it on the champ") ----------
// Lane advice on champion cards (components/drawer/LaneAdvice.tsx). `tips` are for playing against a champion: paraphrased
// from a creator's video, `t` being the chapter start so the credit links the exact moment, or written from Riot's ability
// text when no video covers the champion (no `video`). `playing` (alan, 2026-12-29) is the bot laner's own side: lane
// type, win condition and support styles. Attributed opinion and general reasoning like Analyst Commentary: not an
// evidence layer, never read by a score, a ranking, Counters or a saved pairing.
const Line = z.string().min(20).max(230);
const LaneType = z.enum(["early", "scaling", "poke", "skirmish", "mage"]);
export const SUPPORT_STYLES = ["engage", "catch", "enchanter", "peel", "poke"] as const;
const ChampionTip = z.object({
  champion: ChampionId,
  video: z.string().optional(), // key in `videos`; absent = written from Riot's ability text
  t: z.number().int().nonnegative().optional(), // seconds into the video
  lanes: z.array(Role).nonempty().optional(), // the roles it is written for; absent = the video's role
  // The ability to track, as Riot names it: its Data Dragon icon file (img/passive for P, img/spell otherwise, at
  // `checked.dataDragon`), a few words on what kind of threat it is, and, for a spell that becomes others (Hwei), each one.
  spell: z.object({
    key: z.enum(["P", "Q", "W", "E", "R"]), name: z.string(), icon: z.string().regex(/^[\w.-]+\.png$/), cue: z.string().min(10).max(48),
    forms: z.array(z.object({ keys: z.string(), name: z.string(), does: z.string() }).strict()).optional(),
  }).strict(),
  strength: Line, // Watch: when the champion is dangerous, and what to do about it
  weakness: Line, // Window: when to fight
  trick: Line, // Trick: one positioning or trade tactic
  partners: Line.optional(), // how the two lane partners change it
  edge: Line.optional(), // the same chapter from the champion's own side: what it does well (lib/video-matchup.ts)
  alsoFor: z.array(Role).nonempty().optional(), // other roles where this chapter's points hold because they are about the kit, not the lane
}).strict().refine((t) => (t.video == null) === (t.t == null), "a video tip names its moment; a kit tip names neither")
  .refine((t) => (t.video == null) === (t.edge == null) && (t.video != null || !t.alsoFor), "every video tip, and only those, has the champion's own side");
const PlayingAdvice = z.object({
  champion: ChampionId,
  type: LaneType, also: LaneType.optional(), // flexible: a main type and, where it fits, a second
  video: z.boolean(), // the lane-type video files the champion under `type`; false = filed from the kit
  win: Line,
  supports: z.array(z.enum(SUPPORT_STYLES)).nonempty(), // styles only: named partners stay in the Synergy section
  why: Line, changes: Line,
}).strict();
// Champions a creator names into one champion (alan, 2026-12-29: "add the counters from the videos"). The creator's
// suggestion, never a measured counter (counters.json) and never read by a score. `why` is the video's reason, `when` the
// condition from the kit; `matched` says a name was recovered from what the video describes. No named pick = `none`.
const CreatorCounters = z.object({
  champion: ChampionId, role: Role, video: z.string(),
  picks: z.array(z.object({ champion: ChampionId, t: z.number().int().nonnegative(), why: Line, when: Line, matched: Line.optional(),
    example: z.literal(true).optional(), // the video uses the pair to illustrate, without recommending the pick
    phase: z.string().max(16).optional(), // when the video's point holds, if not in the lane as a whole
  }).strict()),
  // A style the video names instead of a champion ("engage supports"); `examples` are the ones its videos call that.
  style: z.object({ label: z.string(), t: z.number().int().nonnegative(), why: Line, examples: z.array(ChampionId).nonempty() }).strict().optional(),
  none: z.object({ t: z.number().int().nonnegative(), text: Line }).strict().optional(),
  offRole: z.array(z.object({ name: z.string().max(40), t: z.number().int().nonnegative() }).strict()).nonempty().optional(), // also named, but not listed in this role here: a name on the card, never a pick
}).strict().refine((c) => (c.picks.length > 0) !== !!c.none, "named picks, or the reason there are none");
export const ChampionTips = z.object({
  note: z.string(),
  // The Riot ability text every line was read against, and the creator's claims that text does not settle (named on the card).
  checked: z.object({ patch: z.string(), dataDragon: z.string(), on: Day, unconfirmed: z.array(z.object({ champion: ChampionId, role: Role.optional(), claim: z.string().max(60), note: z.string() })) }),
  creators: z.record(z.string(), z.object({ name: z.string(), url: z.string().url() })),
  videos: z.record(z.string(), z.object({
    creator: z.string(), title: z.string(), url: z.string().url(), uploaded: Day.optional(), duration: z.number().int().positive(),
    captions: z.enum(["manual", "auto"]),
    role: Role, // the lane the video is about
    stance: z.enum(["against", "types"]), // tips against each champion, or an overview of lane types
  })),
  laneTypes: z.object({ video: z.string(), grid: z.number().int().nonnegative(), // the moment of the lane-type matchup grid
    wholeGame: z.number().int().nonnegative(), // where the video says why whole-game results differ from lane
    types: z.record(LaneType, z.object({
      label: z.string(), t: z.number().int().nonnegative(), read: Line, readAt: z.number().int().nonnegative(),
      into: z.array(z.object({ type: LaneType, why: Line, depends: z.object({ video: z.string(), t: z.number().int().nonnegative() }).strict().optional() }).strict()), none: Line.optional(), // the types ahead of it in lane, by that grid; `depends`: goes both ways, with the moment that says so
    })) }),
  tips: z.array(ChampionTip),
  counters: z.array(CreatorCounters),
  countersLeftOut: z.array(z.object({ named: z.string(), video: z.string(), at: z.number().int().nonnegative(), reason: z.string() }).strict()), // named in a video, not shown, and why
  playing: z.array(PlayingAdvice),
});
export type ChampionTips = z.infer<typeof ChampionTips>;

// ---------- duo-types.json (alan, 2026-12-29: the creator's bot lane duo guide, for Synergies) ----------
// Five duo types, what each does early and avoids, and how they meet, lane and game apart. Attributed opinion: no win
// rates, never read by a score, a ranking, Counters or a saved record.
const DUO = z.enum(["kill", "teamfight", "poke", "scaling", "bully"]);
const Moment = z.object({ text: Line, t: z.number().int().nonnegative() }).strict();
const Edge = z.object({ side: z.enum(["a", "b", "close", "unsaid"]), text: z.string().min(5).max(140), t: z.number().int().nonnegative() }).strict();
export const DuoTypes = z.object({
  note: z.string(),
  video: z.object({ creator: z.string(), title: z.string(), url: z.string().url(), duration: z.number().int().positive(), captions: z.enum(["manual", "auto"]) }).strict(),
  questions: z.object({ support: z.number().int(), adc: z.number().int(), bully: z.number().int(), pairs: z.number().int(), summary: z.number().int(), tendency: z.number().int() }).strict(),
  timing: z.record(LaneType, z.enum(["now", "later"])), // when each lane type of champion-tips.json wants to fight
  types: z.record(DUO, z.object({ label: z.string(), t: z.number().int().nonnegative(), goal: Line, early: Moment, avoid: Moment, examples: z.array(z.tuple([ChampionId, ChampionId])).nonempty() }).strict()),
  matchups: z.array(z.object({ a: DUO, b: DUO, lane: Edge, game: Edge }).strict()),
  versus: z.array(z.object({ me: DUO, them: DUO, text: Line, t: z.number().int().nonnegative() }).strict()),
  pairs: z.array(z.object({ adc: ChampionId, support: ChampionId, text: Line, t: z.number().int().nonnegative() }).strict()), // pairs that differ from their type
  // Can the support start a fight alone? `video`: the video says so; otherwise filed from the kit. `depends` needs a `why`.
  supports: z.array(z.object({ champion: ChampionId, starts: z.enum(["yes", "no", "depends"]), kind: z.string(), video: z.literal(true).optional(), why: Line.optional() }).strict()
    .refine((s) => (s.starts === "depends") === !!s.why, "a support that depends says on what")),
}).strict();
export type DuoTypes = z.infer<typeof DuoTypes>;

// ---------- jungle-guide.json (attributed video guidance, alan 2027-01-01: the Jungle matchup read) ----------
// Five jungle types and how they tend to meet. A tendency between types, never a counter pick: nothing reads it for a
// score, a ranking, Counters or a saved pairing. `champions` holds only junglers the video names aloud; every other
// jungler is filed from the stored kits at load (lib/jungle-guide.ts) and marked as such.
const ARCHETYPE = z.enum(["tempo", "farm", "skirmish", "tank", "assassin"]);
export const JungleGuideFile = z.object({
  note: z.string(),
  video: z.object({ creator: z.string(), title: z.string(), url: z.string().url(), uploaded: Day, duration: z.number().int().positive(), captions: z.enum(["manual", "auto"]) }).strict(),
  // Where the text came from, and whether the on-screen chart was read. Until it is, no champion is filed from it.
  review: z.object({ from: z.enum(["review-notes", "captions"]), providedOn: Day, chart: z.enum(["not-inspected", "inspected"]) }).strict(),
  intro: z.number().int().nonnegative(),
  types: z.record(ARCHETYPE, z.object({ label: z.string(), plural: z.string(), t: z.number().int().nonnegative(), goal: Line, play: Moment, risk: Moment }).strict()),
  grid: z.array(z.object({ a: ARCHETYPE, b: ARCHETYPE, side: z.enum(["a", "b", "depends"]), text: Line, t: z.number().int().nonnegative(),
    reading: z.literal("interpreted").optional() }).strict()), // interpreted: our reading of the guidance, not a direct statement in the video
  champions: z.array(z.object({ champion: ChampionId, types: z.array(ARCHETYPE).min(1).max(2), t: z.number().int().nonnegative(), note: Line.optional() }).strict()),
  examples: z.array(z.object({ a: ChampionId, b: ChampionId, lean: z.enum(["a", "b", "none"]), scope: z.string(), text: Line, t: z.number().int().nonnegative() }).strict()),
  core: z.array(Moment).nonempty(),
  leftOut: z.array(z.object({ what: z.string(), at: z.number().int().nonnegative(), reason: z.string() }).strict()),
}).strict();
export type JungleGuideFile = z.infer<typeof JungleGuideFile>;

// ---------- pairing-notes.json (General Draft Logic, alan 2026-11-13: Pairing Explorer) ----------
// Written reads of specific pairs (lane plan, ability interactions, strengths, weaknesses, power curve), kept apart from
// alan's saved records and from pro evidence. Analysis, unreviewed: never read by a score, a ranking or a saved record.
export const PairingNote = z.object({
  a: ChampionId, aRole: Role, b: ChampionId, bRole: Role,
  plan: z.string().min(20), // what the pair wants to do, one sentence
  why: z.array(z.string().min(20)).min(1), // the specific champion interactions
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).min(1),
  curve: z.string().optional(),
  lessons: z.array(z.string()).default([]), // Draft Insights lesson ids that explain the pair
});
export type PairingNote = z.infer<typeof PairingNote>;
const PairingNotes = z.object({ updated: Day, basis: z.string(), notes: z.array(PairingNote) });
export type PairingNotes = z.infer<typeof PairingNotes>;

export const Files = {
  "champions.json": z.array(Champion),
  "sources.json": z.array(Source),
  "bot-pairings.json": z.array(BotPairing),
  "mid-jungle.json": z.array(MidJunglePairing),
  "top.json": z.array(TopPick),
  "pro-drafts.json": z.array(ProDraft),
  "pro-games.json": ProGames,
  "pro-builds.json": ProBuilds,
  "player-portraits.json": PlayerPortraits,
  "build-assets.json": BuildAssets,
  "comp-shells.json": z.array(CompShell),
  "discovered-comps.json": DiscoveredComps,
  "comp-review.json": CompReview,
  "pool.json": z.array(PoolEntry),
  "meta.json": Meta,
  "geng.json": z.array(GenGPattern),
  "rules.json": z.array(Rule),
  "counters.json": Counters,
  "proposed-synergy.json": ProposedSynergy,
  "patch-notes.json": PatchNotes,
  "item-changes.json": ItemChanges,
  "kit-review.json": KitReview,
  "analyst-commentary.json": AnalystCommentary,
  "draft-insights.json": DraftInsights,
  "pairing-notes.json": PairingNotes,
  "champion-tips.json": ChampionTips,
  "duo-types.json": DuoTypes,
  "jungle-guide.json": JungleGuideFile,
} as const;
