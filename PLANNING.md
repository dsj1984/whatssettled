# Planning guidance

Read by `/mandrel-plan`. Keep it under 8,000 characters. These are rules a
Story's Spec, acceptance items and verify commands must meet in this repository.
Add a rule when a plan goes wrong in a way the rule would have prevented.

## Scope

- Plan against `docs/design/SPEC.md`. If a Story needs something the spec does
  not settle, record the decision first. Do not settle it inside the Story.
- The MVP covers mathematics only. Accounts, submissions, peer review,
  reputation, payments, comments and notifications are out of scope unless the
  approved spec says otherwise.
- Where completeness and simplicity conflict, choose simplicity and note what
  was given up.
- A Story that adds recurring manual work must say who does it, how often, and
  why it cannot be automated.

## Content of a Story

- A Story that changes ingestion says what happens when a run repeats and when
  the source is missing, slow or malformed.
- A Story that writes an assertion says what provenance it records.
- A Story that makes a placeholder document's subject real includes filling in
  that document.

## Acceptance and verification

- Every acceptance item can be made true and checked from the branch. A step
  only a person can do gets its own ticket.
- Every verify command is able to fail when the change is missing.
