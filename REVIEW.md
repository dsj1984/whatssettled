# Review guidance

Read by Mandrel's Story review. Keep it under 8,000 characters. It lists the
defects that matter most in this project. Formatting and lint are checked
elsewhere, so do not spend findings on them.

Back every finding with evidence: the file and line, the input or state that
triggers it, and what goes wrong.

## Status and provenance

- A path that collapses the status vector into a single solved or unsolved
  value, in storage, the API or the interface.
- An assertion stored or displayed without its source, date, method or statement
  version.
- A disagreement between sources that is overwritten, averaged or dropped.
- A proof or review attached to a problem without saying which version of the
  statement it addresses.

## Ingestion and identity

- A repeated run that duplicates or changes records.
- A missing or malformed source treated as "no problems" or "no longer claimed".
- Two problems merged without a recorded reason or a way to split them again.
- Source text rendered or executed as trusted content.

## Public content

- An external claim with no link to its source.
- Generated explanations shown without their review state.
- Status conveyed by color alone.

## Defects found here

Add a class of defect once it has shipped and automated checks did not catch it.

- **A new status rule or source that one of the lists about it does not know.** On
  2026-12-26 the API failed for 24,447 problems this way. Headline rules are a closed list
  since, so ask the same of any new kind of value.
