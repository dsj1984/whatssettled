# ADR 0011: Source lineage

**Status:** proposed, 2026-12-23

## Context

Left to Solve imports Formal Conjectures at a pinned commit. When the import is a month old, two sites say "open" and it looks like agreement. In fact it is one opinion and an old copy of it. The audit found 165 such cases and none in the other direction.

## Options

1. Treat all sources as independent. Simple and misleading.
2. Weight sources by trust. A judgment we would have to defend for ever.
3. Record copying as a fact, and evaluate copies against what they copied.

## Decision

Option 3. A position can name the upstream record and version it was derived from. A derived position never adds to an agreement count. When it differs from the upstream's current value and equals the pinned value, the disagreement is classed as a **stale copy** automatically.

If the copying site has its own override for that problem, the position counts as independent.

## Consequences

- The largest class of disagreement needs no human judgment.
- We can send a source a precise list: "these 165 changed upstream since your pin". That makes us useful to the registries we depend on.
- Each connector must declare what it copies.
