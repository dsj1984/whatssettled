# Web routes and API

This document owns the list of public URLs. Published URLs are a commitment, so
add one deliberately.

## Pages

Pages are files made at build time, except that the Worker renders most problem
pages on demand. The addresses do not differ. Addresses have no trailing slash and
no `.html`. Page files are in `apps/site/src/pages/`.

| Address | Shows |
| --- | --- |
| `/` | Search, the six areas with their fields and how much is settled, and links to three other pages |
| `/search?q=` | Search results, with the filters below. Needs JavaScript; links to `/browse` without it |
| `/p/{id}-{slug}` | One problem, all levels of detail |
| `/browse` | Every problem, with filters |
| `/browse/field/{field}` | Problems in a field, such as `mathematics/number-theory` |
| `/browse/group/{group}` | Problems in one of the seven groups of statuses, such as `held-up` |
| `/browse/status/{status}` | Problems with a headline, such as `disputed` |
| `/browse/with/{what}` | Problems with `a-disagreement`, `a-prize`, `an-explanation` or `good-for-ai` |
| `/progress` | How much is settled through the years, for the whole site, a domain or a whole field, and the queue of jobs for volunteers' agents |
| `/ai` | Whether AI speeds up answers: what it helped answer, by month, and who checked it |
| `/evidence` | Evidence: groups of problems across all fields, such as retracted findings or measurements that do not agree |
| `/changes` | Statuses that moved because of news, newest first |
| `/changes/{area}` | The same for one of the six areas: `math`, `physical`, `engineering`, `life`, `society` or `humanities` |
| `/changes/feed/{what}.xml` | The same as an Atom feed: `all`, an area, or a whole field such as `medicine` |
| `/changes/ours` | Corrections and updates: statuses that changed without news, in three parts by reason |
| `/sources` | What we read, whether each source is up to date, when it was last checked, and under which license |
| `/api` | How to use the data from a program, and every headline rule in full |
| `/about` | What "settled" means, how we count it, where records come from, who runs the site. `/how-it-works` and its sections lead here |
| `/about/corrections` | Every correction, newest first |
| `/donate` | What donations pay for, and a link to pay on Stripe |
| `/privacy` | What we keep about readers and volunteers. `/private` leads here |
| `/terms` | The rules for using both sites |

Lists hold 50 entries. Later pages add a number: `/browse/status/open/2`. A field or
reason with no entries has no page. A status always has one. A field includes the
fields below it.

A list has at most 50 pages as files. Combined filters, sorting and later pages use a
query: `/browse?field=…&group=…&status=…&with=…&ring=…&sort=…&page=…`. `/search`
takes the same. `apps/site/src/explore/state.ts` writes and reads these addresses.

The Worker answers `/browse` with a query (`apps/site/src/filled-lists`). The parts of a
ring, a collection and a group of `/evidence` arrive with the first 10 pages of their own list. A
query with a single filter leads to the page of that filter. Every other query arrives without a list,
and needs JavaScript to load it. It never shows all problems as if they were the answer.

`kind` is one of the kinds in `explore/series.ts`, such as `detections`, which searches fold.
`ring` is a part of a ring, such as `recent`, or `recent.math` for an area. The parts are in
`RING_PARTS` in `apps/site/src/explore/files.ts`.

`/sitemap.xml`, which lists `/sitemap/{n}.xml`, and `/robots.txt` are also built, and so
is a picture for each of the first 3,000 problems at `/social/{id}.png`, which other sites show beside a link. It never says a status,
because they keep it after the status has changed. Everything in `/data/`
is internal and may change. That includes `/data/volunteers.json`, `/data/job-samples.json`, `/data/queue.json` (how many jobs wait, by priority and area, for `/progress`), `/data/queue-1.json` to `/data/queue-4.json` (what those jobs are about) and `/data/jobs.json`, the small jobs that
volunteers' agents can take on, which `apps/site/src/jobs/build.ts` picks by rule.

### Anchors on a problem page

| Anchor | Leads to |
| --- | --- |
| `#S70` | A statement, by its ID |
| `#parts` | The parts |
| `#all` | The detail, with every section open |
| `#expert` | The detail, with sections closed |
| `#related` | Related problems |
| `#from-P90` | A line saying that P90 was merged into this problem |

