// Сведения о смене файлов остаются в браузере. Комментарии всегда привязаны к имени.
let folderStorageKey = null;
let knownFiles = new Map();
let saveStampsTimer;
const fileStamp = file => file.size + '/' + file.lastModified;
const stateKey = () => 'mediaCommentator.files.' + folderStorageKey;
const fileQuery = byId('fileQuery');
const fileFilter = byId('fileFilter');
const changes = byId('changes');
function saveStamps() {
  clearTimeout(saveStampsTimer);
  if (!folderStorageKey) return;
  try { localStorage.setItem(stateKey(), JSON.stringify([...knownFiles])); } catch {}
}
window.addEventListener('pagehide',saveStamps);

function setupWorkspace(folder,key,refresh) {
  if (!refresh) {
    saveStamps();
    unread.clear();
    fileQuery.value = '';
    fileFilter.value = 'all';
    folderStorageKey = key;
    knownFiles = new Map();
    if (key) {
      try { knownFiles = new Map(JSON.parse(localStorage.getItem(stateKey()) || '[]')); } catch {}
    }
  }
  byId('folderLabel').textContent = folder.name || 'Выбрать папку';
  byId('selectFolderButton').title = 'Сменить папку · ' + (folder.name || '');
  changes.hidden = true;
  syncStatus(true);
}

function filterFiles() {
  const term = fileQuery.value.trim().toLocaleLowerCase();
  const mode = fileFilter.value;
  let visible = 0;
  for (const media of mediaFiles) {
    const row = commentsData[media.name];
    const matches = mode === 'all' || (mode === 'comments' && !!row?.comments.length) ||
      (mode === 'done' && row?.completed) || (mode === 'open' && !row?.completed);
    media.item.hidden = !matches || !media.name.toLocaleLowerCase().includes(term);
    if (!media.item.hidden) visible++;
  }
  byId('noMatch').hidden = !mediaFiles.length || visible > 0;
}
fileQuery.addEventListener('input',filterFiles);
fileFilter.addEventListener('change',filterFiles);

function trackFile(media,file) {
  const stamp = fileStamp(file);
  const old = knownFiles.get(media.name);
  if (old === stamp) return;
  knownFiles.set(media.name,stamp);
  clearTimeout(saveStampsTimer);
  saveStampsTimer = setTimeout(saveStamps,500);
  if (old !== undefined) {
    media.changed.hidden = false;
    media.changed.textContent = 'Файл обновлён';
    media.item.classList.add('changed');
    if (currentMediaFile === media) showReplacement();
  }
}

function showReplacement() {
  const media = currentMediaFile;
  byId('currentTitle').textContent = media?.name || '';
  byId('currentTitle').title = media?.name || '';
  changes.hidden = !media || media.changed.hidden;
  toolbar.hidden = !mediaReady && changes.hidden;
  toolbar.querySelector('.controls').hidden = !mediaReady;
  if (changes.hidden) return;
  const alreadyOpen = media.openStamp === knownFiles.get(media.name);
  changes.firstElementChild.textContent = alreadyOpen
    ? 'Файл изменился с прошлого просмотра. Обсуждение сохранено.'
    : 'В папке появилась новая редакция файла.';
  byId('openReplacement').hidden = alreadyOpen;
}

function dismissReplacement() {
  currentMediaFile.changed.hidden = true;
  currentMediaFile.item.classList.remove('changed');
  showReplacement();
}
byId('dismissChange').addEventListener('click',dismissReplacement);
byId('openReplacement').addEventListener('click',openReplacement);
async function openReplacement() {
  if (!currentMediaFile || saving || loadingFolder || stroke || rangeDrag) return;
  await navigate(async()=>{
    const media = currentMediaFile;
    const time = isVideo() ? videoPlayer.currentTime : 0;
    media.handle = await selectedFolderHandle.getFileHandle(media.name);
    await selectMedia(media,true,time,true);
    loadMetadataForReplacement(media);
  });
}

async function loadMetadataForReplacement(media) {
  try {
    const file = await media.handle.getFile();
    const meta = await metadata(file,media.type);
    media.item.querySelector('.meta').textContent = (file.size/1048576).toFixed(2) + ' МБ · ' + meta;
  } catch { media.item.querySelector('.meta').textContent = 'Нет данных'; }
}
