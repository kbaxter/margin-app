import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { DocumentCompanionState, DocumentRecord } from "../types";
import type { PersistenceSetting } from "./types";

export const DEFAULT_DATABASE_NAME = "margin.editorial.v1";

interface MarginDatabase extends DBSchema {
  documents: {
    key: string;
    value: DocumentRecord;
    indexes: {
      fingerprint: string;
      lastOpenedAt: string;
    };
  };
  documentState: {
    key: string;
    value: DocumentCompanionState;
  };
  settings: {
    key: string;
    value: PersistenceSetting;
  };
}

export function openMarginDatabase(name = DEFAULT_DATABASE_NAME): Promise<IDBPDatabase<MarginDatabase>> {
  return openDB<MarginDatabase>(name, 1, {
    upgrade(database) {
      const documents = database.createObjectStore("documents", { keyPath: "id" });
      documents.createIndex("fingerprint", "fingerprint");
      documents.createIndex("lastOpenedAt", "lastOpenedAt");
      database.createObjectStore("documentState", { keyPath: "documentId" });
      database.createObjectStore("settings", { keyPath: "key" });
    },
  });
}

export type MarginDatabaseConnection = IDBPDatabase<MarginDatabase>;
