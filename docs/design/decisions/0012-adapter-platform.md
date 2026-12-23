# ADR 0012: Adapter platform

**Status:** accepted, 2026-12-23

## Context

The owner wants sources read automatically, and expects many more of them, across all sciences. Six hand-built importers would work for mathematics. Fifty would become the owner's second job, because sites change their formats without notice.

## Options

| | Separate script per source | Adapter kit with manifests | Hosted integration service | A model reads every page |
| --- | --- | --- | --- | --- |
| Effort for source number 20 | 2 | 5 | 3 | 5 |
| Correct status every time | 4 | 5 | 4 | 1 |
| Notices upstream changes | 1 | 5 | 3 | 2 |
| Running cost | 5 | 5 | 1 | 2 |
| **Total** | **12** | **20** | **11** | **10** |

Scores run from 1 to 5 and are judgments.

## Decision

One adapter kit. Each source is a manifest plus two pure functions, `parse` and `emit`. The kit supplies fetching, limits, snapshots, guards, tests and change detection. A new adapter runs in shadow, publishing nothing, until it passes fixed promotion rules and a person approves it.

Models help in two places only: drafting a new adapter, and drafting a repair when a source changes. Both arrive as pull requests with test results. A model never decides a status during a run.

## Consequences

- About two more sessions before launch, which later sources repay.
- A source that forbids automated access gets no adapter, even if its data is valuable.
- Reading prose pages stays the last resort, because it breaks most often and its output cannot raise a claim above level 1.
