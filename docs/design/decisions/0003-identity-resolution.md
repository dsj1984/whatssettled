# ADR 0003: Identity resolution

**Status:** proposed, 2026-12-23

## Context

The same problem appears under different names, and different problems appear under the same name. "BSD" is at least four statements. A false merge is far worse than a missed one, because it can present an open problem as settled.

The audit measured what works: declaration names match 99.5% of Left to Solve's Formal Conjectures records. They match 2 of 637 theorem names in openai/math.

## Options

1. **Text or embedding similarity with a threshold.** High recall, but it confuses variants, which is the exact error we cannot make.
2. **Identifiers and links only.** Very precise, misses lab claims.
3. **Identifiers and links accept automatically. Everything else only proposes.** Needs a queue.
4. **A language model decides.** Good at comparing statements, but not reproducible and hard to audit.

## Decision

Option 3. Named deterministic rules can accept. Text similarity and model comparison can only create a proposal, and a proposal is published only after a person accepts it. Variants are linked with typed relations and never merged automatically.

The queue is capped. It holds at most 25 items, ranked by reader impact, and the rest stay unlinked and are shown as such.

## Consequences

- False merges should be close to zero, and each one can be traced to a named rule or a person.
- Some claims will not appear on a problem page until reviewed. The page says how many possible matches are waiting.
- The queue is the main recurring manual task, so its size is a tracked metric with a hard cap.
