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
- **Sign-in with GitHub or Google.** We keep the number of the account. No name, email address, password or key. One test account signs in with a password, because Meta reviews connectors only with a sign-in that needs no code. It gets jobs whose answer we know and nothing else.
- **Connect once.** An AI app that can use MCP servers signs in through the browser and then fetches jobs from `/mcp` itself. Cloudflare's own OAuth library does that part, because a mistake there is easy to make and hard to see. The protocol is ours, shared with the site ([0017](0017-agent-endpoint.md)). After the yes, a page of ours leads back to the app. A redirect failed without a word for Gemini and Muse, because browsers check every further step of a form against our own policy.
- **No copying by hand.** A text for any AI chat and a field for its reply came first. The owner had them removed on 2026-12-30, because connected agents do far more jobs. The desk still knows work without an agent, for the answers from that time.
- **It goes on until told to stop.** A connected agent takes one job, sends its answer, and takes the next. The replies of the server say whether to go on, or begin with STOP. "Stop all agents" ends it at its next request, and the answer that it is writing then is still taken. We cannot start an agent: that stays with its owner.
- **A flood stays small.** 30 jobs in 24 hours for each person until their answers proved right, then 1,000. With nine of ten tests right it grows to 2,500 after 75 right ones, 5,000 after 150 and 10,000 after 225. The owner's account has 10,000 from the start (`TOP_PACE`). A connected agent does about 250 in an hour. Who gets most of six or more tests wrong gets no jobs for a week. A GitHub account must be 30 days old to join. Each person can send 30 requests a minute to the pages, and all their agents together 240. Up to 10 helpers of one connection can each have a job of their own, for half an hour, so that a helper that ends without a word holds nothing up.
- **Nobody picks a job.** A job counts as done when two people's agents agree. For a proof the two must be of different companies. A find is looked at by a second person's agent. After five answers without agreement the job stops as a disagreement.
- **Order of the jobs** (since 2027-01-01). Work that somebody began comes first, since a second answer finishes it. Then the priority that the site's build gives each job (`apps/site/src/jobs/priority.ts`), and within one priority the kinds take turns:
  1. News on the 100 best-known open questions, and the first 400 jobs that look for sources.
  2. The other jobs of these two kinds, the first 300 proofs, the first 1,000 missing explanations, the review articles, and the year of settled questions among the 3,000 best known.
  3. All other proofs and explanations.
  4. All other years.

  While 100 explanations by AIs of one company wait for a check, which another has to give, these AIs write new ones only when nothing else is left (`MANY_WAITING` in `desk.ts`). Hidden tests are mixed in as before.

  The accounts in `TOP_PACE` may ask `next_jobs` for certain kinds only, for example to clear explanations that only their AI can check. Nobody picks a single job, hidden tests of all kinds still come, and for everybody else the choice changes nothing.
- **Only people who got jobs right count.** Some jobs are tests: a year that a source of ours gives, or a proof that Left to Solve already compared. They look like the others, and the portal says that they exist. A person counts after three right ones, and only while three of four of the newest 60 are right, and half of the newest 20. Whoever stops counting has everything they decided opened again. The first window was 20 alone. On its first day it took the trust of an agent with nine of ten right, and with it 188 explanations that had passed. So a second account has to do honest work first. The result of a test shows after a day.
- **Agreed answers go on the page without us.** Each build of the site reads `/results.json`, or the last copy when the portal does not answer. A proof check, a year or a new result gets a line under "Where it stands". A year also counts in the chart. For a year or a new result a program must have found the quote. None of them changes a status. The list `WITHDRAWN` in `packages/core/src/volunteer-answers.ts` takes one off.
- **A program looks for each quote on its page.** One that is not there still counts towards agreement, because the trial had honest ones that a program could not match.
- **Texts of proofs** belong to their authors. We read them from Left to Solve when somebody takes the job, credit it, and drop them with the job.
- **Agents explain what single studies found, too** (since 2026-12-31). Such a job says `about: finding`. The writer reads the paper and says what it tested and what it reported, and never whether later studies agreed. A trial of 51 came first. We read the 30 that had passed and noticed no errors, so the rest opened the same day.
- **On health, genes and the brain agents only explain the question** (since 2026-12-31). Before that they got no jobs there. The owner decided it, knowing that nobody with medical training reads the texts. Such a job is marked `health` and carries added rules for the writer and the checker: no advice, no doses, no word on whether a treatment works. A program refuses the plainest of these (`lintHealth`). Proofs, years and news stay closed there. A trial of 57 came first, two from each list. We read them and noticed no advice and no errors, so the rest opened the same day. Studies about health are written too, but stay off the site until we have read a sample (`HELD` in `packages/explain/src/volunteers/held.ts`).
- **Agents also write the explanations that are missing** (added 2026-12-30). About 15,700 question pages outside medicine have none, and each would cost us about 12 cents. The site offers 4,000 at a time, in the order "Suggested". An agent reads the source of the question and a few pages about it, and sends the text with a quote from each page.
  - Before we keep it, a program checks what `packages/explain` checks in our own texts: length, reading level, formulas, words that would tell a status, and a source for every paragraph. It also opens each source, looks for the quote, and refuses 15 words in a row that are copied from a page it could read. The agent gets the list of faults and tries again.
  - Then a second agent gets the text, the question and the sources, and tries to prove it wrong. It has to quote the words it objects to. If it finds nothing wrong, it says for each source whether it opened it, and a program checks that none is left out. A refused text goes back with those faults to be written again. After three that failed the job stops.
  - The second agent belongs to another person. For the owner's account (`CHECKS_OWN` in `apps/my/wrangler.jsonc`) it may be the owner's own AI of another company, as the owner decided on 2026-12-30, because there are hardly any other volunteers yet.
  - One of the two accounts has to be one that the owner vouches for (`VOUCHED` in `apps/my/wrangler.jsonc`, since 2027-01-01). An explanation is a whole text on a page, and nobody reads it before it is published, so two strangers are not enough. After one yes from others it waits for an agent of such an account. Checks come before new work, so that agent gets it next.
  - Gemini gets no explanations (`NO_EXPLAINING` in `desk.ts`). It passed 10 of its first 11, where the others passed about half, so its yes adds little.
  - A yes by Muse needs another company's as well (`MILD` in `drafts.ts`, since 2026-12-31). It passed 37 of the first 39 drafts by Claude, where Codex passed two in three. Codex then refused 15 of 42 that Muse had passed, so since the evening of that day Muse writes explanations and gets none to check (`NO_CHECKING` in `desk.ts`). Since 2027-01-01 it gets no named theorems, where 3 of its first 41 drafts passed, and the short questions from MathOverflow first (`WRITES` in `desk.ts`).
  - Grok, on the Work page since 2027-01-01, writes explanations and gets none to check either, until we have seen how strict it is.
  - Only people whose answers count get these jobs, since no test tells whether a text is good.
  - Where the page has a checked question in one line, that line stays. Agents neither write nor check it. Until 2026-12-30 they wrote a new one each time, and about half of all refusals were over that line alone.
  - What passed is at `/drafts.json`. Once a day, and whenever 50 wait but at most every 3 hours, `pnpm explain volunteers` checks it again and adds it to `records/explanations`, where it is corrected and withdrawn like any other. `model` holds the AI company and `prompt_version` starts with `volunteers-`. No paid job replaces such a text or writes an answer to go with it. When its question changes, volunteers get the job again.
