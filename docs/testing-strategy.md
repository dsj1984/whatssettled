# Testing strategy

This document owns what is tested at which level and why. The commands to run
are in [`CONTRIBUTING.md`](../CONTRIBUTING.md), and the full list of planned
gates is in [SPEC 5.7](design/SPEC.md#57-testing).

## Test levels

| Level | Belongs here | Where |
| --- | --- | --- |
| Unit | Rules, wording and view models: anything that can be wrong without a browser | `*.test.ts` beside the code |
| Build | Internal links, inline scripts, file count | `apps/site/scripts/check-dist.ts` |
| Real data | That published records stay readable after a change to an adapter or a table | The job "The real data" in `ci.yml` |
| Browser | What only a browser shows: search, keyboard, no JavaScript, headers, page weight | `apps/site/e2e/` |

Browser tests run on the built site in Cloudflare's own runtime, at 390 by 844
and 1280 by 800.

`catalog.test.ts` holds search and filters in the browser to the static lists, because
two pieces of code decide what is in them.

### Site test data

`apps/site/src/fixtures/` holds typed records that go through the same rules as
real data:

- `sample.ts` has seven real problems, read by hand from their sources.
- `states.ts` adds invented problems, all titled "Example", for states the real
  ones do not show, such as two checked claims with opposite results.

A test builds the database from both, so they cannot drift from the schema. To
cover a new state, add a problem to `states.ts`. To cover a new kind of page, add
its address to `apps/site/e2e/pages.ts`, which the accessibility and page weight
tests read.

## Search

`apps/site/src/explore/famous-questions.json` holds the 100 famous questions that an outside
review asked on 2026-12-27, with every wording it tried and the pages that answer them, and
112 more searches of our own. `check-search.ts` asks search all of them and counts how many
lead to their page in the first five results. The least that must is in `check-famous.ts`.

- On a pull request that changes search it runs on all published problems, and blocks the merge.
- Every six hours it asks the live site, because new data can bury an answer. It opens an issue.

Run it yourself on the live site, or on a database that you built:

```bash
node apps/site/scripts/check-search.ts https://whatssettled.com
SITE_DATABASE="$PWD/.data/site.sqlite" node apps/site/scripts/check-search.ts
```

A question without a page has an empty `pages` list and does not count. When you add its page,
put the exact title there in the same pull request, or the ID if it has one. It counts from the
day that the page is live. When a page is not found by what people call it, give it that name in
`apps/site/src/lib/search-names.ts`. Words that mean the same everywhere go in
`apps/site/src/explore/language.ts`. Do not lower a limit to make a change pass.

The names in `search-names.ts` were written with these questions at hand, so the score says that
the answers stay easy to find. It does not say how well search does on a question nobody listed.

## Ingestion fixtures

Each adapter keeps a few recorded responses in its own `fixtures/` folder, and its test parses
them without a network. Refresh one by replacing it with a new response when a source changes its
format. What an older parser saved is tested on the real data, in CI.

## Identity-resolution regressions

`packages/pipeline/src/resolve/fixtures/golden/` holds 468 real entries as they
were saved on 2026-12-24, and `matches.golden.yaml` with 200 labeled pairs of them.
73 are look-alikes that must stay apart, such as Hilbert's 9th and 17th problems, or
a variant beside its main problem. Joining any of them fails the test. So does
losing a match that an identifier proves.

Claude labeled the pairs, and no mathematician has checked the labels. When a wrong
match is reported, add the pair.

`fixtures/golden-pages/` holds pairs of entries for fields whose pages open from
lists. In cryptography 85 pairs are about one scheme, which is every scheme that two
sources had on 2026-12-24. In archaeology there are 100. Look-alikes, such as a
signature and a key exchange with one name, must stay apart. Claude labeled these too.

What happens over time, such as a rename, a copy that falls behind or an answer from
the queue, is tested in `resolve.test.ts` with small invented entries.

## Discrepancy snapshots

The same saved entries must give exactly the list in `disagreements.golden.txt`,
one readable line for each. When a rule changes on purpose, update it with
`pnpm vitest run packages/pipeline/src/resolve/golden.test.ts -u` and read the
difference in the pull request. Each rule has its own cases in
`packages/core/src/discrepancy.test.ts`.

## Seed cases

`packages/pipeline/src/claims/fixtures/seed-cases/` holds the real entries of
every source about the seven problems of the
[audit](design/data-source-audit.md#seed-cases), saved on 2026-12-24.
`seed-cases.test.ts` runs matching, claims and disagreements on them and says in
words what each page must tell a reader. How claims are joined, in small invented
cases, is in `claims.test.ts` beside it.

## Speed

`budget.spec.ts` counts the bytes of a first visit. `speed.spec.ts` opens the main
pages on a slowed phone and measures the time to the main content and how much the
page moves. The limits are in [SPEC 5.8](design/SPEC.md#58-performance-budgets).

## Accessibility

Automated: axe on every page type, at both sizes, in light and dark, with every
section open. Any finding fails. At phone size, nothing may scroll sideways at 320
pixels or with wider text spacing. Tests also cover the skip link, opening a
section from the keyboard, and reading without JavaScript.

Manual: a screen reader pass, and the ten-second test with five people
([SPEC 6.6](design/SPEC.md#66-the-ten-second-test)), before launch.
