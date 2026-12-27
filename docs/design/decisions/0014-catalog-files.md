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
- `words/` maps each word to its problems, in files by the first two letters. A large file is split by the third. It keeps apart the title, other names with the question, and everything else, such as what the sources say.
- `titles.gz` holds a byte for each problem: how long its title is, and whether it is one of a large collection.
- `exact/` maps whole names, numbers and identifiers.
- `columns-4.gz` holds status, fields and the other filters for every problem, a few bytes each. Only filters and sorting load it.

The folder is named after its content, so a page that is open during a deploy never mixes two catalogs. The same functions draw a list in the build and in the browser (`apps/site/src/explore/view.ts`).

Each single filter is still a static page, up to 50 pages long, so browsing works without JavaScript.

## Consequences

- Measured with 300,000 invented problems, in Chromium with the processor slowed four times and files served locally: 8,202 files, 16 seconds to build. Suggestions took 0.35 seconds. The first filter took 1.4 seconds and loaded 1.6 MB. Later filters and searches took 0.2 to 0.7 seconds. A real connection adds its own time.
- Search orders by how much of a search a problem has, where it has it, how short its title is and how well known it is (`rank` in `explore/searching.ts`). A whole name comes first. Since 2026-12-27 it also knows forms of a word, British spelling and common words for the same thing (`explore/language.ts`), and passes over words that only ask, such as "does it work". What people call a well-known problem when its page does not is in `lib/search-names.ts`.
- A problem needs every other word. When nothing has them all, it shows up to ten that share the rarest ones, under a heading that says so, and offers those words on their own. When fewer than ten have them all, the closest others stand among them. When most of a search is not shared, it shows none.
- A search shows the first three of a kind that a list supplies by the hundred, such as planets, and one link to the rest (`explore/searching.ts`).
- It finds the start of the last word. It does not correct spelling.
- This alone did not lift the limit on problem pages. [ADR 0015](0015-pages-on-demand.md) does.
- If 1.6 MB for the first filter becomes too much, `Catalog.explore` is the one function to move behind the Worker.
