# Curated evidence

Checks and disputes that no machine-readable source carries, such as a check that
was published as a web page. The `curated` adapter reads every file here.

- One entry is one finding about one claim. `same_as` names another source's
  claim. An entry without it is a claim of its own and says who made it in `by`.
- `title` names the claim, not the finding. It is the title readers see, so all
  entries about one claim have the same one.
- `about` lists the statements by Lean name and what the claim does to each.
  Leave it out when the wording was not compared.
- `found` is one of the words in `packages/adapters/curated/index.ts`.
- `read_on` is the day somebody read the page. It is due again after 90 days,
  or on `recheck_after`.

There is room for 100 entries, and a test counts them. When it is full, an
adapter is missing.
