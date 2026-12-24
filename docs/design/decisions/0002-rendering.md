# ADR 0002: Site rendering strategy

**Status:** accepted, 2026-12-23

## Context

Content changes twice a day. Pages must be fast, cheap, crawlable and usable without JavaScript. Cloudflare serves static assets free and without a request limit, while Worker requests are limited to 100,000 a day and 10 ms of CPU each on the free plan ([pricing](https://developers.cloudflare.com/workers/platform/pricing/)). A free-plan deployment holds at most 20,000 files.

## Options

| | Fully static | Static pages, small Worker | Server-rendered | Client-side app |
| --- | --- | --- | --- | --- |
| Cost under a traffic spike | 5 | 5 | 2 | 4 |
| Works without JavaScript | 5 | 5 | 5 | 1 |
| Redirects and API | 2 | 5 | 5 | 2 |
| File-count headroom | 2 | 4 | 5 | 5 |
| Simplicity | 5 | 4 | 3 | 2 |
| **Total** | **19** | **23** | **20** | **14** |

## Decision

Astro 7 pre-renders every page. One Worker handles only what files cannot: `/api/v1/*`, short IDs, old slugs and merged-problem redirects. Astro builds plain files in Node, so pages can read the SQLite file, and the Worker is a separate small program. As built, this needs no Cloudflare adapter for Astro.

No React. Interactive parts use native HTML (`details`, `dialog`, forms) and a few small scripts.

## Consequences

- Page views cost nothing at any volume.
- A page can be up to 12 hours behind its sources. Each page prints the time of its data.
- File budget at 5,000 problems: about 5,000 pages, 5,000 search fragments and 1,000 other files. The build fails at 18,000. Beyond that, take the paid plan (100,000 files) or render the least-read pages on demand.
