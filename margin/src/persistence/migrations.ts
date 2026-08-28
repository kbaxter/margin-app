import type { DocumentSession, WorkspaceState } from "../types";
import { LEGACY_WORKSPACE_KEY, parseLegacyWorkspace as parseLegacyWorkspaceRecord } from "../persistence";
import { companionFromLegacy, contentHash, documentFingerprint, titleFromDocument } from "./documents";
import type { MarginDatabaseConnection } from "./db";

export const LEGACY_MIGRATION_SETTING = "legacyWorkspaceV1Migrated";

function parseLegacyWorkspace(storage: Pick<Storage, "getItem">, fallbackDocument: string): WorkspaceState | null {
  const raw = storage.getItem(LEGACY_WORKSPACE_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<WorkspaceState>;
    if (value.version !== 1 || typeof value.document !== "string") return null;
  } catch {
    return null;
  }

  return parseLegacyWorkspaceRecord(raw, fallbackDocument, storage.getItem("margin.document"));
}

export async function migrateLegacyWorkspace(input: {
  database: MarginDatabaseConnection;
  storage: Pick<Storage, "getItem">;
  fallbackDocument: string;
  now: string;
  createId: () => string;
}): Promise<DocumentSession | null> {
  const { database, storage, fallbackDocument, now, createId } = input;
  const migration = await database.get("settings", LEGACY_MIGRATION_SETTING);
  if (migration?.value === "complete") return null;

  const workspace = parseLegacyWorkspace(storage, fallbackDocument);
  let migrated: DocumentSession | null = null;
  const transaction = database.transaction(["documents", "documentState", "settings"], "readwrite");
  if (workspace) {
    const id = createId();
    const record = {
      id,
      fileName: workspace.fileName,
      title: titleFromDocument(workspace.document, workspace.fileName),
      content: workspace.document,
      contentHash: contentHash(workspace.document),
      fingerprint: documentFingerprint(workspace.fileName, workspace.document),
      origin: "legacy" as const,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
    const companion = companionFromLegacy(id, workspace);
    await transaction.objectStore("documents").put(record);
    await transaction.objectStore("documentState").put(companion);
    await transaction.objectStore("settings").put({ key: "activeDocumentId", value: id });
    migrated = { record, companion };
  }
  await transaction.objectStore("settings").put({ key: LEGACY_MIGRATION_SETTING, value: "complete" });
  await transaction.done;
  return migrated;
}
