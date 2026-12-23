# Agent Protocols

## System Prompt

@.agents/instructions.md

Hosts that do not expand `@` imports (Codex): before any task, read `.agents/instructions.md`, `.agents/rules/security-baseline.md` and `.agents/rules/git-conventions.md` in full and follow them.

## Project

What's Settled is a public registry of problems, claims and verification
status. The design specification lives in `docs/design/`; build work executes
against it. Nothing is scaffolded until the spec is approved.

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
