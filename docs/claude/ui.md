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
  picked fills the row) and every locked slot keeps its own Change button (and, since 2026-12-08, a one-step remove; see "Slot controls without hover").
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
  each page through `ChampionProvider`): never "Open in Draft Room" inside the Draft Room (locking stays the row's own
  action; Pro Builds links carry `from`), Pro Drafts leads with "Inspect this game's build" for the open game, and no
  page links to itself. Never a second build renderer: the Builds tab is a gateway (counts, latest patch, recent
  players, exact-game links). Every tab keeps the three layers in separate blocks.
  **Lane advice** (alan, 2026-12-07, "take the insight for each champion and put it on the champ"; supports and the bot
  laner's own side added 2026-12-29; `components/drawer/LaneAdvice.tsx`, `lib/champion-tips.ts`, `data/champion-tips.json`,
  `tests/champion-tips.test.ts`): one section on the Overview, after Synergy and pinned players, in the open role only.
  *Playing against X* leads with Watch for: one ability tile (Riot's icon from Data Dragon at `checked.dataDragon`, the key
  or "Passive", the spell name and a few words on the threat) that opens what it does underneath. Then Window and Trick,
  label above text, first sentence strong. Labels are `--danger`, `--success` and `--accent-text` (never oxblood, alan
  2026-12-07); a support adds "How lane partners change it" folded. Icons come from `abilityArtUrl` (shared with Pro Builds);
  a missing one leaves the key in the same 48px box. Hwei's E names its three spells in text, since Riot has no icon for
  them. *Playing X* (bot role only) has the lane type (flexible, up to two; a type the video files opens its read), how it
  wins and the support *styles* that fit, with "When this changes" folded.
  Tiles and chips open in place (`components/Fold.tsx`): route, scroll, focus and board never change. Only "View X"
  switches the champion, with the drawer's usual trail back. Rendered checks: `scripts/smoke-lane-advice.mjs`. Styles never name partners: those stay in Synergy, and a test keeps the styles in line with the saved
  defaults. Video tips say "<creator>'s read · Watch at m:ss"; a champion no video covers says "Written from the ability
  text". No embed, no thumbnail. Every roster support and every roster mid has a tip written for that role (mid from
  "How to Beat Every Mid Laner", alan 2026-12-29; eleven mids it does not cover are written from the ability text alone).
  A support or mid tip never shows on another role's card.
  Not an evidence layer (`.layer.guide`, neutral rule): never read by a score, a ranking, Counters or a saved pairing.
  Every line is read against Riot's current ability text (`checked` holds the patch; a creator's claim that text can't settle is named on the card as not in Riot's text)
  and gives an ability window, never seconds, win rates or a guaranteed result. New videos are paraphrased by hand from
  captions when alan sends them; garbled lines are left out, captions are never committed. Two later videos are recuts of
  the bot lane ones: six bot tips now follow the clearer recut (scd2KLM2KA4), and is1BFqUWweQ backs one lane-type line. Not covered: Galio and Sylas
  as supports, Ezreal and Pantheon as mids, which the videos include but the roster does not list in those roles.
  **Top lane** (alan, 2026-12-29, "same rule applies", then "add those champs"): all 61 top laners have a top tip. 52 follow
  1King's "HOW TO COUNTER ALL TOPLANERS" (jRMg2TX5y18). Anivia, Aurora, Galio, Rengar, Smolder, Tahm Kench, Twisted Fate, Udyr
  and Varus have no chapter: written from Riot's text, labelled so, with no creator and no picks. Kayle and Nasus say nobody is
  named. Karma, Pantheon and Poppy were added to the roster as top laners that day, listed last so their main role stays
  first: no saved record, pool tier, blind grade or proposed partner, and no other candidate's score moves
  (`tests/top-roles.test.ts`). Ryze and the other off-role names stay names. Claims Riot's text doesn't hold are reworded or
  dropped (Ambessa's slam favors the first enemy hit, not an "isolated" one). The creator mains Olaf, calls the Rumble picks
  subjective, and doesn't name Ambessa into Rumble.
  Auto-captions misname champions: file a chapter under the champion whose abilities it describes, or leave it out.
- **Counters on the Overview** (alan, 2026-12-29, "both Synergies and Counters directly in the Overview"; later that day
  "are these counters also reinforced by the video if not i want that reviewed and favor vid side"):
  `components/drawer/OverviewCounters.tsx`, right under Synergy, `.layer.counter`, in two groups that never mix.
  1. *<creator>'s read* leads (`lib/video-counters.ts`, `counters` and `laneTypes` in `data/champion-tips.json`). Strong
     against and Weak against hold the champions a video names, each chip with this champion's ranked win rate and one
     tag: Ranked agrees (52%+ the pick's way), about even, differs, Too few ranked games (under 300) or No ranked data.
     The detail gives the reason, a condition, the ranked line and the moment. The pick leads even where the data
     differs, and the card says both. A pick that only illustrates (`example`) or holds for part of the game (`phase`)
     says so. A video lane type or support style is a chip of its own, never a named champion; one that goes `either way`
     (early pressure and poke) is never read as an edge. No pick means the video's advice instead (`none`). A tip on how
     to trade is never turned into a pick, and one pick read from both cards is the same claim, not two.
  2. *Ranked data only* (`lib/overview-counters.ts`): up to four each way that no video names, at the Counters' own bar
     (300+ games, 52% either way), with the kit read (`lib/matchup-read.ts`). A row a lane type or style speaks to says
     whom the video favors, in a neutral tone: lane against whole games is not a contradiction. No named pick, style or lane type for the champion: this group stands alone and says exactly that, since a chapter may still exist and feed the chip reads.
  Win rates are whole games, never a lane claim, and are shown as stored with games, patch, rank and date; a row held only
  on the opponent's page is marked. Each list keeps its own open panel under all of its chips, so nothing above a pressed
  chip ever closes and moves it. Not in `counters.json`, the Counters views, a score or a saved pairing (tested). Names
  left out are in `countersLeftOut`; a champion named but not listed in the role here is `offRole`, shown by name under
  Weak against, never as a pick. The group is headed by that role's own creator. Past six picks a side folds into "N more
  named" under its own control (Vayne is named into twenty top laners), which says how many of those the ranked data differs on; a name recovered from a garbled line says so (`matched`). Count what the videos back
  with `npx tsx scripts/audit-video-counters.ts [counters.json]`.
- **Video-informed read inside a ranked chip** (alan, 2026-12-29, on Karma support into Twitch: "shld gave video insights
  as to why"; `lib/video-matchup.ts`, `tests/video-matchup.test.ts`). Every ranked-only chip says why the matchup goes this
  way and how to play it, from the two champions' own chapters: the favored side's `edge` (or `strength`), the opponent's
  `weakness`, and what to watch for. It is headed "Video-informed matchup read", links both moments and says no video names
  the pair. Named picks still lead and keep their own reason. A tip's `edge` only turns that chapter round: no new claim.
  `alsoFor` marks chapters whose points are about the kit and hold in another role; the card names that guide ("bot lane
  guide, kit points only"). No chapter: "Kit-based read" from the ability text, saying no video covers it (junglers always).
  The win rate, games, patch and DPM.LOL link stay in their own lines, and `scripts/smoke-drawer-layers.mjs` fails if they mix.
  The verdict beside a named pick is read from the number shown on that card.
- **Duo plan** (alan, 2026-12-29, the duo guide "in Synergies"; `components/DuoPlan.tsx`, `lib/duo-types.ts`,
  `data/duo-types.json`, `tests/duo-types.test.ts`, `scripts/smoke-duo-plan.mjs`): last block of the Overview on the Bot
  and Support reports, `.layer.guide`. Two questions sort the open duo: can the support start a fight alone, and does the
  ADC want to fight now (early pressure, poke, mage) or later (scaling, skirmisher). Kill pressure, Teamfight, Poke or
  Scaling follow; an enchanter beside an early-pressure ADC is a Lane bully. The ADC side reads the lane types already
  filed, the support side is `supports` (`video` = the video says so, otherwise from the kit). A support that depends
  (Bard, Morgana) shows both plans, and an unfiled champion gets none: never a guess. Partner chips are alan's saved
  pairings, read only; the enemy comparison waits for all four champions and keeps Lane and Game apart. No win rate, gold
  or game count from the video is stored, `pairs` names the pairs that break their type, and nothing here scores or
  changes a saved pairing. The captions garble Yunara, so pairs that can't be told apart are left out.
- **Jungle matchup read** (alan, 2027-01-01; `lib/jungle-guide.ts`, `data/jungle-guide.json`, `components/drawer/JungleRead.tsx`,
  `components/JungleTypeLine.tsx`, `tests/jungle-guide.test.ts`): TheRealRaven's five jungle types (tempo ganker, power
  farmer, skirmisher, tank, assassin) lead the Counters section of a jungle card, the way the lane videos lead theirs, with
  the ranked rows as their own group below. The video teaches types and in-game goals, not champion-into-champion
  counters, so every read is a tendency between types ("Tends ahead", "Tends behind", "Depends", "Not covered"), never a
  counter pick, and it never sees a win rate. A jungler is filed as **named** only when the video names it aloud (nine so
  far; the on-screen chart was not inspected, `review.chart`), otherwise **from the kit** by the one rule in `FILING`
  (General Draft Logic, kits unreviewed), said on the chip; a jungler the kit can't place is "Not filed" and gets no read.
  Two types are shown both ways. A ranked jungle chip opens the pair's "Jungle type read" in place of the kit-only
  line. Under the Draft Room board a "Jungle read" line appears only when both junglers are known (a placed enemy is
  marked "likely opponent"); its popover is the same read. The video's Master+ figure is left out and never mixed with the
  26.24 Emerald+ rows. Display only: no score, ranking, role, tier, saved pairing or Counter label reads it. No transcript
  or video file is stored. Copy rule (alan, 2027-01-01, after Dot's review): the captions were read and the chart was not,
  so the site never says the video "doesn't name" a champion or pair; it says "not named in the reviewed captions" / "not
  a named matchup in the reviewed captions" and carries `CHART_NOTE`. Where the creator names the very pair as an example (Hecarim and Qiyana,
  early fights; Kha'Zix and Qiyana), no line denies it: the ranked group says "Ranked results measure full games. The guide
  covers jungle types and labels the creator's specific examples.", the pair footer names the example's scope ("not a
  full-game or pick prediction"), and the Draft Room badge starts "By type:". Grid entries with `reading: "interpreted"` (farmer and
  skirmisher, skirmisher and tank, farmer and tank) show `INTERPRETED_NOTE`. A second jungle video, or the chart once read, extends `champions` in the data file only.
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
  **Team logos in Games rows** (alan, 2026-12-14; `tests/team-marks.test.ts`): each row's own team logo sits immediately
  left of its full name (after the pinned star), the same local marks, resolver and unboxed styling as Similar pro drafts
  (`TeamMark` with `reserve`, so a team without a verified mark keeps an empty box and names align). Games tab only: the
  Pick order tab and the open game panel show none. The team column is 232px (192px plus the logo and its gap) so names
  that fit before still fit; below 760px a name may take a second line instead of an ellipsis, and at 400px and below
  the pick gaps are 2px. Games marks are a little smaller than Similar pro drafts' (alan, 2026-12-14): 24x21, 22x19 below
  760px, 20x17 at 400px and below, each box the files' 7:6 shape so a mark is contained whole at its own proportions
  (measured: rendered ratio = file ratio for every mark). The Games Team filter (`PinPicker teamMarks`) shows each team's
  logo left of its name in the open menu, 24x21, decorative; "All teams" is text only; search, keyboard, pins, taps and
  option names are unchanged. Other team menus (Pick order, Pro Builds) stay text only.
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
- **Pro Drafts speed (alan, 2026-12-08, audit H5; "Pro Drafts speed" block in `app/globals.css`, `tests/pro-drafts-speed.test.ts`, smoke "pro drafts speed"):** profiled first. A real table sizes its columns from every cell, so all 186 games (31,700 elements) were laid out and painted before the first showed, and again when a game opened or a filter changed. Above phone width the markup is the same table, but `table` is a block and the header and each `tbody.game-rows` are grids with the same fixed columns (game 164px, team 192px, five picks `minmax(150px, 1fr)`; `tr` is `display: contents`, the game cell spans both rows), which lets `content-visibility: auto` skip games off screen as phones already did. Cell positions and sizes are identical to the table's (measured), the header and the game and team columns stay sticky, and the open game still unfolds in place with no scroll jump. Nothing is windowed or paged: every game stays in the page, so browser find, filters, pins, counts and scroll position are unchanged. Because the display is no longer a table's, the roles are written out (`table`, `rowgroup`, `row`, `columnheader`, `cell`). No loading animation. Measured on the local build in a headless cloud browser (median of 3): arrival by direct load 1.44s to 0.88s, arrival from the sidebar 0.94s to 0.48s, filter menu 79ms to 40ms, open a game 194ms to 81ms, apply a team filter 157ms to 108ms; at 4x CPU slowdown 6.8s to 4.0s, 4.4s to 2.3s, 435 to 284ms, 1.73s to 0.61s, 1.86s to 1.37s. Layout time on load 350ms to 55ms. What is left is script and data, not layout: the page still receives 1.45 MB of data and renders every game once (about 320ms of script); cutting that means changing what the page is sent, which is a separate decision. Any new column must be added to the grid template as well as the markup.
- **Player names** (alan, 2026-11-02; `gamePlayers` / `playerOf` in `lib/pro-drafts-game.ts`, tests in
  `tests/pro-drafts-game.test.ts` and `tests/pick-order.test.ts`): each pick in Pro Drafts names its player (Gol.gg's
  name from the recorded builds, `data/pro-builds.json`) as a quiet line under the champion in the game rows (hidden on
  phones with the champion names), the open game's Composition and Draft order, and a Player breakdown in the Pick order
  tab (keyed by Gol.gg player id). A name attaches only when the build's champion is the record's pick in that side and
  role, and the record's side is the row's team (same name, or the archive's short name with the same five picks); no
  recorded build, no name (LCK finals G3, 82964), never guessed.
- **Page views are tabs: Pro Drafts (alan, 2026-12-08, audit M8; smoke "pro drafts: Games | Pick order is a tab row"):** the site had four styles for switching a page's view. alan approved the underlined tab row (`.tabs`, as on Synergies) for Pro Drafts "Games | Pick order", replacing the boxed segment (`.seg`). Segments stay for filters and options inside a view. Same buttons, labels, `aria-pressed`, URL and kept filters; the table starts 4px lower on desktop and 6px higher on phones. He reviews each page separately: Draft Insights is its own change, and Pro Builds is not approved as previewed (no extra row on desktop).
- **Bottom navigation PROTOTYPE (alan, 2026-12-09, mobile navigation exploration; `PRIMARY` and `NAV_PROTO_KEY` in `components/Sidebar.tsx`, the "Bottom navigation prototype" block at the end of `globals.css`, `tests/bottom-nav-prototype.test.ts`):** off by default in a browser. **On by default in the app launched from the Home Screen (alan, 2026-12-14; `lib/nav-mode.ts`, `tests/nav-mode.test.ts`, `scripts/smoke-standalone-nav.mjs`):** iOS keeps a separate `localStorage` for the Home Screen app, so a `?nav=bottom` set in Safari never reached it and the installed app showed the menu. With no stored choice, a standalone launch (`display-mode: standalone`, `fullscreen`, `minimal-ui`, `window-controls-overlay`, or iOS `navigator.standalone`) gets the bar, existing installs included; nothing is stored for that default. `NAV_SCRIPT` in `app/layout.tsx` sets `html.nav-bottom` before first paint (it mirrors `bottomNavOn`; the test runs both against the same cases) so the app never flashes the menu button. Explicit choices win everywhere and are remembered in that browser (`localStorage` `da_nav_proto`): `?nav=bottom` stores `1`, `?nav=menu` stores `0` (it used to remove the key; in a browser the result is the same). Regular Safari and desktop defaults are unchanged. Only at 960px and under: a 56px bar fixed to the bottom (plus the safe-area inset) with Draft Room, Synergies, Pool (Champion Pool; the short label fits 320px), Pro Drafts and More. More opens the other six sections and the theme switch as a sheet above the bar (the same `#sidebar` element, so Escape, the scrim and the instant active state work as in the menu); it is lit while one of those six is open. A tap on the section already open returns to its top and leaves the URL alone. The menu button is hidden while the bar is on; the top bar, the pinned draft strip and the champion search stay where they were (alan: don't dock the search yet). Bars only: no blur, no floating pill. alan tests it on a real iPhone before any final version is approved; don't make it the browser default without his approval, and remove the switch and this note if he drops it. Safe area: installed iOS apps get a non-interactive strip below the five tab targets, at least 24 CSS pixels, or 8px above the system-reported inset if that is larger. `NAV_SCRIPT` marks the iOS Home Screen launch before paint, `--botnav-safe` shares the clearance with the More sheet and footer, and Safari/desktop/other installs are unchanged. The site does not set global `viewport-fit=cover`. Gesture collision still needs a real-device check.
- **Add to Home Screen (alan, 2026-12-14; `components/InstallBanner.tsx`, `lib/install-prompt.ts`, `app/manifest.ts`, `app/apple-icon.png`, `public/app-icon/`, "Add to Home Screen banner" block at the end of `globals.css`, `tests/install-banner.test.ts`):** the app installs as its own app: manifest id, `start_url` and `scope` are all `/lol-drafting/` (another site shares the github.io origin), standalone display, alan's hand-drawn "Cross Stroke" star as a full-bleed icon (alan, 2026-12-14; artwork `assets/app-icon.svg`, geometry exactly as he gave it; re-render with `node scripts/build-app-icons.mjs`). The same star is the site's brand mark everywhere (alan, 2026-12-14): champagne gold #D2B983 star, restrained cream #E6DCC8 cross stroke, warm charcoal #171614 behind the Home Screen icons and the rounded favicon (`app/icon.svg`), transparent in the sidebar and phone header beside the Draft Assistant wordmark. No lettering, gradient or glow. Paths and colours live in `lib/brand-mark.ts`; `tests/brand-mark.test.ts` keeps the three copies identical. Manifest colours are unchanged. No service worker or offline cache. A compact banner (icon, name, one line, ×) appears only after a meaningful visit (a second section in the session, or a tap or key plus 40 seconds on the site), never on a first view. Safari on iPhone or iPad gets "Tap Share, then Add to Home Screen."; a Chromium browser on a touch screen that fires `beforeinstallprompt` gets an Install button that opens the browser's own prompt; every other surface (desktop, Chrome, Firefox or Edge on iOS, in-app browsers, the installed app) sees nothing, and desktop keeps the browser's own install UI. Dismissal and an install are stored under `da_install_banner_dismissed` (this app only) and hold across reloads. It sits above the home indicator, or above the bottom navigation prototype's bar, under the menu, scrim, drawer and popovers (z-index 34), hides while a text field has focus or the site-updated notice shows, and the page keeps 84px of room below its footer while it shows. Arrives and leaves as a panel (`sheet-in` / `sheet-out`); reduced motion fades.
- **Phone menu targets (alan, 2026-12-09, mobile navigation exploration; the 960px shell block in `globals.css`, `tests/phone-menu-targets.test.ts`):** in the phone menu each of the ten section links, the Gen.G link and the theme switch is 44px tall (the links were 28px, the desktop row), and the 34px menu button takes taps on 44px through an invisible margin that stays inside the 48px top bar. On a short screen (320 by 568) the menu is taller than the screen, so it scrolls on its own. Above 960px nothing changes: rows stay 28px. The section marker measures the link, so it follows the new height.
- **Phone text fields never zoom the page (alan, 2026-12-10, real-iPhone test; the "Phone text fields: no Safari zoom" block at the end of `globals.css`, `components/useKeyboardRoom.ts`, `tests/phone-input-zoom.test.ts`):** iOS Safari zooms in when a focused text field's type is under 16px, and the ally, enemy and ban fields were 12px (the page searches 13 to 14px). Under `(pointer: coarse)` every text field, select and textarea is 16px; each box keeps the width and height it had, and the three compact draft fields keep a 12px placeholder so "Pick champion…" still fits. alan's rule: never fix this by restricting the viewport or pinch zoom, and never add a font size under 16px to a touch text field. Desktop sizes are unchanged. **Results above the keyboard:** iOS does not shrink the page for the keyboard, so while it is up (`visualViewport` clearly shorter than the window, not pinch-zoomed) `useKeyboardRoom` caps the ally, enemy and ban results list to the room between its top and the keyboard, opens it downward, and scrolls a field with under 200px of room up once (never under the top bar and pinned strip). With no keyboard it returns nothing and the lists size as before. **Bottom navigation prototype:** the bar is hidden while a text field has focus, so it never sits between results and the keyboard. Verified in an emulated phone with a simulated keyboard; alan retests on his iPhone.
- **Phone tap targets (alan, 2026-12-08, audit M7; "Phone tap targets" block in `globals.css` under `(pointer: coarse)`, `tests/phone-targets.test.ts`, smoke "phone targets"):** on touch screens a sort header's target is its whole header cell; lane matchup lines and the links under them grow by padding (each line owns a 25px band, so the shared pop-trigger margin is switched off for them); toolbar and Comp Library search fields are 32px tall like the other touch fields; "n swaps" has a 28px target inside its own slot. Rule (alan): a bigger target ends where the next control begins, never over it. Left alone on purpose: the candidate name (a tap beside it lands on its row, which previews the same champion) and the phone slot pencil (24px on a 56px slot). Desktop is untouched.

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
  "Pairing details" when the other half of the bot lane is locked. "Open in Draft Room" writes the pair into the stored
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
- **Dotted runs (alan, 2026-12-08, audit M4; "Dotted runs" block at the end of `globals.css`, `tests/dotted-runs.test.ts`, smoke "dotted runs"):** a run of items joined by "·" (data status line, candidate signals, drawer scout tags, Comp Library tags and evidence, Patch Notes and Insights meta) never opens a wrapped line with the separator. Every item carries its own dot in a fixed slot in front (`--dot-slot`), and the run is shifted left by one slot and clipped there, so a dot at the start of any line is never painted while dots between items look as before. A new dotted run joins the shared selector list; never go back to `item + item::before`, which paints the dot on a wrapped item. Not covered: `.arch-diff` and separators typed into a string.

- **Pro Builds view tabs (alan, 2026-12-08, audit M8; `components/BuildsTabs.tsx`, `.title-row .tabs.builds-views`, smoke "builds: Champions | Pinned players is a tab row"):** Champions and Pinned players use the shared `.tabs` look (gold underline on the open view, `aria-current="page"`) and stay in the page title row, so desktop gains no row (alan: no extra 39px) and the phone header is 10px shorter than the old segment. They are links between two pages, not a tablist. Inside the title row the tabs drop their own bottom border and margin; don't move them under the header.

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
- **Table states (alan, 2026-12-08, audit T1; `lib/drawer-row.ts`, `tests/table-states.test.ts`, smoke "tables:"):** five states, each recognisable in both themes. Hover: `--surface-hover` tint. Open row (details unfolded): `--accent-subtle` surface plus a 1px gold rule on its leading edge. Drawer row: the row whose champion drawer is open gets the same surface and rule until the drawer closes (the table marks rows with `data-row-champ`, plus `data-row-role` where a champion has a row per role; `ChampionProvider` renders one style rule while a drawer is open, so no row re-renders). Focus: the 2px gold outline. Sorted column: gold header with "↓", and its cells in the strong weight (600) all the way down, weight only. Gold stays on the rule, the outline and the sorted header; never a gold cell. The zebra stripe is written `tr:nth-child(even of .pool-row)` without the row class, because with it the stripe outranked hover and the open surface on every even row. A new champion table adds `data-row-champ` to its rows and gets the drawer state for free.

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
- **Sorted column is on the header (alan, 2026-12-08, audit L2; `tests/aria-sort.test.ts`, smoke "sorted Pro priority column"):** `aria-sort` goes on the `<th>`, never on the sort button inside it (it is only valid on a column header, so on a button the sorted column went unannounced). Pro priority now matches Champion Pool. Nothing visible changes.

- **Page views are tabs: Draft Insights (alan, 2026-12-08, audit M8; smoke "insights: the views are a tab row"):** Explore Pairings, Learn Concepts and Video Library are an underlined tab row (`.tabs.ins-nav`) under the page header, no longer a boxed segment inside the sticky filter bar. The filter bar (`.ins-tools`) renders only when the open view has something in it: Learn Concepts' champion, source and search filters, or the "Back to pairing" button. Explore Pairings and Video Library start 22px higher on desktop and 58px higher on phones; Learn Concepts starts 32px lower on desktop (tabs and filters are two rows now) and 28px higher on phones. Same buttons, counts, `aria-current` and URLs. "Bot + Support / Mid + Jungle / Top + Jungle" inside Explore Pairings stays a segment: it is an option within a view.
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
  history (`history.pushState` / `replaceState`, read back through `useSearchParams`; Meta, Pool, Patch Notes, Pro Builds and Draft Insights share
  `components/useUrlParams.ts` for this), never `router.push` / `replace`;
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
- **Swaps count contrast (alan, 2026-12-08, audit L3; `.lu-swaps`, `tests/swaps-contrast.test.ts`):** the Comp Library "3 swaps" control rests in `--text-faint` at full opacity and lifts to muted when its slot is hovered. It used to rest at 45% opacity, under the 4.5:1 floor. Quiet text is made with a text token, never with opacity on the text.

- **Motion and interaction system** (alan, 2026-10-12, Impeccable interaction pass; `tests/interaction.test.ts`, smoke
  "Interaction and motion audit"): smooth is not the same as animated. Every duration is a token in `app/globals.css`
  "Motion": hover 100ms, tabs / selection 140ms, dropdowns / popovers 140ms in and 90ms out, drawers / sheets / mobile nav
  220ms in and 160ms out, `--ease-out` arrivals and `--ease-in` exits; no literal durations in CSS or components.
  Selecting, locking and filtering change state instantly (only a fresh lock acknowledges itself); only arriving surfaces
  move. Reduced motion keeps fades and drops movement (no global kill); JS scrolling uses `scrollBehavior()` from
  `lib/motion.ts`. The drawer exits before unmounting and returns focus to its opener; on phones it has a scrim and holds
  the page still. Since 2026-12-11 (alan's motion brief, pattern 12) the exit is interruptible (`lib/panel-motion.ts`): any
  new open request while it plays, the same champion included, keeps the drawer open and turns it back from the frame on
  screen (it used to be lost, or restart the entrance from nothing); a re-open after Back puts the history entry back;
  the leaving drawer and scrim take no taps, so the next tap reaches the page. Each page passes its drawer state as `opened`. Role handoff (alan, 2026-12-11): a lock of the role being picked that moves the room to another role animates only the incoming `.fit-role` panel and the tab underline (`lib/role-handoff.ts`, asked in `lock()` before the commit, decided in a layout effect on `active`); every other role change settles a running handoff, the last pick never animates; rendered checks in `scripts/smoke-role-handoff.mjs`. Every dropdown is a fixed portal placed by `menuPlace` (`components/Select.tsx`; PinPicker too), opens
  on click / typing / arrows, never on focus. Tab lists and option strips use `components/roving.ts` (one Tab stop, arrow
  keys). Hover cards swap in place between neighbours. Draft Room derives everything from the board in one `useMemo`
  and never re-keys on its own URL writes (`markOwnQuery`), so a lock keeps the tab, filter, open rows, focus and undo.
  Coarse pointers get 32-40px controls and invisible hit margins; desktop density is unchanged. The row's "Why" chevron
  (`.fit-toggle`) gets a 44px-tall invisible margin on touch (2026-12-07), so a near miss expands rather than previews.
  Sliding selection (alan, 2026-12-07, state-change gap pass; `components/SlideSelection.tsx`, mounted once in the app
  layout, `.sw-ind`, `--dur-slide` 180ms, `--dur-swap` 160ms): on `.tabs`, `.seg`, `.drawer-tabs` and Draft Room role tabs the
  highlight (`.active`) slides from the old option to the new one; the state changes at once and only an inert copy moves.
  Section tabs (`.tabs`, `.drawer-tabs`) fade the new section in (opacity only); a switch to another site section is RouteFade's crossfade (below);
  `.seg` filters and role tabs slide only. Tables, sorts and filters never fade. Reduced motion: no slide, fades kept.
  Coverage (alan, 2026-12-11): `scripts/smoke-tab-slide.mjs` clicks through every visible strip with one selected option on
  eleven pages at 1440 and 390px, checks the copy lands, that a change mid-slide starts from where the copy is drawn
  (no jump), arrow keys on a tablist, and reduced motion. The copy waits for the clicked option to render, however many
  frames its section takes (given up after 2s), and a newer switch replaces one still waiting (alan, 2026-12-22: a 20-frame
  limit dropped the slide on phone Pro Drafts); the check requires the copy within 3 frames of the option rendering.
  On Pro Drafts' Games / Pick order the last tap wins, however fast (alan, 2026-12-22): `showTab` compares a tap with the
  last tab tapped, not with the tab still on screen or the URL, which Next writes back as an older tab lands.
  `tests/tab-slide.test.ts` keeps every `role="tablist"` on a strip class.
  Row glide (alan's motion brief, 2026-12-11, pattern 10; approved as DESIGN.md's "Sort-only row glide", the one
  exception to instant tables; `components/useRowFlip.ts`, `data-row-key`): a sort click on
  Champion Pool or Meta Pro Priority notes where each row is drawn, the order changes at once, and up to 30 rows on screen
  glide at most 96px over `--dur-slide`. Any other change to the rows (filter, search, tournament, patch) stops every
  glide. Rendered checks: `scripts/smoke-row-glide.mjs`. Reduced motion: none.
  Section switches (alan, 2026-12-12: "meaningful view switches still feel like jumping to a different page"; `components/RouteFade.tsx`,
  `lib/route-fade.ts`, `tests/route-fade.test.ts`, smoke "route fade" via `scripts/smoke-route-fade.mjs`): before, the old page sat
  unchanged until the next one committed (80-420ms desktop, up to 2.4s at 4x CPU), the new page painted at full opacity, then
  SlideSelection's `useEffect` dropped `main.main` to 0 and faded it in 15-870ms later (a flash and a blank frame; Synergies tabs
  blanked the whole page too). Now a capture-phase click on a same-origin link to another section (first path segment after
  the base path) dims `main.main` from its drawn opacity to `DIM` .5 over 110ms ease-in; a `useLayoutEffect` on `usePathname`
  (same commit as the new DOM) raises it from the drawn opacity, clamped to .5-.75, to 1 over 160ms ease-out, then cancels the
  animation so no fill or stacking context stays. Back / Forward start at .5. Same-section paths, search params and hashes skip
  it; a dim whose page never arrives is given back after 4s. Measured after: never under .5, no drop once the new section is
  drawn, board kept, new section at scroll 0.
  Sidebar marker (alan, 2026-12-07, same pass; `.nav-marker` in `components/Sidebar.tsx`): the current section's surface and gold bar are one element that slides to the new section over `--dur-slide` (first placement and resizes don't animate); reduced motion moves it without sliding.
  Lock confirmation (alan, 2026-12-07, action-by-action review of the 30 principles: the old 140ms `lock-in` pulse was too faint to see; `.slot-lock`, `lock-shut`, `lock-ring`, `mini-ring`, `--dur-confirm` 600ms): a locked slot shows a small lock beside its role tag; on a fresh lock its shackle drops shut over `--dur-slide` and the slot rings once (held for the first 30%, then fading linearly over `--dur-confirm`; enemy slots in `--enemy-line`), and the mini board cell rings with it. The lock applies at once; nothing waits on the animation. Pin settle (`components/ConfirmPin.tsx`, `data-just`, `pin-on`): pinning a pick scales its icon in over `--dur-slide`; unpinning is instant. Reduced motion (changed 2026-12-08, alan: restraint must not remove useful feedback): no shackle drop or pin settle and the lock shows closed, but the slot's ring and the mini cell's ring still appear and fade in place (the mini outline keeps one offset instead of growing).
  Video 4 rules (alan, 2026-12-07, "Recommended set"; Draft Assistant took rules 1, 2, 4, 5, 8; 3 has no failed submit here, 7 was already met by the View Transition theme switch, 6 is met: every animation is transform / opacity except the sidebar marker's height and width, kept after profiling, 9 and 10 not used). **Entrance scale:** the `from-*` keyframes also grow from `scale(.97)` at the trigger-side `transform-origin` (menus, popovers, hover cards, tips); `pop-in` for in-page reveals keeps its plain 3px. **Press:** `.btn` and `.icon-btn` dip to `scale(.97)` while held (in over `--dur-hover`, back over 160ms `--ease-out`); never chips, tabs, rows or cards; none with reduced motion. **Directional slide** (`components/useDirectionalSwap.ts`): the drawer's ‹ › champion stepper, Patch Notes' ‹ › patch stepper and a game picked in Pro Builds' newest-first recorded-games strip (`.build-game-swap`, alan's motion brief Dec 11, smoke "games strip") bring the new content in 14px from the side moved toward over 160ms (Web Animation, transform + opacity); tabs, filters and selections keep the plain swap; reduced motion swaps without the slide. **Smooth height** (`components/Disclosure.tsx`): a disclosure the user opens grows from 0 to its height over 180ms `--ease-out` (the body still fades in with `pop-in`); one rendered open does not animate, reduced motion opens at once. **Fold** (alan's motion brief, Dec 11, 2026; `lib/fold-motion.ts`, `tests/fold-motion.test.ts`, smoke "disclosure: folds back"): closing folds over the same 180ms (height and top margin together, `.disclosure.closing` turns the chevron back at once), and a toggle mid-motion reverses from the height on screen in the time the distance needs (min 60ms); reduced motion closes at once. **Tooltip skip delay** (`components/TipLayer.tsx`): first tip after 300ms (`SHOW_MS`, was 350); for 400ms after a tip closes (`WARM_MS`) the next opens after 60ms with no entrance (`.popover.tip.warm`), so crossing the gap between two icons no longer restarts the delay.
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
- **Never lose a draft silently** (alan, 2026-12-08, UI audit C1; `replacedBoard`, `addHref`, `parseAdd`, `withAdded`, `addDisplaces` in `lib/draft-persist.ts`, `.draft-prior` in the room, tests in `tests/draft-persist.test.ts`, smoke "replaced draft" and "add link"): when a link replaces a board that had picks (a comp, a pro game, a shared draft, Back to an older room URL), the room opens with the link's board and a status line under the header, "This replaced the draft you had open: Gangplank, Vi, Ahri, 2 enemy", with **Restore my draft** and **Keep this one**. Restore brings back the whole previous state (alan, 2026-12-08): every ally pick, the enemy picks in order with their confirmed or flexible roles, the bans, the open tab, the list filter and a chosen patch. The line names the bans it holds ("2 banned"), and a board that differs only in its bans counts as a different draft (`samePicks`). The previous board is kept for the tab (sessionStorage `draft-room:replaced`), so a refresh still offers it; Clear draft drops it (it has its own undo). No timer and no dialog. Links that bring one champion or a pair (Synergies and Pro Builds "Open in Draft Room", the drawer's "Open in Draft Room" and "Draft this pair") are `/?add=role:id`: the champion joins the current draft in its role and everything else stays; the room then writes its normal URL. If that role held another champion, the champion was elsewhere on the board, or it was banned (the add lifts that one ban), the same offer appears; an add never touches the other bans. Whole boards (`?shell=`, role slots, `?vs=`) still replace: a URL naming a board always wins.
- **Persistent Draft Room** (alan, 2026-10-18; `lib/draft-persist.ts`, `tests/draft-persist.test.ts`, smoke "persistent
  room"): the room is a workspace. Both teams' slots, the highlighted role tab, the list filter and a chosen pro meta patch
  are kept in localStorage (`draft-room:board`) on every change, so other sections, a refresh or reopening the site bring
  the draft back (a restored board is written back to the URL). A URL naming a board (a role slot, `?vs=`, `?shell=`)
  always wins and replaces what was stored; only a bare room URL restores. Clear draft empties the stored picks. Stored ids
  are checked against the roster, each champion once, allies first. "I'm playing" keeps its own key; nothing here scores.
- **Comp Check headline keeps names (alan, 2026-12-08, audit M9; `lowerKeepingNames` in `lib/model-v2/plan.ts`, `tests/comp-headline-names.test.ts`):** the headline joins a finding's label in lower case ("Dive, but …"), which also lower-cased a champion's name ("gangplank is unprotected"). The names of the champions in the draft now keep their capitals; the rest of the label is lower-cased as before. Wording only: the read, its findings and their order are unchanged.

- **Comp Check timing: only the strongest phase stands out (alan, 2026-12-08, audit T2; `lib/timing-peak.ts`, `tests/timing-peak.test.ts`, smoke "Comp Check timing"):** the three timing bars were all gold. Now the strongest phase has a gold bar and a bold label and value; the other bars are neutral. The word "peak" is not shown (alan). Two phases tied for the top are both marked; three equal phases mark none. The emphasis is relative to this composition's own phases, never a claim that the phase is strong: every value (`n/5`) and the timing sentence stay, and the bar length is still the value, so a 2/5 that leads 1, 2, 1 is a short gold bar. Not colour alone: weight carries it visually, the phase has a title, and a screen-reader line says "Strongest phase for this composition: Mid (4 of 5)." Display only; the model does not read it.
- **Comp Check says how to play it; Similar pro drafts say why (alan, 2026-12-11; `lib/model-v2/playbook.ts`, `tests/comp-playbook.test.ts`, smoke "comp check: who starts" and "similar pro drafts: own team mark"):** under the plan, a **Fight** line names who starts and who follows from the kits' fight-start field and the plan's own definitions (a dive's starter and followers reach the backline; two starters the kits cannot tell apart are named together, "Jarvan IV or Alistar starts", never an invented order) and replaces a dive's win-condition sentence; a **When** line says when to push from the timing curve ("avoid dragging fights out late" only when late is its weakest phase and 3/5 or less, and not when a "Falls off late" weakness already says it). Each kept weakness with advice in `PLAY_AROUND` shows how to play around it under its label, visible while folded; accepted tradeoffs never do. Covered plan jobs fold into one line ("Covers all 3 dive jobs"), with who covers each under Full analysis; the headline drops its "The plan still needs" sentence (`lead`) because the missing jobs are listed right below; a "should bring" need that only restates a missing job points back to it. Grid values say their scale (`2/3`, best champion) or that they are team totals (`2 total`), and AD / AP are shares (`25% / 75%`). No enemy pick, pro data, power spike or stat is read; nothing reaches a score. Similar pro drafts: the row's own team's mark sits left of its full name. Every team id the pro draft data can show has its own logo (`components/team-marks.ts`, alan 2026-12-11 "ADD ALL LOGOS", then "logos should be bigger no square just the logo"): unboxed and transparent, contained in an invisible 28x24 box (26x22 at 760px and below), no fill, border, radius or shadow, never clipped or stretched. All 31 come from Riot's LoL Esports team records, fetched read-only with alan's approval; each theme shows Riot's variant that reads on its background (image or alternativeImage), and Team Liquid and Team Secret Whales (light) and FURIA (dark), which Riot has in one colour only, get a hairline drop-shadow edge on the mark's own outline in that theme (sources, hashes, dates and same-organisation notes in `assets/teams/provenance.json`; official hosting verifies the source, not permission to republish). The Finals hub keeps its Wikipedia Gen.G and BLG files. Matched by exact id, plus the LCK archive's `HLE` and `DK`; never the opponent; decorative, empty alt; a failed image is text only, with an empty box where other rows have a mark so names align; `tests/team-marks.test.ts` fails if a team in the data has no mark, and a faint line says why it matched from the counts that ordered it ("3/4 same-role picks · 1 in another role"), never a similarity score.
- **Phone Comp Check line** (alan, 2026-10-12): below 1180px the Draft Room shows one line under the board and in the
  pinned mini board (`CompSummaryLine`, `lib/comp-summary.ts`, `tests/comp-summary.test.ts`): the open role's top needs
  and the worst non-minor weak point, "No major weak points" when clean, "Early read" with two picks, nothing actionable
  before that. Never a score; a tap jumps to the full Comp Check.
- **Lane matchups under their slots (alan, 2026-12-08, audit M2; `components/LaneMatchups.tsx`, `.lane-cells` in `globals.css`, `tests/lane-matchup-layout.test.ts`, smoke "lane matchups"):** from 761px up each lane read sits in its lane's column of the board (the board's own five-column grid, label in the 64px label column from 1181px), verdict and win rate on the first line and that lane's caveats on the second. A caveat ("older patch", "likely opponent") is said once, on the row's last line as "All five lanes: …", only when all five lanes are read and all five carry it; one lane without it and every lane keeps its own. The role name stays in the markup for screen readers. Phones (760px and under) keep the wrapped one-lane-per-line list unchanged. Figures, colours, the evidence card and the top-lane links are untouched.

- **Meta / Research folding** (alan, 2026-10-12): Pro priority, its filters and the Tournaments table stay open; Tournament
  comparison, both pairing tables, Recent drafts and Research notes are folded section Disclosures with counts.
- **Data status line (alan, 2026-12-08, audit M5; `lib/freshness-view.ts`, `components/ProFreshness.tsx`, `tests/freshness-view.test.ts`, smoke "data status:"):** on Synergies, Pool and Meta the two-line status is one line while every tracked tournament is on Gol.gg, finished and counted (`settled`): "Data through Nov 15, 2026 · 3 tournaments, all finished · 187 of 188 games recorded" with a small chevron. The coverage counts stay on the line, so a game that could not be imported is never hidden. The line is a real button (`Popover`): hover, click, tap (bottom sheet) or Enter opens "Data status" with the last update, the exact last check and each tournament's status and recorded/played games. The full per-tournament line comes back by itself for a live tournament, one Gol.gg has not listed yet, an unknown status or game count, or no stored update. Pro Drafts keeps its own compact line (`compact`), and the Comp Library line (`CompFreshness`) is unchanged.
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

- **Alt+P goes to the board, and "I'm playing" is one Tab stop (alan, 2026-12-08, audit M6; `lib/board-shortcut.ts`, `tests/board-shortcut.test.ts`, smoke "board key"):** Alt+P (Option+P on a Mac; P for pick) anywhere in the Draft Room focuses the field of the role being picked (else the first open field, else the first locked slot), which opens its list. The first version used a plain "/"; alan had it changed because that replaced Firefox's own quick find: **never bind "/" or "'" on this site, and never a key a browser already uses** (Ctrl+F, Ctrl+P and the rest are untouched; Alt+P is free in Firefox, Chrome, Edge and Safari). A modifier also means there is no single-character page-wide shortcut to switch off (the row keys C and Shift+Enter act only on a focused candidate row). It never fires while typing (inputs, textareas, selects, editable regions, combobox and textbox roles, text composition), with Ctrl, Cmd or Shift held, on key repeat, or when something else already handled the key. The physical P key counts as well as the letter, because Option+P types another character on a Mac. The field of the role being picked shows a faint key hint ("Alt P", or the Option sign and P on Apple keyboards, `boardKeyLabel`) on wide pointer screens, only where the field has room for it beside the placeholder (1440px and up for the Apple form, 1600px and up for "Alt P"), until it has focus, and carries `aria-keyshortcuts="Alt+P"`. "I'm playing" is a roving group: one Tab stop (the chosen role, else Top), arrows, Home and End move focus between the five roles without choosing one, Enter or Space toggles as before. It does not use `rovingKeys`, whose selection follows focus: a role here is a saved preference. Tab presses from page load to the first champion field: 22 before, 18 after.

- **Locked name in a picker (alan, 2026-12-08; `takenExact` and `shakeOnce` in `lib/motion.ts`, `tests/picker-taken.test.ts`, smoke "picker: Enter on a champion locked elsewhere"):** when the typed name is exactly a champion already locked on either team, Enter locks nothing (it used to lock the next name containing the letters: "Vi" with Vi locked gave Viktor, or Anivia on the enemy side). The list's first line is a dimmed, unselectable "Vi · locked in Jungle" (`li.taken`, also announced through a `role="status"` line), no option is highlighted, and Enter shakes the field once (±4px, 240ms, none with reduced motion; the first use of the error shake here). Arrow down then Enter still locks the option chosen. Same in ally slots, enemy slots and the enemy "+ Add champion" field. A free exact name still locks at once.

- **Focus after a list lock** (alan, 2026-12-08, UI audit H3; `refocus` and `listPanel` in `components/DraftRoom.tsx`, smoke "focus after a list lock"): locking from the recommendation list used to drop keyboard focus to the document, because the locked row leaves with its role. Shift+Enter now moves focus to the first row of the role the room goes on to, so a draft can be finished from the keyboard; a clicked Lock moves it to the list panel itself (focusing a row would preview it in the slot). With all five locked, focus goes to Comp Check. It waits until the list has caught up with the board, never scrolls (`preventScroll`), gives up after 1.5s and leaves a lock typed into a slot as it was.

- **Copy link (alan, 2026-12-08; `components/CopyLink.tsx`, smoke "copy link"):** the Draft Room header has a "Copy link" button beside Clear draft. It copies the room's address with the current picks and enemy row (`draftQuery`, no focus or filter) and confirms on itself: the label becomes "Copied" in `--success` with the `sw-in` fade, holds 1.5s and changes back; a refused copy shows "Copy failed" in `--danger`. The result is announced through a status line. With nothing locked it is `aria-disabled` and its tip says "Lock a pick to share this draft".
- **One-click lock from the list (alan, 2026-12-08, audit H2; `tests/list-lock.test.ts`, smoke "list lock"):** every candidate row shows its Lock all the time, on pointer and touch screens (it used to appear on hover, and on touch only after a preview), so a lock is one click or tap and never depends on hover. At rest the button is quiet (transparent, hairline, muted text; the row's hover firms it up); only the previewed row's Lock is gold, so the list holds one gold Lock at most. A click on the row or its name still previews and locks nothing; Shift+Enter, the comparison's Lock and the slot picker lock as before. On touch screens the Lock has a 44px-tall hit area that ends 2px past its sides, so it never overlaps the score or the chevron's own margin. Styles only: the row's markup, order and scores are unchanged.
- **Candidate rows in two groups (alan, 2026-12-08, audit H4, built with the H2 Lock column; `lib/chip-groups.ts`, `components/RecordLine.tsx`, `tests/chip-groups.test.ts`, smoke "candidate rows:"):** a row showed up to eight equal-weight tags in one run. The same tags, in the same order, now sit in two groups. Beside the name: what decides the pick (pool tier in bold, saved or proposed synergy, Best fix / fit, Counter, Theoretical, Risk). Line two: the reason and tradeoff, so the decision reads without opening Why. Line three, only when there is any: "Pro record" and the pro evidence tags (pro games, Pro priority, First rotation, Blind, usage, comp responses) in small faint type. Every popover, link and tooltip is the same element as before (`chip` renders both groups). **Overflow is never silent:** when the record tags do not fit one line, a "+N" button counts the hidden ones and opens the whole line in place ("less" closes it); no fade, no cut. On touch screens the opened tags stack 25px apart so no tag takes its neighbour's tap. **Heights:** desktop rows with a pro record are 56px (padding tightens to 3px), rows without one 47px; alan asked for 56 to 60 where practical and not the 66 of the first preview. On phones the Lock column takes 46px of the row, and grouping makes rows shorter than before (Nautilus 122 to 101px, seven support rows 671 to 581px in total) while the reason may wrap to two lines so a tradeoff is not cut. Order, scores, labels and every analytical distinction are untouched; nothing in ranking or scoring reads the grouping. While the line is shut, the tags that wrapped off it are `inert` (no invisible focus, not read out; alan, 2026-12-08); the count is re-measured after every render, on resize and when web fonts arrive. The record text is 11px (`--fs-xs`), the size pro tags had before, never smaller.

- **Theme icon crossfade (alan, 2026-12-08; `.theme-icon`, `theme-icon-in` / `theme-icon-out` in `components/ThemeToggle.tsx` and `app/globals.css`):** on a switch the sun and moon crossfade in place over `--dur-theme` (200ms): the outgoing icon fades and shrinks to .85 while the new one arrives. Keyframe animations, because the theme pass turns every transition off, and so the icon also crossfades where the page switch is instant (no View Transitions). Reduced motion keeps the fade and drops the scale. No blur (transform and opacity only). Nothing animates on first load, and the label changes at once.

- **Bans row (alan, 2026-12-08, audit D1; `components/Bans.tsx`):** a quiet row under the enemy team: muted 16px portraits in hairline chips (as bans read on Pro Drafts; no fill, no gold), a 170px field, a faint n/10 count once there is a ban. At ten the field turns read-only, loses its input box (2026-12-29: it looked like a field to type in) and says "Ten bans: remove one to add another"; keyboard focus still shows. Chips wrap; on touch screens chips and the field are 32px tall with a 28px remove target. Removing a ban by its button keeps focus in the row. Behaviour and scope are in `docs/claude/layer-features.md`, "Bans".

- **Champion ring and pop surface (alan, 2026-12-08; `--champ-ring`, `--surface-pop`, `--surface-pop-hover` in `app/globals.css`):** every champion portrait carries a 1px translucent inset ring drawn over the art (`.champ:not(.empty)::after`; black at 14% in light, cream at 16% in dark), so light art keeps an edge on ivory and dark art on near-black; the gold and enemy selection rings are separate outer rings and unchanged. Menus, popovers, tips, the champion picker list and the comp swap menu use `--surface-pop`: the same near-white in light, and in dark one step lighter than raised panels (#1B1C20; `--text-faint` stays at 4.6:1 on it), because a shadow barely reads on near-black. Rows inside them hover on `--surface-pop-hover`. The drawer and panels keep `--surface-raised`.

- **Drawer in the address (alan, 2026-12-08; `lib/drawer-url.ts`, `components/useDrawerFromUrl.ts`, `tests/drawer-url.test.ts`, smoke "drawer: its champion and tab"):** while the champion drawer is open, the URL's hash names its champion, role and tab (`#champion=vi&role=jungle&tab=pro`; Overview is left out). It is the drawer's own history entry, so closing (×, Escape, click outside, Back) returns to the page's URL as it was, and a tab, role or champion change in place rewrites that entry without a new history step. A refresh or a shared link reopens the same champion on the same tab (`ChampionProvider` and the Draft Room read the hash once on load; an unknown champion is ignored). It is a hash, not a query, so no page's filters or `useSearchParams` handling see it. Drawers opened inside a comp (Comp Library) stay out of the address: they depend on that comp's lineup, and the page keeps its own `#comp` hash. "The last tab is remembered for the next open" still holds within a visit.

- **Unconfirmed enemy role on phones (alan, 2026-12-08, audit L4, option A; `.slot-unsure` in `globals.css`, `unsureText` in `DraftRoom.tsx`, `tests/unsure-role.test.ts`, smoke "phone enemy slots:"):** at 760px and below the slot drops its role line, so "likely" and "flex" were shown by the dashed border alone. An enemy slot whose role is not confirmed now carries a small "?" on the corner of its portrait, and its accessible name ends ", Mid role not confirmed (likely)" (the same words the wider layout shows). The dashed border, the compact height and the portrait are unchanged; confirmed slots have no mark. The pencil still opens the existing role menu (confirm, flexible, replace, remove), whose dialog label states the unconfirmed role. Wider screens show the words. Since 2026-12-29 the "?" and the spoken words also replace the visible note from 761 to 1279px, where the words ran under the pencil and into the next tile (see "Board tiles hold long names").
- **Header buttons hold their width (alan, 2026-12-08; `.btn.hold-w` in `globals.css`, smoke "header: Copy link and Clear draft keep their width"):** "Feedback should change the button's state, not disturb the surrounding interface." A button whose label changes carries its other labels in `data-hold-a` / `data-hold-b`; they are laid out at zero height so the button is always as wide as its widest label, whatever the font. Copy link (Copy link / Copied / Copy failed) and Clear draft use it. After a clear the same-width button reads "Undo clear" (was "Draft cleared · Undo", 54px wider), with the tip "Put the cleared draft back" and a status line "Draft cleared. Undo clear is available." for screen readers. Use `hold-w` for any new button that swaps its label; do not give a state its own `min-width`.
- **Focus rings appear at once (alan, 2026-12-08; `--t-ring` in `globals.css`, `tests/interaction.test.ts`):** rings are box-shadows, and inputs, checkboxes, select triggers, segmented and icon buttons, pick buttons and usage bars also transition `box-shadow`, so their ring used to fade in over 100ms. Every `box-shadow` transition now reads `--t-ring`, and `:focus-visible` sets it to `--dur-instant`. Text fields, Select triggers and the player picker box (ring by `:focus-within`) also drop their border transition while focused, since the accent border is part of their ring. Hover colour, background and the .97 press are unchanged, focused or not. A ring still fades out over 100ms on blur. New rules: never write `box-shadow var(--t-fast)`; the test fails on it.
- **Hover needs a moving mouse (alan, 2026-12-08; `lib/hover-intent.ts`, `tests/hover-intent.test.ts`, smoke "tooltips: a re-ranked list"):** when the candidate list re-ranks after a lock or an enemy pick, the browser reports the still mouse as entering whatever row arrived, and a tip used to open on it (reproduced: 38 of 168 samples). `hoverEnter(event, el, start)` compares the event's position with the last real mouse position: moved means start now, same place means wait for the next `pointermove` and start only if the mouse is still on the element. TipLayer (title tips), `Popover` hover triggers (evidence cards), `InteractiveChampion` and the Draft Room slot card all open through it. TipLayer still parks the native `title` at once, so the browser's own bubble cannot show either. Keyboard focus tips, touch taps, the 300ms delay and the 400ms warm window are unchanged. The candidate row's own hover highlight still follows the row under the mouse (it is a highlight, not a surface).
- **Phone Draft Room header (alan, 2026-12-08; `.draft-head` phone block in `globals.css`, smoke "phone header"):** at 620px and under the header is two fixed rows, 66px in all (it was 66 to 98px and re-wrapped as picks locked). Row one: the title with the comp status at its right. Row two: the pick counter at the left, Copy link and Clear draft pinned at the right, so Undo appears exactly where Clear draft was at every pick count and in every feedback state. At 350px and under the counter is two short lines ("5/5 locked" over "5 enemy") inside the button row's height. More status badges than fit scroll sideways rather than add a row (only the four-badge worst case): `components/StatusStrip.tsx` then fades the edge that has more, names the strip ("Comp status, scrolls sideways") and makes it a focus stop so arrow keys scroll it; a strip that fits has no focus stop. Every badge stays in the page for screen readers. The markup wraps the status in `.draft-status` and the buttons in `.draft-btns`; both are `display: contents` on desktop, whose layout is unchanged. Buttons look 32px tall on phones and take taps 44px tall (a label pseudo-element reaching 7px above and below and halfway across the gap, so the two never overlap). Do not let anything in this header wrap to a third row.
- **Visually hidden lines inside a positioned parent are pinned (alan, 2026-12-08; `.picker > .sr-only`, smoke "phone 320"):** `.sr-only` is `position: absolute` with no `left`/`top`, so it sits where it would have flowed. The slot picker's status line flowed past the slot's right edge, and at 320px the page scrolled sideways by 30 to 40px once two or three picks were locked (26 of 188 states). It is now pinned to the picker's corner: still 1px, still announced. Never mask this kind of thing with `overflow-x: hidden` on the page; give a new `.sr-only` inside a scrolling or narrow container `left: 0; top: 0` the same way.
- **Off buttons say why (alan, 2026-12-08; `components/whyOff.ts`, `components/TipLayer.tsx`, smoke "off buttons"):** an action button that is off keeps `aria-disabled` instead of `disabled`, so it stays in the tab order and its `title` (the reason) shows on hover, on keyboard focus and on a tap; the click does nothing. Applied to Clear draft ("Nothing to clear yet"), Copy link, Compare when three are compared (row and comparison panel), "+ Add champion" with five enemies in, Mark flexible, the Patch Notes ‹ › steppers and Pro Priority's Changes view. Styles pair `[aria-disabled="true"]` with `:disabled`. Option grids, champion pick buttons and zero-count filters keep `disabled` (the count or the grid already explains them). TipLayer shows a tip on a tap of an `aria-disabled` control and keeps it when focus moves onto that control.

- **Enemy add list stays shut after an add** (alan, 2026-12-08, UI audit H6; `listOpen` in `EnemyAdd`, `components/EnemyRoles.tsx`, smoke "enemy add: the list stays shut"): after a champion is added the field keeps focus and stays empty, but its list no longer reopens over the enemy slots, so the placement, the "likely" role and the slot's lock ring are visible. Typing, an arrow key or a click in the field opens the list again; while it is shut Enter adds nothing (an empty Enter used to add the first champion in the alphabet). The first open from "+ Add champion" still shows the list.

- **/ui-lint fixes (alan, 2026-12-07):** a "Skip to content" link (`.skip-link`, first in the app layout, hidden until keyboard focus) jumps to `<main id="main">`; `<meta name="theme-color" id="theme-color">` follows the theme (#FFF8EE light, #090A0C dark), set by the head script before paint and by ThemeToggle; every search box has `autoComplete="off"`, `spellCheck={false}` and a placeholder ending in "…".

- **Slot controls without hover (alan, 2026-12-08, audit M1; `tests/slot-controls.test.ts`, smoke "slot:"):** a locked ally slot shows "Change" and a small × in its corner all the time (faint at rest, firmer on hover or focus; "Change" used to be invisible until hover and removing took three steps). × removes the pick in one click, the same removal as the picker's "Remove" row, and focus lands in the emptied slot's field. With the slot's own button focused, Delete or Backspace removes the pick; the keys do nothing from "Change", from × or while typing in any field, and the portrait still opens the champion drawer. Enemy slots are one line shorter, so their corner shares a line with the role tag: they keep one control (the role menu, which holds Replace and Remove; a pencil alone at 761 to 1180px) and the tag reserves its space, so "MID likely" is never covered. The role menu's trigger also stays in the corner on touch tablets (the shared tap-target rule had made it `position: relative`, dropping "Role" onto the name). Phones keep one 24px pencil per slot and remove through the picker.
- **A champion's name never loses its first letter (alan, 2026-12-08; smoke "phone slots:"):** on phones a full enemy row sat 12px left of its slots, so "Renekton" read "enekton" and the portrait was cut. Moving the slot pencil into the corner (audit M1) removed the cause. The rule stands for every slot, both teams, confirmed and likely roles: the name and the portrait start inside the slot, and a name too long for it would be cut at the end with an ellipsis, never at the start (since 2026-12-29 no champion's name is cut on the board). Do not centre content wider than its slot.
- **Small transitions and load jump (alan, 2026-12-07, five-tool improvement pass; "Hover polish" and "Load jump" blocks at the end of `app/globals.css`, `lib/icon-fade.ts`):** hovers that snapped ease over `--dur-hover` (table row fills, sort headers, cell links, disclosures, segmented controls, icon buttons, the fit toggle, source and game links, pop-up triggers, the sidebar's mascot link, footer links), and a few controls that had no hover get one (`.cc-more` summaries, source links outside scout sources, the lineup champion ring). Colour only, so it stays with reduced motion like every other hover here. Champion, item and patch-note icons fade in over 120ms the first time each source loads on the page (`fadeInOnce` on the `<img>` `onLoad` in `ChampIcon`, `BuildParts`, `PatchNotesView`: a Web Animation, a module-level set of seen sources, none with reduced motion). The sidebar's nav icons are `aria-hidden`. **Load jump:** pages that read the URL render on the client, so the static page holds only its header and painted the footer in view before pushing it off (layout shift 0.06–0.12 on phones and tablets); while `<main>` holds nothing but the header it keeps a screen's height (`.main:not(:has(> :not(template, .page-header)))`), now 0.00 on every page tested.
- **Comp Check leads at 5/5 (alan, 2026-12-08, audit H1; `lead` on `CompCheck`, `.draft-layout.complete`, `tests/comp-check-lead.test.ts`, smoke "comp check at 5/5"):** with all five roles locked the recommendation column held one sentence while Comp Check stayed in the 350px rail. Now, at 1181px and wider, the list column goes and Comp Check takes the page: the read (plan, jobs, weak points) on the left, the numbers (capability grid, timing, Full analysis) on the right, and "Similar pro drafts" opens beneath. Nothing is added, removed or recomputed: Comp Check's sections sit in two groups (`.cc-col-read`, `.cc-col-data`) that are `display: contents` in the rail, so the rail's order and look are unchanged. The moment a role reopens (a pick removed) the list and the rail return and "Similar pro drafts" folds again. Below 1181px Comp Check already stacks under the board and keeps that layout (the sentence "All five roles are locked." still shows there). The switch is instant; no animation.
- **Undo a removal (alan's motion brief, Dec 11, 2026, pattern 13; `lib/local-undo.ts`, `tests/local-undo.test.ts`, smoke "local undo" via `scripts/smoke-local-undo.mjs`):** every removal path (ally slot ×, Delete or the picker's Remove row; enemy slot picker or role menu Remove; a ban's × or Backspace) records the board before and after. While the board is still that after-board (same objects) and under 8s old, the emptied ally or enemy slot shows `.slot-undo` in its corner (phones: across the bottom of the folded tile; its mousedown is prevented so focus-within never unfolds the tile under the press) and the bans row shows `.ban-undo` after the chips. Undo calls `update` with the before-board, fades the returning icon or ban chip in (`id: "restore"`), focuses its slot body or the chip's remove button, and the room's status line says "X removed. Undo is available." then "X put back." Keyboard: Tab from the emptied field reaches Undo. Undo clear is separate and unchanged.
- **Board tiles hold long names (alan, 2026-12-29, "legible long champion names"; `.team-row` rules in `globals.css`, `scripts/smoke-draft-board.mjs`):** a locked name takes two lines between words before it is cut. Phones (to 760px): a locked tile is as wide as its name's longest word (56 to 72px) and folded open roles shrink from 52 to 44px first, so three picks and the open slot fit at 375px; a full row can still scroll at 320px. From 761 to 1279px, both teams use one 14px name size, 32px portraits and tighter padding, and my team's role line sits under Change and ×. The enemy "Role" / "Change" control is the pencil below 1440px. Nothing in a tile may sit under its corner control or pass its edge.
- **Champion card touch targets (alan, 2026-12-29, "approach 44px hit targets or have nonoverlapping equivalent hit space"; the last `(pointer: coarse)` block before the Pairing Explorer in `globals.css`, `scripts/smoke-draft-board.mjs`):** on touch screens every control in the card outside Counters and Lane advice has a target 44px tall that ends where the next control begins. A section's own link ("All partners", "Games and priority") was 15px: its header is now a 44px band and the link fills it. Tabs, partner and game rows, stat lines, buttons, the patch switch and the footer actions are 44px tall; the role switch in the header has a 44px margin. Desktop is unchanged.
- **Count odometer (alan's motion brief, Dec 18, 2026, pattern 2; replaced the Dec 11 count tick; `components/Odometer.tsx`, `lib/odometer.ts`, `tests/motion-patterns.test.ts`, smoke "motion 2+3" via `scripts/smoke-motion-patterns.mjs`):** `<Odometer value={n} />` wraps the number in the Draft Room's `.draft-count` (locked, enemy) and the bans' `.ban-count`. Each digit is a `.odo-col` clipping a `.odo-strip` of ten empty spans whose digits are CSS `content: attr(data-n)`; `data-d` places the strip at once and a layout effect rolls it with a Web Animation from the offset on screen (`--dur-slide`, out-expo). The number itself is a `.sr-only` span. First paint and reduced motion never roll. The other nine patterns and where they live are in `DESIGN.md`, "Motion patterns".
- **Tournament marks (alan, 2026-12-14; `components/tournament-marks.ts`, `components/TournamentMark.tsx`, `assets/tournaments/`, `tests/tournament-marks.test.ts`):** a tournament's official mark sits small and unboxed immediately left of its name wherever that label identifies the tournament: every Tournament filter (Pro Drafts Games and Pick order, Pro Builds, Meta priority, Synergies Top rail, Champion Pool) in both the trigger and the menu (`SelectOption.icon`; PinPicker `kind="event"`), Pro Drafts' pinned tournament shortcuts, the Games row meta line and the open game's header, Pro Builds' game header and recent-builds column, the pinned-player match rows, the Top lane game detail, Meta's tournament table and the Pool drawer's per-tournament stats. Never in prose, tooltips, joined sample lines or source citations. "All tournaments" stays text only. Full name always shown; mark decorative (empty alt, aria-hidden); 20x14 box (18x13 at 760px and below), contained, never stretched or clipped; no fill, border or radius. Marks come from Riot's LoL Esports league records (Worlds, LCK, DCGI), read from the public site on 2026-12-14; all three are one-colour (white, white, gold), so on the light page a hairline edge follows the mark's own outline, as team marks do. Matched by exact event id or exact Gol.gg name only: a new edition (worlds-2027, a 2027 LCK event) shows its name alone until its own mark is verified and listed in `assets/tournaments/provenance.json` (source URL, Last-Modified, hashes, edition note). The Worlds mark is Riot's Worlds league mark, the one Riot shows for Worlds 2026 games, not an edition-specific Worlds 2026 logo. The tournament PinPicker menu starts 230px wide so a marked row and its pin fit a 390px phone.
- **18-point UI audit fixes (approved for alan, 2026-12-22; `tests/ui-audit-18.test.ts`, guidance in `/ui-checklist`):** presentation only, no data or scoring change.
  - Pro Drafts games at 370px and below: the team line takes the full width and its five picks sit on their own line inside the same side strip, so names no longer break mid-word and bans no longer meet the first pick. From 371 to 400px the layout is as before, except that a name may take a third line ("Team Secret Whales").
  - Team names are shown through `lib/team-name.ts`: `teamName` ("Anyone's Legend"; the stored "Anyone s Legend" stays the key for logos, pins, filters and URLs) and `gameLabel` (a series already named "A vs B" is not prefixed with the team; it reads from that row's team, since the W or L beside it is theirs).
  - `app/not-found.tsx` keeps the site shell with a Draft Room button. An empty Champion Pool says so with Clear filters; failed build loads say to reload.
  - Pressed tint, drawn chevron and close mark, two-line names and self-closing toolbars are in `DESIGN.md`. On touch screens the Pro Drafts and Pro Builds filter menus match their 16px fields. The pairing search and the pinnable filter menus use `useKeyboardRoom`.
  - "Open in Draft Room" is the one label for loading a draft; with previewed swaps the link's accessible name says so. The empty pairing slots read "Pick ADC" and so on. Dates shown on their own use `fullDate`.
  - At 370px and below a scouting heading's note sits under its title. Patch entries, lesson rows and video cards use the 12px card padding, 3px radius, 8px under their headings.
  - Held, not approved: 32/12 section spacing, and visible Blue / Red text in the Pro Drafts list (the side stays named for screen readers and in the open game).
- **Motion refinement (alan, 2027-01-02; `DESIGN.md` "Motion refinement", `scripts/smoke-motion-refine.mjs`, `tests/motion-refine.test.ts`):**
  - Draft Room: a lock from the recommendation list flies one copy of the row's drawn portrait to the slot, or to the pinned summary's cell when the board is scrolled away (`lib/pick-flight.ts`; measured in `lockCandidate` before `lock()`, flown in a layout effect on `draft`). An enemy pick that re-ranks the open role glides the rows already shown (`lib/list-glide.ts`; `ListGlide` gets a `scope` of role, view, filter, "Show all", my picks, bans and patch, and a `cause` of the enemy's draft; `.fit-row` carries `data-glide-key`). Comp Check's grid fades only the values a pick changed (`Indicators`). None of these reads or changes a score, label, order or the draft.
  - Pro Builds: the loading lines are `role="status"` and hold a screen's height (`.load-line`); the recent builds table fades in once (`.arrive`); the recorded games strip joins the sliding-selection layer as a "frame".
  - Gen.G and any page with static sections above a client view: `.main:has(template[data-dgst])` holds a screen's height until the view mounts.
  - Every `:hover` rule is wrapped in `@media (hover: hover)`; add new ones the same way.
