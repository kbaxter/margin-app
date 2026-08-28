import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { createDocumentPersistence, updateDocumentRecord } from "./persistence/index";
import { LEGACY_WORKSPACE_KEY } from "./persistence";
import { openMarginDatabase } from "./persistence/db";

let databaseOrdinal = 0;

function databaseName(name: string) {
  databaseOrdinal += 1;
  return `margin-test-${name}-${databaseOrdinal}`;
}

function memoryStorage(entries: Record<string, string> = {}) {
  return {
    getItem(key: string) { return entries[key] ?? null; },
  };
}

function options(name: string, storage = memoryStorage()) {
  let id = 0;
  let tick = 0;
  return {
    dbName: databaseName(name),
    storage,
    createId: () => `document-${++id}`,
    now: () => `2026-08-27T00:00:${String(++tick).padStart(2, "0")}.000Z`,
  };
}

test("migrates one legacy workspace without deleting rollback data", async () => {
  const legacy = JSON.stringify({
    version: 1,
    document: "# Legacy\n\nA retained draft.",
    fileName: "legacy.md",
    findings: [{ id: "finding-1", kind: "shift", line: 3, excerpt: "retained", text: "Keep this." }],
    sources: [],
  });
  const storage = memoryStorage({ [LEGACY_WORKSPACE_KEY]: legacy });
  const persistenceOptions = options("migration", storage);
  const persistence = createDocumentPersistence(persistenceOptions);
  const migrated = await persistence.initialize("# Fallback");

  assert.equal(migrated.record.origin, "legacy");
  assert.equal(migrated.record.content, "# Legacy\n\nA retained draft.");
  assert.equal(migrated.companion.findings[0]?.id, "finding-1");
  assert.equal(storage.getItem(LEGACY_WORKSPACE_KEY), legacy);

  const reopened = createDocumentPersistence(persistenceOptions);
  const restored = await reopened.initialize("# Different fallback");
  assert.equal(restored.record.id, migrated.record.id);
  assert.equal((await reopened.listDocuments()).length, 1);
});

test("stores independent companion state for two documents", async () => {
  const persistenceOptions = options("independent");
  const persistence = createDocumentPersistence(persistenceOptions);
  await persistence.initialize("# Starter");
  const first = await persistence.createDocument({ fileName: "a.md", content: "# A", origin: "new" });
  const second = await persistence.createDocument({ fileName: "b.md", content: "# B", origin: "new" });

  await persistence.saveSession(first.record, {
    ...first.companion,
    findings: [{ id: "a-finding", kind: "shift", line: 1, excerpt: "A", text: "Only A" }],
  });
  await persistence.saveSession(second.record, {
    ...second.companion,
    sources: [{ id: "b-source", title: "B source", detail: "Only B", kind: "provided" }],
  });

  assert.deepEqual((await persistence.loadSession(first.record.id))?.companion.findings.map((finding) => finding.id), ["a-finding"]);
  assert.equal((await persistence.loadSession(first.record.id))?.companion.sources.length, 0);
  assert.deepEqual((await persistence.loadSession(second.record.id))?.companion.sources.map((source) => source.id), ["b-source"]);
  assert.equal((await persistence.loadSession(second.record.id))?.companion.findings.length, 0);

  const reloaded = createDocumentPersistence(persistenceOptions);
  const active = await reloaded.initialize("# Fallback");
  assert.equal(active.record.id, second.record.id);
  assert.deepEqual(active.companion.sources.map((source) => source.id), ["b-source"]);
});

test("malformed companion state falls back without losing the document", async () => {
  const persistenceOptions = options("malformed");
  const persistence = createDocumentPersistence(persistenceOptions);
  const created = await persistence.initialize("# Safe draft");
  const database = await openMarginDatabase(persistenceOptions.dbName);
  await database.put("documentState", { documentId: created.record.id, findings: "bad" } as never);

  const restored = await persistence.loadSession(created.record.id);
  assert.equal(restored?.record.content, "# Safe draft");
  assert.deepEqual(restored?.companion.findings, []);
  assert.deepEqual(restored?.companion.sources, []);
});

test("same filename with different content never merges silently", async () => {
  const persistence = createDocumentPersistence(options("fingerprints"));
  await persistence.initialize("# Starter");
  const first = await persistence.openDocument({ fileName: "essay.md", content: "# First" });
  const same = await persistence.openDocument({ fileName: "essay.md", content: "# First" });
  const different = await persistence.openDocument({ fileName: "essay.md", content: "# Second" });

  assert.equal(same.record.id, first.record.id);
  assert.notEqual(different.record.id, first.record.id);
});

test("a known file handle preserves identity while accepting newer file content", async () => {
  const persistence = createDocumentPersistence(options("handles"));
  await persistence.initialize("# Starter");
  const handle = {};
  const first = await persistence.openDocument({ fileName: "essay.md", content: "# First", handle });
  const updated = await persistence.openDocument({ fileName: "essay.md", content: "# Revised", handle });

  assert.equal(updated.record.id, first.record.id);
  assert.equal(updated.record.content, "# Revised");
});

test("renaming updates metadata without changing document identity", async () => {
  const persistence = createDocumentPersistence(options("rename"));
  const created = await persistence.initialize("# Original");
  const renamed = updateDocumentRecord(created.record, {
    fileName: "new-title.md",
    content: "# New title\n\nBody",
    now: "2026-08-27T01:00:00.000Z",
  });
  await persistence.saveSession(renamed, created.companion);

  const restored = await persistence.loadSession(created.record.id);
  assert.equal(restored?.record.id, created.record.id);
  assert.equal(restored?.record.fileName, "new-title.md");
  assert.equal(restored?.record.title, "New title");
});
