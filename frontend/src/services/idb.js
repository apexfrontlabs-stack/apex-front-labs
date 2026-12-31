import { ApiError } from './errors';

const DB_NAME = 'apexfrontlabs_files_v1';
const DB_VERSION = 1;
const STORE_NAME = 'files';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(
      new ApiError('IndexedDB is unavailable in this browser. Uploaded files cannot be persisted.', {
        code: 'IDB_UNAVAILABLE',
        status: 500,
      })
    );
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(
        new ApiError('Failed to open local file storage (IndexedDB).', {
          code: 'IDB_OPEN_FAILED',
          status: 500,
        })
      );
    };
  });

  return dbPromise;
}

export async function putFileRecord(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => {
      const err = req.error;
      if (err?.name === 'QuotaExceededError') {
        reject(
          new ApiError('IndexedDB storage is full. Delete unused images or archives and retry.', {
            code: 'STORAGE_FULL',
            status: 507,
          })
        );
      } else {
        reject(
          new ApiError('Could not save file to local IndexedDB storage.', {
            code: 'IDB_WRITE_FAILED',
            status: 500,
          })
        );
      }
    };
  });
}

export async function getFileRecord(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () =>
      reject(
        new ApiError('Could not read file from local IndexedDB storage.', {
          code: 'IDB_READ_FAILED',
          status: 500,
        })
      );
  });
}

export async function deleteFileRecord(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = () =>
      reject(
        new ApiError('Could not delete file from local IndexedDB storage.', {
          code: 'IDB_DELETE_FAILED',
          status: 500,
        })
      );
  });
}

export async function clearAllFiles() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.clear();
    req.onsuccess = () => resolve(true);
    req.onerror = () =>
      reject(
        new ApiError('Could not clear local IndexedDB storage.', {
          code: 'IDB_CLEAR_FAILED',
          status: 500,
        })
      );
  });
}

export function isIdbUrl(url) {
  return typeof url === 'string' && url.startsWith('idb://');
}

export function extractIdbId(url) {
  return isIdbUrl(url) ? url.slice('idb://'.length) : '';
}

const objectUrlCache = new Map();

export async function resolveMediaUrl(url) {
  if (!url) return null;
  if (!isIdbUrl(url)) return url;
  const id = extractIdbId(url);
  if (objectUrlCache.has(id)) {
    return objectUrlCache.get(id);
  }
  const record = await getFileRecord(id);
  if (!record?.blob) return null;
  const objectUrl = URL.createObjectURL(record.blob);
  objectUrlCache.set(id, objectUrl);
  return objectUrl;
}

export function revokeMediaCache() {
  objectUrlCache.forEach((objectUrl) => {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // ignore revoke errors
    }
  });
  objectUrlCache.clear();
}
