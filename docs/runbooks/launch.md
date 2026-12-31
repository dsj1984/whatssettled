# Launch

Use this once, to move the site from its `workers.dev` address to
`whatssettled.com`, and later to tell people about it. Launching is merging one pull
request, called the launch pull request below. It stays a draft until then.

## Before the day

On 2026-12-24 the owner chose a quiet launch, without an announcement, as soon as
the site was technically ready. These had to be true:

- In the Cloudflare dashboard, **Web Analytics** has the site
  `whatssettled.com`, set to be installed with a JavaScript snippet. The token from
  the snippet is in the launch pull request
- In the dashboard, `whatssettled.com` has **Always Use HTTPS** on, under
  **SSL/TLS**, **Edge Certificates**. The other domains have it off, or they
  would need two redirects instead of one
- No open issue labeled `alert`, and no error report about a wrong status

## Before the announcement

The owner announced the site on 2026-12-31, in
[a post on dsj.blog](https://dsj.blog/blog/announcing-whats-settled/). The messages
to the sources have not been sent from here. These conditions were set in the design.
Use them before telling more people:

- [ ] Five people who are not mathematicians took the ten-second test, and four
      passed ([SPEC 6.6](../design/SPEC.md#66-the-ten-second-test))
- [ ] The owner has read the ten featured explanations, and each is
      [recorded as read](explanations.md#a-person-has-read-a-text)
- [ ] Seven days in a row of clean data runs, counted with the command below. From
      Dec 24 to 30, 2026, every scheduled run succeeded, but on most days at least
      one source failed or was held and kept its earlier data

A day is clean when a scheduled run succeeded and no source failed or was held.
Run this in an up-to-date checkout of the data repository:

```sh
jq -r '[.started_at[:10], .source_id, .outcome] | @tsv' records/runs/*.ndjson |
  grep -E 'failed|held' | sort
gh run list --repo dsj1984/whatssettled-data --workflow run.yml --event schedule \
  --json conclusion,createdAt --jq '.[] | [.createdAt, .conclusion] | @tsv'
```

The first command must print nothing for those days.

## On the day

1. Start the **Run** workflow in the data repository, so the data is of today.
2. Check every fact on the ten featured pages against its source. Open each link
   and compare the words, and the date if one is given. Fix or hide what is
   wrong before going on.
3. Mark the launch pull request ready and merge it. Merging deploys both Workers,
   and Cloudflare makes the DNS records and certificates.
4. Watch the **Deploy** and **Redirects** workflows. Redirects passes when all
   addresses answer correctly over HTTP and HTTPS, which can take 20 minutes.
5. Start the **Monitor** workflow.
6. Open the site on a phone. Search, open a problem, follow a source link and open
   the error form. Paste a problem's address into a chat app and look at the
   picture. Send a message to the contact address from an account outside the
   company.

## Announcing it

1. Check that the conditions under [Before the announcement](#before-the-announcement)
   are true.
2. Check the counts and the example in the drafts against the data of that day.
3. Post the announcement.
4. Send the messages to the sources.

## If it goes wrong

- **The site is wrong:** [roll back](deploy-and-roll-back.md). The domain stays.
- **The domain must go:** in the dashboard, open the Worker, **Settings**,
  **Domains & Routes**, and remove `whatssettled.com`. Revert the launch pull request
  too, or the next data run adds it again.

## A week later

HSTS is on for one day (`max-age=86400`) since 2026-12-31. If HTTPS gives no trouble
for another week, raise it to a year (`max-age=31536000`). It tells browsers never to
use HTTP for the site, and they remember it, so it cannot be taken back quickly. It goes in `apps/site/public/_headers` for files and in
`apps/site/src/worker/worker.ts` for the rest.
