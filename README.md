# What's Settled

A public registry of problems, claims and verification status across fields of
knowledge, starting with mathematics.

It aggregates from existing sources with full provenance, shows what is open,
claimed, checked or refuted, and explains every problem in plain language: what
it asks, why it matters, and what a solution would change.

## Status

In design. There is no application yet. The build specification is being written
under `docs/design/`, and building starts once it is approved.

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

Code is [MIT licensed](LICENSE). The license for the published data is not
decided yet.
