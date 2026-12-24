# Documentation index

`docs/design/` holds the design specification and is the authority until the
product is built. The documents below describe the system as it is built, so
most are placeholders for now.

| Document | Owns | State |
| --- | --- | --- |
| [`design/`](design/SPEC.md) | The specification, decision records, source audit and mockups | Approved |
| [`architecture.md`](architecture.md) | How the system is structured | Placeholder |
| [`tech-stack.md`](tech-stack.md) | What it is built with | Placeholder, constraints listed |
| [`decisions.md`](decisions.md) | The index of decision records | Ready |
| [`data-dictionary.md`](data-dictionary.md) | What every entity and field means | Ready |
| [`dependency-map.md`](dependency-map.md) | What happens when a source or vendor fails | Placeholder |
| [`patterns.md`](patterns.md) | Code conventions to match | Placeholder |
| [`testing-strategy.md`](testing-strategy.md) | What is tested, and at which level | Site ready, ingestion to come |
| [`style-guide.md`](style-guide.md) | How the product looks and reads | Ready |
| [`web-routes.md`](web-routes.md) | Public URLs and the API | Pages ready, API to come |
| [`security.md`](security.md) | Security controls in force | Placeholder |
| [`environments.md`](environments.md) | Environments, variables and domains | Placeholder |
| [`operations.md`](operations.md) | How the live system is run | Placeholder |
| [`runbooks/`](runbooks/README.md) | Step-by-step procedures | Placeholder |
| [`personas.md`](personas.md) | Who the product is for | Draft |
| [`glossary.md`](glossary.md) | What the project's terms mean | Draft |

At the repository root:

| Document | Owns | State |
| --- | --- | --- |
| [`AGENTS.md`](../AGENTS.md) | Instructions for AI agents | Ready |
| [`CONTRIBUTING.md`](../CONTRIBUTING.md) | Setup, commands and CI | Ready |
| [`PLANNING.md`](../PLANNING.md) | Rules for planning a Story | Ready |
| [`REVIEW.md`](../REVIEW.md) | What a review should look for | Ready |
| [`SECURITY.md`](../SECURITY.md) | How to report a vulnerability | Ready |

## Added when needed

Documents for authorization, notifications and events are left out because the
MVP has no accounts or messaging. Add each one with the feature that needs it.
