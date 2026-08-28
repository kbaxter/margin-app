# Persistence architecture

## Goals

- Every document has stable identity independent of title.
- Companion state is isolated per document and survives switching and reload.
- Legacy `margin.workspace.v1` data migrates without losing prose or editorial state.
- Markdown Save and Export semantics remain unchanged.
- Corrupt companion data degrades to empty safe state without discarding the document.

## Stores

The `margin.editorial.v1` IndexedDB database contains:

| Store | Key | Purpose |
| --- | --- | --- |
| `documents` | `id` | Identity, file metadata, content/fingerprint hashes, timestamps, and a local Markdown working snapshot. |
| `documentState` | `documentId` | Findings, discussions, sources, reviews, corrections, proposals, and assets. |
| `settings` | `key` | Active document identity and migration markers. |

The persistence domain lives under `margin/src/persistence/`. It exposes document/session operations rather than IndexedDB primitives to React.

## Why the record contains a working snapshot

The roadmap’s initial `DocumentRecord` sketch did not include Markdown content. Browser file handles are not reliably recoverable across reloads, and new unsaved documents have no external file at all. Margin therefore stores a local working snapshot on the document record.

This snapshot is recovery state, not a proprietary authored format. **Save Markdown** and package export continue to produce ordinary Markdown and assets; the companion database never silently writes model output into prose.

## Identity and recovery

- New documents receive UUIDs immediately.
- Built-in examples use stable reserved IDs so their companion state can be revisited.
- Open file handles map to document IDs for the current browser session.
- After reload, an exact fingerprint of normalized content plus filename may recover a record.
- A same-named file with different content is a new document. Margin does not guess or merge aggressively.
- Renaming changes metadata and fingerprint but never document ID.

## Migration

On first initialization:

1. Read `margin.workspace.v1` if it is valid.
2. Create one legacy-origin document record and companion record.
3. Mark it active and set `legacyWorkspaceV1Migrated=complete`.
4. Preserve the localStorage value unchanged for rollback during the 0.2 release line.
5. Stop writing legacy localStorage.

Malformed legacy data falls back to the starter document. Malformed IndexedDB companion fields are individually normalized to safe defaults.

## Save lifecycle

Document and companion records are written together in one IndexedDB transaction after a short debounce. Switching first flushes the current session, then activates the target. File Save additionally associates the selected file handle with the current document ID and refreshes record metadata.

Transient selections, open shelves, hover state, in-flight jobs, and provider cooldown remain ephemeral.
