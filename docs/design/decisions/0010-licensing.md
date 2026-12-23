# ADR 0010: Licensing

**Status:** proposed, 2026-12-23. The data license is an owner decision, see SPEC section 8.5.

## Context

Code is MIT. Sources range from CC0 to CC BY-SA and "authors keep their rights". Mixing share-alike text into our dataset would force share-alike on all of it.

## Options

1. **CC0.** Most reusable, gives up required credit, and does not pass on our sources' attribution terms.
2. **CC BY 4.0.** Credit required. Compatible with the sources whose content we store.
3. **CC BY-SA 4.0.** Lets us include Wikipedia and OEIS text, but limits reuse by labs and registries we want as partners.

## Decision

**CC BY 4.0** for our data and explanations. To keep that clean:

- From every source we store facts: identifiers, status, dates, links, hashes.
- We store and display statement text only where the license is Apache-2.0, CC BY or CC0, with its notice.
- Text derived from Wikipedia, MathOverflow or OEIS is linked and never copied. A statement whose source marks it share-alike is stored as a hash and a link.
- Each record carries its source's license, so exports can be filtered.

## Consequences

- Some statement pages show a link where an excerpt would be nicer.
- This is an engineering reading of licenses and not legal advice.
