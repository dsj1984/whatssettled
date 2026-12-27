# Matches, titles and the review queue

Use this when two entries were matched wrongly or not at all, when a problem needs
a better title, or when you want to answer the review queue. None of it is needed
for the site to keep running.

All commands take the data repository with `--data <folder>`.

## Answer the queue

The queue holds at most 25 entries that may be about a problem we have. Most
important first.

1. `pnpm queue --data ../whatssettled-data` lists them, each beside the statement.
2. `pnpm queue <id> same --data ../whatssettled-data`, or `variant` or `different`.
   Say `same` only if both ask exactly the same question.
3. Commit the change to `curation/matches.yaml` and open a pull request. The next
   run uses it and does not ask again.

An item that nobody answers for 60 days is dropped.

## Join two entries by hand

Add an answer to `curation/matches.yaml` in the form shown at its top. It works for
any entry that no rule attaches.

## Join two pages that lists brought

Pages of different sources with the same title join by themselves on every run, before
anything is published, and the newer address leads to the older page. Case, punctuation,
articles and plurals do not matter. `pnpm resolve` prints what it joined, and which new
pages it kept back because they rest on a paper that another page rests on. Nobody has to
look at that list. The rules are in `packages/pipeline/src/resolve/duplicates.ts`.

The rest of this section is for two pages that ask the same in other words.

A page of `solved-physics`, `nobel-physics` or another list has a key, such as
`nobel-physics:2017-941`. To join a second list's page to it, make that key the
`page` of the second record in its adapter, as `PRIZED` in
`packages/adapters/solved-physics/index.ts` does. The old address then leads to the
page they share.

When two sources copied the same review, keep it in one of them. Delete its file in the
other, and name the key of the lost page under `replaces` in the result that stays, as
`packages/adapters/engineering-reviews/results/ma-2025.json` does. Raise the
`parserVersion` of both sources, or the next run may not read them.

## Attach a claim to a problem

A claim is joined by itself when Formal Conjectures links to its proof, or when the claim's
own Lean theorem has the name and the wording of the statement. To join
another, add it to `curation/claims.yaml` with the Lean name of the statement and
what the claim does to it. Read both wordings first. To add a check that was
published only as a web page, follow `curation/evidence/README.md`.

`pnpm claims` lists links that point at nothing, and proof links that fit more than
one claim.

## Undo a wrong match

- **An answer from the queue was wrong.** Change it to `different` in
  `curation/matches.yaml`.
- **A rule was wrong.** The source's own identifier points to the wrong problem.
  Report it to the source. If it can not wait, change what the source's adapter
  reads. Then add the pair to `matches.golden.yaml` as `different`, so that it can
  not come back.

The next run removes what the entry was recorded as saying, and any disagreement
that rested on it. The data repository's history still has both.

## Give a problem a title or a place on the front page

Edit `curation/featured.yaml`. The order there is the order on the site. `title`
replaces the title from the source, `aliases` adds names people search for, and
`statements` names the parts. Old names keep working in search.
