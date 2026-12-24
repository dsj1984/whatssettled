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
| `packages/db` | Builds the SQLite file and reads it back | `core` |
| `packages/explain` | Writes the plain-language explanations with a model, checks them, and keeps the spending cap | `core`, `adapter-kit` |
| `apps/site` | Pages, and the Worker for what files cannot do | `core`, `db` at build time only |
| `apps/redirects` | Sends the other domains to the main one | Nothing here |

Ingestion, in `packages/adapter-kit`, `packages/adapters` and
`packages/pipeline`, is being built. It uses `core` and never `db`.

## Boundaries that matter

- **The files are the truth.** SQLite and the site can be deleted and rebuilt.
- **Rows are checked at the edge.** `RecordStore` validates every row it reads or
  writes, so the code behind it can trust what it gets. References between rows
  and words that depend on the field are checked when the database is built.
- **Status is computed in one place.** `deriveStatuses` in `packages/core` turns
  evidence into headlines. Pages and the API show the result and decide nothing.
- **Explanations hold no status.** `packages/explain` never puts it in the text,
  so a new proof cannot make a text false. Its texts are data like any other: the
  site does not know how they were made.
- **Secrets stay out of builds.** See [`environments.md`](environments.md).

## Serving

A request that matches a file is answered by Cloudflare without running any code.
Only the rest reaches the Worker: API paths, short or old problem addresses, and
pages that do not exist.
