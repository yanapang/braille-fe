import type { RecordDraft, RecordRepository, SavedRecord } from "../types";

const DB_NAME = "braille-inspector";
const STORE_NAME = "records";
const DB_VERSION = 2;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
      }
    };
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  callback: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const request = callback(store);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error);
  });
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `record-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeRecord(record: SavedRecord): SavedRecord {
  return {
    ...record,
    translationStandard: record.translationStandard ?? "Prototype Grade 2",
    translatorVersion: record.translatorVersion ?? "legacy-local",
    translationMode: record.translationMode ?? "prototype",
  };
}

export class LocalRecordRepository implements RecordRepository {
  async saveRecord(record: RecordDraft): Promise<SavedRecord> {
    const savedRecord: SavedRecord = {
      ...record,
      id: createId(),
      createdAt: new Date().toISOString(),
    };

    await withStore("readwrite", (store) => store.put(savedRecord));
    return savedRecord;
  }

  async listRecords(): Promise<SavedRecord[]> {
    const records = await withStore<SavedRecord[]>("readonly", (store) => store.getAll());
    return records
      .map(normalizeRecord)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async getRecord(id: string): Promise<SavedRecord | undefined> {
    const record = await withStore<SavedRecord | undefined>("readonly", (store) => store.get(id));
    return record ? normalizeRecord(record) : undefined;
  }

  async deleteRecord(id: string): Promise<void> {
    await withStore("readwrite", (store) => store.delete(id));
  }
}
