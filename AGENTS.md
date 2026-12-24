# Agent Protocols

## System Prompt

@.agents/instructions.md

Hosts that do not expand `@` imports (Codex): before any task, read `.agents/instructions.md`, `.agents/rules/security-baseline.md` and `.agents/rules/git-conventions.md` in full and follow them.

## Project

What's Settled is a public registry of problems, claims and verification
status. The approved design specification lives in `docs/design/`; build work
executes against it. If the build has to differ, change the spec in the same
pull request.

## Working rules

1. This repository is public. Keep secrets, private repository names and
   private business details out of code, docs, commits and pull requests.
2. Every external claim links to its source, in docs and mockups as well as in
   the product. Label anything unverified as unverified.
3. Avoid work that needs ongoing manual curation. If a change creates some, say
   so in the pull request.

## Documentation

[`docs/README.md`](docs/README.md) lists every document, what it owns and
whether it is filled in yet.

- A document marked **Placeholder** settles nothing. Do not infer a decision
  from its headings; use `docs/design/` instead.
- When a change makes a placeholder's subject real, fill it in within the same
  pull request, remove the placeholder note and update its row in the index.
- Each fact has one home. Link to it from elsewhere instead of repeating it.

## Commands and checks

`pnpm run check` runs everything CI runs on code: lint, typecheck and tests.
Run it before you push. `pnpm run build` and `pnpm run e2e` build the site and
test it in a browser. `pnpm run lint:fix` fixes most lint and format errors.
[CONTRIBUTING.md](CONTRIBUTING.md) has setup, the other commands and the CI
rules.

- Pull requests are squashed, so the title must be a Conventional Commit
  (`feat: …`, `fix: …`, `docs: …`). CI checks it.
- Pin dependencies to exact versions. pnpm refuses versions published less than
  7 days ago; pick an older one instead of adding an exception.
- `.agents/` is generated. Change it only with `mandrel update`.

## Code layout

A pnpm workspace; SPEC 5.2 says what each folder holds.

- Packages are named `@whatssettled/<folder>` and export TypeScript source. Node
  runs it directly, so there is no build step: relative imports end in `.ts`,
  and syntax that needs compiling, such as `enum`, is a type error.
- Rows use `snake_case` everywhere: SQL columns, NDJSON keys, API and
  TypeScript. `packages/core/src/records.ts` defines them.
