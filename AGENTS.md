# Agent Protocols

## System Prompt

@.agents/instructions.md

Hosts that do not expand `@` imports (Codex): before any task, read `.agents/instructions.md`, `.agents/rules/security-baseline.md` and `.agents/rules/git-conventions.md` in full and follow them.

## Project

What's Settled is a public registry of problems, claims and verification
status. The design specification lives in `docs/design/`; build work executes
against it. Nothing is scaffolded until the spec is approved.

## Commands and checks

`pnpm run check` runs everything CI runs on code: lint, typecheck and tests.
Run it before you push. `pnpm run lint:fix` fixes most lint and format errors.
[CONTRIBUTING.md](CONTRIBUTING.md) has setup, the other commands and the CI
rules.

- Pull requests are squashed, so the title must be a Conventional Commit
  (`feat: …`, `fix: …`, `docs: …`). CI checks it.
- Pin dependencies to exact versions. pnpm refuses versions published less than
  7 days ago; pick an older one instead of adding an exception.
- `.agents/` is generated. Change it only with `mandrel update`.

The Story that scaffolds the app must also extend these to cover it:
`tsconfig.json` `include` (and `astro check` for `.astro` files), a build step
in the `checks` job, and browser and accessibility tests with Playwright.
