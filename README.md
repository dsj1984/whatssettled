<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-for-dark-backgrounds.svg">
  <img src="docs/brand/logo-for-light-backgrounds.svg" alt="" width="260">
</picture>

# What's Settled

A public registry of problems, claims and verification status across fields of
knowledge, starting with mathematics.

It aggregates from existing sources with full provenance, shows what is open,
claimed, checked or refuted, and explains every problem in plain language: what
it asks, why it matters, and what a solution would change.

## Status

Live at [whatssettled.com](https://whatssettled.com), with an
[API and downloads](https://whatssettled.com/api). Its records are updated twice a
day in [whatssettled-data](https://github.com/dsj1984/whatssettled-data). It covers
mathematics, psychology, the social sciences, which mammals count as species,
and planets, particles and gravitational waves.
The design is in [`docs/design/`](docs/design/SPEC.md).

## Principles

1. **Graph, not list.** Problems, claims, evidence, reviews and sources are
   connected records. Disagreement between sources is shown, not hidden.
2. **Statement identity is sacred.** The formal statement is the problem.
   Natural-language versions are translations, and a translation can be wrong.
3. **Status is a vector.** Claimed, machine-checked, human-reviewed and the rest
   are separate, attributed and dated. There is no single "solved" flag.
4. **Provenance everywhere.** Every assertion says who made it, when, how, and
   against which version of the statement, with a link to the source.
5. **Simple interface, powerful backend.** A layperson understands a problem's
   status in ten seconds, and an expert can drill down from the same page.
6. **Trustworthy by construction.** Open data, exportable records, and honesty
   about uncertainty.

## Documentation

- [`docs/README.md`](docs/README.md) is the index of project documents.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) covers setup, commands and CI.
- [`AGENTS.md`](AGENTS.md) holds the instructions for AI agents working here.
- [`SECURITY.md`](SECURITY.md) explains how to report a vulnerability.

The project is developed with [Mandrel](https://github.com/dsj1984/mandrel), an
AI-agent workflow framework that supplies the `.agents/` directory.

## License

Copyright (C) 2026 dsj1984.

- **Code:** the [GNU Affero General Public License, version 3](LICENSE)
  (AGPL-3.0-only). If you run a changed version as a website, you must offer its
  visitors your source code.
- **Data and explanations:**
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Quoted statements
  keep the license of their source.
- **Name and logo:** not included in either license. Give credit to "What's
  Settled" and link to it, but do not use the name or logo for your own site or
  product, or in a way that suggests we run or endorse it.
- **Work by others:** the fonts and the `.agents/` directory keep their own
  licenses.

Versions published before 2026-12-25 were under the MIT license, and copies of
those stay under it.
