# Operations

This document owns how the live system is run: what runs itself, what needs the
owner, and where to look when something is wrong. Procedures are in
[`runbooks/`](runbooks/README.md).

## What runs itself

| Job | When (UTC) | If it fails |
| --- | --- | --- |
| [Run](https://github.com/dsj1984/whatssettled-data/actions/workflows/run.yml): reads the sources that are due, matches, derives, commits, deploys | 05:17 and 17:17 | The last good data stays up. The next run tries again |
| [Explain](https://github.com/dsj1984/whatssettled-data/actions/workflows/explain.yml): writes missing explanations | 07:43 | What is not finished is picked up the next day |
| [Deploy](https://github.com/dsj1984/whatssettled/actions/workflows/deploy.yml) | Every merge and every run | It puts the previous version back by itself |
| [Monitor](https://github.com/dsj1984/whatssettled/actions/workflows/monitor.yml): asks the live site a few questions | Every six hours | It opens an issue |
| Dependency updates, by Renovate | Weekly | They wait as pull requests |

GitHub can start scheduled jobs late, and sometimes skips one.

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
| A source failed or was held | One source could not be read, or its result looked wrong | [A source needs attention](runbooks/source-needs-attention.md) |

A failed workflow is also emailed by GitHub. Errors in the Worker are in the
Cloudflare dashboard, on the Worker's **Observability** tab.

Readers see the state too: `/sources` says when each source was last read, and every
page shows a notice if the data is more than 48 hours old.

## Cost

Only explanations and one-line questions cost money for each use, and together
they stop at $10 a month. The
other limits are in [SPEC 5.9](design/SPEC.md#59-cost-model).
