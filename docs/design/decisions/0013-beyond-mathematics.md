# ADR 0013: One model for every field

**Status:** accepted, 2026-12-23. Extends [ADR 0004](0004-status-model.md)

## Context

The owner wants the site to cover all scientific fields, in phases. Mathematics has lists of open problems and proofs that a computer can check. Most sciences have neither. [OpenFrontiers](https://arxiv.org/pdf/2610.37739) gathered 12,151 open problems from 62 collections, and 93.4% of them are mathematics. What other fields do have is findings, attempts to repeat them, and retractions.

## Options

1. **A separate model per field.** Exact, but every page, API and rule is built again.
2. **One shared scale, such as a confidence score.** Simple to show, and false: a passed proof check and a repeated experiment are different kinds of evidence.
3. **One model with vocabularies per tier.** Same tables and pages. Each tier has its own allowed words, labels and headline rules.

## Decision

Option 3. A page outside mathematics is still a question, such as "Does using willpower make you worse at the next task?". Its statements are findings, and its claims are papers and repeat studies. Allowed words live in `packages/core/src/vocab/<tier>.ts` and are checked in code, so adding a field needs no database migration.

Two dimensions are added after launch. `reproduced` means the same data gave the same result. `retracted` records what a publisher did to a paper. `replicated` keeps its meaning of an independent repeat, which outside mathematics requires new data.

A fifth tier, `security`, was added on 2026-12-24 for cryptography. An attack is a fact and advice by an agency is a rule, and neither is a finding or a proof. The words for repeats and proofs would have misled there.

## Consequences

- Levels are never compared across tiers, and the site publishes no ranking of fields.
- Failed and successful repeats are listed side by side. The site does not count votes or run its own meta-analysis.
- Each tier needs headline rules, a golden test set and one worked page before its first field launches.
- Medicine carries more risk than other fields, so it comes late and has its own rules.
