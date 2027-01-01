# AGENTS.md

This file is a map for AI agents working in `remnote-mcp-bridge` (RemNote Automation Bridge plugin).

## Repo Role

This repo is the bridge plugin between RemNote SDK and two external consumer paths:

```text
MCP path: AI assistant <-> remnote-mcp-server <-> this plugin <-> RemNote SDK
CLI path: automation/agents <-> remnote-cli <-> remnote-mcp-server <-> this plugin <-> RemNote SDK
```

The plugin is a WebSocket client (default server URL: `ws://127.0.0.1:3002`).

## Companion Repos (Sibling Dirs)

Resolve from this repo root (`$(pwd)`):

- `$(pwd)/../remnote-mcp-server` - MCP transport/tool surface and bundled `remnote-cli`

When changing contracts, check this repo and `remnote-mcp-server`. The old standalone `remnote-cli` repo is
discontinued; maintained CLI code lives in `remnote-mcp-server/src/remnote-cli/`.

## Contract Map (Current)

### External Bridge Action Surface

- `create_note` (simple note creation, optional root document status, hierarchical markdown import, markdown flashcards)
- `search`
- `search_by_tag`
- `read_note` (`view: "full"` additionally exposes `aliasDetails` with alias Rem IDs, `frontCardHint`/`backCardHint`,
  `features`, and raw rich text)
- `get_daily_doc` (read today's daily document via `getTodaysDoc` when available or a validated `YYYY-MM-DD` calendar
  date via SDK `getDailyDoc`, which creates missing dates; reuses `read_note` options and returns `{ date, ...readResult }`)
- `get_media_locator` (capability-gated RemNote-managed image token resolution)
- `list_children`
- `move_note`
- `delete_note` (guarded by the separate `acceptDeleteOperation` setting, default off; dry-run by default with
  `expectedTitle`/`expectedDescendantCount` confirmation; permanent, no trash)
- `update_note` (title/aliases/highlight, typed `richText`/`richTextBack` tokens, `mergeFromRemId`, direct
  `frontCardHint`/`backCardHint` set/clear with current hint readback)
- `set_document_status`
- `set_rem_features` (Extra Card Detail/Todo/Code/Multiple Choice powerups, quote/list-item flags, applied template,
  card-item marking for MCQ options, honest `multipleChoiceCorrectNote` when the SDK lacks a correct-answer setter)
- `create_table`, `create_table_row` (Advanced Table + tagged rows with validated property values; column types are
  normalized and applied when the SDK exposes a property-type setter, otherwise `typeApplied=false` + `typeNote`;
  supports `literal: true` on text values and O(1) property validation on large tables)
- `create_multiple_choice` (atomic native MCQ creation: validates before creating, places the correct option first,
  reuses `set_rem_features` for `mc`/card items/Extra Card Detail rationales and explanation, optional `tagRemIds`
  validated before creating and applied via `updateTags`, rolls back on failure; `frontCardHint` supported,
  `backCardHint` intentionally excluded)
- `get_property_values` (read-only batch tag property lookup for a property Rem ID; used by plan reorder sorting)
- `manage_portal` (create/add/remove/read without reparenting; read works without writes)
- `create_link_rem` (http(s) external link Rem with optional Title powerup text)
- `query_cards` (read-only flashcard inspection: cards, history, study states, marks, cursor paging)
- `set_rich_text` (validated raw text elements; refuses Rems holding flashcard data)
- `set_image_size` (image display size on a field or widths for descendants), `set_font_size` (H1–H3/null),
  `add_source` (attach an existing Rem as source)
- `insert_children`
- `replace_children`
- `update_tags`
- `set_property` (supports `literal: true` on text values to bypass markdown parsing; validates property ownership in
  O(1) via `findOne` + `parent` + `isProperty()`)
- `append_journal`
- `read_table` (supports `schemaOnly: true` to skip `taggedRem()` and return column `options` on large tables)
- `get_referencing_rems` (read-only inbound reference lookup via `rem.remsReferencingThis()` with dedup, deterministic
  sorting, `offset`/`limit` paging, `tagRemId`/`parentRemId` filtering, `includeParentTagged`, parent row metadata,
  `referenceKind`, and `aliasIds`)
- `get_status` (includes FIFO queue health: `queueDepth`, plus `inFlightAction`/`inFlightMs` when busy)

Bridge actions are dispatched FIFO-serialized in the runtime (`get_status` exempt) so concurrent consumers cannot
interleave SDK mutations. Markdown tree creation converts `/extra` child lines to Extra Card Detail powerups and
`/hint` child lines under a card to card-hint metadata, preserves literal `→` arrows via placeholders, and full views
expose hints, controlled features, and raw rich text.

