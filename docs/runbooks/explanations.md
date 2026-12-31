# Explanations

Use this when a plain-language text is wrong, when a person has read one, or
when a problem that should have one does not.

`explain.yml` in the data repository writes them every day. It stops by itself
when every chosen problem has a text or the money of the month is spent. The commands
below run from a checkout of this repository, with the data repository beside
it. Commit what they change in the data repository, then run its deploy.

## Texts by volunteers

Volunteers' agents write most of the missing ones, for free: see
[ADR 0018](../design/decisions/0018-volunteer-accounts.md). The daily workflow adds what
passed, and during the day another one does so when 50 wait
([scheduled jobs](../scheduled-jobs.md)). Both use `pnpm explain volunteers --data ../whatssettled-data`, which prints what it did not
take and why. To publish at once, start "Explain" with `only_volunteers`. Their rows have a `prompt_version` that starts with `volunteers-`. Read a sample
now and then. The commands below work for them too, except `rewrite`, which hands
the question back to volunteers.

New kinds stay off the site until somebody has read a sample of them at
`my.whatssettled.com/drafts.json`. They are in `HELD` in `packages/explain/src/volunteers/held.ts`.
Remove a kind there, and the next daily run adds all of its texts.

## A text is wrong

1. `pnpm explain withdraw P7.en.v1 --data ../whatssettled-data` takes it off the
   page. The problem gets no new text by itself.
2. Add a row to `corrections` that says what was wrong.
3. If the same mistake could happen again, change a prompt or a rule in
   `packages/explain`, with a test for a rule.

## A text is right but reads badly

`pnpm explain rewrite P7.en.v1 --data ../whatssettled-data` asks for a new
version. The old one stays on the page, marked out of date, until the next run
replaces it, or gives up and keeps the old one. Change the prompt first, or the new text may have the same fault.

## A person has read a text

`pnpm explain review P7.en.v1 --by <actor> --data ../whatssettled-data`

The actor must be a person in the `actors` table. The data then
names them, and the page shows nothing about it. A later version starts again as unreviewed.

## A problem has no text

`pnpm explain status` lists what was given up on and why, what is in progress,
and what was spent. `pnpm explain plan` lists what comes next. Neither costs
anything.

- **Given up on:** the third draft failed too. It is tried again when the
  statement or a prompt changes. If the draft lacked facts, add reading to
  `curation/references.yaml`. `pnpm explain pack P7` shows what the model gets.
  Long articles are cut. A link to a section, such as `…/wiki/Law#History`, gives the
  opening and that section.
- **Not in the plan:** it has no formal statement, or it is past the limit
  `MAX_EXPLAINED` in `packages/explain/src/select.ts`. Featured problems come
  first, then those in `curation/well-known.yaml`, in that order. Outside mathematics,
  only those in `curation/well-known-fields.yaml` get one, each with what to read,
  and those in the long list `curation/well-known-more.yaml`.
- **From the science lists of Left to Solve:** the daily run only finishes those it has
  started. Start the workflow "Explain" with `posed` set to how many to begin, or to their ids
  with commas between. `pnpm explain plan --posed 20` shows which. Those texts also hold the
  exact question in our own words, because the list's wording may not be copied.
- **On the list `curation/best-questions.yaml`:** started in the same way, with the input `best`.
  Where the list says `exact`, the text also states the full question: from the code of a formal
  statement, the article about a theorem, or the question on MathOverflow, which is read once
  and never stored.
- **"Spending limit reached":** the rest waits, and the owner is asked. The limits, and the
  sums that some groups of problems had once, are in [Scheduled jobs](../scheduled-jobs.md).
  Outside mathematics, and on the long list, the monthly money pays only for new versions of
  texts that exist.

## New problems, every week

The workflow "Explain new problems" in the data repository runs every Monday. It explains
notable new problems and newly settled ones, and then says what the answers are, for at most
$20 a week.

- **What counts as notable:** a problem that came in since December 27, 2026 and has a Wikipedia
  article of its own that its source names, or one that a source settled since then. The rule is
  in `packages/explain/src/recent.ts`. Medicine, genes and neuroscience are left out.
- **What comes next:** `pnpm explain plan --recent --data ../whatssettled-data`. Often nothing,
  and then the run costs nothing.
- **To explain another problem:** add it to `curation/well-known-more.yaml`, raise its number in
  `MAX_BY_GROUP`, and give the round `held-back` money.

## One-line questions

