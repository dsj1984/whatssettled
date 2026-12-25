# ADR 0016: AGPL for the code

**Status:** accepted by the owner, 2026-12-25. Changes the code license in [0010](0010-licensing.md). The data license stays CC BY 4.0.

## Context

The code was under MIT, which lets anyone copy the whole site and run a closed version of it. Neither license said anything about the name and logo.

## Options

1. **MIT.** The fewest conditions, and closed copies are allowed.
2. **AGPL-3.0.** Anyone may use, change and sell the code. Whoever runs a changed version as a website must offer its visitors the source.
3. **A source-available license.** Can forbid competing sites, but it is not open source.

## Decision

**AGPL-3.0-only** for the code. The name and logo are not licensed, so a copy cannot present itself as What's Settled. The README and the About page say both.

## Consequences

- Copies taken before 2026-12-25 stay under MIT.
- Some companies do not use AGPL code. They can still use the data and the API.
- A new dependency needs a license that is compatible with AGPL-3.0, such as MIT, BSD, Apache-2.0 or MPL-2.0.
- Once others contribute code, changing the license again needs their agreement.
- This is an engineering reading of licenses and not legal advice.
