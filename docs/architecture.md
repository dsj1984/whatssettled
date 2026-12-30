# Architecture

This document owns how the system is structured: its parts, how data moves
between them, and where the boundaries are. The stack inventory is in
[`tech-stack.md`](tech-stack.md) and the reasons are in
[`decisions.md`](decisions.md). Parts that are designed but not built yet are
described in [SPEC section 4](design/SPEC.md#4-architecture).

## Overview

A scheduled job reads public sources and writes what it finds, as text files, to
a public data repository. Each change there, and each merge here, rebuilds the
whole site from those files. Readers get plain files from Cloudflare. There is
no database server and nothing to log in to.

```mermaid
flowchart LR
  S[Public sources] -->|ingestion| R[(whatssettled-data, NDJSON)]
  R -->|build:db| D[(SQLite file)]
  D -->|Astro| P[HTML pages]
  P --> C[Cloudflare]
  W[Worker: redirects, API] --> C
```

## Module map

| Folder | Responsibility | May import |
| --- | --- | --- |
| `packages/core` | Row types, status words, IDs, headline rules, reading and writing the record | Nothing here |
| `packages/adapter-kit` | What every source adapter is built from: fetching, manifests, facts, guards | `core` |
| `packages/adapters` | One folder for each source | `adapter-kit`, `core` |
| `packages/pipeline` | The steps of a run: read the sources, match, find new papers, derive | `core`, `adapter-kit`, `adapters`, and `explain` for its model client and spending books |
| `packages/mcp` | The Model Context Protocol for AI agents, without any tools of its own | Nothing here |
| `packages/db` | Builds the SQLite file and reads it back | `core` |
| `packages/explain` | Writes the plain-language explanations and one-line questions with a model, checks them, and keeps the spending cap | `core`, `adapter-kit` |
| `apps/site` | Pages, and the Worker for the API, downloads and redirects | `core`, `db`, `adapter-kit`, `pipeline` and `explain`. In the Worker, only `core/hash`, `core/text` and `adapter-kit/refs` |
| `apps/my` | Volunteers' sign-in, jobs, dashboard and history, at `my.whatssettled.com` ([ADR 0018](design/decisions/0018-volunteer-accounts.md)) | `core`, `mcp`, and `explain` for the rules that every explanation keeps |
| `apps/redirects` | Sends the other domains to the main one | Nothing here |

## A run

Each step is a command that reads and writes the data repository, so any of them
can be repeated alone. A repeat with nothing new changes no file.

1. `pnpm ingest` fetches the sources and saves entries that changed.
2. `pnpm resolve` decides which entries are about the same statement, gives out
   IDs and writes down what each source says. It works from saved entries and
   fetches nothing. The rules are in [SPEC 3.6](design/SPEC.md#36-identity-resolution).
3. `pnpm claims` attaches each claim, and the checks of it, to the statements it is
   about. It changes nothing that `resolve` wrote.
4. `pnpm discover` looks through new arXiv papers and the posts of AI labs and mathematicians for those that name a listed problem,
   and takes in what a model read in the earlier ones ([SPEC 4.12](design/SPEC.md#412-finding-new-results)).
5. `pnpm derive` computes the disagreements, then the headlines, then what
   changed since the last run ([SPEC 3.7](design/SPEC.md#37-discrepancies)).

6. `pnpm discover --send` hands new finds to the model. It comes last, so that a run
   that fails before has spent nothing.
7. `pnpm scout` looks once a month for repositories that could become a source, and
   proposes them in an issue ([SPEC 4.2](design/SPEC.md#42-ingestion-the-adapter-platform)).

## Boundaries that matter

- **The files are the truth.** SQLite and the site can be deleted and rebuilt.
- **Rows are checked at the edge.** `RecordStore` validates every row it reads or
  writes, so the code behind it can trust what it gets. References between rows
  and words that depend on the field are checked when the database is built.
- **Matching never guesses.** Only an identifier joins two entries. A similar title
  is a question for a person, in a queue of at most 25 that may stay unanswered.
- **Status is computed in one place.** `deriveStatuses` in `packages/core` turns
  evidence into headlines, and `deriveDiscrepancies` finds the disagreements. Pages and the API show the result and decide nothing.
- **A paper or post is a lead.** What `discover` finds is shown apart from the evidence and never
  moves a statement out of "open".
- **Explanations hold no status.** `packages/explain` never puts it in the text,
  so a new proof cannot make a text false. Its texts are data like any other: the
  site does not know how they were made.
- **Secrets stay out of builds.** See [`environments.md`](environments.md).

## Serving

A request that matches a file is answered by Cloudflare without running any code.
Only the rest reaches the Worker: API paths, downloads, problem pages that are not
files, short or old problem addresses, and pages that do not exist.

The API computes nothing about status. `scripts/build-api.ts` writes every answer
to small files beside the pages, and checks each against the published schema. The
Worker finds the file that an identifier belongs to and returns part of it. Code
and data are deployed as one version, so they always fit together. Handlers use
the `Repository` interface, so a database can replace the files later.

The first 1,000 problems have a page as a file. The Worker renders the others from
`ProblemView.astro`, the component that makes the files too. `scripts/build-pages.ts`
writes what it needs into packs ([ADR 0015](design/decisions/0015-pages-on-demand.md)).
Code under `ProblemView.astro` must not import what reads the database.

Search and filters run in the reader's browser. `scripts/build-catalog.ts` writes the
index files they read ([ADR 0014](design/decisions/0014-catalog-files.md)).

The bulk files are made in the same build. The deploy job puts them in an R2
bucket of their own just before it publishes the site.
