# Architecture overview

Margin is a local-first Markdown writing application with a React and CodeMirror client and an Express boundary for structured OpenAI operations.

## Authored and companion state

Markdown is the authored artifact. Findings, discussions, reviews, sources, corrections, proposals, and generated assets are companion state. Companion state may help interpret or revise a draft, but it never becomes prose without an explicit writer action.

The durable client architecture is organized around document identity:

```text
DocumentRecord
  ├── Markdown working snapshot
  └── DocumentCompanionState
        ├── findings and discussions
        ├── sources and research
        ├── document review and brief
        ├── argument corrections
        ├── revision proposals
        └── portable asset metadata
```

IndexedDB stores document records and companion state independently by document ID. A short initialization boundary loads the active session before mounting the editor. Switching documents remounts document-scoped UI state from the selected session, preventing ephemeral state from leaking between drafts.

## Direction

Subsequent releases add shared TextAnchors, claims and evidence, a local retrieval library, a controlled Revision Pass, editorial decision memory, and a content-addressed job scheduler. Each domain is extracted when its implementation issue is active rather than through a single large rewrite.

See [the roadmap](../roadmap.md) and [persistence architecture](persistence.md).
