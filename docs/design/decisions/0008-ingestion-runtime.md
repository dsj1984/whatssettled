# ADR 0008: Ingestion runtime

**Status:** proposed, 2026-12-23

## Context

A run clones git repositories, walks a paged API politely for 16 minutes, parses Lean and YAML, and builds a site.

## Options

| | GitHub Actions | Workers cron | Cloudflare Workflows or containers | Owner's machine |
| --- | --- | --- | --- | --- |
| Git clones and long runs | 5 | 1 | 4 | 5 |
| Cost for a public repository | 5 | 5 | 3 | 5 |
| Public logs | 5 | 2 | 2 | 1 |
| Schedule reliability | 3 | 5 | 5 | 1 |
| **Total** | **18** | **13** | **14** | **12** |

Free Workers cron gives 10 ms of CPU per run, which rules it out. GitHub [warns](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) that schedules can be delayed or dropped, and disables them in public repositories after 60 days without activity.

## Decision

TypeScript scripts in the code repository, run by a scheduled workflow in the **data repository** at 05:17 and 17:17 UTC. Each run commits there, which counts as activity. The workflow can also be started by hand.

## Consequences

- Free, public and reproducible on a laptop with one command.
- A dropped run means data is 12 hours older. An alert fires after 36 hours without a successful run.
- Connectors are plain functions, so another runner can host them later.
