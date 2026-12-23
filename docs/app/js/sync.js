// Не трогаем проигрыватель, пока перечитываем обсуждения из общей папки.
let syncGeneration = 0;
let readingUpdates = false;
let mediaCursor = 0;
const unread = new Map();

function syncStatus(ok) {
  const status = byId('syncState');
  status.hidden = !selectedFolderHandle;
  status.textContent = ok ? uiText('Автообновление') : uiText('Нет доступа');
  status.classList.toggle('offline',!ok);
  status.title = ok ? uiText('Проверка папки каждые 5 секунд') : uiText('Не удалось прочитать папку. Проверьте доступ.');
}

function updateUnread() {
  for (const media of mediaFiles) {
    const count = unread.get(media.name)?.size || 0;
    media.item.classList.toggle('unread',!!count);
    if (count > (media.lastUnread || 0)) motion.pulse(media.count);
    media.lastUnread = count;
  }
  const button = byId('newReplies');
  const count = unread.get(currentMediaFile?.name)?.size || 0;
  button.textContent = uiText('Новые · ') + count;
  button.hidden = !count;
}

byId('newReplies').addEventListener('click',()=>{
  if (!currentMediaFile) return;
  const name = currentMediaFile.name;
  const first = commentsData[name]?.comments.find(c => unread.get(name)?.has(commentKey(c)));
  if (first) scrollToNote(first);
  unread.delete(name);
  updateUnread();
});

function collectUnread(oldRows,rows) {
  for (const name of unread.keys()) if (!rows[name]) unread.delete(name);
  for (const [name,row] of Object.entries(rows)) {
    const known = new Set(oldRows[name]?.comments.map(commentKey));
    const prior = unread.get(name);
    const fresh = new Set();
    for (const c of row.comments) {
      const key = commentKey(c);
      if (prior?.has(key) || !known.has(key)) fresh.add(key);
    }
    if (fresh.size) unread.set(name,fresh);
    else unread.delete(name);
  }
}

function equalDocuments(a,b) {
  if (a.documents.size !== b.documents.size || a.invalid.size !== b.invalid.size) return false;
  for (const key of a.invalid) if (!b.invalid.has(key)) return false;
  for (const [name,data] of a.documents) {
    if (JSON.stringify(data) !== JSON.stringify(b.documents.get(name))) return false;
  }
  return true;
}

async function checkFolderUpdates() {
  const original = reviewStore;
  const generation = syncGeneration;
  const busy = () => saving || loadingFolder || rangeDrag || stroke || resizing || pan;
  if (!original || busy() || readingUpdates) return;
  readingUpdates = true;
  try {
    const next = new ReviewStore(original.folder);
    next.pendingCreation = original.pendingCreation;
    const handles = new Map();
    const background = document.hidden;
    if (background) {
      // Для фоновой проверки нужны только имена и свойства медиа.
      for await (const entry of original.folder.values()) {
        if (entry.kind === 'file') handles.set(entry.name,entry);
      }
    } else await next.load(handles);
    if (original !== reviewStore || generation !== syncGeneration || busy()) return;
    // При неполной синхронизации JSON сохраняем последнюю читаемую копию на экране.
    for (const file of next.invalid) {
      if (original.documents.has(file)) next.documents.set(file,original.documents.get(file));
    }
    if (!background && !equalDocuments(original,next)) {
      const rows = next.byMedia();
      collectUnread(commentsData,rows);
      reviewStore = next;
      commentsData = rows;
      folderWarning.textContent = next.invalid.size ? uiText('Не удалось прочитать: ') + [...next.invalid].join(', ') : '';
      updateListState();
      renderComments(true);
      redrawAllRegions();
    }
    syncStatus(true);

    // Для больших папок обходим файлы порциями, открытый проверяем каждый раз.
    const files = mediaFiles;
    const batch = new Set(currentMediaFile ? [currentMediaFile] : []);
    for (let i=0;i<Math.min(24,files.length);i++) batch.add(files[mediaCursor++ % files.length]);
    let replaced = false;
    await Promise.all([...batch].map(async media => {
      const handle = handles.get(media.name);
      if (!handle) return;
      try {
        const file = await handle.getFile();
        if (generation !== syncGeneration || files !== mediaFiles || busy()) return;
        media.handle = handle;
        if (trackFile(media,file)) replaced = true;
      } catch (error) {
        if (error.name === 'NotAllowedError') throw error;
      }
    }));
    if (files === mediaFiles && replaced && alertsEnabled) playAlert();
  } catch (error) {
    if (generation === syncGeneration) syncStatus(false);
    console.warn(uiText('Проверка папки'),error);
  } finally { readingUpdates = false; }
}

setInterval(checkFolderUpdates,5000);
window.addEventListener('focus',checkFolderUpdates);
document.addEventListener('visibilitychange',()=>{ if (!document.hidden) checkFolderUpdates(); });
