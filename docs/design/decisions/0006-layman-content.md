# ADR 0006: Plain-language content pipeline

**Status:** accepted, 2026-12-23. Changed 2026-12-24: the owner had the labels about AI and review removed from the pages. The About page (How it works until 2026-12-26) still says that a model writes these texts, and only "out of date" is shown.

## Context

The plain-language layer is what no other registry has. It is also where we could do most harm, by explaining the wrong statement confidently. The owner cannot review 200 essays.

## Options

1. **Written by hand.** Best quality, never finishes.
2. **Generated and published.** Cheap, and errors carry our name.
3. **Generated, checked by a second model pass against the sources, labeled, and reviewed by a person only where it matters most.**
4. **Quote Wikipedia.** License obligations, and it does not follow the statement we track.

## Decision

Option 3.

- `claude-opus-5-6` through the Batch API writes a structured draft from a fixed source pack. Every sentence that states a fact cites a source in the pack.
- A separate pass, which does not see the draft's reasoning, tries to refute it against the formal statement and the sources.
- Labels are visible: "AI draft, checked against sources", "Reviewed by" with a name, or "Out of date".
- **Status is never written into the prose.** It is rendered from data, so a status change cannot make an explanation false.
- The owner reviews the seed cases (about 10 pages). The rest publish with the AI label.

## Consequences

- About $0.17 per problem and $34 for 200, with a hard monthly cap of $10.
- Text is regenerated only when a statement changes or an error is reported.
- The model needs 30-day data retention at the provider. All inputs are public, so this is acceptable.
