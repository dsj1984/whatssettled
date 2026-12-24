# Add a source

Once a month the pipeline proposes sources in an issue labeled `new-source` in the
data repository. It needs no answer. To add one, check the scorecard yourself and
start below.

Use this when a registry should be read automatically. The rules for choosing
one, and the states it goes through, are in
[SPEC 4.2](../design/SPEC.md#42-ingestion-the-adapter-platform).

1. Read the source's terms and `robots.txt`. If either forbids automated
   reading, stop: it gets no adapter.
2. Start the folder, then install so the workspace knows it:

   ```sh
   pnpm adapter:new <id> --kind git   # or json-api, or file
   pnpm install
   ```

3. Fill in `manifest.ts`. List under `stores` only fields the license lets us
   keep. Everything else is dropped before it is saved.
4. Save real responses in `fixtures/`, with at least 20 records. Cover every
   status word. Remove text we may not republish.
5. Write `parse` and `emit` in `index.ts`. Both are pure. Read status words with
   `readStatus`, which stops at a word it does not know.
6. Run `pnpm adapter:check`, then `pnpm ingest <id> --dry-run`.
7. Open a pull request with the dry-run report and a paragraph for the
   [audit](../design/data-source-audit.md).

A new source starts in `shadow`: it runs, and its records go to a separate
folder that nothing publishes. A second pull request sets it `live`.
