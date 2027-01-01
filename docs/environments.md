# Environments and secrets

This document owns where each environment, variable and secret lives. It never
contains a secret value.

## Environments

| Environment | What it is | How it is updated |
| --- | --- | --- |
| Local | `pnpm run dev` for editing, or `pnpm run build` and then `pnpm --filter @whatssettled/site run serve` for the real runtime | By you |
| Preview | One address per pull request that touches the site or packages, hidden from search engines. The link is the check "Preview site" on the pull request | `preview.yml` builds it on every push, without secrets, and `preview-publish.yml` uploads it |
| Production | The Worker `whatssettled`, at `whatssettled.com`. Its `workers.dev` address shows the same, hidden from search engines | `deploy.yml`, on every merge to `main` and after each data run |

The Worker `whatssettled-my`, at `my.whatssettled.com`, is apart from these. `my.yml` publishes it when a merge changes it. It has no previews.

Previews and production both show the head of the public data repository.
A preview has no downloads: the binding to their bucket could also write to it, and a
preview runs code that is not merged yet.
Pull requests from forks get no preview.

## Variables and secrets

The keys that cost money or change something belong to the GitHub environment `production`,
which exists in the code and in the data repository and serves only the branch `main`. A job gets
them only if it names that environment, so a workflow changed on another branch cannot read them.
Put a new key there. A plain repository secret can be read by every branch.

| Name | Purpose | Where |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Deploys the Workers and writes to R2. From the "Edit Cloudflare Workers" template, limited to this account and its three zones, with **Account Analytics: Read** added for counting requests | Secret of `production`, in the code and the data repository |
| `CLOUDFLARE_ACCOUNT_ID` | Names the account. Not secret | Repository secret, in both |
| `ANTHROPIC_API_KEY` | Pays for all writing and reading by a model, up to $200 a month in code. See [Scheduled jobs](scheduled-jobs.md#what-they-may-cost) | Secret of `production`, in the data repository only |
| `ALERTS_TOKEN` | The token that GitHub gives each job, for opening and closing `alert` issues | Set by the jobs in the data repository |
| `SITE_DATABASE` | Absolute path of the SQLite file a build shows. Unset means the hand-read sample, labeled as one. A file with no problems fails the build | Set by the build |
| `SITE_FIXTURE` | `states` adds invented problems to the sample | Set by `pnpm run e2e` |
| `CODE_COMMIT`, `DATA_COMMIT` | Written, with the date of the data, to `/data/build.json`, so a deploy can be checked | Set by the build |
| `SIGNIN_GITHUB_ID`, `SIGNIN_GITHUB_SECRET`, `SIGNIN_GOOGLE_ID`, `SIGNIN_GOOGLE_SECRET` | The sign-in of `apps/my`. A provider without its two values has no button. `my.yml` hands them to the Worker, where they have no `SIGNIN_` in front | Repository secrets, in the code repository |
| `SIGNIN_REVIEW_PASSWORD` | The password of the test account for those who review our connector, user name `reviewer`. At least 20 characters. Without it there is no such account | Repository secrets, in the code repository |
| `OPEN`, `ALLOWED` | Whether everybody may sign in at `my.whatssettled.com`, and which accounts may before that. Not secrets | `apps/my/wrangler.jsonc` |
| `ACCESS_TEAM`, `ACCESS_AUDIENCE` | Whose signature opens `/admin`. Not secrets. Without them it is closed, as in previews | `apps/site/wrangler.jsonc`, `apps/my/wrangler.jsonc` |
| `CHROMIUM_PATH` | A browser for the end-to-end tests other than Playwright's own | Your shell, if needed |

The build job runs project code and dependencies and never sees a secret. A
separate job holds the token. It uploads the finished files, and takes its
configuration from code that is already merged.

## Cloudflare resources

| Resource | Holds | Made by |
| --- | --- | --- |
| R2 bucket `whatssettled-data` | Raw responses. **Private**: some sources do not let their text be republished | By hand, once |
| R2 bucket `whatssettled-downloads` | Public bulk files, and under `assets/` the stylesheets, scripts and fonts of every version. The Worker serves those to a page that loads while a deploy is under way. Under `admin/` one file that is not public: how many pages were complete, by day | `publish-downloads.ts`, at the first deploy |
| Access application for `whatssettled.com/admin` | Who may sign in, by email address, for 24 hours at a time. The deploy token cannot change it | By hand, in the dashboard under Zero Trust |
| Durable Object `DeskObject` of `whatssettled-my` | Volunteers' accounts, settings and answers, and the jobs. Cloudflare can restore any moment of the last 30 days | `apps/my/wrangler.jsonc`, at the first deploy |
| R2 bucket `whatssettled-my-backups` | A copy of `DeskObject` for each of the last 28 days, without sessions. **Private** | `my.yml`, at the first deploy after 2027-01-01 |
| KV namespace `OAUTH_KV` of `whatssettled-my` | Hashed tokens of the AI apps that volunteers connected | Same |
| Rate limit namespace `7201` | Forms and sign-ins of `apps/my`, per person or address | Same |
| Rate limit namespaces `7202`, `7203`, `7204` | Requests of connected agents per person, all other requests per address, and new AI apps per address, in `apps/my` | Same |
| Rate limit namespaces `7101` and `7102` | API requests per address, in production and in previews | `wrangler.jsonc` |

## Domains and DNS

All four domains use Cloudflare's name servers.

| Host | Answered by |
| --- | --- |
| `whatssettled.com` | Custom domain of the Worker `whatssettled` |
| `my.whatssettled.com` | Custom domain of the Worker `whatssettled-my` |
| `www.whatssettled.com`, `isitsettled.com`, `www.isitsettled.com`, `problemregistry.com`, `www.problemregistry.com`, `whatissettled.com`, `www.whatissettled.com` | Custom domains of the Worker `whatssettled-redirects`, which sends each to the same path on `whatssettled.com` |

Cloudflare creates the DNS records and certificates when a Worker with a custom
domain is deployed.

Made by hand, in the dashboard, on 2027-01-01, so that nobody can send email in our name:

| Domain | Record |
| --- | --- |
| All four | TXT `_dmarc`: `v=DMARC1; p=reject; sp=reject` |
| All but `whatssettled.com` | TXT `@`: `v=spf1 -all`, and TXT `*._domainkey`: `v=DKIM1; p=` |

`whatssettled.com` receives email, through Cloudflare's Email Routing, which made its other email
records. No domain sends any. One that should must first get SPF and DKIM records of its sender.
