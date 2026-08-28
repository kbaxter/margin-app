import type { DocumentCompanionState, DocumentRecord, DocumentSession } from "../types";

export type PersistenceSettingKey = "activeDocumentId" | "legacyWorkspaceV1Migrated";

export interface PersistenceSetting {
  key: PersistenceSettingKey;
  value: string;
}

export interface DocumentPersistenceOptions {
  dbName?: string;
  storage?: Pick<Storage, "getItem">;
  now?: () => string;
  createId?: () => string;
}

export interface CreateDocumentInput {
  fileName: string;
  content: string;
  origin: DocumentRecord["origin"];
  preferredId?: string;
}

export interface OpenDocumentInput {
  fileName: string;
  content: string;
  handle?: object | null;
}

export interface DocumentPersistence {
  initialize(fallbackDocument: string, fallbackFileName?: string): Promise<DocumentSession>;
  createDocument(input: CreateDocumentInput): Promise<DocumentSession>;
  openDocument(input: OpenDocumentInput): Promise<DocumentSession>;
  openExample(input: CreateDocumentInput & { preferredId: string }): Promise<DocumentSession>;
  loadSession(documentId: string): Promise<DocumentSession | null>;
  saveSession(record: DocumentRecord, companion: DocumentCompanionState): Promise<void>;
  listDocuments(): Promise<DocumentRecord[]>;
  associateHandle(handle: object, documentId: string): void;
  close(): void;
}
