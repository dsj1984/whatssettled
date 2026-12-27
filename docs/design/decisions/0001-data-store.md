# ADR 0001: Data store

**Status:** accepted, 2026-12-23

## Context

The MVP has tens of thousands of source records, a few thousand published problems, one writer that runs twice a day, and no user writes. History matters more than latency: we must be able to show what was believed on a given date and replay it. The owner's existing production stack uses Turso (hosted SQLite) with Drizzle.

## Options

Scores are 1 (poor) to 5 (good).

| | Static files + built SQLite | Cloudflare D1 | Turso | Postgres | Graph store |
| --- | --- | --- | --- | --- | --- |
| Fits the MVP query pattern | 5 | 4 | 4 | 4 | 3 |
| Running cost | 5 | 5 | 4 | 2 | 1 |
| History, backup, export | 5 | 3 | 3 | 3 | 2 |
| Nothing to operate | 5 | 4 | 4 | 2 | 1 |
| Familiar to the owner | 4 | 4 | 5 | 4 | 1 |
| Growth stage | 2 | 4 | 4 | 5 | 3 |
| **Total** | **26** | **24** | **24** | **20** | **11** |

- D1 free allows 5 million rows read per day and 500 MB per database, with 7 days of point-in-time recovery. Paid databases stop at 10 GB ([limits](https://developers.cloudflare.com/d1/platform/limits/)).
- Supabase [announced it is acquiring Turso](https://supabase.com/blog/supabase-is-acquiring-turso) on 2026-10-02. Existing users are told nothing changes. It is a reason not to add a new dependency on it this month, not a reason to leave.
- The graph queries we need are one or two hops (see SPEC section 4.4). SQL joins and one recursive query cover them.

## Decision

- The **record** is newline-delimited JSON in a separate public repository, `whatssettled-data`. Every change is a commit.
- The **query store** is a SQLite file built from those files on every run, using Drizzle and `@libsql/client` with a `file:` URL. It is disposable and is also published for download.
- Raw source snapshots go to Cloudflare R2.
- At the growth stage the same schema moves to **D1**, which stays in the same account and adds no vendor. Turso remains a drop-in alternative because the driver and dialect are the same.

## Consequences

- No database to run, pay for or restore. Rollback is `git revert`.
- Data changes are reviewable as diffs.
- No live writes. The first feature that accepts user writes forces the move to D1.
- The data repository grows. At more than 1 GB, or a build over 10 minutes, move the assertion history to D1 and keep yearly archives in R2.
- **Amended 2026-12-27.** The files are close to 1 GB and the site builds in about 8 minutes, with no trouble from either, so size alone is no reason to move. What stops first is GitHub's limit of 100 MB for one file (the largest has 20), the 16 GB of memory of a runner (matching takes 3.3) and a data update that no longer fits in the six hours between two. Move when one of these is half used up.
