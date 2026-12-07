# League of Legends Draft Assistant

General League of Legends drafting assistant (originally built for alan's Clash team; the UI no longer uses Clash
branding). Next.js (App Router) + TypeScript, no database, deployed as a fully static
export to GitHub Pages (https://adequate-alan.github.io/lol-drafting/).
Data is normalized JSON in `data/`, validated by zod schemas in `lib/schema.ts`.

## Source of truth

- `data/*.json` is canonical. The workbook in `workbook/` is an archive and a possible import format only.
- `npm run import:workbook -- --force` rebuilds `data/` from the workbook and **overwrites hand edits**. Do not run it
  unless alan asks; edit `data/` directly instead. Decisions the importer applies live in `scripts/migration/`.
- Every change to `data/` must keep `npm test` green.

## Three layers, never merged

Every recommendation, card and suggestion keeps these apart, in separate fields and separate UI blocks:

1. **Synergy Recommendation**: alan's saved pairings (`clashDefault`, `alternatives`, `surrounding`, pool tiers; the
   field names are historical) plus the draft-fit ranking in `lib/recommend.ts`.
2. **Observed Pro Evidence**: directly supported by Gol.gg (`observedProPairings`, `pro-drafts.json`, `geng.json`, `meta.json`), each with sources.
3. **General Draft Logic**: reasoning without recent observed evidence (`logic`, `lib/evaluate.ts` rules).

- A pro pairing never becomes a saved default or a saved alternative, and never scores as one (alan, 2026-11-13,
  replacing his rule of 2026-10-10 that made it an alternative automatically). One pro game is not a "best pairing". A
  pro pairing (`observedProPairings`, not earlier-2026) that is not already a default or alternative is derived at load
  in `lib/pro-alternatives.ts`, never written to `data/`, and listed in `proAlternatives` for display only ("From pro
  games" in the drawer and Pool, the Observed group in the Pairing Explorer, a Pro label in the Draft Room): no saved
  bonus, no locked-bot support eligibility, never "Saved pairing". Only an alternative alan saved by hand scores, from
  the record that lists it (Vex's record lists Vi, Cho'Gath's lists Ryze; the reverse direction is pro evidence only).
  New pro pairings, Worlds included, stay informational until alan approves them as saved preferences.
- Pro usage informs alan's defaults but never silently overwrites them. Ask before changing a saved-pairing field.
- Never delete valid pro evidence because it is not one of alan's saved picks. Pairings the workbook cites without a
  recorded draft stay, flagged `backedByGame: false`.
- Evidence sets are events in `meta.json` `events` (LCK 2026 playoffs on 16.16, archive; Demacia Cup 2026 on 16.18 and
  Worlds 2026 once listed, refreshed daily, see below).
  Pro evidence shows event, patch and date, newest patch first (`lib/evidence.ts`). A current-meta event never edits saved
  pairings and stays out of the Gen.G page's LCK patterns (`tests/demacia-cup.test.ts`); Gen.G's recorded Worlds 2026
  games show in their own "Worlds 2026" view apart from the labelled LCK archive, records only (alan, 2026-11-05; the Finals hub below since 2026-11-14).
- Keep priority (pick/ban presence) separate from win rate, and mark small samples (`lowSample`, fewer than 5 picks).
- Tournament aggregates (`meta.json` stats: picks, bans, win rate, verified `rolePicks`; totals in `events[].games`) and
  recorded games (stored drafts and game pages, `proGames` in `lib/pool-stats.ts`) are two datasets (alan, 2026-10-10).
  Never compute one from the other. Presence = (picks + bans) / tournament games (`presenceOf`), never stored. Bans are
  champion-wide. Without an aggregate, picks / bans / presence / WR show "—". "Recorded" labels stored-game counts. Meta
  is scoped by patch (Pro Priority below): newest patch by default, "All patches" explicit; the tournament filter
  defaults to all tournaments because the patch already keeps samples apart.
  Aggregates are Gol.gg's full tournament tables (`scripts/import-golgg-tournament.mjs`, LCK 41 games, Demacia 39 as of
  2026-10-10). They are champion-wide: a stat sits under a role only when its source names the role or a recorded game
  shows it (`EventStat.roles`), never from the roster; otherwise it is marked "all roles" (Pool, drawer) or listed only on
  the Meta ALL tab. Aggregates never create Synergy records or touch saved pairings.
- **Pro Priority** (alan, 2026-10-12; `lib/pro-priority.ts`, `components/ProPriority.tsx`, `tests/pro-priority.test.ts`):
  the main Meta / Research view. Per patch, never combined by default: picks, bans, presence, pick / ban / win rate,
  role picks, blue / red picks, latest game, first rotation; role tabs All | Top | Jungle | Mid | Bot | Support with
  champion-wide bans and presence marked "all"; Priority changes against the previous patch with 10+ games, in
  percentage points (absent = 0%, small samples flagged). Denominator = unique games on the patch; presence and ban
  rate only over games with all ten bans recorded. A tournament counts from its game records only when every game is
  recorded; otherwise from its Gol.gg table only when the whole tournament was one patch (no sides, dates or order);
  otherwise it is withheld and named in the coverage line. Pick order is each team's order as the Gol.gg game page lists
  it (`pickOrder`, stored by the daily refresh, backfilled once per game), never rebuilt from the lineup; first rotation
  = each team's first three picks, six per game, before the second ban phase (alan, 2026-10-13, site-wide; Top draft
  usage and Draft Room starting picks use the same definition); first pick, second rotation and last pick read the
  first-picking team per game (`firstPick`, not always blue since 2026). The order read ("usually picked early / late") is descriptive: `ORDER_READ` in
  `lib/pro-priority.ts` (5 ordered picks, early ≥ 80% first rotation, late ≥ 60% second), always shown with its fraction
  (`orderText`, "8/10 first rotation (80%)"), and never a blind-safety, counter or meta-priority claim. Frequency is not
  priority (alan, 2026-10-24): the table shows Early (first rotation), Late (second rotation) and Bans (ban pressure) as
  separate columns, each beside its sample ("2/5", "7/8"), sortable by Early or Late; any Draft Watch or meta claim about
  early priority, blind picks or counterpicks is checked against the recorded pick order first, never taken from an
  external write-up or pick counts alone. Patches show Riot's 26.xx (`patchLabel`; data keeps Gol.gg's 16.xx). Shown in the champion drawer
  (history chart, per-patch table) and as a "Pro priority · N%" label in the Draft Room when presence ≥ 30% on the
  newest patch and the champion has picks in that role: a label and a filter only, never a score, never an order.
