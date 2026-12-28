# Operations

This document owns how the live system is run: what runs itself, what needs the
owner, and where to look when something is wrong. Procedures are in
[`runbooks/`](runbooks/README.md).

## What runs itself

All jobs, their times and what they may cost are in [Scheduled jobs](scheduled-jobs.md).
When one fails:

| Job | What happens |
| --- | --- |
| [Run](https://github.com/dsj1984/whatssettled-data/actions/workflows/run.yml) | The last good data stays up. The next run tries again |
| [Explain](https://github.com/dsj1984/whatssettled-data/actions/workflows/explain.yml) and [Explain new problems](https://github.com/dsj1984/whatssettled-data/actions/workflows/explain-new.yml) | What is not finished is picked up by the next run. If the message names a branch `rescue/…`, paid work is on it: see [Credentials and backups](runbooks/credentials-and-backups.md#save-rescued-work) |
| [Deploy](https://github.com/dsj1984/whatssettled/actions/workflows/deploy.yml), after every merge and every run | It puts the previous version back by itself |
| [Monitor](https://github.com/dsj1984/whatssettled/actions/workflows/monitor.yml) | It opens an issue |
| Dependency updates, by Renovate | They wait as pull requests |

## What needs the owner

The tasks and their expected time are in
[SPEC 8.3](design/SPEC.md#83-maintenance). The aim is about three hours a month.
Nothing here is urgent enough to need an answer the same day, except a wrong
status on a page: hide or fix it within two days.

## Monitoring

Problems arrive as GitHub issues labeled `alert`, which GitHub emails to the
owner. Each cause has one issue, and it closes by itself when the cause is gone.

| Alert | Raised when | What to do |
| --- | --- | --- |
| The site is not answering correctly | A page, the API or a redirect gives a wrong answer, or the data is more than 36 hours old | [Deploy and roll back](runbooks/deploy-and-roll-back.md), or look at the last data runs |
| Search does not find famous problems | Too few of the famous questions lead to their page in the first five results | [Testing strategy](testing-strategy.md#search) |
| The source is `arxiv`, a website or `paper-reader` | The search for new papers and posts, or the model that reads them, failed. A website has to fail four times in a row | [New papers](runbooks/new-papers.md) |
| The source is `source-scout` | The monthly search for new sources failed. It tries again in the next run | Look at the message. The key and the limit are the same as for `paper-reader` |
| Spending limit reached, or a key refused. The label is `spending-limit` | A job stopped at a limit, or a key no longer works | [Scheduled jobs](scheduled-jobs.md#when-a-limit-is-reached) |
| Many Worker requests today | All Workers of the Cloudflare account answered more requests since midnight UTC than `ALERT_AT` in `scripts/ci/worker-requests.ts` | Usually nothing. The plan includes 10 million a month, and each million more costs $0.30 |
| Worker requests cannot be counted | Cloudflare refused the count or did not answer | The link in the issue |
| The data update fails | A whole run failed, so nothing of it was published. The next run tries again | The link in the issue. If it fails each time, the message there says which step |
| A source failed or was held | One source could not be read, or its result looked wrong | [A source needs attention](runbooks/source-needs-attention.md) |

A failed workflow is also emailed by GitHub. Errors in the Worker are in the
Cloudflare dashboard, on the Worker's **Observability** tab.

Readers see the state too: `/sources` shows the health, the last good check and the
schedule of each source, and every page shows a notice if the data is more than 48 hours old.

## Cost

Only the model costs money for each use. Its limits, and what happens when one is reached, are
in [Scheduled jobs](scheduled-jobs.md#what-they-may-cost). The other limits are in
[SPEC 5.9](design/SPEC.md#59-cost-model).
