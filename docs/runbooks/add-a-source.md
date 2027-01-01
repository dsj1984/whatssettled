# Add a source

Once a month the pipeline proposes sources in an issue labeled `new-source` in the
data repository. It needs no answer. Volunteers' agents find
more: <https://my.whatssettled.com/finds.json> lists what they proposed, and `checked`
says whether a second agent agreed. To add one, check the scorecard yourself and
start below.

Use this when a registry should be read automatically. The rules for choosing
one, and the states it goes through, are in
[SPEC 4.2](../design/SPEC.md#42-ingestion-the-adapter-platform).

1. Read the source's terms and `robots.txt`. If either forbids automated
   reading, stop: it gets no adapter. Search the [audit](../design/data-source-audit.md)
   first, and write down there why a source is left out. Agents are not sent to an address
   that stands in it.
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
   To give each thing in the source a page of its own, return `page` from
   `emit`. See [Pages for a new field](#pages-for-a-new-field).
6. Say what the source is like in `packages/core/src/source-traits.ts`: whether its words
   can be quoted, whether people know its questions by name, and what its verdict rests on.
   A test fails without this line. A source that needs more on its pages has optional lines in
   `apps/site/src/lib`: `series.ts` (the name of a large collection), `connections.ts` (what
   links its problems), `listed-answer.ts`, `settled-share.ts` and `evidence.ts`.
7. Run `pnpm adapter:check`, then `pnpm ingest <id> --dry-run`.
8. Open a pull request with the dry-run report and a paragraph for the
   [audit](../design/data-source-audit.md).

A new source starts in `shadow`: it runs, and its records go to a separate
folder that nothing publishes. A second pull request sets it `live`.

## Pages for a new field

A source outside the lists of open problems asks for its pages itself:

```ts
page: {
  key: 'exoplanet:kepler-22-b',
  title: 'Kepler-22 b',
  names: ['KOI-87.01'],
  subfields: ['own:exoplanets'],
},
```

- **`key`** names the thing in a scheme that other sources can use too. Two
  records with the same key share a page. It decides the number of the page, so
  never change how it is made.
- **`subfields`** are numbers from OpenAlex, the main one first. For mathematics
  use `msc:68`, and for what OpenAlex lacks `own:verified-software` (a field)
  or `own:security` (a part of a field). OpenAlex files astronomy under physics,
  and here it has parts of its own, such as `own:cosmology`. The
  tables are in `packages/core/src/fields.ts`.
- **`opens: false`** is for a record that adds to a page and is no reason to
  have one. With `'alone'` it opens a page only while no other record does.
- **`msc:68`** puts a problem in computer science too. The resolver adds that place.
- **`also`** lists keys that other sources may use for the same thing. Only a
  record with `opens: false` or `'alone'` goes by them, and only when exactly one
  page fits.
- **`agrees`** holds measured values, such as `{ period_days: 289.9 }`. A record
  stays off a page when the same value differs by more than 1.5 times.
- Return one statement with it. Put details such as a size or a year in its
  `context_json.facts`, as `{ name, value, url? }`. The page prints them.
- A source with hundreds of thousands of small entries gets a page per topic. The entries go
  in `topic`, as in `packages/core/src/statement-topic.ts`, and the page lists them. Its
  position is `partly_settled` while the source doubts one of them.
- Set `our_words: true` beside `facts` when the source has no such sentence and
  the adapter words it. `original_word` is the source's own word.
  Where a source has only a mark, a number or a place on a list, describe it and set
  `words: 'ours'` in `source-traits.ts`, so that no page puts it in quotation marks.
- Give a position a `said_by` when the source passes on the verdict of somebody
  else. It is the ID of an actor in the same record.
- A claim in the record is about that page. To be about another page, use
  `about: [{ page: 'exoplanet:kepler-22-b', effect: 'reports' }]`.
- For a list of papers, set `pages: 'papers'` in the manifest and use the DOI as
  `native_id`.

Pages show once the field is in `OPEN_FIELDS`. Add it when the field passes the
[entry gate](../design/SPEC.md#entry-gate-for-a-field). `pnpm resolve` prints how many
pages it made, and why it held others back.

To see the pages before that, make a copy of the data with every field open and every
source in shadow live, and build the site from it:

```sh
pnpm preview --data ../whatssettled-data --out /tmp/preview
```

Nothing that is published reads the copy.

A new status needs a group in `status-groups.ts`, its rules in `status-kinds.ts`,
an icon in `status-icons.ts` and a row in `headline-rules.ts`, all in `apps/site/src`.
