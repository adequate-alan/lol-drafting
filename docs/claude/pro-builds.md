## Pro Builds (alan, 2026-10-12)

- Items, runes, summoner spells and skill order from recorded games on their own page, `/pro-builds/` (sidebar "Pro
  Builds" under Pro evidence; `components/views/ProBuildsView.tsx`, pieces in `components/BuildParts.tsx`). Champion
  rail with search and role, filters for tournament, patch, team and player, and three modes: Games (one player's exact
  setup: runes, levels 1–18 matrix, starting items, completed items and boots, final inventory, shop visits, spells with
  casts, side, result, Gol.gg source; layout under "Build details" below), Common build (counts per field against the games that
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
- **Build details** (alan, 2026-12-25, "a better way of displaying these stats"; `components/GameBuild.tsx`,
  `components/BuildParts.tsx`, `keyItems` in `lib/pro-builds.ts`, `tests/build-details.test.ts`,
  `scripts/smoke-build-details.mjs`): the one layout Pro Drafts, Pro Builds (Games, Compare) and Match history share. The
  layout follows the build's own width (`container: build`), never the page's: runes sit beside the skill matrix from
  940px and stack below that. Names are written beside every icon; hover adds stats, never the name.
  Header: player, champion, role and team; lane opponent; spells; then the game line. Runes: the nine taken, by tree;
  "All rune options" folds the full trees. Skill order: max order, first three, R levels and casts once above a
  Q / W / E / R by level matrix; levels with no recorded point are shaded and a note says how many were recorded, without
  claiming why. The matrix is grids with table roles, never a `<table>`: it opens inside other tables, and Pro Drafts' row
  styles had collapsed it into one column of levels. It alone scrolls sideways, ability names pinned. Items: starting
  items, completed items and boots in the order bought (time, and time sold; a pair sold and rebought is two entries, so
  no separate First item / Core), final inventory as recorded (the seventh slot is called a trinket only when it is one).
  "All shop visits" folds every buy and sale with its time. A rule for the Pro Drafts list names its own rows
  (`.drafts-table > table > …` or `.game-rows`), never a bare `.drafts-table td`.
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
- One game shows exactly that player's setup; starting, completed and boots purchases are read in order from its purchase log and
  labelled as such; Final is the end-of-game inventory, never the purchase history. "Common" counts games in the chosen
  scope (keystones, items, boots, max orders, spell pairs) and names the scope; it is never one player's build and never
  "optimal". The skill grid shows only recorded levels; max order uses Data Dragon max ranks.
- The data loads as its own browser chunk when a drawer opens (`lib/pro-builds-bundle.ts`), not in every page.
  `tests/pro-builds.test.ts` holds parsing, mapping, integrity and the refresh step.
