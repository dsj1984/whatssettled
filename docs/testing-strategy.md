# Testing strategy

This document owns what is tested at which level and why. The commands to run
are in [`CONTRIBUTING.md`](../CONTRIBUTING.md), and the full list of planned
gates is in [SPEC 5.7](design/SPEC.md#57-testing).

## Test levels

| Level | Belongs here | Where |
| --- | --- | --- |
| Unit | Rules, wording and view models: anything that can be wrong without a browser | `*.test.ts` beside the code |
| Build | Internal links, inline scripts, file count | `apps/site/scripts/check-dist.ts` |
| Browser | What only a browser shows: search, keyboard, no JavaScript, headers, page weight | `apps/site/e2e/` |

Browser tests run on the built site in Cloudflare's own runtime, at 390 by 844
and 1280 by 800.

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

## Ingestion fixtures

_To fill in: how recorded source data is stored and refreshed._

## Identity-resolution regressions

_To fill in: the known matches and non-matches that must keep passing._

## Discrepancy snapshots

_To fill in: how generated discrepancies are checked._

## Accessibility

Automated: axe on every page type, at both sizes, in light and dark, with every
section open. Any finding fails. Tests also cover the skip link, opening a
section from the keyboard, and reading without JavaScript.

Manual: a screen reader pass, and the ten-second test with five people
([SPEC 6.6](design/SPEC.md#66-the-ten-second-test)), before launch.
