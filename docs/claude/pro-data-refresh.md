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
