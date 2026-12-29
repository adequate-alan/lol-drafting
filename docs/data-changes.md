# Data changes after the workbook import

`data/` is canonical. Changes made by hand after the import are logged here; re-running the importer would undo them.

## 2026-12-29: every top laner's DPM.LOL page added to the 26.24 collection (counters)

alan asked for top lane coverage beyond the pool's 18 pages. The Build pages of the roster's other 43 top laners were read
the same day, the same way and with the same filters (16.24, ranked, Emerald+, all regions), and added with
`ingest-dpm.ts --extend`: 4,245 rows, 2,390 of them with 300+ games. The 7,018 rows already stored are unchanged, so nothing
was archived. `data/counters.json` now holds 11,263 rows from 130 pages. The 1,358 new mirrored pairs with 300+ games on
both pages are 0.64 points off 100% on average, 4.25 at most, like the pairs below. Karma is rarely played top: 4 of her 52
matchups reach 300 games, and the rest stay preliminary. The 300-game bar, thresholds, scoring, saved pairings and blind
grades are unchanged; more champions can now carry a Counter label in the top lane, which never moves a ranking.

## 2026-12-29: DPM.LOL lane matchups refreshed to patch 26.24 (counters)

`data/counters.json` now holds 7,018 DPM.LOL lane-matchup rows for the same 87 pool champion/roles (patch 16.24 / Riot's
26.24, ranked, Emerald+, all regions), three weeks into the patch, collected on 2026-12-29 the same way as the
2026-10-22 rows, which are archived whole in `data/dpm-history/16.20-2026-10-22.json.gz`. 87/87 pages, 0 problems.

| | 2026-10-22 (26.20) | 2026-12-29 (26.24) |
| --- | --- | --- |
| Matchup rows | 6,792 | 7,018 |
| Rows with 300+ games | 4,184 | 4,946 |
| Rows under 300 games (preliminary) | 2,608 | 2,072 |
| Qualifying counters (300+ games, 52%+) | 956 | 1,149 |
| Strong counters (300+ games, 54%+) | 376 | 477 |
| Pool champion/roles with a qualifying counter | 84 | 85 |
| Enemy champion/roles with a qualifying response | 263 | 302 |

573 counters are newly supported, 380 disappeared, 113 weakened from strong to favourable, 71 strengthened. Games on
shared rows grew ×1.6 at the median. Four patches separate the two collections, so a move can be a balance change, a
larger sample or both; the comparison does not say which. Rumble vs Ambessa (top) is 50.72% over 2,009 games, was
50.12% over 846; Ambessa's own page has 48.80% over 2,039.

Mirrored pages agree less than in October: 713 reciprocal pairs are 0.52 points off 100% on average (0.31 where both
have 3,000+ games, 4.86 at most, on a 637-game jungle pair), against 0.06. Four pages re-read minutes later were
identical, so the reads are not at fault. The same pages on 26.20 now mirror exactly (Rumble vs Ambessa 1,065 games on
both) and on 26.23 nearly so; the likely reason is that 26.24 is still being played and DPM updates each page on its own
schedule. The gap is below the sampling error of the rows it affects. Of 680 pairs with 300+ games on both pages, 83 cross
a label threshold on one page only (12 of 653 in October) and none contradict each other. Thresholds, scoring, saved
pairings, pool tiers and kits are unchanged.

## 2026-10-22: DPM.LOL lane matchups refreshed (counters)

`data/counters.json` now holds 6,792 DPM.LOL lane-matchup rows for the same 87 pool champion/roles (patch 16.20 / Riot's
26.20, ranked solo queue, Emerald+, all regions), collected on 2026-10-22 in the desktop app's built-in browser from each
champion's Build page: the page's own data request after clicking "Full List" (`scripts/dpm-collect/README.md`). The
2026-10-10 rows are archived whole in `data/dpm-history/16.20-2026-10-10.json.gz`. Stored by `scripts/ingest-dpm.ts`
after `scripts/dpm-validate.ts` (87/87 pages, 0 problems; 709 reciprocal pairs sum to 100% within 0.06 points on
average, one jungle pair under 300 games 1.5 points off) and `scripts/dpm-compare.ts`.

