# ADR 0014: Search and filters from files

**Status:** accepted, 2026-12-24. Replaces [0009](0009-search.md) for people.

## Context

The owner wants the site to stay easy to search and browse with hundreds of thousands of problems. Pagefind searches, but it adds a file for each page, which uses up the file limit of a deployment. Combined filters with counts were not possible at all: each list was a page of its own, and a list of 200,000 problems would be 4,000 pages that nobody reads.

## Options

| | Our own index files | Pagefind with filters | D1 behind the Worker |
| --- | --- | --- | --- |
| Cost, and what a traffic spike does | 5 | 5 | 3 |
| Files at 300,000 problems | 4 | 1 | 5 |
| Search, filters and counts together | 5 | 3 | 5 |
| Fits one deploy and one rollback | 5 | 5 | 2 |
| Code to maintain | 3 | 5 | 3 |
| Works without JavaScript | 2 | 2 | 5 |
| **Total** | **24** | **21** | **23** |

## Decision

The build writes a **catalog**: small files that the browser reads as it needs them.

- `rows/` holds what a list shows, 64 problems to a file.
- `words/` maps each word to its problems, in files by the first two letters. A large file is split by the third.
- `exact/` maps whole names, numbers and identifiers.
- `columns.gz` holds status, fields and the other filters for every problem, a few bytes each. Only filters and sorting load it.

The folder is named after its content, so a page that is open during a deploy never mixes two catalogs. The same functions draw a list in the build and in the browser (`apps/site/src/explore/view.ts`).

Each single filter is still a static page, up to 50 pages long, so browsing works without JavaScript.

## Consequences

- Measured with 300,000 invented problems, in Chromium with the processor slowed four times and files served locally: 8,202 files, 16 seconds to build. Suggestions took 0.35 seconds. The first filter took 1.4 seconds and loaded 1.6 MB. Later filters and searches took 0.2 to 0.7 seconds. A real connection adds its own time.
- Search needs every word. It finds the start of the last word, and singular and plural. It does not correct spelling.
- **This does not lift the limit on problem pages.** Each problem still has a page and a picture, so SPEC 5.9 still holds: past about 8,000 problems the paid plan is needed, and past about 45,000 rarely read pages must be made on demand.
- If 1.6 MB for the first filter becomes too much, `Catalog.explore` is the one function to move behind the Worker.
