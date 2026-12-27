# Contributing

## Setup

You need Node 26 (the exact version is in `.nvmrc`; 22.22.1 and later also
work) and pnpm. Corepack installs the right pnpm version:

```sh
corepack enable
pnpm install
```

`pnpm install` also sets up the Git hooks and generates Mandrel's slash
commands.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm run check` | Lint, typecheck and test: what CI runs on code |
| `pnpm run lint` | Biome (code, JSON, CSS) and markdownlint (Markdown) |
| `pnpm run lint:fix` | Apply Biome's safe fixes and formatting |
| `pnpm run typecheck` | TypeScript, strict mode |
| `pnpm run test` | Vitest, once |
| `pnpm run test:watch` | Vitest, re-running on change |
| `pnpm run dev` | Serve the site, rebuilding on change |
| `pnpm run build` | Build the site, then check its links, scripts and file count |
| `pnpm run e2e` | Build with test data, then browser and accessibility tests in Cloudflare's runtime |
| `pnpm build:db <data> <out>` | Build the SQLite file from a data repository checkout |
| `pnpm --filter @whatssettled/db schema:generate` | Update `schema.sql` after changing `schema.ts` |
| `pnpm ingest --dry-run` | Read every source and print what would change |
| `pnpm ingest` | The same, and write the records to `data/` |
| `pnpm explain plan` | List the explanations that would be written next. Costs nothing |
| `pnpm replay --snapshots <dir>` | Rebuild records from saved responses with the current parsers |
| `pnpm adapter:new <id> --kind json-api` | Start a new source |

`SITE_DATABASE=/absolute/path.sqlite` picks the records the site shows. Without
it the site shows a hand-read sample, says so on every page and asks search
engines to stay away. `SITE_FIXTURE=states` adds
invented problems that cover every kind of page, and `pnpm run e2e` builds the
site that way first.

Before
the first `pnpm run e2e`, run
`pnpm --filter @whatssettled/site exec playwright install chromium`, or set
`CHROMIUM_PATH` to a browser you have.

Tests are named `*.test.ts` and live beside the code or in `tests/`.

## Git hooks

- **Before a commit:** lints and formats the staged files.
- **Commit message:** must be a
  [Conventional Commit](https://www.conventionalcommits.org/).
- **Before a push:** typecheck.

## CI

Every pull request runs `.github/workflows/ci.yml`:

- **Lint, typecheck, test**, plus the pull request title, which becomes the
  commit message on `main`. When the lockfile changes, it also fails on any
  dependency with a known high or critical advisory.
- **Build and browser tests:** builds the site, then runs Playwright and axe on
  it at phone and desktop size.
- **The real data:** when the pipeline, an adapter or search changed, runs the pipeline
  on the published records, builds the database and asks search the famous questions.
- **Secrets and workflows:** gitleaks over the full history, and actionlint and
  zizmor over the workflows.

`ci-required` passes only when all of these do. It is the one check branch
protection requires, so new jobs never need a settings change: add the job to
its `needs` list.

CodeQL runs separately and reports under the Security tab. A ruleset on `main`
blocks a merge that would add a high or critical security alert, or any alert
of error severity. Fix it, or dismiss it there with a reason if it is a false
positive.

## Dependencies

Versions are exact, and pnpm will not install one published less than 7 days
ago. Renovate opens one pull request a week for minor and patch updates and
merges it when CI passes. Major updates wait for approval on the Dependency
Dashboard issue.

Mandrel is the exception: upgrade it with `pnpm exec mandrel update`, which also
regenerates `.agents/`.

## GitHub settings

Merge rules, branch protection and security settings are in
`scripts/github-settings.sh`. Change them there, then have an owner run it.