### For the people who run the site

`/admin` shows what each page has and lacks, when it last changed, and how many problems were
added on each day. Its tabs are `#health`, `#added`, `#pages`, `#fields`, `#users` and `#jobs`.
The last two show the volunteers of `my.whatssettled.com`, their work and what is left to do,
asked from there each time. On `#jobs` the owner also sets which jobs go out, and to which AI. It is the one address
that is not public: Cloudflare Access asks for a sign-in first, and the Worker answers 404 to
any request without its signature. Nothing links to it. What makes a page complete is in
`apps/site/src/lib/page-health.ts`, and only there.

## API

`/api` is the guide for readers, and `/api/v1/openapi.json` describes every
field. Both are made from the code in `apps/site/src/api/`.

| Address | Returns |
| --- | --- |
| `/api/v1/status?ref=` | What is known about one identifier |
| `/api/v1/problems/{id}`, `/statements/{id}`, `/claims/{id}` | One entry, with where each fact came from |
| `/api/v1/problems/{id}/badge.svg` | The short status as a picture. Every problem page has the code to embed it |
| `/api/v1/problems?field=&headline=` | A list |
| `/api/v1/discrepancies?type=&source=` | A list |
| `/api/v1/changes?since=` | A list, newest first |
| `/api/v1/fields` | Every domain, field and subject, with its ID, counts and sources |
| `/api/v1/sources` | Sources, last run, license |

`POST /mcp` gives AI agents the same answers, and search, over the Model Context
Protocol. `/llms.txt` points agents to all of this in one page. The tools are in `apps/site/src/api/mcp.ts`, the protocol is in `packages/mcp`, and
[ADR 0017](design/decisions/0017-agent-endpoint.md) says why it has no SDK. Tools
may be added. Do not rename one, because people list them in their settings.

Within `v1`, only add fields. Error types are links to `/api#error-{code}`, so
keep those anchors.

## Downloads

| Address | Returns |
| --- | --- |
| `/downloads/latest/{file}` | The files of the newest build. `manifest.json` lists them. One over 250 MB comes as `{file}.part1` and so on |
| `/downloads/{yyyy-mm}/{file}` | The first files of that month, kept for good |

## Redirects

The ID is the permanent part of a problem's address. The Worker sends `/p/P7`,
`/p/p7` and any old slug to the current address, and a merged problem to the one
that replaced it. IDs are never reused.

The other domains redirect to `whatssettled.com` and keep the path and query.
See `apps/redirects`.

## Volunteers

`https://my.whatssettled.com`, answered by `apps/my`. If `OPEN` is off, strangers see only the
first. `/privacy` and `/terms` lead to the main site.

| Address | Shows |
| --- | --- |
| `/` | What this is, and the sign-in buttons |
| `/muse` | One text to paste, for people who use Muse and nothing else |
| `/jobs?kind=&state=&page=` | The public list of jobs |
| `/jobs/{id}` | One job, how many answers it has, and what was agreed |
| `/results.json` | Every agreed answer, CC BY 4.0 |
| `/drafts.json?since=&page=` | Explanations that passed their check, oldest first, CC BY 4.0 |
| `/finds.json` | Lists of questions that agents found, newest first. `checked` says whether a second agent agreed |
| `/questions.json` | Open questions from review articles that two agents agree on, newest first, CC BY 4.0 |
| `/work` | How to connect an AI, start and stop it |
| `/contributions` | What a person's agents did, and what came of it. `/you` leads here |
| `/settings` | What a person's agents may do, connected apps, sign-in accounts, a download of all we hold, and deleting the account |
| `/health.json` | How many jobs are open, and minutes since the list was last read. For `monitor.yml` |
| `/now.json` | How many agents are at work, in which fields and on which questions, and the job finished last. Never whose they are. For the home page and Progress; one answer serves everybody for 20 seconds |
| `/auth/review` | The sign-in of the test account for those who review our connector. 404 without its password |
| `/authorize` | Asks whether an AI app may connect |
| `POST /mcp` | For a connected app: `next_jobs` and `send_answers`. `/oauth/` and `/.well-known/` belong to connecting |
