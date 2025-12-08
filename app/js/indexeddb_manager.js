// js/indexeddb_manager.js

// --- Константы для конфигурации IndexedDB ---
const DB_NAME = 'MediaCommentatorDB';
const DB_VERSION = 1;
const STORE_NAME = 'folderHandles';

/**
 * @type {IDBDatabase}
 * Глобальная переменная для хранения экземпляра открытой базы данных (синглтон).
 */
let db;

/**
 * Открывает (или создает) соединение с базой данных IndexedDB.
 * Использует синглтон-паттерн для повторного использования существующего соединения.
 * @returns {Promise<IDBDatabase>} Промис, который разрешается с объектом базы данных.
 */
function openDB() {
  return new Promise((resolve, reject) => {
    // Если соединение уже установлено, возвращаем его
    if (db) {
      resolve(db);
      return;
    }
    // Открываем соединение
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    // Обработчик ошибок
    request.onerror = (event) => {
      console.error('IndexedDB error:', event.target.error);
      reject('IndexedDB error');
    };

    // Обработчик успешного открытия
    request.onsuccess = (event) => {
      db = event.target.result;
      resolve(db);
    };

    // Обработчик для обновления структуры БД (вызывается при создании или изменении версии)
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      // Создаем хранилище объектов, если оно не существует
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

/**
 * Сохраняет дескриптор папки (folder handle) в IndexedDB.
 * @param {string} id - Уникальный идентификатор для папки (например, ее имя).
 * @param {FileSystemDirectoryHandle} handle - Дескриптор папки, который нужно сохранить.
 * @returns {Promise<void>} Промис, который разрешается после успешного сохранения.
 */
async function storeFolderHandle(id, handle) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    // Начинаем транзакцию на чтение и запись
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    // Сохраняем объект { id, handle } в хранилище. `put` обновит запись, если id уже существует.
    const request = store.put({ id, handle });

    request.onsuccess = () => resolve();
    request.onerror = (event) => {
      console.error('Error storing folder handle:', event.target.error);
      reject('Error storing folder handle');
    };
  });
}

/**
 * Извлекает дескриптор папки из IndexedDB по ее идентификатору.
 * @param {string} id - Идентификатор папки, которую нужно найти.
 * @returns {Promise<FileSystemDirectoryHandle|null>} Промис, который разрешается с дескриптором папки или null, если он не найден.
 */
async function getFolderHandle(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    // Начинаем транзакцию только на чтение
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    // Получаем запись по ключу (id)
    const request = store.get(id);

    // При успехе возвращаем поле `handle` из найденного объекта или null
    request.onsuccess = (event) => resolve(event.target.result ? event.target.result.handle : null);
    request.onerror = (event) => reject('Error getting folder handle');
  });
}