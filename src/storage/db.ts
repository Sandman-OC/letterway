// One IndexedDB store of keyed values. Everything the app keeps stays in the
// device's own storage; nothing is sent anywhere.

const DB_NAME = 'writing-wizard-remake';
const STORE = 'kv';

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}

function run<T>(mode: IDBTransactionMode, body: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = body(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export function getValue<T>(key: string): Promise<T | undefined> {
  return run('readonly', (s) => s.get(key) as IDBRequest<T | undefined>);
}

export function setValue(key: string, value: unknown): Promise<IDBValidKey> {
  return run('readwrite', (s) => s.put(value, key));
}

export function deleteValue(key: string): Promise<undefined> {
  return run('readwrite', (s) => s.delete(key));
}

/** Every key and value whose key starts with `prefix`. */
export function entries<T>(prefix: string): Promise<[string, T][]> {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const found: [string, T][] = [];
        const req = tx.objectStore(STORE).openCursor(IDBKeyRange.bound(prefix, `${prefix}￿`));
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) return;
          found.push([String(cursor.key), cursor.value as T]);
          cursor.continue();
        };
        tx.oncomplete = () => resolve(found);
        tx.onerror = () => reject(tx.error);
      }),
  );
}

export interface Change {
  key: string;
  /** The new value, or undefined to delete the key. */
  value: unknown;
}

/**
 * Applies every change in one transaction, so a restore that fails half way
 * leaves the device as it was rather than half replaced.
 */
export function applyChanges(changes: Change[]): Promise<void> {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        for (const c of changes) {
          if (c.value === undefined) store.delete(c.key);
          else store.put(c.value, c.key);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

/**
 * Asks the browser not to clear this app's storage when space runs low.
 * Safari grants it to apps added to the Home Screen.
 */
export async function requestPersistence(): Promise<'kept' | 'may-be-cleared' | 'unknown'> {
  if (!navigator.storage?.persist) return 'unknown';
  if (await navigator.storage.persisted()) return 'kept';
  return (await navigator.storage.persist()) ? 'kept' : 'may-be-cleared';
}
