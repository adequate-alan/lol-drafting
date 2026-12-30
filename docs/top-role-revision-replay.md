# #302 release replay

The three new TOP roles (Karma, Pantheon and Poppy) were approved on Dec 29.
The normal `tests/top-roles.test.ts` checks current recommendation behavior and a
negative control for dropped best-fix labels, changed scores, changed ranking and
moved confirmed enemy roles. It does not stand in for a two-revision replay.

The separate 350-board replay compares **actual historical code and data**:
`c787b30c3493e2b7247df0a90e94a7a39824bd38` (#301) against
`4a2b17f73007c7c9cb7db965de48d924d4a85e04` (#302). It deliberately uses
boards legal before #302, a fixed seed and sorted champion IDs. It checks every
existing candidate in every role (including TOP) for unchanged score, fixes and
order. Existing-role bestFix must stay unchanged, except if one of the three
new TOP candidates wins the TOP bestFix and displaces the previous winner.
That exception is reported separately, not applied to other roles.
Confirmed enemy roles must never move; a provisional placement change must be
explained by a newly eligible unconfirmed TOP champion, including resulting
lineup moves. New TOP candidates themselves are not expected to exist in the
baseline. This does not prove all possible boards or every UI counter label.

To reproduce from a checkout containing the two scripts, use clean disposable
worktrees and the original pinned dependencies (Node and npm). No published
data, source or historical commits are edited. The two snapshots are local
test artifacts, not canonical data, and must not be committed.

```sh
# From the checkout containing the replay scripts:
git worktree add --detach ../role-before c787b30c3493e2b7247df0a90e94a7a39824bd38
git worktree add --detach ../role-after 4a2b17f73007c7c9cb7db965de48d924d4a85e04
for tree in ../role-before ../role-after; do
  cp scripts/replay-top-role-revisions.ts scripts/top-role-replay-compare.ts "$tree/scripts/"
  (cd "$tree" && npm ci --no-audit --no-fund)
done
(cd ../role-before && node --conditions=react-server --import tsx scripts/replay-top-role-revisions.ts snapshot ../role-before.json)
(cd ../role-after && node --conditions=react-server --import tsx scripts/replay-top-role-revisions.ts snapshot ../role-after.json)
node --conditions=react-server --import tsx scripts/replay-top-role-revisions.ts compare ../role-before.json ../role-after.json
# Independently verify the saved pairing, pool, and pro-evidence inputs:
git diff --exit-code c787b30c3493e2b7247df0a90e94a7a39824bd38 4a2b17f73007c7c9cb7db965de48d924d4a85e04 -- data/bot-pairings.json data/mid-jungle.json data/top.json data/pool.json data/proposed-synergy.json data/pro-drafts.json data/pro-games.json data/meta.json data/rules.json data/kit-review.json
```

Comparison prints board indices for permitted best-fix and provisional-placement
changes, and exits nonzero on any unexpected difference. The historical test
is manual by design: live data updates must not require rewriting an archived
golden snapshot or adding network/history dependencies to every CI run.

Verified Dec 30, 2026, at the two revisions above: 350 boards, no unexpected
differences, no displaced TOP bestFix, and 24 provisional placements moving a
newly added unconfirmed champion into TOP. These 24 are from this fixed seed
and are not the count in the earlier uncommitted #302 replay. All ten files in
the data diff command were unchanged.
