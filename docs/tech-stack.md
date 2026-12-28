# Tech stack

This document owns the inventory of what the project is built with. The reasons
are in [`decisions.md`](decisions.md).

## Constraints

- Astro, TypeScript and Tailwind on Cloudflare is the default. A different choice
  needs a recorded reason.
- Dependencies are few and pinned, each justified in the pull request that adds it.
- No Azure.
- Running cost stays near zero at MVP scale.

## Stack

| Area | Choice |
| --- | --- |
| Pages | Astro, built to plain files, with Tailwind |
| What files cannot do | One small Worker with Hono |
| The record | NDJSON files in `whatssettled-data`, checked with Zod |
| Queries at build time | SQLite, built on every run, through Drizzle and libSQL |
| Search and filters | Our own index files, read by the browser |
| Ingestion | TypeScript on scheduled GitHub Actions |
| Raw source snapshots | Cloudflare R2 |
| Explanations | Claude Opus 5.6 through Anthropic's Batch API, with its TypeScript SDK |
| Hosting | Cloudflare Workers with static assets |
| Checks | Biome, markdownlint, TypeScript, Vitest, Playwright, axe |

## Versions and configuration

Each package's `package.json` pins its own dependencies. Node is in `.nvmrc` and
pnpm in the root `package.json`. Install rules and security overrides are in
`pnpm-workspace.yaml`, updates in `renovate.json`, and each Worker's settings in
its `wrangler.jsonc`.

Wrangler, not Cloudflare's newer `cf` tool, does the deploys: `cf` reached 1.0
in December 2026, and nothing here needs it yet.

## Vendor plans

| Vendor | Plan | What would force a change |
| --- | --- | --- |
| Cloudflare | Workers Paid, $5 a month, confirmed by the owner on 2026-12-28 | Nothing near. It includes 10 million Worker requests a month, and a deployment takes 100,000 files. The build stops at 19,000, so the free plan's limit for files still holds |
| Anthropic | Pay per use, inside the limits in [Scheduled jobs](scheduled-jobs.md#what-they-may-cost) | A new kind of job |
| GitHub | Free, public repositories | None expected |
