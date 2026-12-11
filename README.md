# Draft Assistant · League of Legends Draft Analytics

**Live site:** https://adequate-alan.github.io/lol-drafting/  ·  **Author:** Alan Muniz ([adequate-alan](https://github.com/adequate-alan))

Draft Assistant is a decision-support tool for League of Legends drafts. It recommends picks from synergy, team-composition needs and matchup data, flags composition risks, and keeps a searchable library of professional drafts, builds and patch changes. It started as a 9-sheet Excel workbook and was rebuilt as a typed, tested web application.

## At a glance

- **Recommendation engine** (`lib/candidates.ts`, `lib/recommend.ts`, `lib/evaluate.ts`): ranks each candidate pick by synergy with locked picks, professional usage, composition fit and lane-matchup data. A rules layer flags risks such as no engage, no frontline, or 80%+ of damage from one type, and suggests picks that fix them.
- **Data:** 173 champions, 168 professional games from 3 tournaments, and 6,792 matchup win-rate records by patch and rank, stored as schema-validated JSON (Zod).
- **Data pipelines:** ETL scripts for Gol.gg (professional results and builds), DPM.LOL (matchups) and Riot Data Dragon (champions and items). Scheduled GitHub Actions jobs refresh professional data and patch notes daily and discover new compositions weekly.
- **Workbook migration:** every decision made while importing the original workbook is recorded in [`docs/import-report.md`](docs/import-report.md), including claims the data did not support.
- **Quality:** 938 test cases in 69 Vitest files. CI runs the tests, a TypeScript type check and a static build before every deploy.
- **Stack:** TypeScript, React 19 and Next.js 16 (static export), Zod, Vitest, GitHub Actions, GitHub Pages.

## About the site

Pages: Draft Room (recommendations ranked by synergy, team needs and matchups), Champion Synergies, Comp Library, Champion Pool, Pro Drafts, Gen.G and Meta. See `CLAUDE.md` for the data rules.

The site is fully static and public: anyone with the link can read every page and the data behind it. There is no login. Not endorsed by or affiliated with Riot Games.

## Local setup

```bash
npm install
npm run dev        # http://localhost:3000/lol-drafting/
```

## Checks

```bash
npm run typecheck
npm test           # includes the locked saved pairings, the draft-fit ranking and the static-site guard
npm run build      # static export to out/
```

## Deployment

Every push to `main` runs `.github/workflows/pages.yml`: install, tests, typecheck, static build, then deploy to
GitHub Pages. The site lives under the `/lol-drafting` base path (`lib/site.ts`), so links go through `next/link` and
pages read URL filters in the browser (`useSearchParams`), never on a server.

## Data

`data/*.json` is the source of truth. `docs/import-report.md` records how the workbook was migrated.
Each Gol.gg source records whether it has been re-checked (`refreshStatus`); workbook-era sources that have not been read again stay marked "not refreshed".