Two fields are new: `shown` (DPM's Full List displayed the row; 3,468 of 6,792) and `delta` (the +/- DPM shows beside
those rows: DPM's own relative figure, stored apart from the win rate and never read as one). By role: TOP 1,815,
MID 1,639, SUPPORT 1,335, JUNGLE 1,102, BOT 901.

| | 2026-10-10 | 2026-10-22 |
| --- | --- | --- |
| Matchup rows | 4,212 | 6,792 |
| Rows with 300+ games | 1,817 | 4,184 |
| Qualifying counters (300+ games, 52%+) | 408 | 956 |
| Strong counters (300+ games, 54%+) | 173 | 376 |
| Pool champion/roles with a qualifying counter | 68 | 84 |
| Enemy champion/roles with a qualifying response | 154 | 263 |

692 counters are newly supported, almost all because their samples crossed 300 games (games on shared rows grew ×6 at
the median: the first collection was three days into the patch, this one twelve days later); 144 disappeared (the
early win rate drifted under 52% on the larger sample), 65 weakened from strong to favourable and 26 strengthened. The
largest moves among rows with 300+ games in both (Nocturne vs Vi 43.9% → 51.2%, Galio vs Hwei 50.4% → 43.9%) are
regression of early samples of 300–400 games (standard error about 2.7 points), not read as meta shifts. Thresholds,
scoring, saved pairings, pool tiers and kits are unchanged; rows under 300 games stay preliminary.

## 2026-10-10: DPM.LOL lane matchups (counters)

`data/counters.json` holds 4,212 DPM.LOL lane-matchup rows for the 87 pool champions (patch 16.20, ranked solo queue,
Emerald+, all regions), browser-collected from dpm.lol in alan's own browser on his Mac (dpm.lol answers Claude's cloud
environments with a Cloudflare challenge). Each row is the pool champion's win rate against that lane opponent,
`origin: "dpm-ingest"`; `dpmStatus.note` records the browser collection. By role: MID 992, TOP 910, SUPPORT 869,
JUNGLE 742, BOT 699. 408 rows clear the display thresholds (300+ games, 52%+). No duo-vs-duo rows and no pro results.

This second pass replaced the first one (2,066 rows, 246 above the thresholds) whole: it was re-fetched after the roster
grew to 173 champions, so every lane opponent DPM lists now maps to a champion, and numbers moved slightly with the
fresh fetch.

`delta` is omitted: DPM returns none for lane matchups. When DPM does give one it is a fraction (0.03), while
`describeEvidence` expects win-rate points (3); convert before storing.

## 2026-10-10: citation corrections supplied during review

| Record | Before | After | Why |
| --- | --- | --- | --- |
| Ziggs + Pyke (observed) | cites game 82627 | unchanged; source given a pending claim (see cleanup below) | HLE drafted Ziggs + Pyke in HLE vs Gen.G game 82627. |
| Ziggs + Camille (observed) | cites game 82627 | cites game 82413 | Camille is top lane in 82627. DK vs BNK FearX game 82413 has DK Varus / Kindred / Taliyah / Ziggs / Camille. |
| Ezreal + Nautilus (observed) | cites 82625, 82695, 82416 | cites 82383, 82416 | 82625 has Gen.G Ezreal + Karma and 82695 has DK Ezreal + Seraphine. KT vs DK game 82383 has KT Ezreal + Nautilus. 82416 (KT side not recorded) is kept until it can be checked. |
| sources.json | — | added `golgg-game-82413`, `golgg-game-82383` | Superseded by the cleanup below. |

Ziggs and Ezreal record-level `sources` also gained 82413 and 82383. No Clash field changed.

## 2026-10-10: source status cleanup

| Record | Before | After | Why |
| --- | --- | --- | --- |
| Ezreal + Nautilus (observed) | cites 82383, 82416 | cites 82383 only | 82416 was kept on "may show it"; a pro claim cites only games that directly show it. Re-add after the page is read. |
| golgg-game-82627, 82413, 82383 | `userVerified` (labelled "checked by alan") | `pendingClaim` {claim, providedOn}; 82413 and 82383 `origin: "externally-provided"` | The links were supplied during review, not personally re-checked. All stay `not-refreshed` until Claude can read Gol.gg. |

## 2026-10-10: Kai'Sa + Rell removed from Clash blocks

| Record | Before | After | Why |
| --- | --- | --- | --- |
| Lissandra (MID) `botShapes` | included Kai'Sa + Rell | removed | Kai'Sa has no Clash record, so no Clash record permits Rell with her. alan asked not to create one. |
| Ambessa (TOP) `surrounding.botShapes` | included Kai'Sa + Rell | removed | Same. |

The importer now drops (with a warning) any Clash bot shape whose bot has no Clash record, and `tests/data-integrity.test.ts` requires every Clash shape's bot to have a record that lists the support.
