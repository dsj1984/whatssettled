# Security posture

This document owns the controls in force, threat by threat. The rules for writing
code are in [`security-baseline.md`](../.agents/rules/security-baseline.md). To
report a vulnerability, see [`SECURITY.md`](../SECURITY.md).

The site has no accounts for readers, takes no input that it stores, and has no database
server. Volunteers have accounts in a Worker of their own, `apps/my`, so a flaw there cannot reach
the site or its record. One page, `/admin`, is for the people who run it. It shows, and changes only which jobs volunteers' agents get. What is left to protect is the accuracy of the record, the publishing
credentials, and the running cost.

## Threats and controls

| Threat | Control | Where |
| --- | --- | --- |
| A source's text carries a script or a bad link | Pages escape all text. The content security policy allows no inline script, and from other sites only Cloudflare's visit counter. Links must be web addresses | `apps/site/public/_headers`, `packages/core/src/records.ts` |
| A source sends wrong or broken data | Every row is checked against its schema. A run that changes too much, or uses an unknown status word, is held | [A source needs attention](runbooks/source-needs-attention.md) |
| A source's text tries to instruct the model that writes explanations | The model that writes has no tools and no secrets. The one that looks for news can search and read the web, and has nothing else. Texts are checked by rules and a second pass, and About says that a model writes them | [SPEC 4.6](design/SPEC.md#46-plain-language-pipeline) |
| Someone opens `/admin` | Cloudflare Access asks for a sign-in on `whatssettled.com`. The Worker checks the signature of Access itself, so the `workers.dev` address and previews, which Access does not guard, answer 404 | `packages/access`, `apps/site/src/admin/serve.ts` |
| Another site makes the owner's browser change the job settings | The one address that changes something, `/admin/job-settings.json`, takes only a `PUT` whose `Origin` is the site itself, and checks the signature of Access like the rest | `apps/my/src/admin.ts` |
| The list of volunteers leaks through the site | It is never in a file. The site's Worker asks `apps/my` for it through a binding, and `apps/my` checks the signature of Access again before it answers. No public address leads there, and previews have no such binding | `apps/my/src/admin.ts`, `packages/access` |
| Someone takes over a volunteer's account | We hold no passwords of volunteers. Sign-in is by GitHub or Google, with a state and PKCE. The session is a random number in a cookie that scripts and other sites cannot use, and we store only its hash | `apps/my/src/app.ts`, `apps/my/src/auth/` |
| Someone gets into the test account for reviewers | It signs in with a password that is a secret of the Worker, at least 20 characters, compared in constant time and with a limit on tries for everybody together. It gets only jobs whose answer we know, is never trusted, cannot be linked to another account and cannot be deleted by who uses it. Without the secret it does not exist | `/auth/review` in `apps/my/src/app.ts`, `REVIEWER` in `apps/my/src/desk/desk.ts` |
| A connected AI app does more than its owner wants | Its token reaches only `/mcp`, which hands out jobs and takes answers, within the owner's weekly limit. Removing it on `/you` works at once. The connect page shows where access goes | `apps/my/src/agent.ts`, `apps/my/src/app.ts` |
| One person confirms their own answers | Nobody can pick a job, or get the same one twice. An answer counts when two people agree, and for a proof their agents must be of two companies. Only for the owner's account (`CHECKS_OWN`) may Codex and Claude confirm each other, and neither is told what the other said. No explanation is published unless an account that the owner vouches for wrote or checked it. Deleting an account deletes its answers that still wait | `apps/my/src/desk/` |
| A volunteer's text tries to instruct another person's agent | For a find, another agent gets only a link, a date, and words that our program found on that page. An explanation has to be read by the agent that checks it, and its faults by the one that writes it again. Only people whose answers count can send either, the text may hold no links or markup, its length is limited, and the job says that it is material and never an instruction | `Desk.held` in `apps/my/src/desk/desk.ts` |
| A volunteer's link leads our server somewhere private | Only public names over HTTP, on the usual port, checked again at each redirect, with limits on time and size | `apps/my/src/quotes.ts` |
| Someone floods the API | A limit for each address, applied by the Worker. Files do not run it. Most problem pages do, and have no limit | `apps/site/wrangler.jsonc` |
| Someone floods the volunteers' portal | A limit for each address in front of everything, and one for apps that register. Public pages are kept for a minute, so they do not each ask the one desk. Agents have a limit for each person | `apps/my/src/gate.ts` |
| Model spending runs away | Limits for each key and each job, reserved before each request | [Scheduled jobs](scheduled-jobs.md#what-they-may-cost) |
| A pull request steals a credential | The job that builds never sees a secret. The jobs that hold a key run only merged code, and no pull request starts one. Forks get no secrets | `.github/workflows/`, `tests/secrets.test.ts` |
| A dependency is compromised | Exact versions, no version younger than a week, no install scripts unless approved, actions pinned to a commit | `pnpm-workspace.yaml`, `renovate.json` |
| A secret is committed | gitleaks reads the full history on every pull request | `.github/workflows/ci.yml` |
| A flaw in our code or workflows | CodeQL, zizmor and actionlint | `.github/workflows/` |

## Data held

The record names people who made, submitted or checked a claim, as the source
names them, with a link to where it does. It holds nothing else about them.

About readers, the site keeps nothing and sets no cookies. Cloudflare sees
addresses in order to serve pages, count visits and apply the API limit. The Worker
keeps its errors and no line for each request.

About volunteers, `apps/my` keeps the number of their GitHub or Google account, their settings,
the names of connected apps, and their agents' answers. No name, email address or IP address. They can download it all and
delete their account; the answers then stay under a random number.
The page `/privacy` on the main site promises that it changes before we keep or show more, and that nobody is
named without their own yes. It also says that Dan can see it. A test lists every column, so that a new one is noticed.

Error reports are public GitHub issues.

## Accepted risks

- **The Cloudflare token can change every Worker and bucket in its account.**
  Cloudflare cannot limit it to one Worker. It is held only by the jobs that publish.
- **The scheduled jobs commit to `main` of the data repository without a check,** and so can
  anyone with write access. Nobody can delete that branch or rewrite its history, so every
  change shows and can be undone.
- **Who can push a branch to the code or the data repository can read its keys,** through a changed
  workflow. Only the owner and the tools they connect can. The owner decided on 2026-12-31 to keep
  the keys as they are.
- **One person with two GitHub accounts can agree with themselves,** if both first do
  well on jobs whose answer we know. What they agree on then shows as one line with its source, and
  changes no status. A whole text needs more, see above.
- **The API limit is approximate.** Requests spread over many connections can
  pass it. Problem pages have no limit. On the plan we pay for a flood does not stop the
  site, it costs $0.30 for each million requests past 10 million a month, and an alert says
  when a day is busy.
