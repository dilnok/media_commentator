// file_selection.js

const selectFolderButton = document.getElementById('selectFolderButton');
const refreshButton = document.getElementById('refreshButton');

// --- Элементы для панели разрешений ---
const permissionBanner = document.getElementById('permission-banner');
const grantPermissionButton = document.getElementById('grantPermissionButton');
let pendingFolderHandle = null; // Для хранения хэндла в ожидании клика пользователя

selectFolderButton.addEventListener('click', async () => {
  try {
    // 1. Пользователь выбирает папку
    const handle = await window.showDirectoryPicker();

    // 2. Сохраняем хэндл, обновляем URL
    const folderId = handle.name;
    await storeFolderHandle(folderId, handle);
 
    const newUrl = new URL(window.location);
    // Используем хэш (#) вместо параметра запроса (?), чтобы избежать проблем с ярлыками для локальных файлов.
    newUrl.hash = 'folder=' + encodeURIComponent(folderId);
    history.pushState({ path: newUrl.href }, '', newUrl.href);
 
    // 3. Загружаем файлы из новой папки
    selectedFolderHandle = handle;
    document.title = `${selectedFolderHandle.name}`;
    await loadMediaFiles();
  } catch (error) {
    // Пользователь, скорее всего, отменил выбор
    if (error.name !== 'AbortError') {
      console.error('Ошибка при выборе папки:', error);
    }
  }
});

refreshButton.addEventListener('click', async () => {
  if (selectedFolderHandle) {
    await loadMediaFiles();
  }
});

/**
 * Флаг для предотвращения многократного запуска функции инициализации.
 */
let isInitializing = false;

/**
 * Проверяет URL на наличие хэша папки и пытается ее загрузить.
 */
async function initializeFromUrl() {
  if (isInitializing) return;
  isInitializing = true;

  try {
    const hash = window.location.hash;
    if (!hash.startsWith('#folder=')) {
      return;
    }

    const folderId = decodeURIComponent(hash.substring('#folder='.length));

    // Если эта папка уже открыта, ничего не делаем.
    if (selectedFolderHandle && selectedFolderHandle.name === folderId) {
      return;
    }

    const handle = await getFolderHandle(folderId);
    if (!handle) {
      console.warn(`Папка "${folderId}" не найдена в хранилище. Выберите ее вручную, чтобы сохранить для будущих запусков.`);
      return;
    }

    // Проверяем статус разрешения, не запрашивая его.
    const permissionStatus = await handle.queryPermission({ mode: 'readwrite' });

    if (permissionStatus === 'granted') {
      // Разрешение уже есть, загружаем напрямую.
      console.log(`Разрешение для папки "${folderId}" уже есть. Загрузка...`);
      selectedFolderHandle = handle;
      document.title = `${selectedFolderHandle.name}`;
      await loadMediaFiles();
    } else if (permissionStatus === 'prompt') {
      // Нужно запросить разрешение через клик пользователя.
      console.log(`Требуется разрешение для папки "${folderId}". Ожидание действия пользователя.`);
      pendingFolderHandle = handle; // Сохраняем хэндл
      permissionBanner.querySelector('#permission-text').textContent = `Для доступа к папке "${folderId}" требуется ваше разрешение.`;
      permissionBanner.style.display = 'block';
    } else {
      // Доступ запрещен.
      console.error(`Доступ к папке "${folderId}" запрещен.`);
      alert(`Доступ к папке "${folderId}" был ранее запрещен. Чтобы разрешить доступ, вам может потребоваться сбросить разрешения для этого сайта в настройках браузера.`);
    }
  } catch (error) {
    console.error('Ошибка при инициализации из URL:', error);
  } finally {
    isInitializing = false;
  }
}

/**
 * Обработчик для кнопки "Разрешить доступ".
 */
grantPermissionButton.addEventListener('click', async () => {
  if (!pendingFolderHandle) return;

  try {
    // Теперь можно запросить разрешение, так как это действие пользователя.
    const permission = await pendingFolderHandle.requestPermission({ mode: 'readwrite' });
    if (permission === 'granted') {
      permissionBanner.style.display = 'none'; // Прячем панель
      selectedFolderHandle = pendingFolderHandle;
      document.title = `Медиа Комментатор - ${selectedFolderHandle.name}`;
      pendingFolderHandle = null; // Очищаем ожидающий хэндл
      await loadMediaFiles();
    } else {
      alert('Вы не предоставили разрешение на доступ к папке.');
    }
  } catch (error) {
    console.error('Ошибка при запросе разрешения:', error);
    alert('Произошла ошибка при запросе разрешения.');
  }
});

// --- Инициализация приложения ---

// Обработчик изменения хэша в URL.
const handleHashChange = () => {
    // Прячем панель и сбрасываем состояние при навигации.
    permissionBanner.style.display = 'none';
    pendingFolderHandle = null;
    initializeFromUrl();
};

// Запускаем инициализацию после загрузки страницы.
window.addEventListener('DOMContentLoaded', () => {
    // Небольшая задержка для надежности, на случай если браузер применяет хэш с опозданием.
    setTimeout(initializeFromUrl, 100);
});

// Слушаем изменения в URL для навигации.
window.addEventListener('hashchange', handleHashChange);
