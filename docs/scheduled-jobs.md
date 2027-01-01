# Scheduled jobs

This document owns what runs by itself in both repositories, when, and what it may
cost. Change it in the same pull request as a schedule or a limit. What to do when a
job fails is in [operations](operations.md#monitoring).

## When each job runs

GitHub counts in UTC and has no daylight saving time, so from March to November the
Eastern times are one hour later than shown. GitHub can start a job late, and
sometimes skips one. Minutes are odd on purpose, because full hours are busy.

| Job | UTC | Eastern, in winter | Where | Costs money |
| --- | --- | --- | --- | --- |
| **Update the data** ([`run.yml`](https://github.com/dsj1984/whatssettled-data/blob/main/.github/workflows/run.yml)): reads the sources that are due, looks for new papers and posts, computes statuses, publishes the site. Every 30 days it also looks for new sources, and follows the references of the papers we read (`pnpm leads`, free, a few requests in each run until it is through) | 05:17, 11:17, 17:17, 23:17 | 12:17 and 6:17, AM and PM | Data | Reading papers |
| **Daily writing** ([`explain.yml`](https://github.com/dsj1984/whatssettled-data/blob/main/.github/workflows/explain.yml)): adds the explanations that volunteers' agents wrote and checked, then writes one-line questions that are missing, and new versions of texts whose statement changed | 07:43 | 2:43 AM | Data | Yes, if there is work |
| **Publish volunteers' explanations** ([`publish-volunteers.yml`](https://github.com/dsj1984/whatssettled-data/blob/main/.github/workflows/publish-volunteers.yml)): when 50 or more passed and wait, and none were published in the last 3 hours, starts "Explain" for them alone | Every 30 minutes, at :09 and :39 | The same | Data | No |
| **Check that the site is up** ([`monitor.yml`](../.github/workflows/monitor.yml)), that its data is fresh, and that search finds famous problems | 00:41, 06:41, 12:41, 18:41 | 1:41 and 7:41, AM and PM | Code | No |
| **Count Worker requests** ([`requests.yml`](../.github/workflows/requests.yml)), and warn at 500,000 a day | Every 15 minutes | Every 15 minutes | Code | No |
| **Try the backup of volunteers' work** ([`backup.yml`](../.github/workflows/backup.yml)): puts the newest copy into an empty database | The 3rd of each month, 09:23 | The 3rd of each month, 4:23 AM | Code | No |
| **Security scan** ([`codeql.yml`](../.github/workflows/codeql.yml)), also on every pull request | Mondays, 09:23 | Mondays, 4:23 AM | Code | No |
| **Explain new problems** ([`explain-new.yml`](https://github.com/dsj1984/whatssettled-data/blob/main/.github/workflows/explain-new.yml)): explains notable new problems and newly settled ones, then says what the answers are | Mondays, 12:47 | Mondays, 7:47 AM | Data | Yes, if there is work |
| **Update dependencies**, by Renovate ([`renovate.json`](../renovate.json)) | Mondays, Eastern time | Mondays, any hour | Code | No |

`apps/my` also reads the list of jobs from the site at 17 minutes past every hour, by its own
schedule at Cloudflare. Once a day it also copies volunteers' accounts and work to a private bucket.
Neither costs anything worth counting.

How they fit together:

- Everything weekly is on Monday. "Explain new problems" comes after the data update of
  11:17, which takes about half an hour, so it sees that morning's problems.
- Daily writing and "Explain new problems" never run side by side. The later one waits.
- "Publish volunteers' explanations" waits for its next turn while any job that writes texts
  is running or waiting, since GitHub lets only one of those wait. Daily writing adds what is
  left, even if it is less than 50.
- Data updates can run beside them, because they save different files. A job that still
  cannot save puts its work on a branch named `rescue/` in the data repository, and fails.
- A merge to the code, and every job that changes a page, also publishes the site.

Four more jobs run only when somebody starts them, in the data repository: "Good for AI",
"Look for answers", "Look for news" and "Find years".

## What they may cost

One key, `ANTHROPIC_API_KEY`, pays for everything. When a limit is reached, work waits.

| Limit | Amount | In the code |
| --- | --- | --- |
| Everything together | $200 a calendar month ($300 in December 2026 only) | `monthCapUsd` |
| Explain new problems, answers included | $20 a week, from Monday, 00:00 UTC | `RECENT_CAP_USD` |
| Daily writing | $40 a calendar month | `WRITING_CAP_USD` |
| Reading papers and judging new sources | $15 a calendar month | `READING_CAP_USD` |

They are in [`money.ts`](../packages/explain/src/money.ts). All months are counted in UTC,
and began again on 2026-12-27. The scheduled jobs together can cost about $142 in a month
with four weeks and a bit. What is left of the $200 is for larger jobs, and each of those
needs the owner's yes.

- **The books:** every request is recorded in `state/` of the data repository, with the key
  that paid. `pnpm explain money --data ../whatssettled-data` adds it all up.
- **Before a request is sent**, the most it can cost is set aside. The real cost replaces
  that afterwards, so a limit is never passed.
- **Jobs that write leave $15 of the month alone**, the whole reading limit, because a data
  update can run beside them and neither sees what the other is spending.
- **The code counts only this project.** A limit in the Anthropic console protects whatever
  else a key pays for.

## When a limit is reached

The rest of the work waits, and nothing is lost. The job opens an issue in the data
repository with the label `spending-limit`: one for each limit and period, with how much
is waiting and what it would cost. The owner decides whether to raise the limit once or
for good. Claude looks for these issues every day at 12:52 PM Eastern time and asks the
owner about each new one. When the provider refuses the key, for example because its
credits are used up, the job fails and GitHub emails the owner.

- **For good:** change the number in `money.ts` and in the table above.
- **Once:** add a sum to `ROUNDS_USD`, or raise the number and put it back later.
- Then close the issue. It does not come back in the same period.

## Sums approved once

Large jobs had money of their own, outside the monthly limits, as `ROUNDS_USD`. What is left
of a finished one is for rewriting its texts.

| Name | Sum | For | Approved |
| --- | --- | --- | --- |
| `lists` | $12 | Questions on problems from three lists: quantum information, mathematical physics, computing theory | 2026-12-24 |
| `texts` | $15 | Explanations of 100 well-known problems of mathematics | 2026-12-24 |
| `settled` | $50 | Questions on settled problems that a list knows only by name | 2026-12-24 |
| `arxiv` | $42 | Questions on 1,500 open problems from arXiv papers | 2026-12-25 |
| `arxiv-rest` | $37 | Questions on the others from there | 2026-12-25 |
| `field-texts` | $23 | Explanations of about 150 well-known problems outside mathematics | 2026-12-25 |
| `mathoverflow` | $45 | Questions on problems from MathOverflow | 2026-12-26 |
| `checkable` | $15 | Finding problems that a computer could settle | 2026-12-26 |
| `answers` | $1 | A trial that looked for published answers to open questions | 2026-12-26 |
| `more-texts` | $200 | Explanations of about 2,150 more well-known problems | 2026-12-26 and 2026-12-27 |
| `outcomes` | $37 | The answers on about 1,000 settled pages | 2026-12-27 |
| `held-back` | $45 | Explanations of 416 problems that qualified but were past the count in `MAX_BY_GROUP` | 2026-12-27 |
| `news-trial` | $5 | A trial that looks for major news on 30 well-known questions. No page shows what it finds | 2026-12-27 |
| `news-round` | $45 | The same for 300 well-known questions, once. Confirmed lines go on the pages | 2026-12-27 |
| `left-to-solve` | $17 | Questions on about 650 problems from the science lists of Left to Solve | 2026-12-28 |
| `parts` | $43 | Sentences for the parts of problems that only had a name from code, best-known problems first | 2026-12-28 |
| `posed-texts` | $88 | Explanations of about 650 problems from the science lists of Left to Solve, with the exact question in our own words. $8 of it is for the 63 neurology ones | 2026-12-28 and 2026-12-29 |
| `best-questions` | $250 | Explanations of about 1,900 of the best-known questions without one, listed in `curation/best-questions.yaml`, with the full statement where the page had none | 2026-12-29 |
| `full-details` | $175 | The other 400 or so problems of `posed-texts`, then full statements for explained problems that lack one (`pnpm explain exact`), then more well-known questions. The owner bought credit for it, so it does not count toward the monthly limit | 2026-12-29 |
| `years-trial` | $5 | A trial that finds the year in which 100 questions were settled. The years of half of them are known, to grade the rest. No page shows what it finds | 2026-12-28 |
| `years` | $40 | The same for the other settled questions without a year, best-known first. The first slice: it grows month by month from what is left over, to at most $175 | 2026-12-28 |
