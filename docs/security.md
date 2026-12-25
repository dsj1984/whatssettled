# Security posture

This document owns the controls in force, threat by threat. The rules for writing
code are in [`security-baseline.md`](../.agents/rules/security-baseline.md). To
report a vulnerability, see [`SECURITY.md`](../SECURITY.md).

The site has no accounts, takes no input that it stores, and has no database
server. What is left to protect is the accuracy of the record, the publishing
credentials, and the running cost.

## Threats and controls

| Threat | Control | Where |
| --- | --- | --- |
| A source's text carries a script or a bad link | Pages escape all text. The content security policy allows no inline script, and from other sites only Cloudflare's visit counter. Links must be web addresses | `apps/site/public/_headers`, `packages/core/src/records.ts` |
| A source sends wrong or broken data | Every row is checked against its schema. A run that changes too much, or uses an unknown status word, is held | [A source needs attention](runbooks/source-needs-attention.md) |
| A source's text tries to instruct the model that writes explanations | The model has no tools and no secrets. Its text is checked by rules and a second pass, and How it works says that a model writes it | [SPEC 4.6](design/SPEC.md#46-plain-language-pipeline) |
| Someone floods the API | A limit for each address, applied by Cloudflare. Pages and files do not run the Worker | `apps/site/wrangler.jsonc` |
| Model spending runs away | A cap of $10 a month, and fixed sums that the owner approved once, reserved before each request | `packages/explain/src/money.ts` |
| A pull request steals a credential | The job that builds never sees a secret. The job that holds the token runs only merged code. Forks get no secrets | `.github/workflows/` |
| A dependency is compromised | Exact versions, no version younger than a week, no install scripts unless approved, actions pinned to a commit | `pnpm-workspace.yaml`, `renovate.json` |
| A secret is committed | gitleaks reads the full history on every pull request | `.github/workflows/ci.yml` |
| A flaw in our code or workflows | CodeQL, zizmor and actionlint | `.github/workflows/` |

## Data held

The record names people who made, submitted or checked a claim, as the source
names them, with a link to where it does. It holds nothing else about them.

About readers, the site keeps nothing and sets no cookies. Cloudflare sees
addresses in order to serve pages, count visits and apply the API limit.

Error reports are public GitHub issues.

## Accepted risks

- **The Cloudflare token can change every Worker and bucket in its account.**
  Cloudflare cannot limit it to one Worker. It is held only by the jobs that publish.
- **The data repository's `main` branch is not protected,** because the scheduled
  run commits to it. Its history shows every change, and any commit can be undone.
- **The API limit is approximate.** Requests spread over many connections can
  pass it. Reaching Cloudflare's daily limit would stop the API and leave the
  pages up.
