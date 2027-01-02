# ADR 0017: An address for AI agents

**Status:** accepted, 2026-12-25. Adds to [0005](0005-api.md).

## Context

An agent should ask whether a problem is settled before it starts on it. The API answers that, but only for an identifier or a full name, and an agent has to be told how to call it. Agents have a common way to find and use tools, the Model Context Protocol (MCP). Its version of 2026-07-28 has no sessions, so a server can be one stateless address. Many clients still use the earlier versions.

## Options

1. **Only the API and its OpenAPI file.** Nothing to add, but no search, and each user has to connect it by hand.
2. **`/mcp` with the official SDK.** Less code of ours, and a large dependency in a Worker that otherwise has one.
3. **`/mcp` written by hand.** Four methods and four tools in one file.

## Decision

**Option 3.** `POST /mcp` in the same Worker, for the current version and the three before it.

- `get_status`, `get_problem`, `list_changes` and `list_fields` call the API in the same process, so both always say the same. `list_fields` gives the fields first and the subjects of one field on request, because all at once is too long for a model.
- `search_problems` reads the catalog files that search in the browser reads ([0014](0014-catalog-files.md)).
- It only reads public data and has no accounts, so requests from any website are accepted. The limit is the one of the API: 20 requests in 10 seconds.

## Consequences

- When the protocol changes, we change the code ourselves. A client that asks for a version we do not know is told which ones we do.
- A search takes more processor time than any other request of the Worker. If it gets near the limit of the free plan, limit it before anything else.
- There are no streams, prompts or resources. Add them only when somebody needs them.
