# ADR 0015: Pages on demand, and data in packs

**Status:** accepted, 2026-12-24. Changes [0002](0002-rendering.md) and [0005](0005-api.md)

## Context

A deployment takes 20,000 files on Cloudflare's free plan and 100,000 on the paid one. Each problem had a page and a picture of its own, so the site stopped at about 8,000 problems, or 45,000 when paying. The owner wants room for hundreds of thousands, at a cost near zero. Parts of the build also took time that grew with the square of the number of problems.

## Options

| | Render from packed files | Paid plan and more files | D1 behind the Worker | Files in an R2 bucket |
| --- | --- | --- | --- | --- |
| Problems it can hold | 5 | 1 | 5 | 5 |
| Cost at 300,000 problems | 5 | 3 | 3 | 4 |
| One deploy and one rollback for code and data | 5 | 5 | 2 | 2 |
| Pages that need no Worker | 3 | 5 | 1 | 1 |
| Code to maintain | 3 | 5 | 3 | 3 |
| **Total** | **21** | **19** | **14** | **15** |

## Decision

**Pages.** The first 1,000 problems, in the order of the browse page, stay files. The Worker renders every other problem page when someone asks for it, from the same Astro component, so the two look the same. Cloudflare keeps a rendered page for a day at each location. A small adapter in `astro.config.ts` builds the renderer, because the official one would take over the build and the Worker.

**Packs.** What the Worker reads is in packs (`apps/site/src/packs`): compressed files that each hold many records, one to a line. A hash of the key names the pack, and the number of packs is a power of two that follows the size of the data. A request unpacks one file and parses one line. The API uses the same packs.

**Lists in the API** are cut into files of 500 entries, with one bitmap for each value of a filter. A request reads at most 6 of those files, so a page of a rare filter can hold fewer entries than `limit`. `next_cursor` says whether there is more.

**Pictures.** The first 3,000 problems have a link preview of their own. The others use the picture of the site.

**The rest.** The sitemap is an index with parts of 40,000 addresses. A download over 250 MB is cut into parts, because one upload to a bucket takes 300 MB.

## Consequences

- Measured with 300,832 invented problems: about 18,500 files, so the free plan still holds them. The build takes about 20 minutes and 11 GB of memory, of the 16 GB that a GitHub runner has. `build-site.yml` lets Node use 13 GB. Upload and deploy were not measured at that size.
- Pages on demand count as Worker requests, of which the free plan has 100,000 a day. If they run out, these pages and the API fail, and the first 1,000 problems and all lists keep working. Since 2026-12-26 `/browse` itself also goes through the Worker, because files ignore a query and its query holds filters. It takes lists that the build has drawn from packs, because filtering 178,000 problems took 50 milliseconds or more in a test, against a limit of 10.
- A page on demand must not need anything that only the build has. The build renders about 1,000 of them, and every one with a formula, the way the Worker does, and fails when one does not work.
- The smoke test asks for one after each deploy. `/data/build.json` names it.
- The number of static pages and pictures is a setting: `PAGES_AS_FILES` and `PICTURES` in `apps/site/src/problem-pages/build.ts`.
- Next to grow too large: the memory of the build, at roughly 400,000 problems, and then the ledger of statement IDs in the data repository, which reaches GitHub's 100 MB for one file at about 800,000 statements. `statement_status` and `changes` were single files there, and would have reached it at about 65,000 problems. They are now split by a hash.
