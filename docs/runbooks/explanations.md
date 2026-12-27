# Explanations

Use this when a plain-language text is wrong, when a person has read one, or
when a problem that should have one does not.

`explain.yml` in the data repository writes them every day. It stops by itself
when every chosen problem has a text or the month's $10 is spent. The commands
below run from a checkout of this repository, with the data repository beside
it. Commit what they change in the data repository, then run its deploy.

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
- **"The monthly limit is reached":** it goes on next month. The limit is
  `MONTHLY_CAP_USD` in `packages/explain/src/money.ts`, and the same limit is set
  on the workspace in the Anthropic console. The 100 well-known problems of
  2026-12-24 have $15 of their own, once: `texts` in `ROUNDS_USD`. Those of other fields
  have $23, once, as `field-texts`. When that is spent, the rest get no text, because
  the monthly money does not pay for them. The long list had $200, once, as
  `more-texts`, on the key of its own that `docs/environments.md` describes.

## New problems, every two weeks

The workflow "Explain new problems" in the data repository runs on the 1st and the 15th. It
explains notable new problems and newly settled ones, and then says what the answers are. It
has at most $20 a calendar month, `RECENT_MONTHLY_USD` in `packages/explain/src/money.ts`, from
the $255 that were left on the key of its own. When that is gone, it stops by itself.

- **What counts as notable:** a problem that came in since December 27, 2026 and has a Wikipedia
  article of its own that its source names, or one that a source settled since then. The rule is
  in `packages/explain/src/recent.ts`. Medicine, genes and neuroscience are left out.
- **What comes next:** `pnpm explain plan --recent --data ../whatssettled-data`. Often nothing,
  and then the run costs nothing. One run starts on 75 problems at most.
- **To explain another problem:** add it to `curation/well-known-more.yaml`, and give the round
  `more-texts` money.

## One-line questions

Problems without an explanation get one plain question, which lists and the top
of the page show. The daily run writes them after the explanations, from the same
monthly money. A problem is included as soon as we hold a formal wording or an
English one that we may show, if its field is in `FIELDS` in
`packages/explain/src/questions/select.ts`. That is mathematics only,
without the problems that lists of open questions brought (rule A9). Those of
`qiqcop`, `open-quantum` and `topp` have $12 of their own, once, in `ROUNDS_USD` in
`packages/explain/src/money.ts`. When it is spent, the rest get none. Settled problems that
`NAME_LISTS` in `questions/named.ts` brought have $50, once, as `settled`. We hold only
their names, so the model reads their Wikipedia article. Of the open problems from arXiv,
the 1,500 whose papers are cited most have $42, once, as `arxiv`, and the rest from there
have $37, once, as `arxiv-rest`. They are fixed in `questions/arxiv-papers.json`, and the model reads the abstract too. Until
January 17, 2027 a ceiling (`CEILING` in `money.ts`) holds for all rounds and months
together. The
questions from MathOverflow have $43.50, once, as `mathoverflow`, on a key of their own
(`ANTHROPIC_API_KEY_DAN_ORG`), which stops at $550 for all its rounds and does not count
toward the ceiling. We keep only the title of such a question, so the model reads its
text on MathOverflow, and we never store that. A question
costs about $0.03, so count a field's problems, and have the cost approved,
before you add it.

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
have an answer a program can check. The work has $13.50, once, as `checkable`, on
the key of its own. It runs only when somebody starts the workflow "Good for AI"
in the data repository, so new problems are not sorted by themselves.

- **How many are left, and what it cost:** `pnpm explain checkable plan` and
  `pnpm explain checkable status`, with `--data ../whatssettled-data`.
- **A problem does not belong on the list:** set the `state` of its row in
  `records/computer_checks/all.ndjson` to `withdrawn`. It stays off while its
  statement stays the same.

## Answers to settled questions

An explanation never says how a question came out. For settled problems that have one, a
second text says it, under the status. The first round had $37, as `outcomes`. Since then the
workflow "Explain new problems" writes them, from its $20 a month.

- **How many are left, and what it cost:** `pnpm explain outcomes plan` and
  `pnpm explain outcomes status`, with `--data ../whatssettled-data`. The second also says
  what was given up on and why.
- **An answer is wrong:** `pnpm explain outcomes withdraw P1000 --data
  ../whatssettled-data` takes it off the page for good. Add a row to `corrections`.
- **It disappeared:** a source no longer lists the problem as settled, or its explanation
  was replaced. The next run writes a new one in the second case.

## Published answers to open questions

Most open questions outside mathematics were copied once from a published list. A
trial looks for later papers that answer them. It searches OpenAlex, a model reads the
abstracts, and a second reading has to agree. It has $10, once, as `answers`, on the key
of its own, and runs only when somebody starts the workflow "Look for answers" in the
data repository. Medicine is left out.

No page shows what it finds. `pnpm explain answers report --data ../whatssettled-data`
lists it, with the sentence of each abstract that it rests on.
