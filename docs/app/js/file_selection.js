const selectFolderButton = document.getElementById('selectFolderButton');
const refreshButton = document.getElementById('refreshButton');
const permissionBanner = document.getElementById('permission-banner');
const grantPermissionButton = document.getElementById('grantPermissionButton');
let pendingFolderHandle = null;
let activeHash = '';

function hidePermission() {
  permissionBanner.style.display = 'none';
  pendingFolderHandle = null;
}

async function navigate(action) {
  if (loadingFolder || saving || rangeDrag) {
    history.replaceState(null, '', location.pathname + location.search + activeHash);
    return;
  }
  loadingFolder = true;
  updateControls();
  try {
    await action();
  } catch (error) {
    if (error.name !== 'AbortError') {
      message(uiText('Не удалось открыть папку. ') + error.message, true);
      loadingStatus.textContent = '';
    }
    history.replaceState(null, '', location.pathname + location.search + activeHash);
  } finally {
    loadingFolder = false;
    updateControls();
  }
}

// Старые ссылки по имени сохраняются. Одноимённым папкам назначаем отдельные ключи.
async function folderKey(folder) {
  let key = folder.name;
  for (let n = 2; ; n++) {
    const saved = await getFolderHandle(key);
    if (!saved || await folder.isSameEntry(saved)) {
      await storeFolderHandle(key, folder);
      return key;
    }
    key = folder.name + ' (' + n + ')';
  }
}

selectFolderButton.addEventListener('click', () => navigate(async () => {
  if (!allowDiscard()) return;
  if (!window.showDirectoryPicker) throw Error(uiText('Откройте программу в Chrome или Edge на компьютере.'));
  const folder = await window.showDirectoryPicker({mode:'readwrite'});
  let key = null;
  try { key = await folderKey(folder); } catch (error) { console.warn(error); }
  await loadFolder(folder,false,key);
  hidePermission();
  try {
    if (!key) throw Error(uiText('Нет ключа папки'));
    activeHash = '#folder=' + encodeURIComponent(key);
    history.pushState(null, '', activeHash);
  } catch {
    activeHash = '';
    history.replaceState(null, '', location.pathname + location.search);
    message(uiText('Папка открыта. Браузер не смог запомнить ссылку на неё.'), true);
  }
}));

refreshButton.addEventListener('click', () => navigate(async () => {
  if (!selectedFolderHandle) return;
  refreshButton.classList.add('refreshing');
  try { await loadFolder(selectedFolderHandle,true); }
  finally { refreshButton.classList.remove('refreshing'); }
}));

function initializeFromUrl() {
  const hash = location.hash;
  if (hash === activeHash && !pendingFolderHandle) return;
  navigate(async () => {
    hidePermission();
    if (!hash.startsWith('#folder=') || !allowDiscard()) {
      history.replaceState(null, '', location.pathname + location.search + activeHash);
      return;
    }
    const key = decodeURIComponent(hash.slice(8));
    const folder = await getFolderHandle(key);
    if (!folder) throw Error(uiText('Выберите «') + key + uiText('» вручную.'));
    if (await folder.queryPermission({mode:'readwrite'}) === 'granted') {
      await loadFolder(folder,false,key);
      activeHash = hash;
    } else {
      pendingFolderHandle = folder;
      document.getElementById('permission-text').textContent = uiText('Разрешите доступ к папке «') + key + uiText('».');
      permissionBanner.style.display = 'block';
    }
  });
}

grantPermissionButton.addEventListener('click', () => navigate(async () => {
  const folder = pendingFolderHandle;
  if (!folder || !allowDiscard()) return;
  if (await folder.requestPermission({mode:'readwrite'}) !== 'granted') {
    hidePermission();
    throw Error(uiText('Доступ запрещён. Выберите папку вручную.'));
  }
  await loadFolder(folder,false,decodeURIComponent(location.hash.slice(8)));
  activeHash = location.hash;
  hidePermission();
}));

window.addEventListener('DOMContentLoaded', () => {
  updateControls();
  initializeFromUrl();
});
window.addEventListener('hashchange', initializeFromUrl);
