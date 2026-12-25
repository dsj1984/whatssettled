# Architecture decision records

Each record is short: context, options, decision, consequences. The owner approved them all on 2026-12-23. A later change gets a new record that supersedes the old one.

| ADR | Decision |
| --- | --- |
| [0001](0001-data-store.md) | Text files in a public data repository are the record. SQLite is built from them |
| [0002](0002-rendering.md) | Pre-rendered pages with one small Worker |
| [0003](0003-identity-resolution.md) | Match on identifiers and links. Text similarity only suggests |
| [0004](0004-status-model.md) | Append-only assertions on nine dimensions. The headline is derived |
| [0005](0005-api.md) | Read-only `/api/v1`, plus bulk downloads |
| [0006](0006-layman-content.md) | Generated, machine-checked against sources, labeled, budget-capped |
| [0007](0007-hosting.md) | Cloudflare Workers static assets, deployed from GitHub Actions |
| [0008](0008-ingestion-runtime.md) | TypeScript scripts on scheduled GitHub Actions |
| [0009](0009-search.md) | Pagefind for people, exact lookup for agents |
| [0010](0010-licensing.md) | MIT code, CC BY 4.0 data, facts and links from sources |
| [0011](0011-source-lineage.md) | Record who copies whom, and count copies once |
| [0012](0012-adapter-platform.md) | One adapter kit. New sources are a manifest and two functions, and start in shadow |
| [0013](0013-beyond-mathematics.md) | One model for all fields, with its own words and rules for each tier |
| [0014](0014-catalog-files.md) | Search and filters read index files in the browser. Replaces 0009 for people |
| [0015](0015-pages-on-demand.md) | Most problem pages render on demand, from data in packs. Changes 0002 and 0005 |
| [0016](0016-code-license.md) | AGPL-3.0 code, and the name and logo are not licensed. Changes 0010 |
| [0017](0017-agent-endpoint.md) | AI agents search and read at `/mcp`, written without an SDK. Adds to 0005 |