- **Tournament scopes** (alan, 2026-10-23; `lib/tournament-scope.ts`, `tests/tournament-scope.test.ts`): Pro priority
  (Meta) and every Synergies lane rail offer each tournament, the Worlds main event by stage (Worlds Swiss, Worlds
  Knockouts, from each game's Gol.gg stage: quarter / semi / final / knockout / playoff rounds are Knockouts, the rest
  Swiss; the whole main event once both exist), Worlds Play-In and All Worlds (every Worlds stage), beside All
  tournaments. A scope only selects games and every count is taken inside it; a whole-tournament Gol.gg table never
  enters a stage scope. Old `?event=worlds-2026` links open the one stage offered. Pro Drafts and Pro Builds keep their
  per-tournament menus (the main event's rounds sit in the Pro Drafts Stage menu); Champion Pool keeps per-event
  tournament tables (never summed into All Worlds).
- **Top draft usage** (alan, 2026-10-13; `lib/top-draft.ts`, `lib/top-blind.ts`, `components/TopDraft.tsx`,
  `components/TopRail.tsx`, `tests/top-draft.test.ts`, smoke "top:"): when pros picked each top laner. Since 2026 the
  first-picking team is not always blue: each game stores `firstPick`, the side Gol.gg marks "First Pick" (`firstPickOf`:
  exactly one side marked, and turns, when drawn, 1 | 2 | 2 against the other side's 2 | 2 | 1), read by the daily refresh
  and backfilled once (`scripts/backfill-first-pick.mjs`, Demacia and the LCK archive records in `pro-builds.json`
  `games`, which this analysis reads). Some pages draw no turns and list picks in role order (the Demacia semifinals,
  Cloud9 vs KC G2): the mark still counts (alan, 2026-10-16) but no `pickOrder` is stored (`turnsDrawn`), so those games
  show who picked first and stay out of every turn-based read. Draft order F1 S1 S2 F2 F3 S3 | bans | S4 F4 F5 S5 (`turnOf`); never inferred
  from side, winner or lineup. Each top selection is blind (enemy top not yet picked), response (picked, and every other
  role it plays visibly filled by a one-role champion) or uncertain. A response is never a counter: "repeated" needs two
  series, "supported counter" a DPM row clearing the counter thresholds; win / loss never decides. Labels need 3
  classified games, small sample under 5. Fearless eligibility only when every earlier game of the series is recorded.
  Default scope is the newest patch with 10+ classified selections. The saved `blindGrade` stays alan's and shows beside
  observed usage (disagreement is shown, never resolved); the kit read (`blindRead`) is General Draft Logic. Synergies
  Top tab: rail filters All | Blind | Response | Both | Meta priority, patch, tournament and sort in the URL; report tabs
  Overview | Draft usage | Matchups | Synergies | Pro evidence (`?view=`); a matchup opens its game in place (who picked
  first, ten picks in order, Pro Drafts and both tops' builds). Draft Room TOP rows get a label and a detail line only
  ("Often blinded" with no enemy top, "Picked into X · n" with one); never part of the order or the fit.
- **Mid, Bot and Support draft usage** (alan, 2026-10-13; the same engine, `laneSelections` / `duoSelections` in
  `lib/top-draft.ts`, `getLaneDraft(role)` in `lib/data.ts`, `tests/lane-draft.test.ts`, smoke "mid:" / "bot:"): every
  Synergies lane tab (Top, Mid, Bot, Support, and Jungle below) uses the Top report and rail. Mid adds whether the
  enemy jungler was on the board (`enemyJungle`): composition context, never a lane response. Bot and Support read what
  each pick could see of both enemy bot laners (`BotRead`: blind, after enemy ADC, after enemy support, after one enemy
  bot laner whose slot was open, full bot-lane response, or unclear when a visible champion could still play another
  lane) and when its own partner came (earlier, same turn, later; two picks in one turn are never ordered). Duos
  (`DuoShape`): blind, partially revealed, full response, split construction (the second half saw more), unclear; a
  "repeated" duo response needs two series and is never a counter (no duo lane data exists). Off Top the saved partners
  sit on Overview (no Synergies tab); Bot and Support add a Duo drafting tab and a "Duo analysis" rail filter. Findings
  for alan: `/mnt/project-files/lol-drafting/top-draft/mid-bot-support-findings.md`. After alan's review (2026-10-13) Draft
  Room shows the same labels for Mid, Bot and Support (`laneUsage` in `getDraftData`, `topUsageMarks` per lane; with the
  whole enemy bot lane locked, "Picked into ADC + Support · n" from duo responses) and the starting picks classify blind /
  response for every lane (`engineReader`); labels only, never the order or the fit. Every DPM figure names its sample,
  role, patch and population (`dpmText`); each duo game lists the bot lane in draft order (`BotLaneSequence`).
- **Jungle draft usage** (alan, 2026-10-13; the same engine, `tests/jungle-draft.test.ts`, smoke "jungle:"): tabs Overview |
  Draft usage | Mid/Jungle | Matchups | Pro evidence (`components/JungleDraft.tsx`). Each jungle selection stores its lane
  partners with turn and order (`mates`, `when`: partner before / same turn / after; same-turn picks are never ordered),
  the enemy mid at the pick and the Mid/Jungle core's completion against the enemy mid and jungler (`core`). `mateRows`
  gives Mid/Jungle (the main view: who was picked first), Top and Support partners: "Observed pairing", "Repeated" with 2+
  series, saved mids tagged beside them; never a saved pairing. Matchups add "Enemy board at the pick"
  (`lib/jungle-context.ts`, thresholds in `CONTEXT`): kit traits of champions already picked (General Draft Logic,
  unreviewed kits), against the all-jungle base rate, "potential composition responses", never the team's reason. Draft
  Room (alan's review, 2026-10-13): Jungle labels and starting-pick blind counts through `laneUsage`; with an allied mid
  locked, "With <mid> · n games" (`TopUsageMarks.withMid`, every patch, order and games per patch in the tooltip, links to
  the pair on the Jungle page via `?mate=`; its hover and the Pro evidence card say it counts every recorded game, LCK archive
  included, while the Pro label counts stored drafts only, alan 2026-10-14); with enemy picks, "Picked vs <trait> · n/m" when a jungler's composition
  response (`compResponses`: 5+ picks with the trait, half its picks, 1.5x the all-jungle rate) is on the enemy board now
  (kit facts from `lib/jungle-kits.ts`, the board read in `lib/jungle-context.ts`). Under five classified games a usage
  label shows its counts ("Blind 3/3 · small sample"), and presence carried by bans (2x picks) says so. Labels only. Findings: `/mnt/project-files/lol-drafting/top-draft/jungle-findings.md`;
  any Jungle-specific counter scoring or ranking change waits on alan.
- **Synergies patch scope** (alan, 2026-10-13; `lib/synergy-patch.ts`, `tests/synergy-patch.test.ts`): every lane tab
  opens on All patches (historical, labelled with its range), including role switches and Draft Room links without a
  patch. A patch chosen in the rail is kept for the session (sessionStorage) and carried by the role tabs until changed
  or cleared; a patch in the URL always wins. Meta priority always names the one patch it comes from (the chosen one,
  else the newest), and Draft usage shows a per-patch table under All patches.
- A low-sample champion can only be in a pool's `core` tier with a written `coreReasons` entry.
- The draft-fit score (alan, 2026-10-10) lives in `lib/recommend.ts` and
  `tests/recommend.test.ts`. Every champion who plays the open role is a candidate. The score adds saved pairings
  (a strong bonus, not a filter, except that with a bot locked only that bot's saved supports, default or
  alternative, are recommended for SUPPORT: `savedSupports`, also used by Counters, which mark others theoretical; alan,
  2026-10-10), pairwise synergy with the locked picks, the open role's needs from the comp-analysis engine ("Fixes …",
  weighted by need priority and more the later the pick; one weakness scores once; tradeoffs cost a point; each row carries
  fixes / also / tradeoffs and one `bestFix`, shown apart from best overall), matchups against the optional
  enemy picks (from champion attributes; there is no lane-matchup data), and risks (a new warning, or more holes than
  picks left). A pick is charged only for a weakness it creates, never one the earlier picks already had (alan,
  2026-10-14): before the 4th pick the draft is read with the team-wide rules on, so an inherited weakness is
  "unresolved", not "Creates" (`weaknessChanges`: creates / worsens / unresolved / improves / fixes; only Creates costs a
  point; `tests/fourth-pick.test.ts`). Every point comes with a written reason. Saved defaults must still lead an early draft (one pick
  locked). **Pro evidence never adds to the score** (a pairing only seen in pro games gets no saved bonus; alan, 2026-11-13); it is a Pro
  label on the candidate row. A saved `botShapes` entry needs a bot whose record lists the support.
- **One candidate list per open role** (alan, 2026-10-11; `lib/candidates.ts`, `tests/unified-candidates.test.ts`): the
  Draft Room shows each champion once with independent labels: Synergy (saved or proposed), Pro (games next to a locked
  pick, with count), Best fit / Best fix, Counter. There is no separate Pro Pairings or Counters list. A champion
  qualifies through any one signal; a Pro-only candidate gets the same full row, never a Synergy label, and never
  changes a saved record. Order: alan's preferred saved pairing first, then comp fit (draft fit without the saved and
  proposed bonuses), ties by number of signals. Pro game counts and counters never move a row. With a saved bot locked,
  a support outside its saved supports comes in only through games with that bot (counting only those), gets no
  Synergy, Best fit or Best fix, and one with only a counter is "Theoretical" and listed last. Filters All / Synergy /
  Pro / Best fit / Counters filter that one list.
- **Pro meta starting picks** (alan, 2026-10-13; `lib/starting-picks.ts`, `tests/starting-picks.test.ts`, smoke "empty Draft
  Room"): with nothing locked on either team, each role tab lists the champions with recorded pro picks in that role on
  one patch (newest with picks by default, `?patch=` and a patch menu; never combined): pool tier (or "Not in pool"),
  presence, role picks, First rotation (role picks within the team's first three picks, from `pickOrder`, "N of M"),
  first overall (turn 1 from Gol.gg's First Pick mark) and blind / response only from the pick-order engine
  (`engineReader` over `lib/top-draft.ts`; every role since 2026-10-13; the Blind filter is disabled only when a role has no blind pick on the patch).
  On Top the engine's usage label ("Often blinded", "Picked into …") replaces the blind count. Views Recommended | First rotation | Blind picks |
  Pro priority. Recommended order is pool first, then first-rotation picks, role picks, presence: real counts, no score
  shown. After any lock the normal order applies; the counts stay labels (First rotation, Blind, Pro priority, with
  filters) and bring in eligible champions who already play the role, never moving another row or passing the saved-bot
  support rule. Each label opens the games behind it (`MetaEvidenceTrigger`, links to Pro Drafts with the player's build).
  Similar pro drafts / Similar comps are hidden while empty.
- **Candidate preview and comparison** (alan, 2026-10-19; `lib/candidate-preview.ts`, `components/CandidateCompare.tsx`,
  `useCandidateReads` in `components/CompCheck.tsx`, `tests/candidate-preview.test.ts`, smoke "compare:"): a click or tap
  on a candidate row previews it (gold, ghost in the slot, Why / Tradeoff / plan read under the row, a "Preview · not
  locked" block in the Comp Check rail, the phone Comp Check line); only the row's Lock button, Shift+Enter on the row,
  the comparison's Lock or the slot picker lock. Enter / Space preview, C compares, Escape ends the preview, Up / Down
  move between rows. Up to three candidates per role side by side (a fourth replaces the oldest): plan kept / shifted /
  started, Improves, Still open, Creates, Only this one, Gives up (what the others improve), then the row's Tradeoff,
  Synergy, Pro, Pro meta, Counter and pool · fit with their own evidence cards; empty rows hidden, equal rows muted. Each
  read is `analyzePlan` on a copy of the board with the candidate, compared with the board's read (a gap that goes only
  because the plan changed is never a fix), cached per board and read from the deferred board; hover never reads. Never
  a score, never the order, never the board, its URL or `draft-room:board`: the comparison lives in sessionStorage
  (`draft-room:compare`), follows the real board (locked champions leave, a locked role's list closes) and Clear draft
  empties it. Once drafting starts the filters are All / Synergy / Pro / Best fit / Counters plus one "Pro meta" menu
  (First rotation, Blind, Pro priority); the empty room keeps its four starting views.
- **Enemy flex picks** (alan, 2026-11-10; `lib/enemy-roles.ts`, `components/EnemyRoles.tsx`, `tests/enemy-roles.test.ts`,
  smoke "flex:"): an enemy champion can be added without a role ("+ Add champion", a secondary `.btn sm` in the enemy
  header, there for the whole draft, disabled once five are in; an empty enemy team adds "Unsure of their role? Add a
  champion and we'll place them automatically."; alan, 2026-11-12: know the role, click the slot; unsure, Add champion); the whole enemy lineup is placed at
  once (`readEnemy`) from the roster's roles (listed first = main) and verified pro role picks (`getEnemyRoleBook`: the
  newest patch with 3+ picks, else every patch, else none; a pro-only role needs 2+ picks), weights in `ROLE_INFERENCE`,
  never shown as a probability. A role typed into an enemy slot, or chosen in the slot's role menu, is confirmed and never
  moved; confirming a role another confirmed champion holds swaps them. Automatic placements are re-read on every add or
  removal: "likely" (dashed slot), "likely · or …" when a whole-lineup placement within `margin` gives another role,
  "flex …" when the user limited the roles, "Not placed" (a role choice under the board) when no open role fits; never
  guessed off-role. `?vs=` keeps entry order (`top:aatrox` confirmed, `jungle|support:poppy` flexible, bare id automatic;
  older links read the same way) and the stored board keeps `foes` (older boards read as confirmed). Scoring and Comp
  Check read the enemy champions, never their roles, so nothing scores the placement; counters and lane matchups read the
  placed board and say "likely" / "role not confirmed", and each possible other opponent gets a conditional line ("If
  Pantheon plays support: counters …") from the same DPM rows. Counter labels say how sure the lane opponent is (alan, 2026-11-10; `counterClaim`): "Counter" with the role confirmed, "Potential counter · Poppy likely SUP" when placed automatically, "Conditional counter · If Poppy plays JG" while another assignment is plausible, and no lane claim for an unplaced enemy; the DPM win rate, sample and thresholds never change, no confidence multiplier, never the score or the order.
- **Synergy · Proposed** (alan, 2026-10-10, "Complete Champion Synergy Expansion"): `data/proposed-synergy.json` holds
  Claude's kit-based partners for every playable champion and role (preferred / alternatives, a specific reason and a
  kit-fit confidence `strong` / `moderate` / `provisional` per partner). It sits inside Synergy but apart from alan's
  Confirmed records: labelled "Proposed · kit-based" with dashed styling, never a saved default or alternative, never in
  `savedSupports`, a draft-fit bonus below any saved link (`lib/recommend.ts` `proposedParts`), and a pair alan confirmed
  is dropped at load (`lib/proposed.ts` `withoutConfirmed`). A saved bot's profile never
  lists proposed supports (`shownPartners`). Confidence is about the kit fit; pro games show beside a proposal, never raise
  it. Promoting a proposal to Confirmed means alan says so and it moves into the saved record files.
  `tests/proposed-synergy.test.ts` holds coverage and separation.
- **Counters** are a fourth, separate signal (`lib/counters.ts`, `data/counters.json`, `tests/counters.test.ts`): favourable
  into the enemy lane opponent (enemy roles detected from `?vs=`, or `?vs=top:aatrox`). DPM.LOL matchup rows are the
  counter signal (alan, 2026-10-10); no DPM row, no counter. Recorded pro games only corroborate: same role on opposite
  sides, a recorded winner in `proResults`, at least 3 games, patch-weighted. Agreement lifts the strength one step
  (favorable → strong → confirmed); disagreement keeps DPM as the signal and shows the pro sample separately, never
  averaged. Never infer a counter from pro win/loss alone. Never scored, never merged into the other layers; a Counter
  label on the candidate row, with pool tier and draft-fit rank in the row detail. DPM rows come from alan as structured facts
  (`origin: "externally-provided"`); dpm.lol answers Claude's environments with a Cloudflare challenge. Never invent a
  counter or a game result.
  **Freshness and empty states** (alan, 2026-10-22; `lib/counter-freshness.ts`, `tests/counter-freshness.test.ts`): the DPM
  data's patch is compared with the newest recognised patch (patch notes, pro games; `getCounterFreshness`); an older row
  is marked "older patch" with Riot's changes to its champions since, strength unchanged. An empty Counters list says why
  (`CounterCoverage.reason`: no data, small sample, below threshold, taken) and never that no counter exists; favourable
  rows under 300 games show as "Preliminary", never a Counter label. Labels only, never the score or the order. GitHub
  runners get the same Cloudflare challenge (`dpm-probe.yml`, 2026-10-22), so DPM stays a browser collection on alan's
  Mac; dpm.lol's robots.txt disallows every agent from `/*/champions/versus` and the players' versus / synergy API, so a
  collection reads the champion Build pages only.
  **Lane matchups** (alan, 2026-10-22; `laneMatchups` in `lib/counters.ts`, `components/LaneMatchups.tsx`,
  `tests/lane-matchups.test.ts`): with both sides of a lane locked, one quiet line under the board reads each lane from
  DPM rows only: Favors us / Favors them (52% / 48% with 300+ games, strong at 54 / 46), Relatively even, Insufficient
  evidence (under 300 games, numbers only in the card), No matchup data. A pair only the enemy's page lists is turned
  round and marked as the same sample, never a second source. Bot and Support say there is no duo data. Never from
  popularity, pro results or kits; never a score or an order. DPM collections go through `scripts/ingest-dpm.ts` (one
  patch and bracket, refuses partial reads and older patches, archives the stored rows in `data/dpm-history/`).
  **DPM collection of 2026-10-22** (alan; `scripts/dpm-collect/README.md`, `lib/dpm-export.ts`, `tests/dpm-export.test.ts`):
  6,792 rows for the 87 pool champion/roles, patch 26.20 (stored 16.20), ranked, Emerald+, all regions, collected in
  the desktop app's built-in browser from each champion's Build page: the page's own data request
  (`/v1/builds/<Slug>?lane=…&tier=emerald_plus&timeframe=16.20&gameMode=ranked`, `enemyMatchups.<LANE>`) after clicking
  "Full List". Every row is the page champion's actual win rate against that opponent, DPM's own fraction, never
  computed; every opponent the request lists is kept. `shown` marks the rows DPM's Full List displayed (its own games
  threshold); `delta` is the +/- DPM shows beside those rows, DPM's own baseline (Jayce vs Singed: 49.9% win rate,
  "+3.2%" shown), stored apart from the win rate, named as DPM's wherever it appears and never read as a win rate.
  A hidden browser pane gets no animation frame and dpm.lol's app boots on one: a tiny screenshot after each
  navigation unblocks it. Before storing: `scripts/dpm-validate.ts` (every pool page, roster names including DPM's
  `MonkeyKing` / `Nunu` / `Renata`, no duplicates, Full List counts against `shown`, reciprocal pairs summing to 100%:
  709 pairs, 0.06 points off on average) and `scripts/dpm-compare.ts` (before-and-after counts at the site's
  thresholds, new / lost / weakened counters, largest moves; `--old` reads an archived snapshot). The 2026-10-10 rows
  (4,212) are `data/dpm-history/16.20-2026-10-10.json.gz`. `scripts/dpm-freshness.ts` runs in the daily patch-notes
  workflow: the summary names the data's patch, its collection date and the newest recognised patch. Data from an older
  patch is expected (alan, 2026-10-23: collections are deliberately rare), so the workflow opens no issue and never asks
  for a collection; the site's "older patch" marks carry that information. A failing read of the data files fails the
  step, which is the one actionable case (a broken pipeline, not old data). The runner probe
  (`dpm-probe.yml`, 2026-10-22) was answered with a Cloudflare challenge, so the browser collection stays the method.
  **Kit read** (alan, 2026-10-22; `lib/matchup-read.ts` pure, `lib/matchup-kits.ts` builds the book, `KitRead` in
  `components/EvidenceCards.tsx`, `tests/matchup-read.test.ts`): the Counter card ends with "Kit read · analysis" (General
  Draft Logic styling): which stored kit interactions plausibly explain the DPM edge, read from the v2 kit values and
  champion attributes only (range, poke, waveclear, lane pressure / early curve, reach against a kit with no disengage,
  crowd control against a stored low self-peel, mobility against a catch, tank damage against frontline, burst against a
  target neither durable nor mobile, disengage against an on-demand start, late scaling), each line naming the values it
  rests on; at most three lines in a fixed order, what the kits give the opponent listed beside them, a comparison that
  holds both ways dropped from both sides, and "no clear reason" when nothing is one-sided (sustain, cooldowns and item
  paths are not stored, so never cited). Self-peel is carried only where it was set or the champion is a carry threat in
  the role (a tank's default 0 is "not stored", never "immobile"). The read never sees the win rate, never grades, scores
  or orders anything, and every block says it is a reading, not proof.
  **Historical LCK corroboration** (alan, 2026-10-22, "approved with limits"): the archived LCK 2026 playoff winners
  (`getArchiveResults`, from `pro-builds.json` `games`) are tallied apart as `Counter.archive` ("Historical LCK · n games",
  shown from one game): never establish, lift or caution a counter. Recent pro samples name how many games are on the
  current patch (`ProSample.current`). Pro win rates are never averaged into DPM.

- **Roster**: `data/champions.json` holds every champion in Riot's Data Dragon. Champions added by
  `scripts/sync-champions.mjs` (run by `.github/workflows/sync-champions.yml`; Data Dragon is unreachable from Claude's
  environments) are `rosterOnly: true` with every attribute 0: lockable, searchable and usable as enemies, never
  recommended, never in the pool. Reviewing one means setting its attributes and removing `rosterOnly`. Never type a
  roster from memory. On 2026-10-10 every roster-only champion except Zaahen got attributes and a v2 kit
  (`lib/model-v2/kits.ts`, unreviewed by alan); Yone's kit was approved by alan on 2026-10-16 (60/40 damage split a
  heuristic, setupDependency 0 as for Irelia / Riven / Sylas / Jax); Locke's and Zaahen's on 2026-10-16 from Riot's
  official ability text (`scripts/kit-text.mjs` on a runner, never typed from memory): Locke AP (30/70 heuristic),
  backline access 2; Zaahen's attributes too, no longer roster-only, recommended in Top only (his one Jungle game stays
  pro evidence). Every champion now has a kit. Role audit (2026-10-10): Talon
  also MID, Ziggs also MID, Jayce also MID.

## Gol.gg research rules

- Gol.gg is the primary external source for pro drafts, picks, bans and team stats.
- Gol.gg's patch 16.xx is Riot's 26.xx (alan, 2026-10-12). Every Gol.gg pull (daily refresh, Pro Builds, comp discovery,
  `import-golgg-tournament`, any new importer) stores Gol.gg's spelling and compares through `lib/patch.ts` (`patchKey`,
  `samePatch`), never by string; anything a person reads (site, reports, notes) says 26.xx via `patchLabel`.
- Every source records: URL, type, tournament, team, opponent, series/game, patch, `lastChecked`, `refreshStatus`.
- When a page is re-checked, set `lastChecked` to the date and `refreshStatus: "verified"`, `origin: "golgg-refresh"`.
- A link and claim supplied during review gets `origin: "externally-provided"` (new sources) and a `pendingClaim`
  {claim, providedOn}. It stays `refreshStatus: "not-refreshed"`, `lastChecked: null`, and is never labelled as checked
  by a person, until Claude reads the page itself.
- A pro claim cites only games that directly show that exact claim. "May show it" is not enough: leave the game off
  until it is read. Remove a citation whose game shows something else; don't drop the claim.
- If Gol.gg or the web is unavailable: say the research could not be refreshed, keep the last verified data, leave
  `refreshStatus: "not-refreshed"`, and **never invent tournament data or pretend a refresh happened**.

## Daily pro-data refresh (alan, 2026-10-11; twice a day since 2026-10-12)

- `.github/workflows/refresh-pro-data.yml` runs twice a day, 8:17 AM and 8:17 PM Eastern (alan, 2026-10-12; crons 12:17 / 13:17
  and 00:17 / 01:17 UTC, a gate keeps the one matching New York's offset; schedules sit off the top of the hour because
  GitHub started the 12:00 cron 9 hours late on 2026-10-12) and on `workflow_dispatch`. It reads Gol.gg with plain requests from the GitHub runner
  (it answers there; robots.txt allows these pages) and stops, writing nothing, on any refusal or challenge. Never bypass one.
- Only the tournaments in `data/pro-games.json` `tracked` are requested, by exact Gol.gg name: Demacia Cup Global
  Invitational 2026 and Worlds 2026 (Gol.gg's "Worlds 2026 Play-In" and "Worlds 2026 Main Event", Swiss Stage from
  2026-10-23). The LCK playoffs are a frozen archive. Adding a tournament (2027 or any other) needs alan's approval. A
  tournament marked `complete` is not requested again; the main event is `untilFinal` (finished only by a played final,
  never by a week without listed series). Later Worlds stages without a code change (alan, 2026-10-23): a listed name
  the main event's `discover` pattern matches (stage words only: "Worlds 2026 Knockout Stage", "Worlds 2026 Playoffs")
  becomes its own tracked event (`auto`, id `worlds-2026-<stage>`, `stageEvent`), grouped with every Worlds stage;
  any other Worlds name (a qualifier) is named in the run report, never imported under a guess.
- Newest game first, across tournaments (alan, 2026-10-12; site-wide 2026-10-16): every game list (Pro Drafts, Gen.G,
  Pro Builds, Pinned Players histories, drawer and evidence lists, Meta Recent drafts and Champion Pool through `proGames`,
  date before patch since 2026-10-24) sorts through `newestGamesFirst` in `lib/chronology.ts`:
  date, then the newer patch on a shared date (Gol.gg records no start times), a series kept together in descending game
  order, undated games last, and the series' highest Gol.gg id only as a fixed tie-break, never as time. Never import
  order or tournament priority. Filters only remove rows. `tests/chronology.test.ts`.
- `data/pro-games.json` is the one game-level dataset (Gol.gg game id is the key; sides, winner, picks by role from the
  full-stats page, bans, patch, date, URL). `lib/pro-games.ts` derives drafts, sources and results at load. Games that
  miss a field or contradict their series are rejected and reported as run warnings, never filled in.
- Tournament totals are replaced only when the champion table sums to 10 picks per match-list game and, with every game
  recorded, agrees champion by champion; then `rolePicks` comes from the game pages. Never across patches.
- The updater writes only `pro-games.json`, `meta.json`, `sources.json`, `pro-builds.json` and `build-assets.json`; imported games add no pro-derived
  alternatives (alan: new pro pairings stay Pro Evidence). Derived data follows the games (alan, 2026-10-14): every chart
  and statistic is computed from them at build time, and when data changed the workflow also re-runs comp discovery
  (`scripts/discover-comps.ts`, same rules as the weekly job) and commits `discovered-comps.json` with them. A test that
  reads recorded data must survive new games (synthetic cases use a roster-only `roleBook(champions, [])`); a failed run
  commits nothing and keeps the unverified data as the `unverified-pro-data` artifact. "Last checked" counts only runs
  that ran past the time gate (`lastCheckedRun`, 15 s or longer). It commits as adequate-alan only when verified data changed,
  after test/typecheck/build, then starts `pages.yml`. A supplied game link becomes verified only when its game shows the claim.
- Tests that check fixed Demacia numbers are scoped to the known events; new imports must never be able to break them.

## Pro Builds (alan, 2026-10-12)

- Items, runes, summoner spells and skill order from recorded games on their own page, `/pro-builds/` (sidebar "Pro
  Builds" under Pro evidence; `components/views/ProBuildsView.tsx`, pieces in `components/BuildParts.tsx`). Champion
  rail with search and role, filters for tournament, patch, team and player, and three modes: Games (one player's exact
  setup: full rune page, levels 1–18 grid, overview Start / First item / Boots / Core / Situational / Final, purchase
  timeline, spells with casts, side, result, Gol.gg source), Common build (counts per field against the games that
  recorded it; full rune pages only from complete pages) and Compare (two games side by side with their differences).
  Every selection is in the URL (`champion`, `role`, `game`, `mode`, `a`, `b`, filters); `buildsHref` builds links.
  The rail search also finds players; the tournament, team and player filters are typeable (`PinPicker` in
  `components/PlayerPicker.tsx`) and each can be pinned (alan, 2026-10-12): pins live in this browser's localStorage
  only, one list per kind, list first, and pinned players and teams are starred in the game strip.
  **Pinned Players** (alan, 2026-10-12; `/pro-builds/pinned/`, `components/views/PinnedPlayersView.tsx`,
  `lib/pinned-players.ts`, `tests/pinned-players.test.ts`): Pro Builds' second view (Champions | Pinned players), a
  scouting hub per pinned player: overview list (kept with an empty state when filters leave no game), profile with
  facts, champion history, that champion's builds and the full match history; each game opens the exact Pro Builds view
  (`gameHref`, `player=<id>`). Derived from the build rows only, so newly recorded games appear on their own; never a
  career. **Pinned players in the champion drawer** (alan, 2026-10-13, "personal relevance first, broader professional
  evidence second"; `components/drawer/PinnedPlayers.tsx`, `pinnedOnChampion` in `lib/pinned-players.ts`): the drawer's
  Overview, between Synergy and Pro evidence, and the Builds tab, above the general player list, list the pinned players
  with recorded games on the champion in the role shown ("All roles" only when chosen), most recent appearance first,
  never by game count: portrait, name, team of their latest game, role, games, latest patch, "Builds →"; a player expands
  into their games (tournament, patch, date, opponent, result, role), each opening that exact build (`gameHref`, `from`
  kept), plus their profile. Hidden when no pinned player played the champion. Read from the build rows chunk, loaded
  only when something is pinned. **Match History rows expand in place** (alan, 2026-10-12): a click, Enter or Space on a row opens that game's
  exact build under it (`components/GameBuild.tsx` `GameDetail`, the same component Pro Builds renders: context line,
  spells, rune page, skill grid, item progression and timeline, Gol.gg source, "Open full Pro Builds"); one game at a
  time, named by Gol.gg game id in `?game=` and the profile's player id (`expandedRow`), never by row position, and a
  game the filters stop showing folds and leaves the URL. Never a second build renderer. Profile polish (alan,
  2026-10-12): three levels by spacing and one rule each (`.player-profile`, `.profile-section`), never cards; the
  champion table shows W–L with its sample beside it (`Rate`: "1 game" / "2 games" under 3 games, a faint rate under 5)
  and drops the Role column when every champion shares the role; secondary text is one step larger there than the
  site's smallest; the player browser is one box (search above the list) with a 2px gold selected bar. Players are keyed by Gol.gg player id (pins and the `player=` filter; old name pins migrate once, an old name
  link still matches by name), so same-name players stay apart and a team change keeps one profile.
  **Overview and navigation precedence** (alan, 2026-10-13; `lib/pro-builds-home.ts` `selectionOf`,
  `components/BuildsHome.tsx`, `tests/pro-builds-home.test.ts`, smoke "builds overview"): `/pro-builds/` with no
  champion, game or player is the overview: search (champions and players), All + five roles, a patch selector on
  All patches (alan, 2026-10-13: every Pro Builds entry point shows every patch unless a patch is chosen or in the URL;
  a chosen patch carries into the champion), pinned players (to their profiles), this browser's recently
  viewed builds and recent recorded builds (newest game first, `lib/chronology.ts`; an undated game never jumps ahead),
  each opening the exact game. The rail is the champion browser and carries the patch scope into the champion. URL
  parameters always win (champion and role; a game and player without a champion resolve to that record; a game alone
  lists its builds); links from other features are those parameters. Never a default champion, never a selection
  reopened from storage: recently viewed is shortcuts only. Choosing a champion is a history entry; "← Pro Builds
  overview" and the sidebar return to the overview.
  **Default game** (alan, 2026-10-13; `defaultGame`): within the active filters, the URL's game; else a chosen player's
  newest game (never replaced by a pin); else the newest game of a pinned player on that champion and role (the pinned
  player who played it most recently, by Gol.gg id, any patch); else the newest game. Every other game stays in the
  strip; the existing star marks why. No banner or explanation. An explicit patch is never changed to reach a pin.
  LCK 2026 Season Playoffs builds were backfilled once (`scripts/backfill-lck-builds.mjs`, alan 2026-10-12); their game
  records live in `pro-builds.json` `games`, read by Pro Builds only, never by drafts, priority or totals. The daily
  refresh never requests them.
  The drawer shows only a count, players, latest patch and "View Pro Builds →" (`getBuildIndex`); Synergies and Pro
  Drafts (each pick of a recorded game) link in too. Observed Pro Evidence only: it never scores and never touches saved
  pairings, rankings, Comp Check or pool tiers.
- **Item changes since the game** (alan, 2026-11-10; `lib/item-history.ts`, `components/ItemChanges.tsx`,
  `scripts/item-history.ts`, `tests/item-history.test.ts`, smoke "builds: an older game"): `data/item-changes.json` is the
  Summoner's Rift item history, one record per item per patch (Data Dragon id, patch, type, mode, Riot's source and exact
  lines). `changes` is generated from `patch-notes.json` (never hand-edited; the test keeps them in step), `external`
  holds earlier changes (Opportunity removed in 26.9, alan's claim, pending until the runner reads Riot's page), `ids`
  are Data Dragon ids the runner looked up. The daily patch-notes workflow regenerates, verifies and commits it. Type
  follows Riot's stated intent; mixed or unstated is "Changed", plain one-way stat lines with Riot silent read as buff /
  nerf (`basis` names which). The live patch is the newest stored patch notes. A change counts when its patch is after the
  game's (numeric order) up to the live patch, or a same-patch mid-patch update dated after the game. Each changed item
  gets a corner mark that opens what changed (patch, Riot's before / after, Riot's link); the build keeps every item as
  bought and says once "Historical build · Played on 26.18 · Current patch 26.22. N items have changed since this game",
  says which patches' notes are missing instead of calling the build checked, and names a data-quality flag when a game
  holds an item its history says it could not (bought after its removal). Common builds read each item against the
  games that bought it, each on its own patch. Items only; never a replacement item, never a score.
- **Matchups** (alan, 2026-11-12; `laneOpponent`, `matchups`, `matchupHref` in `lib/pro-builds.ts`,
  `tests/build-matchups.test.ts`, smoke "matchups:"): each build's lane opponent is read only from its own game's
  ten-champion record (both sides' picks by role, Gol.gg's role table): verified when the record puts the build's champion
  in its role and side, names the other side's champion in that role, and the opposing player's build (when recorded) is
  that champion; otherwise `opponentUnknown` with the reason, shown as "Not verified" / "lane opponent not verified",
  never guessed from draft position or the rest of the enemy team. Recent pro builds' Opponent column leads with the
  opposing champion (portrait, name; player · team below, phones keep portraits and names); a click opens that champion's
  builds against it (`?vs=<champion>`, patch carried). On a champion page `vs` is the Matchup menu (typeable, opponents
  faced within the other filters with build counts), combines with tournament, patch, team and player, shows "N of M
  builds", the title reads "Champion vs Opponent", the open game's header offers "Builds vs X", and Clear filters drops
  it. Observed Pro Evidence only: no build data, score or order changes.
- A rune page with only the keystone (`missing: ["full rune page"]`) shows the keystone and says the full page is
  unavailable; never fill in the rest.
- **My Role** (alan, 2026-10-12; `lib/my-role.ts`, `tests/my-role.test.ts`): Draft Room's "I'm playing" selector is the
  user's own role, saved in localStorage, never the role being picked. My slot gets a gold name and a "You" tag; when
  its champion is locked, the bar and the slot link to Pro Builds with champion, role (every patch) and `from` (the whole draft, enemy row, picked role and filter), which "Back to Draft Room" restores. "Open Pro
  Builds when I lock" (localStorage, off by default) navigates only on a confirmed lock of a new champion in my role that
  has recorded builds. From Draft Room, a champion and role without builds is an empty state, never another entry.
- `data/pro-builds.json`: one record per player per game (Gol.gg game id, side, role, player and Gol.gg player id,
  spells, final inventory slots, rune page, `skills` as one letter per ability point, purchase log `[seconds, item, buy|sell]`,
  `missing` for anything Gol.gg did not give). Read by the daily refresh from the game page (player ids) and Gol.gg's
  build answer (`POST /game/ajax.build.php`, the request the Builds tab makes; not disallowed by robots.txt), at most 45
  games a run (`scripts/golgg/builds.mjs`). A game with no builds yet goes in `unavailable` and is asked again after 3 days; a game whose builds name a missing field (Gol.gg publishes a fresh game's stats before its skill order and purchase timeline) is re-read every 3 days for 3 weeks from its date and replaced only by a fuller answer (alan, 2026-10-13). The post-deploy smoke checks the exact setup on the newest game with a recorded timeline and that a partial record says so.
- `data/build-assets.json`: names, icons, item stats and ability max ranks per game patch, from that patch's Data Dragon
  files (CommunityDragon for stat shard names), only for ids the builds use; ids a patch does not name are `unnamed`.
  Icons load from Data Dragon's CDN at the game's version, like champion icons; nothing is stored in the repo.
- One game shows exactly that player's setup; Start / Boots / Core / Later are read in order from its purchase log and
  labelled as such; Final is the end-of-game inventory, never the purchase history. "Common" counts games in the chosen
  scope (keystones, items, boots, max orders, spell pairs) and names the scope; it is never one player's build and never
  "optimal". The skill grid shows only recorded levels; max order uses Data Dragon max ranks.
- The data loads as its own browser chunk when a drawer opens (`lib/pro-builds-bundle.ts`), not in every page.
  `tests/pro-builds.test.ts` holds parsing, mapping, integrity and the refresh step.

## Player portraits (alan, 2026-10-12)

- Professional players show a photograph in Pinned Players (rail, list, profile header), Pro Builds (player filter
  options and trigger, game strip, game header, the chosen player's chip in every mode) and the Gen.G roster list,
  through one component, `components/PlayerAvatar.tsx` (`xs` 20 / `sm` 24 / `md` 36 / `lg` 48 / `xl` 104 px, the
  `--avatar-*` tokens; width and height fixed in markup, so nothing shifts while it loads). Without a checked photo it
  shows the player's initials: never a champion icon, never a generated image, never another player's photo.
- `data/player-portraits.json` (`PlayerPortraits` in `lib/schema.ts`) is the one library, keyed by Gol.gg player id:
  `provider`, name, team, `file` (`assets/players/<id>.webp`), the page it came from (`source`), `original` URL and
  width, the crop in original pixels and `checkedOn`. Two providers: `commons` (Wikimedia Commons files under a free
  license, CC BY / CC BY-SA / CC0 / public domain, with license, author and photo context; credit "Photo: author,
  license, via Wikimedia Commons") and `dpm.lol` (alan's decision, 2026-10-12: dpm.lol's pro profile photos,
  `https://dpm.lol/esport/players/<handle>.webp`, fetched on his Mac because dpm.lol challenges Claude's environments;
  dpm.lol states no reuse license, so the credit says "Photo via dpm.lol" and the Disclosure says none is claimed).
  dpm.lol's generic `nopicture.webp` is not a photo; a dpm.lol page for the handle on another team is not the player.
  Credits are in the library and the Pinned Players "Photo credits" Disclosure; the avatar has no tooltip (alan, 2026-10-13). No team logos here (the Finals hub is the one exception, below).
- A portrait is added by hand and only when the photo is the same person: `scripts/find-player-portraits.mjs`
  (separate from the match refresh, never run by it; a missing photo never fails an import) matches each recorded
  player to a Wikidata League of Legends player item by exact handle, reads the Commons license metadata and writes
  candidates to `reports/` (ignored by git) for review; a handle two players share (Effort) is left out.
  `scripts/build-player-portraits.mjs [--from dir]` crops and resizes each listed file to a 208px webp and regenerates
  `lib/player-portrait-images.ts` (static imports, so the files are hashed under the base path). Never commit an
  unlisted file. Runs on a GitHub runner or alan's Mac (Commons is unreachable from Claude's cloud environments).
- `tests/player-portraits.test.ts`: every entry names a recorded player id, license and source checks, files and image
  map agree and stay small, the fallback has no image, the rendered avatar has fixed size and a credit.

## Patch Notes (alan, 2026-10-12)

- `/patch-notes/` (sidebar "Patch Notes", under Meta / Research): Riot's official League of Legends patch notes from
  26.16 on, Summoner's Rift drafting content only (champions, items, runes, systems, mid-patch updates, gameplay bug
  fixes). TFT, ARAM / ARAM Mayhem, Arena, League Classic, skins, events, esports and client sections stay out and are
  listed per patch (`excluded`). Latest patch by default, prev / next, search, kind and champion filters (a champion
  shows its whole history), Compare patches (changes after `from` through `to`) and "What's changed since 26.16?".
- `data/patch-notes.json` (`PatchNotes` in `lib/schema.ts`) holds Riot's facts only: every line keeps Riot's full
  `text` and the exact `before` / `after` around its "⇒"; a value Riot didn't write is left out, never filled in or
  computed. Riot's reason is `context`. Champion buff / nerf / adjustment / rework follows Riot's stated intent:
  `categoryBasis: "reviewed"` once a person checked it (26.16–26.20 on 2026-10-12, 26.21–26.23 on 2026-11-28 after
  alan found plain buffs shown as "Adjusted"), `"riot-wording"` when the daily check classified it from Riot's
  present-tense intent, `"stat-lines"` when Riot states no direction and every line is a readable value moving the
  same way (`championRead`, `lineDirection` in `scripts/riot/normalize.mjs`). Both directions stated, wording beside
  a line that reads the other way, a fix / QoL note or any unreadable line stays "adjustment"; history ("his buffs
  from 26.21") never counts. A new patch keeps the reader's call until its own review.
- **One patch, two spellings**: Riot writes 26.16, the client / Data Dragon / Gol.gg write 16.16. `lib/patch.ts`
  (`parsePatch`, `patchKey`, `comparePatch`, `samePatch`, `shortPatch`) is the one normalizer. **One label site-wide**
  (alan, 2026-10-12): every page, filter, drawer, tooltip, note and report shows Riot's 26.xx (`patchLabel` at display);
  16.xx never appears in the UI. Pro data, Data Dragon versions and Gol.gg URLs keep their own spelling; `?patch=` takes
  either and writes 26.xx. The smoke job checks the main pages for a stray 16.xx.
- Draft implications (`lib/patch-implications.ts`) are analysis, labelled as such and folded under each champion
  change, apart from Riot's facts: saved pairings, pool tiers, recorded pro games before / after the patch and tournament
  presence by event patch. **A patch never changes saved pairings, pool tiers, recommendations or any score.**
- Shared lookups (`lib/patch-changes.ts`, compact index `getPatchIndex()`, also `DrawerData.patches`): `changesFor`,
  `changedSince`, `patchHref`. The champion drawer's "Patch changes" block and the hover card's latest-patch line use
  them; `components/ChangedSince.tsx` (`ChangedSince`, `PatchTag`) is the "Changed since this game" control for Pro
  Builds. It never calls an old build current or optimal.
- **Kit review queue** (alan, 2026-10-22; `lib/kit-review.ts`, `scripts/kit-review.ts`, `tests/kit-review.test.ts`): a
  champion change touching crowd control, mobility, range, damage type or mechanics (a rework flags every line; plain
  number tuning and presentation lines never) flags that champion's stored attributes and kit values: "Kit values to
  recheck" (analysis) under the entry on Patch Notes and in each patch-notes run summary, with the changed lines, the
  stored values and what to recheck. Never a new value, never an edit to a kit, attribute, coefficient or ranking; a flag
  leaves the queue only through alan's decision in `data/kit-review.json`.
- Daily check: `.github/workflows/refresh-patch-notes.yml`, 8:47 AM Eastern (crons 12:47 / 13:47 UTC, same offset gate as the pro refresh) and
  `workflow_dispatch` (dry run, force). `scripts/refresh-patch-notes.mjs` reads Riot's patch-notes tag page and each
  tracked patch page from the runner (leagueoflegends.com is unreachable from Claude's environments; robots.txt allows
  it), re-reads a patch only when it is new or its article revision changed, and writes `data/patch-notes.json` only
  when Summoner's Rift facts changed (an edited entry gets `corrected: true`). It stops on any refusal or challenge and
  never removes an archived patch. Commits as adequate-alan after test / typecheck / build, then starts `pages.yml`.
  Parser fixtures: `tests/fixtures/riot`, tests: `tests/patch-notes.test.ts`.

## Weekly Comp Library discovery (alan, 2026-10-12)

- `.github/workflows/discover-comps.yml` runs Sundays at 9:17 AM Eastern (cron 13:17 and 14:17 UTC, same New York gate as
  the daily refresh) and on `workflow_dispatch`. It downloads nothing: `scripts/discover-comps.ts` reads the lineups the
  daily refresh stored for the tracked tournaments (`data/pro-games.json`), runs `lib/comp-discovery.ts` and writes only
  `data/discovered-comps.json` and `reports/comp-discovery.md`, committing (after test/typecheck/build) only when the
  library data changed, then starting `pages.yml`. The report is also the run summary and an artifact.
- **Reviewed decisions** (alan, 2026-10-16, "Comp Library audit with Worlds games"; `data/comp-review.json`,
  `CompReview` in `lib/schema.ts`, `tests/comp-review.test.ts`): changed only when alan approves. `proSwaps`: a champion
  pro teams played in one slot of a comp (2+ series), shown as "Pro swaps · observed" ahead of the slot's General Draft
  Logic swaps and in the comp's observed list with every game, series, teams and patches ("small sample" under 3
  series); a supported alternative, never the established pick, never the comp's lineup. `supporting`: recorded lineups
  (LCK archive included) filed with a comp's observed variations. `historical`: "<champions> last seen <patch>" on a
  comp whose slot champions pros stopped picking; derived from the records, hidden once they are picked on the newest
  patch, never a removal. Wukong and Camille (Cloud9, Dive · Kalista) stay observed variations; Ezreal + Karma stays a
  candidate until a second team plays it; Stable Top + Carry Bot and Jax Skirmish stay separate comps (alan, 2026-10-16). Named
  variants (`variants`): a comp shown inside its parent's card with a Main | variant switch, still its own comp for
  Draft Room links (Weakside Tank inside Protected Hypercarry, 2026-10-16). Yunara Protect is "Pick · Protected Yunara"
  (id `yunara-protect` kept). `heldChampions` (Locke, Zaahen; alan, 2026-10-16 / 2026-10-17): their lineups are read
  and may join an existing comp (variation or replay, Observed Pro Evidence), never open a new comp or count toward one
  ("Awaiting review" in the report); swaps only ever come from `proSwaps`. `namedVariations` (2026-10-17): one lineup
  filed under a comp with a name, alan's approved note and the comp check's read, plus `supporting` lineups that play
  the same way ("Plays the same way"); Shopify's Ornn + Jarvan IV under Protect + Front-to-back · Yunara (FlyQuest
  beside it), LGD's Jax + Aphelios under Speed-Up Skirmish. `held` (2026-10-17): lineups alan kept as evidence only
  (Front-to-back + Split · Yunara, Team WE + FURIA, shared core Sejuani / Akali / Yunara / Lulu; Cloud9 Zaahen Yunara;
  Dive · Xayah; Pick + Front-to-back · Syndra; KT's Scaling + Front-to-back · Yunara): filed
  under no comp, and a later lineup closest to one is listed under it in the report ("Held candidates") to reconsider
  with new independent series; never auto-added. A hold never takes a lineup the library already files. `families`
  (2026-10-17): a light grouping of distinct comps (Yunara protection: Pick · Protected Yunara, Protect + Front-to-back ·
  Yunara, Protect · Yunara); each card names its family and links the others, nothing merges. Not every Yunara + Lulu
  lineup belongs under Pick · Protected Yunara.
- Deterministic and idempotent, no model calls; every threshold is in `DISCOVERY`. Each lineup joins the closest
  observed shell or discovered comp: five same champions = existing (a replay), same primary identity with 3+ shared
  champions, or same primary + secondary with 4+ roles doing the same job and 2+ shared champions = an observed
  variation, otherwise a new group. Templates never take observed lineups. **Discovery proposes, alan adds** (alan,
  2026-10-17, permanent): a new group that passes every check (the comp check reads all five champions, finds an
  identity and no major weak point, the identities don't clash, and it has 2+ games from 2+ teams with the same strategy
  or a primary identity no observed library comp has) is listed under "Ready for approval" and joins the library only
  once its id is in `comp-review.json` `approvedComps`; the daily refresh and the weekly run never promote a comp on
  their own. Two teams are necessary, not sufficient: a game counts toward a new comp only when its own read has the
  same primary and secondary identity and 4+ roles doing the same job (`DISCOVERY.sameStrategy`); four shared
  champions with a fifth that changes how the team wins is not the same comp (Team WE's Yorick split vs FURIA's Olaf
  skirmish, held 2026-10-17). Approved comps and variants keep receiving new verified games as replays and variations. A comp's title names only a champion every lineup behind it plays (`compTitle`: the first lineup's main carry, else a shared champion, else none; alan, 2026-10-26), and alan's name on approval wins (`approvedComps.name`: "Front-to-back + Zone Control · Viktor"). alan's own win condition (`approvedComps.winCondition`, Viktor 2026-10-26) leads the card, the comp check's stays in Details. Swiss review of 2026-10-26: Viktor approved, LYON's Galio + Wukong lineup under Protect · Yunara and Movistar KOI's Diana lineup under Stable Top + Carry Bot as named variations; the Cassiopeia early-tempo pair (not filed under Objective Zone) and the Akali and Camille dive proposals held for their own reviews. Dive review of 2026-10-26: no universal Dive archetype (dive comps stay separate cards, defined by how they start and follow up a fight); "Dive · Orianna follow-up" approved (Bilibili's card, Top Esports' lineup, KT Rolster's and Cloud9's front-to-back named variations: a support starts, divers follow, Orianna and a ranged carry follow up); FURIA's Jarvan IV and HANJIN BRION's Wukong drafts named variations of Dive · Kalista; the Akali pair moved to `held`; Dive · Xayah stays held until proactive Rakan dive, counter-engage and the Orianna / Xayah / Rakan wombo lineups are told apart. Xayah review of 2026-10-27: "Dive · Xayah" approved (Karmine Corp's Renekton / Qiyana card, Shopify Rebellion's Zaahen + Pantheon and JD Gaming's Jax + Nocturne as named variations: top / jungle threats and Rakan reach the backline, Xayah deals sustained damage and needs less protection) and `limited` (`approvedComps.limited`: only its reviewed drafts and exact replays file under it; a lineup it would take is listed in the report as close, filed nowhere); an approval stands in for the evidence count, never for a major weak point or a clash. HANJIN BRION's Malphite and Karmine Corp's Kennen + Jarvan IV drafts stay under review, JD Gaming's K'Sante and FURIA's Ornn + Wukong drafts stay proposals (strong engage tools never prove a team waits to counter-engage), RED Canids' and Team Vitality's wombo filings unchanged. Dive (reaching and collapsing on priority targets) and wombo (overlapping abilities in a grouped fight) can overlap but are not interchangeable; several fight starters never make a comp wombo.
  Everything else is "Proposed comps for review" in the report. Win/loss never decides. Additions are sticky (a comp
  that later fails is listed in the report, never removed), except a comp alan returns to `held` or sends back to
  "Ready for approval" (`pendingComps`). Passing the checks earns a review, never a card. The library collects distinct,
  repeatable strategies, not lineups (alan, 2026-10-24): an existing strategy with other champions is a variation, and
  one verified game is enough to document a named variation, never a comp. A lineup the review files (`supporting`,
  `namedVariations`, `reviewedLineups`) never opens a comp or returns to review; it may still join one. Skirmish + Pick ·
  Lucian was declined: Cloud9's Rumble / Syndra game is an Objective Zone variation, Team WE's Galio game the named
  "Galio engage · Team WE" under Stable Top + Carry Bot. Protect · Cassiopeia was folded into the Yunara protection family (2026-10-24): its three
  games are separate named variations of Protect · Yunara (Peel + poke · BNK FearX, Ryze variation · BNK FearX, Galio
  engage · Karmine Corp), each with its own lineup and tradeoffs; Yunara + Lulu alone never makes two drafts the same.
- **Archetypes** (alan, 2026-10-25, Protect · Yunara pilot only; `archetypes` in `comp-review.json`, `Archetype` in
  `lib/comp-library.ts`, `tests/comp-review.test.ts`): two levels, a parent archetype and its named variations; families
  stay cross-links, never a third level. An archetype is defined by its win condition (Protect · Yunara: enable Yunara
  to carry teamfights), never by shared champions; its typical jobs (main damage, two peel sources, someone in front,
  waiting for the enemy) are what the plan usually needs, and each row shows from the comp check whether it keeps,
  replaces, shares or gives each one up (`jobReads`, `lineupJobs`), plus how it enables the carry (`via`: peel, zone
  control, frontline, proactive engage), its tradeoff, its sample ("1 game") and, expanded, its lineup and games. The
  core comp's card is the parent (full row on desktop); a member comp (Protect + Front-to-back · Yunara, shown as
  "Protect + front-to-back · Team Vitality") keeps its id, filings and Draft Room link but has no card, and `#<id>`
  opens its row. A filed lineup whose plan is ambiguous goes in `review` (Shopify's Ornn + Jarvan IV, read front-to-back
  + scaling): shown apart, never counted. Every game is listed once in the card. Carry-specific for now (Protected
  Hypercarry and Protect + Skirmish · Aphelios stay separate); Lucian + Milio, Dive and Ryze families each need their
  own review, and Objective Zone, Stable Top + Carry Bot and Jax Skirmish stay separate. A shared bot lane alone never
  files a lineup (`relation` needs the same identity in the other roles); K'Sante / Jarvan IV / Cassiopeia stays under
  Objective Zone because its own read is the same skirmish + tempo plan with four of five jobs alike.
