# New papers and posts

Use this when a paper on a problem page is wrong, when one is missing, or when
the search or the reader stopped.

Every run of the pipeline goes through what arXiv announced since the last one,
and through the new posts of nine websites. How they are matched and read is in
[SPEC 4.12](../design/SPEC.md#412-finding-new-results). None of this needs a
person. The commands run from a checkout of this repository, with the data
repository beside it.

## A paper does not belong on the page

1. Take its line out of `records/paper_problems/` in the data repository. It does
   not come back unless the authors change the title, the abstract or the comments.
2. If the same mistake could happen again, fix it where it was made, with a test:
   the matcher in `packages/pipeline/src/discover/match.ts`, or the prompts in
   `packages/pipeline/prompts/`.

Do not change the data while a run is in progress.

## A paper is missing

- **It names the problem in words we do not know.** Add the name to
  `curation/matches.yaml`, as in [Matches](matches.md). From then on new papers are found by it. To find older
  ones too, set the day in `cursors` of `state/discover.json` back.
- **It describes the problem and names nothing.** The search cannot see it. It
  arrives when a source that we read records it.
- **It is a name match that was not read yet.** The newest papers are read first,
  up to the monthly limit.

- **It is a manuscript of OpenAI.** Those come from the source `openai-math`. If the page
  says "we have not read it yet" for more than a day or two, look for the paper in `leads`
  of `state/discover.json`. If it is not there, the reader could not tell what it says.
  Then join the claim by hand, as in [Matches](matches.md#attach-a-claim-to-a-problem).

## The alert names `arxiv`

arXiv did not answer, or its format changed. The next run goes on from the last
day that was read, so nothing is lost. If the format changed, repair
`packages/pipeline/src/discover/oai.ts` and refresh its fixture.

## The alert names a website

Its feed or sitemap could not be read four times in a row. If the address moved,
change it in `packages/pipeline/src/discover/websites.ts`. If the website is gone or
its terms no longer allow this, take its entry out. What it told us before stays.

To have a post read again, take its address out of `visited` in `state/discover.json`.

## The alert names `paper-reader`

The model could not be reached, or turned the requests down. Look at the message:
the usual causes are an expired key and the limit of the workspace in the
Anthropic console. Papers wait in `state/discover.json` until it works again, and
those that give an Erdős number are listed meanwhile as not read yet.

"Spending limit reached" in the log is not a fault. The owner is asked whether to raise it,
and otherwise reading goes on next month. See [Scheduled jobs](../scheduled-jobs.md).

## Add a website

Read its terms and its `robots.txt` first. Both have to allow programs. Then add an
entry to `packages/pipeline/src/discover/websites.ts` with its RSS feed, or with its
sitemap if that gives dates, and a line to the table in
[the source audit](../design/data-source-audit.md#websites-of-ai-labs-and-mathematicians).

## Search another feed

A feed is any source that lists what is new. Another OAI-PMH server, or another
subject on arXiv, needs one more manifest beside `arxiv.ts` and one more entry in
`FEEDS`. Another format needs a reader like `oai.ts`. If the field has no Erdős
numbers and few famous names, think first about what in a paper would tell which
problem it is about.
