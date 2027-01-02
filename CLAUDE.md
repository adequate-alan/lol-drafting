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
  Worlds 2026, both fully imported; Demacia stands at 70 of 71 games because Gol.gg game 83620 cannot be imported, a
  known exception, never filled in by hand). The twice-daily refresh is in `docs/claude/pro-data-refresh.md`.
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
- **Feature details** for each layer (Pro Priority, tournament scopes, lane draft usage, synergies patch scope, candidates, starting picks, candidate preview, enemy flex picks, Synergy · Proposed, Counters, Roster) are in `docs/claude/layer-features.md`. Read the matching entry before changing that feature.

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

## Topic files (read before changing that area)

These sections moved word for word into `docs/claude/` on Dec 7, 2026 (alan) so every session doesn't load 120 KB. When you change a behavior a topic file describes, update that file in the same commit.

| Topic | File | Read before |
| --- | --- | --- |
| Layer feature details | `docs/claude/layer-features.md` | changing any recommendation, meta, synergy, counter or roster feature |
| Daily pro-data refresh | `docs/claude/pro-data-refresh.md` | touching the refresh workflows or `data/pro-*` |
| Pro Builds | `docs/claude/pro-builds.md` | changing Pro Builds |
| Player portraits | `docs/claude/player-portraits.md` | changing portraits or their sources |
| Patch Notes | `docs/claude/patch-notes.md` | changing Patch Notes |
| Weekly Comp Library discovery | `docs/claude/comp-library-discovery.md` | changing the Comp Library or its discovery job |
| UI rules and page-by-page decisions | `docs/claude/ui.md` | any UI change, together with `DESIGN.md` (tokens, motion, design workflow) |
| Design knowledge (alan's design preferences, feedback patterns, open and rejected items; added Dec 8, 2026) | `docs/claude/design-knowledge.md` | proposing or reviewing an interaction, motion or feedback change |
| Motion patterns (alan's ten reusable transitions, guardrails, triggers, evidence checklist; private reference `transitions.mp4`, never committed; added Dec 18, 2026) | `DESIGN.md` "Motion patterns", `docs/claude/design-knowledge.md` "Motion patterns reference", `/motion-pattern` skill (`.claude/skills/motion-pattern`) | adding or changing any animation, transition, gesture or feedback toast |
| Motion refinement (alan, Jan 2, 2027: timing tiers, lock-in handoff, enemy-driven re-rank glide, recorded game frame, changed Comp Check values, honest loading, hover only for hover-capable pointers, the seven-technique map) | `DESIGN.md` "Motion refinement", `docs/claude/design-knowledge.md` "Motion refinement reference" | adding or changing any animation, transition, hover style or loading state |
| Stage light (alan, Jan 2, 2027: the Draft Room's lit board, portrait depth, lock-in sheen, completion band, light on what an enemy pick changed; the Comp Check text decode is removed, headlines are real words throughout) | `DESIGN.md` "Stage light", `lib/stage-light.ts` | changing the Draft Room board's look, lock-in, completion or enemy-pick feedback |
| UI quality checks (critique, copy, stress data, layout shift, interruption, mobile web, WCAG 2.2, acceptance evidence; from three pinned public skill projects; added Dec 26, 2026) | `/ui-quality` skill (`.claude/skills/ui-quality`), sources in its `references/sources.md` | planning, building or reviewing any UI change |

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
- Xayah → Rakan; alternatives Renata, Milio, Lulu, and Alistar + Nautilus as engage options (alan, 2026-12-17).
  Kalista → Renata. Zeri → Yuumi.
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

## UI checklist

Check every UI change against `/ui-checklist` at 320, 390 and 1440 in both themes. `DESIGN.md` wins where they differ.
Settled exceptions: section rhythm is 24px above and 8px below; dense tables keep one-line numbers and full-width row
lines; rows, tabs and chips tint on press and never scale; "Open in Draft Room" is the one label for loading a draft.
`/ui-lint` and `/browser-check` stay manual: follow their steps directly and say what was run. Report skipped and
untested checks separately, and never count them as passes. Emulated phones and a simulated keyboard are not an iPhone:
only a check on a real one counts as an iPhone pass.

## Design review with Impeccable (alan, 2026-10-11)

Impeccable (github.com/pbakaus/impeccable) is the design-review method for frontend work. Audit finds what is
inconsistent, critique finds what is ineffective, polish improves what already works.

- **Check availability first (alan, 2026-12-26, replacing the install and clone fallback).** Use an Impeccable command only
  when a reviewed version is already available in the session: check which version it is, and that it is the one reviewed.
  Never install, clone or download it to get there.
- **Not available:** do the review as text only, by hand, with the matching `/ui-quality` sections and `DESIGN.md`. Say
  plainly that Impeccable was not available and that this is not an Impeccable run.
- **Anything that executes needs its own review and alan's approval first**, for that review: a new install (`npx`, plugin or
  clone), a binary download, a hook, running the launcher (its `context` command included) or the detector. An audit,
  critique or polish request alone is not that approval; without it, do the text-only review. State the route and version
  used in the report, and never bypass a network block.
- **In this repo:** nothing from Impeccable is committed except `PRODUCT.md` at the root (product facts from
  `/impeccable init`, alan 2026-10-11: audience, purpose, constraints, WCAG 2.2 AA target; no visual rules). Read it for
  every audit, critique and polish. `/ui-quality` restates a few Impeccable ideas in this site's words, pinned and credited.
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
- Data files are read at build time by `lib/data.ts` (`server-only`); nothing goes in `public/` except the Home Screen
  icons in `public/app-icon/` (manifest icons, rendered by `scripts/build-app-icons.mjs`). No service worker.
- Never commit `.env*` files, secrets or tokens.

## Commit authorship

Every commit from every thread is authored and committed as alan, so GitHub credits his account:
`git -c user.name="adequate-alan" -c user.email="54249725+adequate-alan@users.noreply.github.com" commit ...`
(or set both with `git config` in the checkout first). This is the noreply address his existing merge commits already
use. Keep the required `Co-Authored-By: Claude ...` trailers; they don't affect his attribution. Never rewrite or
force-push existing history unless alan asks.

## Commands

`npm run dev` · `npm run typecheck` · `npm test` · `npm run build` (static export to `out/`)