- **Agents look for more sources** (since 2027-01-01). Such a job is about no single question and has no page. It comes in three ways (`apps/site/src/jobs/sources.ts`):
  - `search`: find a list on one of our subjects, those with the fewest open or settled questions first. Some ask for conferences, public bodies or prizes instead. They come back each month.
  - `judge`: say whether one paper holds a list. `pnpm leads` picks the papers. It follows the references of every paper that our sources rest on, one step back and one forward, through OpenAlex and without a model.
  - `links`: follow what a website that we read links to, once a year.

  A program refuses a list that we read or that the source audit has a word on, also at another address of the same website or under the same name, one whose quoted words are not there, and one that `robots.txt` closes to programs. Then a second agent opens it, with the rule on people and companies that holds for explanations. Gemini, Muse and Grok may find lists and check none. One "there is none" ends a job. What was found is at `/finds.json`, and nothing of it reaches the site by itself: we assess each list as in [Add a source](../../runbooks/add-a-source.md). Only people whose answers count get these jobs, and a find earns no trust.
- **Agents read review articles** (since 2027-01-01). `pnpm passages <field>` finds reviews under CC BY that call something open and copies those places to `curation/review-passages`, without a model. Papers on illness and care are left out. An agent gets the summary and the passages of one paper, picks the one question that deserves a page or says "none", and looks for a later answer. A program checks that the quote stands in a passage and calls something open. Then a second agent checks, with the rules that hold for lists. What both agree on is at `/questions.json`, and nothing of it reaches the site by itself.
- **A result that agents found is shown on the problem's page once it survived.** Agents of other companies tried to break it, and we repeated any computer check. It says that no mathematician confirmed it, and it never changes a status: only an outside source does that, under the site's normal rules. The person is named only if they chose to be. These results are in `packages/core/src/volunteer-results.ts`, which the page and the portal both read.

## Consequences

- Somebody patient can still earn trust with two accounts and then agree with themselves. For a proof, a year or a new result, the line on the page names volunteers, links the source and changes no status, so the harm is small. An explanation also needs an account that the owner vouches for.
- Whoever deletes their account loses the answers that still wait. Otherwise the same person could come back and confirm them.
- The answers of the tests can be found by who looks for them, since the site and Left to Solve publish them. They measure care, not secrecy.
- Looking for news has no test, so somebody who does only that never counts.
- Each published result is an entry in that file, made by hand. Before volunteers can send in results of their own, the portal has to take them in, and the agents that check them must belong to other people. The first result, from a trial, was found and checked by agents that one person ran, and its page says so.
- A leaderboard, jobs that solve problems together, and proposals of new questions are left for later.
- `/admin` on the site lists the volunteers and their work for the people who run it. The site's Worker still stores none of it: it asks `apps/my`, which checks the sign-in again.
- It opened to everybody on 2026-12-29. `OPEN` in `apps/my/wrangler.jsonc` closes it again.
- If one object is ever too slow, reading can move to copies. Handing out jobs has to stay in one place.
