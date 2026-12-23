# ADR 0004: Status model

**Status:** proposed, 2026-12-23

## Context

The brief rules out a single "solved" flag. Readers still need an answer in ten seconds. Sources also use one word for different things: Formal Conjectures' "solved" covers both proved and disproved.

## Options

1. **One status per problem, with notes.** Simple, and hides everything that matters.
2. **An ordered ladder**, as Crescent uses. Clear, but evidence is not linear: a proof can be machine-checked and disputed at once.
3. **A vector of independent dimensions, stored as current values.** Expressive, loses history and authorship.
4. **Append-only assertions on independent dimensions, with derived views.**

## Decision

Option 4. An assertion says who stated what, about which claim or statement version, on which dimension, when, by what method, and with what evidence. Nothing is overwritten.

Nine dimensions, as in the brief. What a *source* says about a problem ("open", "solved") is stored separately as a **position**, because it is an opinion about the problem and not evidence about a claim.

The headline sentence is computed by a fixed, published rule table. It always describes evidence ("Proof claimed and independently machine-checked. No named expert review yet."), never "solved".

## Consequences

- Conflicting assertions coexist and the page can show both.
- Any past state can be rebuilt.
- More complex than a flag. The rule table is short, versioned, tested, and printed on the methodology page.
