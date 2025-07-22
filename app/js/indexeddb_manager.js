// js/indexeddb_manager.js

const DB_NAME = 'MediaCommentatorDB';
const DB_VERSION = 1;
const STORE_NAME = 'folderHandles';

let db;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) {
      resolve(db);
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('IndexedDB error:', event.target.error);
      reject('IndexedDB error');
    };

    request.onsuccess = (event) => {
      db = event.target.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

async function storeFolderHandle(id, handle) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put({ id, handle });

    request.onsuccess = () => resolve();
    request.onerror = (event) => {
      console.error('Error storing folder handle:', event.target.error);
      reject('Error storing folder handle');
    };
  });
}

async function getFolderHandle(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = (event) => resolve(event.target.result ? event.target.result.handle : null);
    request.onerror = (event) => reject('Error getting folder handle');
  });
}