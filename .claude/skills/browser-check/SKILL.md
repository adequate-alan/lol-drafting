---
name: browser-check
description: Drive a local build of the site with Playwright CLI for a quick interactive check (click through a flow, read the page, look at one state). Run only when asked, as /browser-check <pages or flow>.
disable-model-invocation: true
argument-hint: <pages-or-flow>
---

# Browser check

An interactive look at a built page with [Playwright CLI](https://github.com/microsoft/playwright-cli) (`@playwright/cli`, Apache-2.0, Microsoft). It is for exploring: clicking through a flow you just changed, reading what a page really shows, checking one state at one width. It does not replace the two scripted checks, and nothing here runs in CI:

- `scripts/smoke-pages.mjs` stays the pass/fail smoke test after every deploy (`pages.yml`).
- `tools/visual-check.mjs` stays the before/after screenshot pass for design workflow step 6 (`DESIGN.md`).

Nothing from Playwright CLI is committed to this repo and it is not a project dependency. Its own skill file ships inside the package (`playwright-cli --help` prints its path); read that for the full command list instead of copying it here.

## Set up (once per machine or session)

```bash
npm install --prefix /tmp/pwcli --no-audit --no-fund @playwright/cli    # or: npm install -g @playwright/cli
alias pw=/tmp/pwcli/node_modules/.bin/playwright-cli
```

Where a browser is already installed (Claude's cloud environment has Chromium at `/opt/pw-browsers/chromium`), point the CLI at it instead of downloading another. Run the CLI from a scratch folder that holds this config, so its snapshots and logs (`.playwright-cli/`) stay out of the repo:

```bash
mkdir -p /tmp/pwrun/.playwright && cd /tmp/pwrun
echo '{ "browser": { "browserName": "chromium", "launchOptions": { "executablePath": "/opt/pw-browsers/chromium", "args": ["--no-sandbox"] } } }' > .playwright/cli.config.json
```

## Serve the build

The site is a static export under the `/lol-drafting` base path, and cloud sessions often cannot open the live site (network access varies by session, so check it instead of assuming; never bypass a block). Check a local build:

```bash
npm run build                                        # in the repo; writes out/
mkdir -p /tmp/site && ln -sfn "$PWD/out" /tmp/site/lol-drafting
(cd /tmp/site && python3 -m http.server 4173 --bind 127.0.0.1 &)
export NO_PROXY=127.0.0.1
```

## Check

```bash
pw open http://127.0.0.1:4173/lol-drafting/          # headless; prints the page title and a snapshot file
pw find "Add champion"                               # search the snapshot; gives element refs like e129
pw click e129                                        # act on a ref, then `pw snapshot` or `pw find` again
pw eval "document.querySelector('main h1')?.textContent"
pw resize 375 812                                    # the workflow widths: 1440, 1024, 768, 390, 375
pw eval "document.documentElement.scrollWidth - document.documentElement.clientWidth"   # > 0 = sideways scroll
pw localstorage-set theme dark && pw reload          # other theme (key `theme`, as in tools/visual-check.mjs)
pw console error                                     # console errors since load
pw screenshot --filename=/tmp/pwrun/after.png
pw close
```

Prefer `find`, `snapshot` and `eval` over screenshots: they read the page as text. Take a screenshot when the question is how something looks.

## Reading the results

- Champion icons come from Riot's Data Dragon. In a cloud session those requests can fail (`ERR_TUNNEL_CONNECTION_FAILED` on `ddragon.leagueoflegends.com`), which is the sandbox's network, not a site error. `smoke-pages.mjs` ignores the same host.
- The Draft Room keeps its board in `localStorage` (`draft-room:board`). Start a flow from an empty board with `pw localstorage-delete draft-room:board` and a reload.
- If the CLI or a browser is not available in this session, say so; don't present another check as this one. Report what you opened, at which widths and themes, and what you saw. A check that did not run is reported as not run.
- A check worth repeating on every deploy belongs in `scripts/smoke-pages.mjs`, written as a normal Playwright step.
