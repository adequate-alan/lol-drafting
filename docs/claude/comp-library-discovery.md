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