- **Comparison and discovery** (alan, 2026-10-26; `CardEvidence`, `strategiesOf`, `championsOf` in `lib/comp-library.ts`,
  `tests/comp-library-browse.test.ts`, smoke "comps:"): every archetype row, the core first, shows its five champions at
  once (those that differ from the core in full colour with a gold ring), its sample, its own difficulty (the comp check's
  read, never the core's carried over; the card shows the range) and one line on how it differs (the job read); jobs,
  notes, reads and games stay behind Details. A row's champion opens the drawer and hover card on that lineup. Each card
  names its evidence (curated / discovered / template, its lineup's games, every filed game by game, series and team,
  the newest game; a lineup under review is never counted): drafts that were played, never proof a comp works. Filters:
  search (champion or comp name, filed lineups included and named on the card), Type, Difficulty, Strategy (identity
  tags mapped to the comp check's identities, never a reclassification) and Sort (easiest first, newest game, most
  games), all in the URL, written in place. A link to a comp (`#id`, nested or variant) clears filters that hide it.
- Discovered comps render as Pro cards in Comp Library (`lib/comp-library.ts`); their identity, jobs, win condition,
  strengths, weak points and difficulty are the comp check's read (General Draft Logic, labelled "Comp check read" in
  Details). Observed variations of any comp sit behind "N observed variations". The page shows "Library reviewed" (last
  successful run, GitHub's public Actions API) and "Last addition" (stored `lastAddition`). Never hand-edit
  `discovered-comps.json`; tests in `tests/comp-discovery.test.ts`.

## Locked saved pairings (enforced by `tests/locked-conclusions.test.ts`)

Change these only when alan explicitly says so, then update the test in the same commit.

- Corki → Nami. Alistar is a pro pairing only (Pro Evidence, never saved, never scored as saved).
- Caitlyn → Bard / Karma.
- Sivir → Lulu. Karma is the observed playoff / tempo alternative; alternatives Karma, Bard, Rakan, Seraphine.
- Ezreal → Karma. Alternatives Seraphine, Bard, Milio, Neeko, Nautilus; never the default.
- Yunara → Lulu. Braum is the anti-dive option.
- Ziggs → Nautilus / Leona preferred; Camille and Alistar are saved alternatives (alan, 2026-10-10). No Bard, no Karma.
  Pyke is a pro pairing only; Camille's LCK game stays Pro Evidence beside her saved alternative.
  General Draft Logic: "Ziggs needs reliable engage or catch somewhere else in the composition if support is not providing it."
- Xayah → Rakan. Kalista → Renata. Zeri → Yuumi.
- Viktor also plays BOT (alan, 2026-10-10): Leona + Nautilus joint preferred, Camille an alternative; his MID record is separate.
- Mel → Alistar / Pyke / Leona (preferred), alternatives Karma, Bard, Neeko, Nautilus (alan, 2026-10-10).
- Kai'Sa → Nautilus + Rakan joint preferred, Alistar an alternative; Aphelios → Thresh + Lulu joint preferred, Milio an
  alternative (alan, 2026-10-10). Kai'Sa + Rell is not saved. Every BOT pool champion has a record (`tests/locked-conclusions.test.ts`).
- Joint preferred supports for bots outside the pool (alan, 2026-10-10; Synergy preferences, not Pro Evidence): Draven,
  Samira, Tristana → Nautilus + Rell; Kog'Maw → Lulu + Milio + Braum; Smolder, Vayne → Lulu + Milio; Nilah → Rakan + Seraphine; Senna → Tahm
  Kench + Seraphine; Swain → Nautilus + Leona (Seraphine a plain alternative); Twitch → Lulu + Yuumi; Varus → Karma +
  Nautilus; Yasuo → Rell + Alistar.
- Ahri ↔ Vi are each other's primary. Yone (mid) ↔ Maokai and Yone ↔ Sejuani are saved pairs, both ways. LeBlanc ↔ Lee Sin is saved (LeBlanc a
  secondary mid for Lee Sin; Lee Sin LeBlanc's only partner).
- Every MID / JUNGLE / TOP pool champion has a record (alan, 2026-10-10): Poppy → Orianna + Syndra; Vex → Jarvan IV +
  Sejuani; top flex blind grades Dr. Mundo B, Gragas B, Galio B-, Jax B-, Varus C+, Fiora C+, Anivia C.
- One saved alternative for each record that had none (alan, 2026-10-10; `SAVED_ALTERNATIVES` in the locked test):
  Draven, Samira → Alistar; Kog'Maw → Tahm Kench; Nilah → Rell; Senna, Smolder → Karma; Tristana → Lulu; Twitch →
  Milio; Varus → Bard; Vayne → Braum; Yasuo → Nautilus. Yone → Wukong; Maokai, Wukong → Orianna; Sejuani, Trundle →
  Syndra; LeBlanc, Sylas → Jarvan IV; Aatrox → Ahri; Xin Zhao → Yasuo; Twisted Fate → Nocturne; Poppy → Viktor; Vex → Vi.
- Skarner + Locke is the current pairing. Azir + Skarner is an earlier-2026 tendency only, never the current Gen.G default.

## User-facing copy

- The site never names Claude, AI or how a recommendation was produced (alan, 2026-10-10). Vocabulary: **Saved
  synergy** (alan's confirmed preferences), **Proposed synergy** (unconfirmed kit-based recommendations), **Pro pairing**
  (supported by recorded professional games). Confidence and source distinctions stay. Attribution belongs in code
  comments, internal data notes and docs only. Follow-up alan floated: shorten the "Proposed · kit-based" badge to
  "Proposed", with the tooltip carrying the distinction.

## Design review with Impeccable (alan, 2026-10-11)

Impeccable (github.com/pbakaus/impeccable) is the design-review method for frontend work. Audit finds what is
inconsistent, critique finds what is ineffective, polish improves what already works.

- **Check availability first.** Only invoke an Impeccable command after verifying it is available in the current
  environment. If it is not, say so plainly; never substitute a generic review and call it Impeccable. Claude's cloud
  environments can't reach the npm registry, so `npx impeccable install` and the plugin route fail there; clone the
  GitHub repo and run its bundled launcher (`plugin/skills/impeccable/scripts/impeccable context|detect`) and reference
  files instead, and state that route in the report. Nothing from Impeccable is committed to this repo except `PRODUCT.md` at the root (product facts from `/impeccable init`, alan 2026-10-11: audience, purpose, constraints, WCAG 2.2 AA target; no visual rules), which the launcher loads for every audit, critique and polish.
- **`/impeccable audit`** (technical assessment): use when evaluating an existing page, introducing major UI changes or
  hunting inconsistencies across components. Covers spacing, typography, alignment, responsiveness, accessibility and
  design-system consistency. Run before significant redesigns and after substantial frontend changes to catch
  regressions. Not for minor text edits, data updates or backend-only changes.
- **`/impeccable critique`** (design and usability): use when judging whether a layout communicates and supports the
  drafting workflow: hierarchy, density, navigation, readability, usability. Run when adding pages, restructuring
  layouts or choosing between competing approaches. Focus on whether the design works, not only whether it looks polished.
- **`/impeccable polish`** (targeted refinement): after functionality and layout are settled. Refine spacing, type,
  color, borders, alignment and interaction states selectively; preserve the design language and density.
- **Workflow for major frontend changes:** audit → critique where layout or hierarchy is in question → structural or
  functional changes → polish → validate against this design system and run the tests (unit, typecheck, build, smoke,
  screenshots in both themes at desktop, tablet and phone). The commands are complementary, not mandatory for every task.
- **Principles:** never redesign whole pages without clear justification; consistency, readability, density and
  usability before decoration; preserve branding, functionality and architecture; no unnecessary whitespace, animation,
  gradients or visual complexity; weigh each finding against what the site is for instead of implementing every
  recommendation.

## Hosting and security

- Static export only (`output: "export"`, base path `/lol-drafting` in `lib/site.ts`), deployed by
  `.github/workflows/pages.yml` on every push to `main`. No server runtime: no middleware/proxy, API routes, server
  actions, `next/headers` or server `searchParams`; pages read URL filters with `useSearchParams` in a client view.
  `tests/static-site.test.ts` enforces this.
- The site is public by alan's choice (2026-10-10): there is no login, and every page and its data can be read.
  Don't add fake client-side password protection.
- Data files are read at build time by `lib/data.ts` (`server-only`); nothing goes in `public/`.
- Never commit `.env*` files, secrets or tokens.

## UI

- **Don't make pages busier with each feature** (alan, 2026-10-11). New data should make existing elements more useful
  through hover (ChampionHoverCard), expansion (`components/Disclosure.tsx`, row detail) or the drawer, not a new
  permanent panel. Explanatory footnotes, method notes and research sections go behind a Disclosure.
  Folding must not hide evidence a drafting decision rests on: a recommendation's reasons, its pro evidence and
  counters, warnings and Comp Check stay visible; a collapsed section always shows its count in the summary.
- **The 2026-10-11 design is the baseline** (alan, PR #59). No broad redesigns and no changes for visual novelty.
  Before a UI change, say how it helps a drafter (usability, density, consistency, clarity); if it doesn't, skip it.
  Use Impeccable audit / critique / polish for targeted refinements (see above). Data, calculations and features stay.
- Design system (2026-10-11 cleanup): `app/globals.css` is one consolidated file (tokens → base → shell → type →
  primitives → interaction → pages → motion). Extend a primitive before adding page CSS; no inline `style` for spacing.
  Uppercase only for page titles (h1) and role codes; every other label shares the sentence-case `.label` style. Source
  links carry their refresh status in the tooltip; only a pending external claim is marked inline ("· pending").
  Every page that shows champions wraps them in `ChampionProvider`, so hover card, drawer and mobile sheet match.
  Contrast (Impeccable pass, 2026-10-12): every text token, `--text-faint` included, is at least 4.5:1 on the page
  surfaces in both themes, and the light focus ring is deep champagne (3:1 minimum); express a quieter state with a token
  colour, never by stacking opacity on faint text. On phones each team row fits 390px without scrolling (the slot being
  picked fills the row) and every locked slot keeps its own Change button.
  Risk tags use the caution amber; oxblood is enemy and Counters only. No eyebrow labels, hero-metric strips or side
  stripes thicker than 1px (Impeccable craft floor), except the Pro Drafts draft-side strip below.
- **Champion drawer** (alan, 2026-10-12, "interactive scouting panel"; `components/ChampionDrawer.tsx`, tabs in
  `components/drawer/`, helpers in `lib/drawer.ts`, `tests/champion-drawer.test.ts`): one shared drawer for every page.
  Sticky header (portrait, name, role, pool tier, role switches, expand control), tabs Overview | Synergies | Pro |
  Builds | Patch (the last tab is remembered for the next open), 440px on desktop (`.drawer.wide` 720px, localStorage
  `drawer:wide`), full-width sheet on phones. Less visible at once, more on demand: a partner row opens the pairing in
  place (`PairingView`: saved status or proposed reason, alan's read when it names the partner, draft logic from
  attributes, tradeoffs, the recorded games with both, "View <partner>", "Draft this pair" outside the room) with its
  own history entry, so browser Back and "Back to <champion>" return to the champion; a recorded game expands into its
  compact detail (both drafts when recorded, side, result, bans, Pro Drafts and the player's build); a patch bar or
  patch button shows that patch's exact statistics and sample; an observed pairing shows the games behind it; a patch
  change expands to every Riot line and reason. The footer is context-aware (`drawerActions`, `DrawerContext` passed by
  each page through `ChampionProvider`): never "Use in Draft Room" inside the Draft Room (locking stays the row's own
  action; Pro Builds links carry `from`), Pro Drafts leads with "Inspect this game's build" for the open game, and no
  page links to itself. Never a second build renderer: the Builds tab is a gateway (counts, latest patch, recent
  players, exact-game links). Every tab keeps the three layers in separate blocks.
- **Pro Drafts side strips** (alan, 2026-10-11): each row has a 3px strip on its far left, `--team-blue` / `--team-red`
  for the side recorded for that game (`ProDraft.side`, from the Gol.gg game page via `data/pro-games.json`; stored LCK
  drafts inherit it from their game source's `sides`, backfilled once on 2026-10-11 by `scripts/backfill-lck-sides.mjs`,
  which is not part of the daily refresh), neutral `--border-strong` when no side is recorded, with the side named on hover. The side comes from
  each game, never from team identity, listing order or which team is named first (`lib/draft-side.ts`,
  `tests/pro-sides.test.ts`); filters keep each row's side. Both sides of a game pair blue first.
- **Pro Drafts match browser** (alan, 2026-10-13; `groupGames` in `lib/draft-side.ts`, `tests/pro-sides.test.ts`, smoke
  "pro drafts"): one game is one visual unit. Each game is a `<tbody class="game-rows">` holding its blue row then its
  red row under one shared game cell (`rowSpan`; stage and game number, then tournament short name, patch and date),
  then the team cell (side strip, team name, W / L `.res` tag) and the five picks (28px `--icon-row` portraits, role
  only in the header). No opponent, read or source columns: a game a filter shows from one side keeps its game cell and
  says "vs Opponent" under the team; read notes and Gol.gg sources live in the open game's panel. A stronger rule
  separates games, none sits inside one; the whole game tints on hover, the open game is gold, and the inspected
  team's name is gold in the table and the panel. The toolbar counts games (team drafts in the tooltip) and the
  freshness line is one compact line (`ProFreshness compact`, details in its tooltip). Below 760px the same markup
  reflows into a match list (game line, two team lines with portraits only; names in the hover card and drawer). On phones (alan, 2026-10-24) the games scroll with the page (no inner scroll box), off-screen games skip layout
  (`content-visibility`), the menus fold behind one Filters button (count, Clear and pinned chips stay out), hover tints
  only where a pointer hovers, rows are memoized (`GameRows`) so a tap re-renders only the changed games, and the tapped
  game keeps its place when an open game above it folds.
  Rows carry no side tooltip (alan, 2026-10-13: the strip already says it); a visually hidden "Blue side:" / "Red
  side:" in the team cell names it for screen readers, and the open game labels each team's side. Champion hover cards
  stay. **Pins** (alan, 2026-10-13): Team, Champion, Tournament and Series are typeable `PinPicker`s
  (`components/PlayerPicker.tsx`, kinds `team` / `champion` / `event` / `series`); Role stays a `Select`. Team and
  tournament pins are the same localStorage lists Pro Builds uses (tournaments by event id; the URL keeps the name);
  champion and series pins are `pro-drafts:pinned-*`. Pinned items lead their menu, appear as one quiet line of
  one-click filter chips under the menus (only when something is pinned), and a pinned team is starred in the table.
  **Gol.gg-style rows** (alan, 2026-10-16; `bansOf`, `pickedFirst`, `banPhases`, `newSince` in `lib/pro-drafts-game.ts`):
  under each team name its five bans as small muted 20px portraits (Gol.gg's order, split 3 | 2 as Gol.gg draws the ban
  phases), picks stay the larger interactive portraits; bans stay compact in the open game too. A "1st pick" tag marks
  the team carrying Gol.gg's First Pick mark (alan, 2026-11-07: quieter than W / L, which leads; both sit in fixed slots
  at the right of the team cell so the result lines up row to row; "1st" on phones only, for width) (from the game record, LCK archive records included), never inferred; an
  unmarked game shows none and the open game says so. A Stage menu appears once a tournament with several stages is
  chosen. Worlds games this browser had not seen on its last visit get a "New" marker and a toolbar count
  (localStorage `pro-drafts:seen-worlds`, kept for the visit in sessionStorage; the first visit flags nothing), and the
  games the latest refresh added are always marked too (alan, 2026-10-31; `latestBatch`, the newest import day,
  `checkedOn` on the game record).
- **Player names** (alan, 2026-11-02; `gamePlayers` / `playerOf` in `lib/pro-drafts-game.ts`, tests in
  `tests/pro-drafts-game.test.ts` and `tests/pick-order.test.ts`): each pick in Pro Drafts names its player (Gol.gg's
  name from the recorded builds, `data/pro-builds.json`) as a quiet line under the champion in the game rows (hidden on
  phones with the champion names), the open game's Composition and Draft order, and a Player breakdown in the Pick order
  tab (keyed by Gol.gg player id). A name attaches only when the build's champion is the record's pick in that side and
  role, and the record's side is the row's team (same name, or the archive's short name with the same five picks); no
  recorded build, no name (LCK finals G3, 82964), never guessed.
- **Pro Drafts game inspection** (alan, 2026-10-12; `lib/pro-drafts-game.ts`, `tests/pro-drafts-game.test.ts`): a row
  click (or its game link) opens the whole game in place, unfolded under its own two rows (alan, 2026-10-16; above the
  table only when the filters hide the game; `?id=`; clicking the open row again or Escape folds it, focus back on the
  game link). Every Pro Drafts change is a history write (open / close push, filters and builds replace), never a route
  change, so nothing reloads and the scroll stays put: both teams blue first, each with
  side strip, result, bans and five champion buttons (`gameView`; a stored draft whose other side is not stored shows
  one team and says so). Each champion is a button that opens that player's exact recorded build for that game in the
  same panel, `?build=<draft id>:<ROLE>` (`buildParam`, `buildFor`: game id + recorded side + role, never row position),
  rendered by `GameDetail` (one build renderer with Pro Builds and Pinned Players) with "Open full Pro Builds". Another
  champion swaps the build in place; Enter / Space on the open one closes it; another game row carries the role to that
  row's team (`carryBuild`); a stale `build` leaves the URL. A game with no recorded builds (LCK finals G3, 82964) says
  "No builds recorded for this game" with the buttons disabled; a missing player build says so, never filled in. The
  build rows load as their own chunk on first use. Never a second build UI.
- **Pro Drafts draft order** (alan, 2026-10-24; `draftOrder` in `lib/pro-drafts-game.ts`, `DraftOrderView` in
  `components/views/ProDraftsView.tsx`, tests in `tests/pro-drafts-game.test.ts`, smoke "Draft order"): the open game has
  a Composition | Draft order switch (`?view=order`, kept while browsing games; Composition is the default). Draft order
  lists the picks in time order, blue column left, red right, one line per turn (B1, "R2 · R3", …; a paired turn's two
  picks are never ordered), "First pick" on turn 1 and "Last pick" on turn 10, the first ban phase, First rotation, the
  second ban phase and Second rotation, each champion with its role and the same build buttons. Rebuilt only from both
  teams' `pickOrder` and the First Pick mark of the game record whose teams match; otherwise "Pick order unavailable"
  with the reason (no mark, role-order page, no record). A later pick is an "observed response", never a counter.
- **Pro Drafts pick order** (alan, 2026-10-24; `lib/pick-order.ts` pure and shared with Meta, `components/PickOrderStats.tsx`,
  `tests/pick-order.test.ts`, smoke "Pick order"): Pro Drafts' second tab, Games | Pick order (`?tab=order`). One
  compact champion table from verified chronological records only (`orderedPicks`: the First Pick mark and both teams'
  `pickOrder`; others are counted as "left out", never inferred). Grouped by rotation by default (alan's choice): Picks,
  First rotation (picks 1–6), Second rotation (7–9), Last pick (10), First pick (turn 1), first-rotation share per side;
  the Position menu drills into exact turns (Pick 1, Picks 2–3, 4–5, 6, 7, 8–9, 10, each naming the first-pick or second
  team; side is its own filter: blue, red, first-pick team, second team). Patch, tournament, stage, team, champion, role
  and sort filters in the URL. A row opens its picks per position and a breakdown by patch, tournament stage (`scopeKey`:
  Worlds Play-In / Swiss / Knockouts) or team, each line with its sample. Every count shows "n/of", under 5 picks is
  marked; W–L is context only, never a sort or a priority claim.
- **Analyst perspectives** (alan, 2026-11-01; `data/analyst-commentary.json`, `AnalystCommentary` in `lib/schema.ts`,
  `lib/analyst-commentary.ts`, `components/AnalystPerspectives.tsx`, `tests/analyst-commentary.test.ts`, smoke "analyst:"):
  attributed opinions of named analysts (YamatoCannon and Caedrel co-streams of BLG vs HLE, games 83692 / 83693, plus three post-game lines from Yamato's Day 8 rundown on 83693, alan 2026-11-01; new videos go through a review in the thread first),
  not an evidence layer and apart from Pro Evidence and General Draft Logic. Never read by scoring, rankings, Synergies,
  Counters, kits, pool tiers, Comp Library or pro draft records; never promoted into a drafting rule. One record per
  observation: Gol.gg game id, analyst, video and timestamp (seconds, inside the video's captions), phase (draft or
  post-game only), kind, a one-sentence paraphrase, and each champion mentioned as what it was in that game (a side's pick,
  a side's ban, or an option a side did not take): two champions in one sentence are never teammates by default (Caedrel's
  Orianna + Jarvan IV was a hypothetical for BLG; HLE picked Jarvan IV). `check` covers only a factual sub-claim against
  recorded games (corroborated / contradicted / unverifiable), and speculation about a team's reasons is its own status.
  A game's result never marks a draft read right or wrong. Two analysts answering the same question (`topic`, `stance`) show
  a quiet "agrees" / "differs"; disagreements are shown, never resolved. In the open Pro Drafts game only: a collapsed
  "Analyst perspectives (n)" row (hidden without commentary), the text a separate chunk loaded on first open, grouped by
  analyst, draft before post-game, each line linked to its video moment. Transcripts come from YouTube captions fetched on
  alan's Mac with yt-dlp (YouTube answers Claude's cloud environments with a bot check); garbled, cut-off, in-game or
  ambiguous lines go in `excluded` with the reason. Expanding to more analysts or games waits on alan's review.
- **Draft Insights** (alan, 2026-11-12; `/insights/`, sidebar "Draft Insights"; `data/draft-insights.json`, `DraftInsights` in
  `lib/schema.ts`, `lib/draft-insights.ts`, `components/views/DraftInsightsView.tsx`, `tests/draft-insights.test.ts`, smoke
  "insights:"): drafting lessons from videos alan approved (four TheRealRaven matchup-tree guides, Master+ ranked, 26.21–26.22;
  research and the Draft Room review in `docs/draft-insights/`). A learning layer, not an evidence layer: never read by
  scoring, rankings, Synergies, Counters, kits, pool tiers or Comp Library. Each lesson has principle, why, example (video or
  illustrative), when, limits, optional site note and disagreement, claims each with a basis (game mechanic, creator stat
  with its patch, creator opinion, interpretation) and source moments inside the video; one creator's agreement with
  himself is never presented as consensus. Lessons view (topic, champion, video, text filters in the URL; `?lesson=` opens
  and marks one) and Videos view (summary, lessons by timestamp, chapters). Transcripts are never republished. Selective
  "Learn why" links (`FINDING_LESSONS`, `COUNTER_NO_READ_LESSON`) from Comp Check findings and the Counter card's no-reason
  read: links only. Visual pass (alan, 2026-11-12): one reading column with a sticky lesson index; each lesson leads with a
  `takeaway`, its visual (archetype `groups` with portraits, plan and how they fare; `matchups`, versus or duo pair, with the
  side the example favours and any creator stat with its patch; or a small `showcase`), "Use it when" and a short `caveat`,
  then the full explanation behind a Disclosure. Every group and matchup names its video moment and uses only the champions
  the video names for that point; a champion sits in one group per lesson and hybrids go in the group's note. `?video=`
  shows the video's intro and its lessons in video order. Commentary on one pro game goes to Analyst perspectives instead. New videos go through a review in the
  thread first; never auto-ingest a creator.
- **Draft Insights layout** (alan, 2026-11-14; `insightsView` in `lib/draft-insights.ts`, smoke "insights: opens on Explore
  Pairings"): three connected views, Explore Pairings | Learn Concepts | Video Library. `/insights/` opens Pairings; an
  explicit `?view=` wins; a link naming a lesson, topic, champion, video or search without a view still opens Lessons.
  Each view keeps its own parameters in the URL while another is shown; moving between views (a pairing's lesson, a
  lesson's "Explore this pair" / "Try it in Pairings", "← Back to <pair>") is a history step, filters replace. Pairings
  is a workspace: nothing chosen = a centred start (two slots, quick-start pairs from saved records and the newest
  recorded games, labelled as shortcuts, never a ranking; the picker opens only on a slot click); with a champion, the
  partner lists on the left and the open pair, comparison or a short guide on the right (sticky from 1100px, stacked
  below; Synergies keeps the stacked explorer). Lessons are compact rows (title, takeaway, champion strip) that open in
  place under a topic chip row (no sticky index); a linked lesson arrives open. A pairing lists a lesson only when the
  lesson names the pair or the champion's archetype group, or the written read cites it. Videos are a two-column source
  list. IA only: no score, kit, saved pairing or pool tier reads any of it.
- **Pairing Explorer** (alan, 2026-11-13; `lib/pairings.ts`, `components/PairingExplorer.tsx`, `data/pairing-notes.json`,
  `tests/pairings.test.ts`, smoke "pairings:"; audit script `scripts/pairing-audit.ts`): Bot + Support first. Choose an ADC
  or a support by portrait, see partners in three groups that never merge (Saved preferences in record order, Observed in
  pro games not saved by teams then games, Other kit-compatible options from the proposed layer), open one pair (Synergy
  status, Draft logic: lane plan / why it works / strengths / weaknesses / power curve, Pro evidence with games, teams,
  W–L "game results, not lane results", events and patches, small sample under 3 teams, Creator lessons labelled solo
  queue with their patch) and compare two partners ("not a ranking"). Draft logic is a written read
  (`pairing-notes.json`, champion-specific, unreviewed, never cites pro frequency) or `duoRead` from the stored kits, each
  line naming its kit values. Recorded games are `getPairGames` (tracked tournaments plus LCK archive records, each team
  draft once). Draft Insights `?view=pairings&bot=&support=&from=&compare=`; Synergies Bot / Support "Partners" tab
  (`?view=partners&partner=&compare=`, anchored on the rail champion); Draft Room preview shows a "Lane plan" line with
  "Pairing details" when the other half of the bot lane is locked. "Use in Draft Room" writes the pair into the stored
  board (`withPair`, every other pick kept) and opens the room; nothing locks from the explorer. Synergies' Pro pairings
  tables count from the recorded games (games, teams, W–L, events, latest), workbook citations without a game listed
  under "Cited without a recorded game"; the stored `observedProPairings` only list `proAlternatives` for display (never scored). Nothing that scores, orders or picks candidates reads it (tested).
  **Mid + Jungle** (alan, 2026-11-14; `LANES`, `savedCore`, `coreRead`, `pairRead` in `lib/pairings.ts`): the same explorer
  for the mid + jungle core, same three groups. Draft Insights `?view=pairings&lane=mid-jungle&mid=&jungle=` (a Bot +
  Support | Mid + Jungle switch); Synergies Mid and Jungle "Partners" tab. Each champion has its own saved record, so a
  link can sit on the mid's record, the jungler's or both and the two may rank it differently: a card shows the anchor's
  own record first (then partners whose record lists the anchor, tagged "<partner>'s record"), and the open pair names
  both records ("Saved alternative on Vex's record · Vi's record does not list Vex"). Draft logic is `coreRead` from the
  stored kits (who starts and who follows, early priority, damage mix, frontline, power curve; no written notes yet),
  General Draft Logic, never a score. An unsaved pair offers "Compare with <saved preferred pair>".
- **Gen.G Finals hub** (alan, 2026-11-14; `lib/finals.ts`, `getFinals` in `lib/data.ts`, `components/FinalsHub.tsx`,
  `components/FinalsLab.tsx`, `components/GengViews.tsx`, `tests/finals.test.ts`, smoke "finals:"): the Gen.G page has two
  views, Worlds 2026 (default) and the LCK 2026 Playoffs archive (`?view=lck`), never mixed. The Worlds view is the
  Worlds 2026 Grand Final hub (Gen.G vs Bilibili Gaming): header, Road to the Finals (each main-event series from the
  game records, newest first, side / result / First Pick mark per game, links to Pro Drafts' draft order, the comp
  check's identity as analysis), the Gen.G vs BLG draft preview (player matchups and pools from the recorded builds,
  bans by and against, first rotation, blind picks and blind / response by role from the pick-order engine, repeated
  Mid + Jungle and Bot + Support pairs, comp identities, generated "Notable differences", presence table) and the Finals
  Draft Lab (choose champions each team has played; it only builds a Draft Room link, Gen.G as the team, BLG as confirmed
  enemies; no analysis of its own). Observed Pro Evidence: every count has its denominator, frequency is never strength,
  nothing scores. The page follows the records and needs no code change after the final: no final game = "Scheduled";
  some = "n games recorded so far" (never "live": there is no live source); three wins = the result, the champion named
  for either team (Gen.G are finalists until then), plus "The final, draft by draft" (picks, new picks, bans, new bans
  against each team's earlier games). The preview is always counted over the main event before the final (`preFinal`),
  so it stays the pre-final read. A final game is Gen.G vs BLG at the main event in a final stage or dated from
  2026-11-14 (`isFinalGame`). Schedule, venue and the watch link (`FINAL_INFO`) were supplied by alan and are labelled
  as supplied, not as Gol.gg records. Team logos (alan, 2026-11-14, "use the
  team logos"; `components/TeamLogo.tsx`, `assets/teams/`): the hub header shows both finalists' own logos, unaltered, on
  an ivory tile in both themes, fixed size: Gen.G's shield (Wikipedia / Commons File:Gen.G Logo.svg, public domain,
  trademarked) and Bilibili Gaming's current logo (Wikipedia File:Bilibili Gaming logo (2021).png, a non-free logo
  there, used to name the team), both fetched once on a GitHub runner; the footer names both trademarks. Finals hub
  only: no other team gets a logo and none is typed or drawn from memory. The Draft Room
  shows one `.finals-notice` line linking to the hub until the result is recorded, then drops it on its own.
  **Top + Jungle** (alan, 2026-11-14; `savedTop`, `topRead`, `LANE_KEYS` in `lib/pairings.ts`): the third pairing type on
  the same explorer (Bot + Support | Mid + Jungle | Top + Jungle; `?view=pairings&lane=top-jungle&top=&jungle=`; the two
  jungle pairings share `jungle`, so the jungler carries across). Saved = the junglers on the top's saved record
  (`top.json` `surrounding.jungle`, one list: "Saved pairing", no preferred / alternative; junglers keep no list of
  tops, so a jungler anchor lists the tops whose record names it). Observed = recorded games with both, games and unique
  teams, never saved. Draft logic is `topRead` from the stored kits (gank setup and who follows, early 2v2, tower dives,
  wave priority, side pressure against objective control, gold, damage mix, power curve), each line naming its values;
  never a lane matchup, win rate or ranking. `laneOf("JUNGLE")` stays the mid + jungle core: anything starting from a
  jungler in the top pairing passes its lane. No score, order or saved record reads it.
  **Top-lane matchups** (alan, 2026-11-14; `lib/top-matchups.ts` pure, `components/TopMatchups.tsx`, `topLanes` in
  `lib/data.ts`, `tests/top-matchups.test.ts`, smoke "matchups:"): on the existing Synergies Top "Matchups" tab, above
  the pro matchups; no separate dashboard. One top's lane opponents from the stored DPM top rows (the Counter data,
  unchanged, Counter thresholds: favourable 52%+ and difficult 48% or less with 300+ games, strong at 54 / 46, the rest
  "Relatively even" or "Too few games to say"; a pair only the opponent's page lists is turned round and marked). One
  opponent opens in place (`?vs=`) with its layers in separate blocks: Ranked statistic (DPM), Kit read (`matchupRead`,
  run for the side the statistic favours, both sides shown; never sees the win rate) with "Early against late" from the
  two stored curves, With a jungler (`jungleAngles`: can the opponent leave a gank, who holds whom, who has the early
  wave, whose side time is on; names no jungler, the enemy jungler is not modelled), Pro evidence (recorded games in
  the scope, game results not lanes) and the creator's top class lesson. "Picked blind" is counts over the qualified
  lanes and the hardest ones beside the saved blind grade: never a safety rating, never a guaranteed counter, no
  invented win rate. Synergies Top also has a "Junglers" tab (the explorer anchored on the top). Draft Room: with a
  top locked the lane-matchups line links "<top> lane matchups · jungle partners" (enemy top or not), the Top matchup
  card links to the opened matchup and says "if X is their top" while the enemy role is not confirmed, and a previewed
  jungler (or a top beside a locked jungler) shows a "Gank plan" line with "Pairing details". Links and labels only: no
  score, order, counter threshold or saved record changes, and nothing that scores reads `top-matchups` (tested).
- **Identity-first headers** (alan, 2026-10-12, DPM.LOL as the hierarchy reference, never its branding or layout): a
  player or champion page leads with the subject, on one surface, not a card: a large portrait or champion icon, a
  large Space Grotesk name (`--fs-4xl` for a player profile, `--fs-3xl` elsewhere), team and role in medium weight
  under it, metadata smaller and muted, numbers in JetBrains Mono. The Pinned Players profile is the reference
  (`.player-head`, 170–220px on desktop with the `hero` 144px avatar; `xl` on phones): name, pin, "Team · Role",
  one quiet line of recorded totals (`.player-facts`: games, W–L, win rate from 3 games and flagged under 5,
  champions, latest appearance), then one view at a time, Overview | Champions | Match history | Builds (`?view=`,
  `.tabs` buttons with roving focus; a link naming a champion opens on Champions). The same `ChampionTable` and
  `MatchTable` render in every view; a column that repeats one value on every row (team, role) is left out. The
  same principles reached Pro Builds (`.builds-head`, `GameHeader` with the `lg` avatar), the Synergies scouting
  header, the Pro Drafts open-game head (`.game-panel-head`) and the Gen.G roster strip (`xl` portraits). Team logos
  are not shown (trademarks; the Finals hub's two finalists are the one exception) and real names are not shown (no verified source): never type
  either from memory. Comp Library and the champion drawer were left alone.
- **Champion Synergies** (`/synergies/<tab>/`, sidebar "Synergies"; alan renamed it from First Pick on 2026-10-10) is
  the champion synergy and pairing reference: rail, role tabs, saved / proposed partners, pro pairings, "Open in Draft
  Room". One tab per role, Top | Jungle | Mid | Bot | Support (alan, 2026-10-12; `components/views/synergy-tabs.ts`,
  `tests/synergy-tabs.test.ts`); each role's records stay on their own tab. Top and Support also list the Comp Library
  shells that hold the pick (folded). Old `/first-pick/…` URLs forward there with their query, and the retired
  `/synergies/mid-jungle/` forwards to Mid or Jungle by `?role=` or the champion (`components/Forward.tsx`). The name **First Pick** is
  reserved for a future blind-pick feature (blind-pick safety, counterpick vulnerability, flexibility, draft priority);
  don't reuse it for synergy content.
  **Synergies navigation** (alan, 2026-10-13; `lib/synergy-nav.ts`, `tests/synergy-nav.test.ts`, smoke "synergies nav"): the
  sidebar's Synergies link and `/synergies/` open the role being researched, never "I'm playing": Draft Room's highlighted
  role or the last Synergies tab viewed, whichever came last (sessionStorage `synergies:role`), Top otherwise. Draft Room
  keeps a chosen role tab in `?focus=` and restores the role it left highlighted on an empty board in the same tab
  (`draft-room:active-role`). Explicit role URLs and champion links are unaffected.
- Gen.G ivory + champagne gold + black design system (alan, 2026-10-10: no navy; light mode is the strongest Gen.G look,
  dark mode is warm near-black; primitives `--ivory`, `--champagne`, `--black`, etc. mapped to semantic tokens; role
  colors only in the small role marker; Pro evidence a muted gray-teal); every color, spacing, radius and type size is a token in `app/globals.css`
  (`:root[data-theme="light" | "dark"]`). Components use tokens only; don't add raw hex values in components.
- Gold (`--accent`) marks selection and importance. Each layer keeps its own treatment: Synergy = strongest (gold rule;
  CSS/class name `clash` is historical),
  Pro = muted gray-teal evidence styling, Logic = neutral gray. Don't restyle one layer to look like another.
- Shared pieces live in `components/ui.tsx` (PageHeader, Panel, SourceBadge, ChampIcon, ChampionRow, DataTable,
  WarningBadge, Metric), `components/ChampionDrawer.tsx` (champion + role drawer, optional comp context; links in
  `lib/comp-links.ts`; data from `getDrawerData()`), `components/ChampionInteraction.tsx` (ChampionProvider + ChampionHoverCard; `InteractiveChampion`
  in `components/InteractiveChampion.tsx` makes Chip/Duo hover-for-card, click-for-drawer inside a provider; zero layout
  shift: no scale, no border-width or padding change on hover), `components/Select.tsx` (the one dropdown for every filter menu; no native `<select>`, no per-page dropdown styles; the Draft Room champion picker is separate), `components/Sidebar.tsx` and `components/ThemeToggle.tsx`. Type (alan, 2026-10-10): Space Grotesk (`--font-display`; titles, nav, tabs, buttons, labels, champion names; OFL, self-hosted from `assets/fonts` via `next/font/local` in `app/layout.tsx`), Inter (`--font`) for body copy, JetBrains Mono (`--font-mono`) only for numbers. No font CDN (the Adobe Fonts kit was removed). Champion icons are Data Dragon squares
  (`lib/champion-icons.ts`; patch resolved at build time in `next.config.ts`), loaded by the browser, with initials as
  the fallback. No champion images are stored in the repo.
- GenRang (Gen.G's mascot, alan 2026-10-10) is a brand accent only: sidebar foot, Gen.G page header, Draft Room empty
  state. `components/GenRang.tsx` imports `assets/genrang*.webp` (cropped from Gen.G's artwork: figure only, never the
  sponsor logos). The footer credits Riot and Gen.G; keep both lines.
- Each build writes `out/version.json` (commit SHA, `lib/build-id.mjs`); `components/UpdateNotice.tsx` polls it and offers a refresh after a new deploy.
- `scripts/smoke-pages.mjs` runs against the live Pages URL after every deploy (the `smoke` job in pages.yml).
- **Popovers and tooltips** (alan, 2026-10-11): one foundation, `components/Popover.tsx`. Every hint, hover card and
  popover uses the `.popover` surface (tokens only, both themes) and its placement (fixed portal, flips to stay in the
  viewport, caps its height and scrolls inside, zero layout shift). **A tooltip adds context, never repeats what is already visible** (alan, 2026-10-13): a hint that
  only restates a visible name, label or value (a portrait's player name and photo credit, say) is removed, not restyled;
  stats, builds and match context stay. Plain-text hints stay `title="…"` in markup;
  `components/TipLayer.tsx` (mounted once in the app layout) renders them in the themed `.popover.tip`, on hover, keyboard
  focus or a tap on plain text. Anything richer or with links is a `<Popover>`: hover opens, the pointer can move in,
  click pins, Enter pins and moves focus in, Escape closes and returns focus, touch opens a bottom sheet. ChampionHoverCard
  shares the surface and placement. Draft Room uses it for the Pro evidence card (`components/EvidenceCards.tsx`,
  `lib/pro-evidence.ts`, `tests/pro-evidence.test.ts`: each counted game newest first, teams, side, result, both drafts
  only when recorded; current enemy picks on the other team are an observed matchup, never a counter; pick order is not
  recorded, so no game is shown as a response), the Counter card and the comp-fit breakdown. Don't build page-specific
  tooltips.
- **Interaction polish** (alan, 2026-10-16): smoothness from not reloading first. In-page filters, tabs and views write
  history (`history.pushState` / `replaceState`, read back through `useSearchParams`), never `router.push` / `replace`;
  the sidebar marks the clicked section at once (and closes the phone menu) before the page arrives; Disclosure bodies
  settle in with `pop-in`. Site-wide pass (alan, 2026-10-16, "Interaction, Motion & UX Polish"): every arriving surface
  also leaves (`components/useLeave.ts`: hover cards, popovers and sheets, tips, Select and PinPicker menus keep their last
  content for a `.leaving` fade on `--dur-pop-out`, inert, no pointer; re-opening takes over at once; a leaving PinPicker
  keeps the rows it showed). Back / Forward between pages restores each page's scroll, the window and its own scroll boxes
  (`components/ScrollKeeper.tsx`, mounted once in the app layout: `.table-wrap.tall`, `.pick-rail ul` or
  `[data-keep-scroll]`, by URL, recorded on scroll and on link clicks); a fresh link starts at the top and in-page history
  steps keep their own handling. A filter, sort or search puts its results' scroll box back to the top (`resultsToTop`
  in `lib/motion.ts`; opening a row or game never does). Draft Room shows a lock at once and ranks from deferred copies
  of the board (`useDeferredValue`; removals and Clear rank at once; since 2026-12-07 a first pick is deferred too, and the list keeps the starting views, marked busy, until it catches up (`listStarted`), which took the first lock on a slow phone from about 700ms to about 350ms); while it catches up the list is
  `aria-busy`, dims only past a selection beat and never locks a champion already taken.
- **Motion and interaction system** (alan, 2026-10-12, Impeccable interaction pass; `tests/interaction.test.ts`, smoke
  "Interaction and motion audit"): smooth is not the same as animated. Every duration is a token in `app/globals.css`
  "Motion": hover 100ms, tabs / selection 140ms, dropdowns / popovers 140ms in and 90ms out, drawers / sheets / mobile nav
  220ms in and 160ms out, `--ease-out` arrivals and `--ease-in` exits; no literal durations in CSS or components.
  Selecting, locking and filtering change state instantly (only a fresh lock acknowledges itself); only arriving surfaces
  move. Reduced motion keeps fades and drops movement (no global kill); JS scrolling uses `scrollBehavior()` from
  `lib/motion.ts`. The drawer exits before unmounting and returns focus to its opener; on phones it has a scrim and holds
  the page still. Every dropdown is a fixed portal placed by `menuPlace` (`components/Select.tsx`; PinPicker too), opens
  on click / typing / arrows, never on focus. Tab lists and option strips use `components/roving.ts` (one Tab stop, arrow
  keys). Hover cards swap in place between neighbours. Draft Room derives everything from the board in one `useMemo`
  and never re-keys on its own URL writes (`markOwnQuery`), so a lock keeps the tab, filter, open rows, focus and undo.
  Coarse pointers get 32-40px controls and invisible hit margins; desktop density is unchanged. The row's "Why" chevron
  (`.fit-toggle`) gets a 44px-tall invisible margin on touch (2026-12-07), so a near miss expands rather than previews.
  Sliding selection (alan, 2026-12-07, state-change gap pass; `components/SlideSelection.tsx`, mounted once in the app
  layout, `.sw-ind`, `--dur-slide` 180ms, `--dur-swap` 160ms): on `.tabs`, `.seg`, `.drawer-tabs` and Draft Room role tabs the
  highlight (`.active`) slides from the old option to the new one; the state changes at once and only an inert copy moves.
  Section tabs (`.tabs`, `.drawer-tabs`) fade the new section in and a route change fades `main.main` in (opacity only);
  `.seg` filters and role tabs slide only. Tables, sorts and filters never fade. Reduced motion: no slide, fades kept.
  Sidebar marker (alan, 2026-12-07, same pass; `.nav-marker` in `components/Sidebar.tsx`): the current section's surface and gold bar are one element that slides to the new section over `--dur-slide` (first placement and resizes don't animate); reduced motion moves it without sliding.
  Origin-aware menus (alan, 2026-12-07): every dropdown, popover and hover card arrives from its trigger and leaves back
  toward it (`data-from` below / above / right / left from `place()` in `components/Popover.tsx`, `.select-menu.above`;
  keyframes `from-*` / `to-*`, opacity only under reduced motion); `pop-in` stays for in-page reveals. Masked scroll
  edges (alan, 2026-12-07; `components/EdgeFade.tsx`, mounted once in the app layout): a `.tabs`, `.seg` or
  `.drawer-tabs` strip that scrolls sideways fades 24px on the side with more to see (`data-fade`), tab underlines kept;
  never on data tables. Theme switch (alan, 2026-12-07, the consolidated UI/UX audit): one `--dur-theme` (200ms)
  crossfade of the whole page through a View Transition (`components/ThemeToggle.tsx`, `.theme-vt`), with
  `.theme-switching` turning every element's own transition off for that one style pass; instant under reduced
  motion, in a hidden tab or without View Transitions. Never a transition on every element again (it put 37,000
  transitions on Pro Drafts: 3.3s before the new theme painted, 26s at 4x CPU; now about 0.36s / 1.4s).
- **Persistent Draft Room** (alan, 2026-10-18; `lib/draft-persist.ts`, `tests/draft-persist.test.ts`, smoke "persistent
  room"): the room is a workspace. Both teams' slots, the highlighted role tab, the list filter and a chosen pro meta patch
  are kept in localStorage (`draft-room:board`) on every change, so other sections, a refresh or reopening the site bring
  the draft back (a restored board is written back to the URL). A URL naming a board (a role slot, `?vs=`, `?shell=`)
  always wins and replaces what was stored; only a bare room URL restores. Clear draft empties the stored picks. Stored ids
  are checked against the roster, each champion once, allies first. "I'm playing" keeps its own key; nothing here scores.
- **Phone Comp Check line** (alan, 2026-10-12): below 1180px the Draft Room shows one line under the board and in the
  pinned mini board (`CompSummaryLine`, `lib/comp-summary.ts`, `tests/comp-summary.test.ts`): the open role's top needs
  and the worst non-minor weak point, "No major weak points" when clean, "Early read" with two picks, nothing actionable
  before that. Never a score; a tap jumps to the full Comp Check.
- **Meta / Research folding** (alan, 2026-10-12): Pro priority, its filters and the Tournaments table stay open; Tournament
  comparison, both pairing tables, Recent drafts and Research notes are folded section Disclosures with counts.
- Warning severity (critical / caution) for the `lib/evaluate.ts` rule checks is a display grouping only, shown with `?legacy=1`; the Draft Room header badge counts the plan read (critical / needed / weaknesses).
- Comp Check (`components/CompCheck.tsx`) shows the comp-analysis engine (`lib/model-v2/analyze.ts`, `tests/comp-analysis.test.ts`):
  identity, win condition, ranked weak points, role needs with best fix vs best overall, timing, and the compact grid.
  Siege (`siegeOf`, alan 2026-10-10) is its own metric, not Poke: structure pressure first, then range, waveclear,
  poke and disengage; it feeds the Poke / siege identity.
  **Plan-aware Comp Check, the default since alan's approval (2026-10-14)** (`lib/model-v2/plan.ts`,
  `tests/comp-plan.test.ts`): one plan read (`usePlanRead` in `components/CompCheck.tsx`, computed once per board) drives
  the rail, the phone line (`lib/comp-summary.ts`), the header badge (`CompStatus`) and which grid cells are marked
  (`planFlags`; the numbers stay kit facts), so no two surfaces disagree. Best fix / Best overall stay the ranking's and
  say "From the recommendation ranking"; candidate-row reasons stay the ranking's. The previous rule list and the
  `lib/evaluate.ts` rule checks show only with `?legacy=1` (debugging). **Incomplete read** (alan, 2026-10-16): a locked
  pick with no kit is never an empty slot. `analyzePlan` lists it in `unread`, keeps only gaps that stand whoever plays
  that role (one unread pick; none with two), marks plan jobs it could cover "Not read yet" and counts the rest in
  `withheld`; the badge, phone line and rail say "Incomplete read", never "No major weak points". Display only, no
  score change. Known limitation: the shared identity engine
  reads Gen.G Gwen / Aatrox / Akali / Ashe / Seraphine as split (three side laners) though it was drafted to skirmish; it
  keeps its critical stall gap (test), never a lineup exception; the fix is a plan-local reading of ambiguous
  identities, never a change to the shared identity engine without alan. The read asks whether the comp is missing something its own win condition needs. Jobs per plan
  (front-to-back, dive, poke, protect, pick, skirmish, wombo, split, tempo, scaling) and every current rule re-read as
  critical, weakness or accepted tradeoff with its reason; a rule merges into a plan job only when that job is reported
  missing, so nothing is silently dropped (`merged` names the job). Bot duo reads only (Mid/Jungle pair facts showed no
  signal). alan's review (2026-10-14): following an engage is four things (`followOf`: all-in, ranged, joins, extended
  trade; kit values unchanged), so a carry who only follows from range gets a minor "ranged follow-up, not an all-in";
  an early-game carry who commits real damage inside the lockdown (`commits`: curve.early 3 with burst or sustained damage 2+; Draven, Lucian, Caitlyn) finishes the all-in and gets no note, not a lane-bully label (alan, 2026-11-12); the read is structural, and enemy picks only tag a finding "exploited" / "less relevant" (`exposure`), never its
  tier; with four picks a critical gap an available champion closes is "Needed from the <role>" with the champions
  that close it (saved-bot support rule applied, others theoretical), real severity only at five. Accuracy pass (alan,
  2026-10-14, "critical = a serious inability to execute the plan"): one frontliner is a frontline and missing depth is
  a weakness unless disengage covers it; protection counts points (strong protector 1.5, an engage that also protects
  0.5, a self-protecting carry 0.5); split has one splitter and the four stall with waveclear plus space (disengage,
  catch threats, globals); a carry who stops a dive alone and a covered rule whose plan job is met are weaknesses; a
  lone bruiser with an enchanter is thin, not missing; anti-engage one short is a weakness. A fixer must fix the gap
  within the same plan (`fifthPick`: fixes / switches / eases / unresolved); a pick that only changes the plan is named
  apart (`switches`), never as a fix. Kit corrections are proposed to alan, never applied to clear a warning.
  **Dive vs wombo** (alan, 2026-10-27; `ReadOpts.strategy` in `lib/model-v2/analyze.ts`, `tests/dive-wombo.test.ts`): dive
  is reaching and collapsing on priority targets, wombo overlapping AoE that wins a grouped fight; several AoE abilities
  alone never make a comp wombo. In a dive, a catch diver's crowd control (Qiyana, Nocturne, Pantheon) is not a wombo
  layer; primary AoE engagers who dive (Kennen, Jarvan IV, Rakan) count for both. Read by Comp Check, the plan read, Comp
  Library and discovery only; the ranking keeps the default read (scores unchanged). `fightRoles` (alan, 2026-10-29) names
  how a fight starts in the comp read: Teamfight engage (`fightStart: "primary"`), Dive start (a starter who commits onto
  a target: backline access 2+ at range 0–1), Catch start (crowd control or displacement without going in: range 1+, or
  backline access under 2) and Follow-up; a starter can be both dive and catch (Ahri, Vex, Gragas), and neither is called
  secondary to teamfight engage. Displacement is not a stored kit value, so Lee Sin's kick and K'Sante's ult read as dive only. Never scored;
  validation: `npx tsx scripts/diagnostics/plan-validate.ts` and `plan-review.ts`.
  **Protected carry** (alan, 2026-10-26; `protectTarget` in `lib/model-v2/analyze.ts`, `tests/comp-carry.test.ts`): who a
  protect read is built around, never the first peel-dependent champion in role order: an approved comp's named carry
  (an archetype's `carry`, through `readLineup` and discovery `carries`), else a stored `needs-peel` flag over the kit
  heuristic, a carry who peels herself (Anivia) secondary; equal candidates are a dual carry, both named, no primary.
  Damage share never decides. The protected carry is not always the only damage: other ranged threats are named, and a
  front-to-back second identity adds who holds the front. Text and the plan read only: every score keeps `slots.find(needsPeel)`.

## Commit authorship

Every commit from every thread is authored and committed as alan, so GitHub credits his account:
`git -c user.name="adequate-alan" -c user.email="54249725+adequate-alan@users.noreply.github.com" commit ...`
(or set both with `git config` in the checkout first). This is the noreply address his existing merge commits already
use. Keep the required `Co-Authored-By: Claude ...` trailers; they don't affect his attribution. Never rewrite or
force-push existing history unless alan asks.

## Commands

`npm run dev` · `npm run typecheck` · `npm test` · `npm run build` (static export to `out/`)
