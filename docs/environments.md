# Environments and secrets

This document owns where each environment, variable and secret lives. It never
contains a secret value.

## Environments

| Environment | What it is | How it is updated |
| --- | --- | --- |
| Local | `pnpm run dev` for editing, or `pnpm run build` and then `pnpm --filter @whatssettled/site run serve` for the real runtime | By you |
| Preview | One address per pull request that touches the site or packages, hidden from search engines. The link is on the pull request, under "View deployment" | `preview.yml`, on every push |
| Production | The Worker `whatssettled`, at `whatssettled.com`. Its `workers.dev` address shows the same, hidden from search engines | `deploy.yml`, on every merge to `main` and after each data run |

Previews and production both show the head of the public data repository.
The downloads on a preview are those of production, which it can only read.
Pull requests from forks get no preview, because they get no secrets.

## Variables and secrets

| Name | Purpose | Where |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Deploys the Workers and writes to R2. From the "Edit Cloudflare Workers" template, limited to this account and its three zones | Actions secret, in the code and the data repository |
| `CLOUDFLARE_ACCOUNT_ID` | Names the account | Same |
| `ANTHROPIC_API_KEY` | Writes explanations and one-line questions, and reads new papers. The code stops at $10 and $5 a month, so a limit on its workspace should be $15, plus any sum in `ROUNDS_USD` that is still being spent. `explain.yml` and `run.yml` use it | Actions secret, in the data repository only |
| `ANTHROPIC_API_KEY_DAN_ORG` | A key of another account, with $550 of credit that does not renew. It pays only for the rounds in `EXTRA_KEY_ROUNDS` in `packages/explain/src/money.ts`, and the code stops at $550 in all, and at $20 a month for new problems. `explain.yml`, `explain-new.yml` and `good-for-ai.yml` use it. Without it those rounds wait | Same |
| `SITE_DATABASE` | Absolute path of the SQLite file a build shows. Unset means the hand-read sample, labeled as one. A file with no problems fails the build | Set by the build |
| `SITE_FIXTURE` | `states` adds invented problems to the sample | Set by `pnpm run e2e` |
| `CODE_COMMIT`, `DATA_COMMIT` | Written, with the date of the data, to `/data/build.json`, so a deploy can be checked | Set by the build |
| `CHROMIUM_PATH` | A browser for the end-to-end tests other than Playwright's own | Your shell, if needed |

The build job runs project code and dependencies and never sees a secret. A
separate job holds the token. It uploads the finished files, and takes its
configuration from code that is already merged.

## Cloudflare resources

| Resource | Holds | Made by |
| --- | --- | --- |
| R2 bucket `whatssettled-data` | Raw responses. **Private**: some sources do not let their text be republished | By hand, once |
| R2 bucket `whatssettled-downloads` | Bulk files, all public, and under `assets/` the stylesheets, scripts and fonts of every version. The Worker serves those to a page that loads while a deploy is under way | `publish-downloads.ts`, at the first deploy |
| Rate limit namespaces `7101` and `7102` | API requests per address, in production and in previews | `wrangler.jsonc` |

## Domains and DNS

All four domains use Cloudflare's name servers.

| Host | Answered by |
| --- | --- |
| `whatssettled.com` | Custom domain of the Worker `whatssettled` |
| `www.whatssettled.com`, `isitsettled.com`, `www.isitsettled.com`, `problemregistry.com`, `www.problemregistry.com`, `whatissettled.com`, `www.whatissettled.com` | Custom domains of the Worker `whatssettled-redirects`, which sends each to the same path on `whatssettled.com` |

Cloudflare creates the DNS records and certificates when a Worker with a custom
domain is deployed. None are created by hand.