Problems without an explanation get one plain question, which lists and the top
of the page show. The daily run writes them after the explanations, from the same
monthly money. A problem is included as soon as we hold a formal wording or an
English one that we may show, if its field is in `FIELDS` in
`packages/explain/src/questions/select.ts`. That is mathematics only,
without the problems that lists of open questions brought (rule A9). Some lists had money of
their own, once: see [Scheduled jobs](../scheduled-jobs.md#sums-approved-once). For settled
problems that `NAME_LISTS` in `questions/named.ts` brought, we hold only the name, so the model
reads their Wikipedia article. Those from arXiv are fixed in `questions/arxiv-papers.json`, and
the model reads the abstract too. Of a question from MathOverflow we keep only the title, so
the model reads its text there, and we never store that. The same goes for the science lists of
Left to Solve, where `LEFT_OUT` in `questions/posed.ts` keeps out health, genes and the brain. A question costs about $0.03, so count
a field's problems, and have the cost approved, before you add it.

- **A question is wrong:** `pnpm explain questions withdraw P1000 --data
  ../whatssettled-data` takes it off the site for good.
- **It is right but reads badly:** `pnpm explain questions rewrite P1000 --data
  ../whatssettled-data` asks for a new one in the next run.
- **A prompt has changed:** `pnpm explain questions recheck --data
  ../whatssettled-data` puts the questions of older prompts through the new check
  in the next run. One that fails is taken off the site and written again.
- **A problem has none:** `pnpm explain questions status` says what was given up
  on and why. `pnpm explain questions plan` counts what is still to be written.
- **Another model or prompt:** start the Explain workflow with `trial_writers`
  set, for example to `opus:low,haiku:medium`. It writes questions for the same
  sample with each model, publishes nothing, and reports quality and cost.

## Problems a computer could settle

The list "Good for AI" takes in open problems of mathematics that a model found to
have an answer a program can check. Its money was approved once, as `checkable`. It runs only when somebody starts the workflow "Good for AI"
in the data repository, so new problems are not sorted by themselves.

- **How many are left, and what it cost:** `pnpm explain checkable plan` and
  `pnpm explain checkable status`, with `--data ../whatssettled-data`.
- **A problem does not belong on the list:** set the `state` of its row in
  `records/computer_checks/all.ndjson` to `withdrawn`. It stays off while its
  statement stays the same.

## Answers to settled questions

An explanation never says how a question came out. For settled problems that have one, a
second text says it, under the status. The workflow "Explain new problems" writes them, from its
$20 a week.

- **How many are left, and what it cost:** `pnpm explain outcomes plan` and
  `pnpm explain outcomes status`, with `--data ../whatssettled-data`. The second also says
  what was given up on and why.
- **An answer is wrong:** `pnpm explain outcomes withdraw P1000 --data
  ../whatssettled-data` takes it off the page for good. Add a row to `corrections`.
- **It disappeared:** a source no longer lists the problem as settled, or its explanation
  was replaced. The next run writes a new one in the second case.

## Sentences for the parts of a problem

A problem from Formal Conjectures can have many parts, and their names come from code, such as
"Not is MCycle 101". Where no explanation describes a part, one sentence of its own takes the
place of that name. The money was approved once, as `parts`. It runs only when somebody starts
the workflow "Name the parts" in the data repository.

- **How many are left, and what it cost:** `pnpm explain parts plan` and
  `pnpm explain parts status`, with `--data ../whatssettled-data`.
- **A sentence is wrong:** `pnpm explain parts withdraw S1000 --data ../whatssettled-data`
  takes it off the page for good, and the name from code comes back.
- **The statement changed:** the sentence goes out of date, and the next run writes a new one.

## Full statements for older explanations

Explanations from before December 28, 2026 leave out the full statement with its mathematics.
Where the page has it nowhere else, `pnpm explain exact` writes that one field and adds it to
the explanation. The version stays the same, because an answer belongs to one version. The
money comes from the sum `full-details`. It runs only when somebody starts the workflow "Add
exact statements" in the data repository.

- **How many are left, and what it cost:** `pnpm explain exact plan` and
  `pnpm explain exact status`, with `--data ../whatssettled-data`.
- **A statement is wrong:** have the whole text written again with `pnpm explain rewrite`.

## Published answers to open questions

Most open questions outside mathematics were copied once from a published list. A
trial looks for later papers that answer them. It searches OpenAlex, a model reads the
abstracts, and a second reading has to agree. Its money was approved once, as `answers`. It runs only when somebody starts the workflow "Look for answers" in the
data repository. Medicine is left out.

No page shows what it finds. `pnpm explain answers report --data ../whatssettled-data`
lists it, with the sentence of each abstract that it rests on.
