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
