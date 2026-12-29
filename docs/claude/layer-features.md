## Three layers: feature details

Part of CLAUDE.md "Three layers, never merged", moved here word for word on Dec 7, 2026. The layer rules themselves stay in CLAUDE.md.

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
- **Bans** (alan, 2026-12-08, UI audit D1; `lib/bans.ts`, `components/Bans.tsx`, `tests/bans.test.ts`, smoke "bans:"): the Draft Room has a Bans row under the enemy team. Type a name and press Enter to ban (the field keeps focus for the next name; an exact free name bans at once, else the highlighted match), up to ten unique champions (`MAX_BANS`). Each ban is a small muted portrait with its own remove button; Backspace in the empty field takes the last one back. A ban is board state like a pick: `StoredBoard.bans` in this browser, `?ban=a,b` in the room's URL (a link that names bans is a board of its own, `explicitBoard`), in Copy link and the Pro Builds return link (`draftQuery`, `cleanFrom`), lifted by Clear draft and brought back by its Undo, and part of the draft that "Restore my draft" brings back when a link replaced it (`writeReplaced` keeps them; smoke "bans + replaced draft", "bans + add link"). **Conflicts:** a champion locked on either team cannot be banned and a banned champion cannot be locked: the ban field, every slot picker and the enemy add field leave it out and, when its exact name is typed, show the dimmed "Thresh · banned this draft" / "Jhin · locked in Bot" line (`takenText`), and Enter does nothing. A ban read from a link or from storage that names a champion on the board, an unknown id or a repeat is dropped (`cleanBans`); `withPair` lifts the ban of a champion placed on purpose. **Scope, enforced by the test:** a ban only removes rows from what can be acted on, after the ranking (`unbannedByRole` on `fits`, `unified`, `starting`, `recs`, and the counters lists): the candidate list, tab hints, picker suggestions, the comparison, Comp Check's "Best fix / Best overall" lines. `draftCandidates`, `recommend`, `counterPicks`, `usePlanRead` and Comp Check never receive the bans, so no score, label or order of a remaining row changes and banning never re-ranks. A "Best fix" flag that sat on a banned champion is not handed to another row. No research page (Synergies, Pool, Pro Drafts, Pro Builds, Meta, Comp Library, Draft Insights, Gen.G) reads bans, and they are unrelated to the recorded pro bans those pages show. Not built: ban suggestions, per-team ban columns, ban order.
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
  runners get the same Cloudflare challenge (one-time probe, 2026-10-22, since removed), so DPM stays a browser collection on alan's
  Mac; dpm.lol's robots.txt disallows every agent from `/*/champions/versus` and the players' versus / synergy API, so a
  collection reads the champion Build pages only.
  **Lane matchups** (alan, 2026-10-22; `laneMatchups` in `lib/counters.ts`, `components/LaneMatchups.tsx`,
  `tests/lane-matchups.test.ts`): with both sides of a lane locked, one quiet line under the board reads each lane from
  DPM rows only: Favors us / Favors them (52% / 48% with 300+ games, strong at 54 / 46), Relatively even, Insufficient
  evidence (under 300 games, numbers only in the card), No matchup data. A pair only the enemy's page lists is turned
  round and marked as the same sample, never a second source. Bot and Support say there is no duo data. Never from
  popularity, pro results or kits; never a score or an order. Since 2026-12-08 (audit M2, `sharedCaveats`,
  `tests/lane-matchup-layout.test.ts`) each read sits under its own lane's slots from 761px up, and "older patch" or
  "likely opponent" is said once for the row only when it is true of all five lanes; phones keep the wrapped list with
  every caveat on its lane, and the evidence card always keeps the lane's own patch, sample and role note. DPM collections go through `scripts/ingest-dpm.ts` (one
  patch and bracket, refuses partial reads and older patches, archives the stored rows in `data/dpm-history/`).
  **Stored collection: 2026-12-29, patch 26.24** (alan; 11,263 rows: the same 87 pages, plus the 43 other top laners added that day with `--extend`, method and filters as below; numbers in
  `docs/data-changes.md`). Take the newest patch whose sample can replace the stored one: `ingest-dpm.ts` refuses a
  collection with under 80% of the stored number of 300+ game rows (`thinSample`, `--allow-thin` to override), and
  `merge.mjs --urls` lists the pages still to open. A live patch's mirrored pages differ by a few tenths of a point
  (0.52 on average here, 0.06 in October).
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
  (4,212) are `data/dpm-history/16.20-2026-10-10.json.gz`, this collection `16.20-2026-10-22.json.gz`. `scripts/dpm-freshness.ts` runs in the daily patch-notes
  workflow: the summary names the data's patch, its collection date and the newest recognised patch. Data from an older
  patch is expected (alan, 2026-10-23: collections are deliberately rare), so the workflow opens no issue and never asks
  for a collection; the site's "older patch" marks carry that information. A failing read of the data files fails the
  step, which is the one actionable case (a broken pipeline, not old data). The runner probe
  (2026-10-22, since removed) was answered with a Cloudflare challenge, so the browser collection stays the method.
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
