import type { DocumentCompanionState, DocumentRecord, DocumentSession } from "../types";
import { contentHash, documentFingerprint, emptyCompanionState, sanitizeCompanionState, sanitizeDocumentRecord, titleFromDocument, updateDocumentRecord } from "./documents";
import { openMarginDatabase } from "./db";
import { migrateLegacyWorkspace } from "./migrations";
import type { CreateDocumentInput, DocumentPersistence, DocumentPersistenceOptions, OpenDocumentInput } from "./types";

function fallbackId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `document-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createDocumentPersistence(options: DocumentPersistenceOptions = {}): DocumentPersistence {
  const now = options.now ?? (() => new Date().toISOString());
  const createId = options.createId ?? fallbackId;
  const storage = options.storage ?? localStorage;
  const databasePromise = openMarginDatabase(options.dbName);
  const handleIds = new WeakMap<object, string>();
  let initializationPromise: Promise<DocumentSession> | null = null;

  async function loadSession(documentId: string): Promise<DocumentSession | null> {
    const database = await databasePromise;
    const rawRecord = await database.get("documents", documentId);
    const record = sanitizeDocumentRecord(rawRecord);
    if (!record) return null;
    const rawCompanion = await database.get("documentState", documentId);
    return { record, companion: sanitizeCompanionState(documentId, rawCompanion) };
  }

  async function saveSession(record: DocumentRecord, companion: DocumentCompanionState) {
    const database = await databasePromise;
    const safeRecord = sanitizeDocumentRecord(record);
    if (!safeRecord || safeRecord.id !== companion.documentId) throw new Error("Document session identity did not match.");
    const transaction = database.transaction(["documents", "documentState", "settings"], "readwrite");
    await transaction.objectStore("documents").put(safeRecord);
    await transaction.objectStore("documentState").put(sanitizeCompanionState(safeRecord.id, companion));
    await transaction.objectStore("settings").put({ key: "activeDocumentId", value: safeRecord.id });
    await transaction.done;
  }

  async function createDocument(input: CreateDocumentInput): Promise<DocumentSession> {
    const database = await databasePromise;
    if (input.preferredId) {
      const existing = await loadSession(input.preferredId);
      if (existing) {
        const record = updateDocumentRecord(existing.record, { fileName: existing.record.fileName, content: existing.record.content, now: now(), lastOpened: true });
        await saveSession(record, existing.companion);
        return { record, companion: existing.companion };
      }
    }
    const timestamp = now();
    const id = input.preferredId ?? createId();
    const record: DocumentRecord = {
      id,
      fileName: input.fileName,
      title: titleFromDocument(input.content, input.fileName),
      content: input.content,
      contentHash: contentHash(input.content),
      fingerprint: documentFingerprint(input.fileName, input.content),
      origin: input.origin,
      createdAt: timestamp,
      updatedAt: timestamp,
      lastOpenedAt: timestamp,
    };
    const companion = emptyCompanionState(id);
    await saveSession(record, companion);
    return { record, companion };
  }

  async function openDocument(input: OpenDocumentInput): Promise<DocumentSession> {
    if (input.handle) {
      const knownId = handleIds.get(input.handle);
      if (knownId) {
        const known = await loadSession(knownId);
        if (known) {
          const record = updateDocumentRecord(known.record, { fileName: input.fileName, content: input.content, now: now(), lastOpened: true });
          await saveSession(record, known.companion);
          return { record, companion: known.companion };
        }
      }
    }

    const database = await databasePromise;
    const fingerprint = documentFingerprint(input.fileName, input.content);
    const matches = await database.getAllFromIndex("documents", "fingerprint", fingerprint);
    const existing = matches.map(sanitizeDocumentRecord).filter((record): record is DocumentRecord => Boolean(record))
      .sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt))[0];
    if (existing) {
      const companion = sanitizeCompanionState(existing.id, await database.get("documentState", existing.id));
      const record = updateDocumentRecord(existing, { fileName: input.fileName, content: input.content, now: now(), lastOpened: true });
      await saveSession(record, companion);
      if (input.handle) handleIds.set(input.handle, record.id);
      return { record, companion };
    }

    const created = await createDocument({ fileName: input.fileName, content: input.content, origin: "file" });
    if (input.handle) handleIds.set(input.handle, created.record.id);
    return created;
  }

  return {
    initialize(fallbackDocument, fallbackFileName = "the-shape-of-services.md") {
      initializationPromise ??= (async () => {
        const database = await databasePromise;
        const migrated = await migrateLegacyWorkspace({ database, storage, fallbackDocument, now: now(), createId });
        if (migrated) return migrated;
        const activeId = (await database.get("settings", "activeDocumentId"))?.value;
        if (activeId) {
          const active = await loadSession(activeId);
          if (active) return active;
        }
        const documents = (await database.getAll("documents")).map(sanitizeDocumentRecord).filter((record): record is DocumentRecord => Boolean(record));
        const mostRecent = documents.sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt))[0];
        if (mostRecent) return (await loadSession(mostRecent.id))!;
        return createDocument({ fileName: fallbackFileName, content: fallbackDocument, origin: "new" });
      })();
      return initializationPromise;
    },
    createDocument,
    openDocument,
    openExample: createDocument,
    loadSession,
    saveSession,
    async listDocuments() {
      const database = await databasePromise;
      return (await database.getAll("documents"))
        .map(sanitizeDocumentRecord)
        .filter((record): record is DocumentRecord => Boolean(record))
        .sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt));
    },
    associateHandle(handle, documentId) { handleIds.set(handle, documentId); },
    close() { void databasePromise.then((database) => database.close()); },
  };
}

export { emptyCompanionState, updateDocumentRecord } from "./documents";
export type { DocumentPersistence } from "./types";
