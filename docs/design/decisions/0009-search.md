# ADR 0009: Search

**Status:** superseded by [0014](0014-catalog-files.md) for people, 2026-12-24. Exact lookup for agents stands

## Context

People search by name, nickname, number or topic. Agents search by identifier. The index covers about 5,000 pages.

## Options

| | Pagefind | D1 full-text search | Hosted service |
| --- | --- | --- | --- |
| Cost | 5 | 4 | 2 |
| Quality on names and aliases | 4 | 4 | 5 |
| Nothing to operate | 5 | 3 | 3 |
| Works without JavaScript | 1 | 5 | 2 |
| Files in the deployment | 3 | 5 | 5 |
| **Total** | **18** | **21** | **17** |

## Decision

**Pagefind**, although D1 scores higher in total. D1's lead comes from two rows we can cover another way: browse pages give a no-JavaScript route, and the file budget holds at this size. Choosing D1 would bring in a database only for search.

Aliases, Lean names and source IDs are indexed as weighted hidden metadata, so "BSD", "Erdős 124" and `weakBSD` all work.

## Consequences

- Search costs nothing and runs in the browser.
- Each page adds a file. When D1 arrives for other reasons, search moves to it.
- Mathematical notation is not searchable as notation.
