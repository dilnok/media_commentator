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
  byId('folderLabel').textContent = folder.name || uiText('Выбрать папку');
  byId('selectFolderButton').title = uiText('Сменить папку · ') + (folder.name || '');
  stopReplacementTimer();
  changes.hidden = true;
  resetReplacementSummary(refresh);
  syncStatus(true);
}

function filterFiles(animate=false) {
  const before = animate && motion.enabled() && motion.rows(mediaList.parentElement,motion.files());
  const term = fileQuery.value.trim().toLocaleLowerCase();
  const mode = fileFilter.value;
  let visible = 0;
  for (const media of mediaFiles) {
    const row = commentsData[media.name];
    const matches = mode === 'all' || (mode === 'comments' && !!row?.comments.length) ||
      (mode === 'done' && row?.completed) || (mode === 'open' && !row?.completed);
    media.item.hidden = updatedOnly ? !replacedNames.has(media.name)
      : !matches || !media.name.toLocaleLowerCase().includes(term);
    if (!media.item.hidden) visible++;
  }
  byId('noMatch').hidden = !mediaFiles.length || visible > 0;
  updateFileNavigation();
  if (before) motion.rearrange(before,motion.files());
}
function applyFileFilters() {
  if (updatedOnly) setUpdatedOnly(false);
  else filterFiles(true);
}
fileQuery.addEventListener('input',applyFileFilters);
fileFilter.addEventListener('change',applyFileFilters);

function trackFile(media,file) {
  const stamp = fileStamp(file);
  const old = knownFiles.get(media.name);
  if (old === stamp) return;
  knownFiles.set(media.name,stamp);
  clearTimeout(saveStampsTimer);
  saveStampsTimer = setTimeout(saveStamps,500);
  if (old !== undefined) {
    replacedNames.add(media.name);
    markReplacement(media);
    motion.wave(media.item);
    updateReplacementSummary();
    if (updatedOnly) filterFiles();
    if (currentMediaFile === media) showReplacement();
    return true;
  }
}

let replacementTimer;
let replacementFade;
function stopReplacementTimer() {
  clearTimeout(replacementTimer);
  replacementFade?.cancel();
  replacementFade = null;
}
function fadeReplacement(manual = false) {
  stopReplacementTimer();
  if (changes.hidden || !currentMediaFile) return;
  const media = currentMediaFile;
  const animation = changes.animate([
    {opacity:1, height:changes.offsetHeight + 'px', overflow:'hidden'},
    {opacity:0, height:'0px', paddingBlock:'0px', overflow:'hidden'}
  ],{duration:motion.enabled() ? 200 : 0,easing:'ease-out',fill:'forwards'});
  replacementFade = animation;
  animation.onfinish = () => {
    if (replacementFade !== animation || currentMediaFile !== media) return;
    stopReplacementTimer();
    if (manual || media.openStamp === knownFiles.get(media.name)) dismissReplacement();
    else changes.hidden = true;
  };
}
function scheduleReplacementTimer() {
  stopReplacementTimer();
  if (changes.hidden || !mediaReady || document.hidden || changes.matches(':focus-within,:hover')) return;
  replacementTimer = setTimeout(()=>{
    if (document.hidden || !mediaReady || changes.hidden) return;
    fadeReplacement();
  },5000);
}
changes.addEventListener('mouseenter',stopReplacementTimer);
changes.addEventListener('mouseleave',()=>{ if (!replacementFade) scheduleReplacementTimer(); });
changes.addEventListener('focusin',stopReplacementTimer);
changes.addEventListener('focusout',()=>queueMicrotask(()=>{ if (!replacementFade) scheduleReplacementTimer(); }));
document.addEventListener('visibilitychange',scheduleReplacementTimer);

function showReplacement() {
  stopReplacementTimer();
  const media = currentMediaFile;
  byId('currentTitle').textContent = media?.name || '';
  byId('currentTitle').title = media?.name || '';
  changes.hidden = !media || media.changed.hidden;
  updatePlayerControls();
  if (changes.hidden) return;
  const alreadyOpen = media.openStamp === knownFiles.get(media.name);
  changes.firstElementChild.textContent = alreadyOpen
    ? uiText('Файл изменился с прошлого просмотра. Обсуждение сохранено.')
    : uiText('В папке появилась новая редакция файла.');
  byId('openReplacement').hidden = alreadyOpen;
  scheduleReplacementTimer();
}

function dismissReplacement() {
  replacedNames.delete(currentMediaFile.name);
  markReplacement(currentMediaFile);
  updateReplacementSummary();
  filterFiles();
  showReplacement();
}
byId('dismissChange').addEventListener('click',()=>fadeReplacement(true));
byId('openReplacement').addEventListener('click',openReplacement);
async function openReplacement() {
  if (!currentMediaFile || saving || loadingFolder || stroke || rangeDrag) return;
  await navigate(async()=>{
    const media = currentMediaFile;
    const time = isVideo() ? videoPlayer.currentTime : 0;
    media.handle = await selectedFolderHandle.getFileHandle(media.name);
    await selectMedia(media,true,time,true);
  });
}
