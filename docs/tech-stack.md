# Tech stack

This document owns the inventory of what the project is built with. The reasons
are in [`decisions.md`](decisions.md).

## Constraints

- Astro, TypeScript and Tailwind on Cloudflare is the default. A different choice
  needs a recorded reason.
- Dependencies are few and pinned: at most 25 direct ones, each justified in the
  pull request that adds it.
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
| Ingestion | TypeScript on scheduled GitHub Actions (being built) |
| Raw source snapshots | Cloudflare R2 (being built) |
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
| Cloudflare | Being confirmed. Everything here is built to fit the free plan | On the free plan, 100,000 Worker requests a day, or 20,000 files in a deployment. The build stops at 19,000 files |
| Anthropic | Pay per use, capped at $10 a month | More than about 60 explanations a month, or the first round of one-line questions |
| GitHub | Free, public repositories | None expected |
