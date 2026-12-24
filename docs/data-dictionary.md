# Data dictionary

This document says where the meaning of every stored entity and field is
defined. The definitions themselves are in code, so they cannot drift from it.

| Question | Where it is answered |
| --- | --- |
| What each entity means, and why statements carry the status | [SPEC 3.1](design/SPEC.md#31-entities) |
| ID formats, and what happens when problems merge or split | [SPEC 3.2](design/SPEC.md#32-canonical-identifiers), `packages/core/src/ids.ts` |
| Status dimensions, their values and labels | `packages/core/src/dimensions.ts` |
| What a source can say, and what a claim can do | `packages/core/src/vocab/` |
| What makes two sources disagree | [SPEC 3.7](design/SPEC.md#37-discrepancies), `packages/core/src/discrepancy.ts` |
| Every table: fields, types and allowed values | `packages/core/src/records.ts` |
| Keys, and how each table is split into files | `packages/core/src/tables.ts` |
| Foreign keys, constraints and indexes | `packages/db/src/schema.ts` |

## Rules that hold everywhere

- Names are `snake_case` and identical in SQL, NDJSON, the API and TypeScript.
- Columns ending in `_json` hold real objects outside SQL.
- Every column is always present. An unknown value is `null`, never missing.
- `observed_at` is when we saw something, always in UTC. `asserted_at` is when
  the source says it happened, often only a day or a year, and `null` when it
  does not say.
- Links must be `http` or `https`. Anything else is refused when a row is read
  or written.

## Files and database

The record is the NDJSON files in the data repository: `records/<table>/` for
history, `derived/<table>/` for rows rebuilt on every run, and `ids/` for the
ledgers of issued IDs. `RecordStore` in `packages/core` reads and writes them.

The SQLite file is built from those files with
`pnpm build:db <data repository> <output.sqlite>` and is never edited.
