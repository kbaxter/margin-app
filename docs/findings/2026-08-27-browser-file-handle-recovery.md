# Browser file handles are not document persistence

## Symptom

A document opened from disk can retain a writable file handle during one browser session, but Margin cannot rely on that object to reconstruct the active draft after reload. New unsaved drafts have no handle at all.

## Root cause

The File System Access API exposes useful handles, but their durable availability and permissions vary by browser and session. A `DocumentRecord` containing metadata alone cannot satisfy “reload and recover the active document.”

## Fix

Store a normalized Markdown working snapshot on each local `DocumentRecord`. Keep a weak in-session handle-to-document association for identity and direct saves. After reload, use an exact filename-plus-content fingerprint only as conservative recovery; ambiguous or changed files become new records.

## Regression tests added

- Reload restores the active document and its independent companion state.
- Same filename with different content does not merge.
- A known in-session file handle preserves identity while accepting newer file content.
- Renaming updates metadata without changing document ID.

## Broader design implication

External file access and local editorial continuity are different responsibilities. Margin needs a local working snapshot for continuity while keeping Markdown Save/Export as the portable authored artifact. Future sync work should preserve this separation rather than treating a browser handle as durable identity.
