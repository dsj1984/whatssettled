# Decision log

This document is the index of architecture decision records (ADRs). Read it
before reopening a settled choice.

The records themselves live in `docs/design/decisions/`, one file per decision.
That is the only place for them.

## Index

Newest first. The owner approved the design on 2026-12-23.

| ADR | Decision | Status | Date |
| --- | --- | --- | --- |
| [0018](design/decisions/0018-volunteer-accounts.md) | Volunteers' accounts and work live in a Worker and database of their own | Accepted | 2026-12-29 |
| [0017](design/decisions/0017-agent-endpoint.md) | AI agents search and read at `/mcp`, written without an SDK | Accepted | 2026-12-25 |
| [0016](design/decisions/0016-code-license.md) | AGPL-3.0 code, and the name and logo are not licensed | Accepted | 2026-12-25 |
| [0015](design/decisions/0015-pages-on-demand.md) | Most problem pages render on demand, from data in packs | Accepted | 2026-12-24 |
| [0014](design/decisions/0014-catalog-files.md) | Search and filters read index files in the browser | Accepted | 2026-12-24 |
| [0013](design/decisions/0013-beyond-mathematics.md) | One model for all fields, with its own words and rules for each tier | Accepted | 2026-12-23 |
| [0012](design/decisions/0012-adapter-platform.md) | One adapter kit. New sources are a manifest and two functions, and start in shadow | Accepted | 2026-12-23 |
| [0011](design/decisions/0011-source-lineage.md) | Record who copies whom, and count copies once | Accepted | 2026-12-23 |
| [0010](design/decisions/0010-licensing.md) | MIT code, CC BY 4.0 data, facts and links from sources | Code license superseded by 0016 | 2026-12-23 |
| [0009](design/decisions/0009-search.md) | Pagefind for people, exact lookup for agents | Superseded by 0014 for people | 2026-12-23 |
| [0008](design/decisions/0008-ingestion-runtime.md) | TypeScript scripts on scheduled GitHub Actions | Accepted | 2026-12-23 |
| [0007](design/decisions/0007-hosting.md) | Cloudflare Workers static assets, deployed from GitHub Actions | Accepted | 2026-12-23 |
| [0006](design/decisions/0006-layman-content.md) | Generated, machine-checked against sources, labeled, budget-capped | Accepted | 2026-12-23 |
| [0005](design/decisions/0005-api.md) | Read-only `/api/v1`, plus bulk downloads | Accepted | 2026-12-23 |
| [0004](design/decisions/0004-status-model.md) | Append-only assertions on nine dimensions. The headline is derived | Accepted | 2026-12-23 |
| [0003](design/decisions/0003-identity-resolution.md) | Match on identifiers and links. Text similarity only suggests | Accepted | 2026-12-23 |
| [0002](design/decisions/0002-rendering.md) | Pre-rendered pages with one small Worker | Accepted | 2026-12-23 |
| [0001](design/decisions/0001-data-store.md) | Text files in a public data repository are the record. SQLite is built from them | Accepted | 2026-12-23 |

## Adding a decision

1. Record a decision when it is significant and hard to reverse.
2. Give the context, the options considered, the decision and its consequences.
3. Add a row to the index in the same pull request.
4. Do not rewrite an accepted record. Write a new one and mark the old one as
   superseded.
