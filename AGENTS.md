# Agent Protocols

## System Prompt

@.agents/instructions.md

Hosts that do not expand `@` imports (Codex): before any task, read `.agents/instructions.md`, `.agents/rules/security-baseline.md` and `.agents/rules/git-conventions.md` in full and follow them.

## Project

What's Settled is a public registry of problems, claims and verification
status. The design specification lives in `docs/design/`; build work executes
against it. Nothing is scaffolded until the spec is approved.

## Working rules

1. Never edit `.agents/`. It is materialized from the `mandrel` package: bump
   the package and run `npx mandrel update`.
2. This repository is public. Keep secrets, private repository names and
   private business details out of code, docs, commits and pull requests.
3. Every external claim links to its source, in docs and mockups as well as in
   the product. Label anything unverified as unverified.
4. Avoid work that needs ongoing manual curation. If a change creates some, say
   so in the pull request.

## Documentation

[`docs/README.md`](docs/README.md) lists every document, what it owns and
whether it is filled in yet.

- A document marked **Placeholder** settles nothing. Do not infer a decision
  from its headings; use `docs/design/` instead.
- When a change makes a placeholder's subject real, fill it in within the same
  pull request, remove the placeholder note and update its row in the index.
- Each fact has one home. Link to it from elsewhere instead of repeating it.

## Mandrel settings to finish with the app scaffold

The Story that scaffolds the app must also:

- Add `test`, `lint` and `typecheck` scripts to `package.json`. Mandrel's close
  gates call them by those names and fail while they are missing.
- Pick the formatter. The `formatCheck` gate defaults to Biome; set
  `project.commands.formatCheck` and `formatWrite` in `.agentrc.json` if the
  project uses something else.
- Add a CI workflow, list its check names in
  `github.branchProtection.requiredChecks`, and remove
  `github.branchProtection.enforce: false`. Protection stays off until then,
  because required checks that nothing reports would block every merge.
