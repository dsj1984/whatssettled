# ADR 0007: Hosting and deployment

**Status:** accepted, 2026-12-23

## Context

The brief names Cloudflare Pages/Workers. The owner's existing production stack runs Astro on **Workers**, and the current Astro adapter targets Workers.

## Options

| | Workers static assets | Cloudflare Pages | GitHub Pages | Vercel or Netlify |
| --- | --- | --- | --- | --- |
| Matches existing stack | 5 | 3 | 2 | 1 |
| API in the same deployment | 5 | 4 | 1 | 4 |
| Cost under a spike | 5 | 5 | 4 | 2 |
| Previews and rollback | 5 | 5 | 2 | 5 |
| **Total** | **20** | **17** | **9** | **12** |

## Decision

One Worker with static assets, in the Area Code Technologies account. `whatssettled.com` is canonical. `www`, `isitsettled.com`, `problemregistry.com` and, since 2026-12-24, `whatissettled.com` redirect to it with a 301. The first plan was Cloudflare Single Redirects. As built it is a second small Worker, because its hosts, DNS records and certificates then come from one tested file.

GitHub Actions deploys. Every pull request gets a preview URL marked `noindex`. Rollback means redeploying the previous Worker version, which takes one command.

## Consequences

- One deployment holds pages, API and redirects.
- The build token is scoped to this Worker and its R2 bucket only.
- Leaving Cloudflare means moving static files and one small Hono app, both portable.
