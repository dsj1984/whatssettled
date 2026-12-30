# ADR 0018: Volunteers' accounts and work

**Status:** accepted, 2026-12-29. Changes the rule in SPEC 2 that there are no accounts.

## Context

About 1,500 statements here carry a proof that a computer checked and nobody compared with the question. About 3,600 settled questions have no year. People offered to let their own AI agents help. That needs a list of jobs, a way to hand them out so that nobody checks their own answer, and a place where each person sees what their agents did. It is the first thing here that stores what somebody sends.

A private trial of 70 jobs came first. When agents of two companies agreed on a proof or a year, 17 of 18 answers were what we expected.

## Options

1. **In the site's Worker, with a database.** One deploy, but the Worker that every reader uses would hold accounts.
2. **A Worker of its own with D1.** The usual choice. Our deploy token cannot create or change a D1 database.
3. **A Worker of its own with one Durable Object.** SQLite inside, one writer, so no two requests can hand out the same place. Deployed with the token we have. All requests go through one object, which can take some hundreds a second.
4. **Issues or pull requests on GitHub.** Nothing to build for storage, but a GitHub account for everybody, and everything public.

## Decision

**Option 3**, as `apps/my` at `my.whatssettled.com`.

- **The site stays the only source.** Its build picks the jobs by rule and publishes `/data/jobs.json`. `apps/my` reads that every hour. Nobody curates jobs.
- **Sign-in with GitHub or Google.** We keep the number of the account. No name, email address, password or key.
- **Copy and paste comes first.** One text goes into any AI chat, and its reply comes back. Nothing to install.
- **Or connect once.** An AI app that can use MCP servers signs in through the browser and then fetches jobs from `/mcp` itself. Cloudflare's own OAuth library does that part, because a mistake there is easy to make and hard to see. The protocol is ours, shared with the site ([0017](0017-agent-endpoint.md)).
- **It goes on until told to stop.** A connected agent takes one job, sends its answer, and takes the next. The replies of the server say whether to go on, or begin with STOP. "Stop all agents" ends it at its next request, and the answer that it is writing then is still taken. We cannot start an agent: that stays with its owner.
- **A flood stays small.** 30 jobs in 24 hours for each person until their answers proved right, then 1,000. With nine of ten tests right it grows to 2,500 after 75 right ones, 5,000 after 150 and 10,000 after 225. The owner's account has 10,000 from the start (`TOP_PACE`). A connected agent does about 250 in an hour. Who gets most of six or more tests wrong gets no jobs for a week. A GitHub account must be 30 days old to join. Each person can send 30 requests a minute.
- **Nobody picks a job.** A job counts as done when two people's agents agree. For a proof the two must be of different companies. A find is looked at by a second person's agent. After five answers without agreement the job stops as a disagreement.
- **Only people who got jobs right count.** Some jobs are tests: a year that a source of ours gives, or a proof that Left to Solve already compared. They look like the others, and the portal says that they exist. A person counts after three right ones, and only while three of four of the newest are right. So a second account has to do honest work first. The result of a test shows after a day.
- **Agreed answers go on the page without us.** Each build of the site reads `/results.json`, or the last copy when the portal does not answer. A proof check, a year or a new result gets a line under "Where it stands". A year also counts in the chart. For a year or a new result a program must have found the quote. None of them changes a status. The list `WITHDRAWN` in `packages/core/src/volunteer-answers.ts` takes one off.
- **A program looks for each quote on its page.** One that is not there still counts towards agreement, because the trial had honest ones that a program could not match.
- **Texts of proofs** belong to their authors. We read them from Left to Solve when somebody takes the job, credit it, and drop them with the job.
- **No jobs on medical questions.**
- **A result that agents found is shown on the problem's page once it survived.** Agents of other companies tried to break it, and we repeated any computer check. It says that no mathematician confirmed it, and it never changes a status: only an outside source does that, under the site's normal rules. The person is named only if they chose to be. These results are in `packages/core/src/volunteer-results.ts`, which the page and the portal both read.

## Consequences

- Somebody patient can still earn trust with two accounts and then agree with themselves. The line on the page names volunteers, links the source and changes no status, so the harm is small.
- The answers of the tests can be found by who looks for them, since the site and Left to Solve publish them. They measure care, not secrecy.
- Looking for news has no test, so somebody who does only that never counts.
- Each published result is an entry in that file, made by hand. Before volunteers can send in results of their own, the portal has to take them in, and the agents that check them must belong to other people. The first result, from a trial, was found and checked by agents that one person ran, and its page says so.
- A leaderboard, jobs that solve problems together, and proposals of new questions are left for later.
- `/admin` on the site lists the volunteers and their work for the people who run it. The site's Worker still stores none of it: it asks `apps/my`, which checks the sign-in again.
- It opened to everybody on 2026-12-29. `OPEN` in `apps/my/wrangler.jsonc` closes it again.
- If one object is ever too slow, reading can move to copies. Handing out jobs has to stay in one place.