Optional `WebSocket auth token` setting is sent as `authToken` in the WebSocket `hello`; changing the token or URL
recreates the client with the new hello. Structured reads and `list_children` fetch children with bounded concurrency and
validate child snapshots (retryable "Inconsistent child list from SDK" error on duplicate/missing/parent-mismatch
entries); `query_cards` pages are byte-capped while preserving cursor offsets.

### Compatibility and Version Signaling

- On connect, plugin sends WebSocket `hello` with plugin version.
- Projects are in `0.x`; prefer matching minor lines across bridge and the server package.
- Compatibility guide: `docs/guides/bridge-consumer-version-compatibility.md`.

Before changing `search`/`read` output semantics, read:

- `docs/reference/remnote/README.md`
- `docs/reference/remnote/bridge-search-read-contract.md`

## Code Map

- `src/widgets/index.tsx` - plugin activation + widget registration
- `src/widgets/mcp_bridge.tsx` - bridge action dispatcher + UI panel state
- `src/bridge/websocket-client.ts` - WS lifecycle, reconnect backoff, `hello`
- `src/api/rem-adapter.ts` - action execution against RemNote SDK
- `src/settings.ts` - plugin settings keys/defaults
- `public/manifest.json` - plugin metadata/version

## Development and Verification

For maintainer review of one or more bridge/server pull requests, follow
`docs/workflows/pr-validation-and-adoption.md` before modifying or merging the contribution.

If Node/npm is unavailable in shell, run:

```bash
source ./node-check.sh
```

Core commands:

```bash
npm run dev
npm run build
npm run typecheck
npm test
npm run test:coverage
./code-quality.sh
./run-prod-build.sh
```

Use `./run-prod-build.sh` for production-style local verification (no hot reload).

## Integration and Live Validation Policy

- This repo does not ship a dedicated `npm run test:integration` flow.
- When live RemNote verification is required, ask the human collaborator to run/confirm it in a real RemNote session.
- If agent-assisted live integration runs are being triggered from `remnote-mcp-server`, the agent
  must first ask the human collaborator to start the bridge in RemNote.
- If bridge code changed after the currently running RemNote bridge session started, the agent must ask the human
  collaborator to restart the bridge before rerunning live integration tests.
- CLI and MCP server live integration tests use the same `remnote-mcp-server` bridge connection.
- AI agents must run server-side live integration through `../remnote-mcp-server/run-agent-integration-test.sh`, not
  `run-integration-test.sh` or `npm run test:integration*`. Before invoking it, run
  `../remnote-mcp-server/run-agent-integration-test.sh --preflight-only` outside the Codex sandbox; if anything is
  listening on the configured HTTP MCP port, including a launchd-managed MCP server, refuse to run and ask Robert to
  stop that server manually. Do not stop or restart existing MCP server or launchd processes yourself.
- Agent-assisted live integration must run outside the Codex sandbox with escalated execution because the `tsx` runners
  create macOS temp-directory IPC pipes that can fail under sandboxing with `listen EPERM`.
- Use local unit/static/build checks for agent-side verification.

## Documentation and Changelog Rules

- Update documentation when behavior, contracts, configuration, or non-obvious rationale changes.
- Record notable functional and documentation changes in `CHANGELOG.md`.
- Keep AGENTS/docs map-level: rationale, constraints, contracts, and navigation.
  - Avoid restating implementation details obvious from code.
- When changing bridge action contracts or response semantics that are visible through MCP/CLI consumers:
  - Treat the change as a cross-repo public surface change. Work normally starts in this bridge repo, so decide the
    server/CLI/agent-facing parity plan before implementing the bridge behavior.
  - Check sibling `../remnote-mcp-server` schemas, tool definitions, integration tests, `remnote_get_playbook`, and
    `docs/agent-validation-prompts/mcp-tool-smoke-test.md`.
  - Check whether bundled `remnote-cli` parity is expected. If yes, update the command parser, bridge-action-to-tool
    mapping, text/JSON output expectations, CLI command reference, and CLI integration coverage in
    `../remnote-mcp-server`.
  - Check whether `../remnote-mcp-server/skills/remnote/SKILL.md` needs updates for command names, flags, write
    safety, traversal defaults, or recovery guidance.
  - Do not leave a behavior MCP-only when an equivalent CLI workflow is expected. If CLI parity is intentionally
    rejected, record the rationale in docs/changelog and call it out to Robert before finishing.
  - Update bridge/server contract docs and changelogs together when behavior spans both repos.

## Release and Publishing Map

For bridge releases, update:

1. `package.json` version
2. `public/manifest.json` version object
3. `CHANGELOG.md` (`[Unreleased]` -> dated release section)

Publishing helper:

- `./publish-to-marketplace.sh`

## Git Policy

Do not create commits unless explicitly requested.
