let mediaFiles = [];
let currentMediaFile = null;
let selectedFolderHandle = null;
let loadingFolder = false;
let mediaReady = false;
let previewUrl = null;
let hovered = null;
let selection = 0;
const mediaList = document.getElementById('mediaList');
const videoPlayer = document.getElementById('videoPlayer');
const imageViewer = document.getElementById('imageViewer');
const commentCanvas = document.getElementById('commentCanvas');
const ctx = commentCanvas.getContext('2d');
const loadingStatus = document.getElementById('loadingStatus');
const folderWarning = document.getElementById('folderWarning');
const emptyView = document.getElementById('emptyView');
const mediaContainer = document.querySelector('.media-container');
const toolbar = document.querySelector('.toolbar');

function isVideoFile(name) { return /\.(mp4|avi|mkv)$/i.test(name); }

async function loadFolder(folder, refresh = false, key = refresh ? folderStorageKey : null) {
  syncGeneration++;
  const store = new ReviewStore(folder);
  const files = [];
  loadingStatus.textContent = uiText('Анализ папки…');
  const entries = new Map();
  await store.load(entries);
  for (const entry of entries.values()) {
    if (entry.kind !== 'file') continue;
    if (!isVideoFile(entry.name) && !/\.(jpe?g|png|gif)$/i.test(entry.name)) continue;
    files.push({name:entry.name, handle:entry, type:isVideoFile(entry.name) ? 'video' : 'image'});
  }
  files.sort((a,b) => a.name.localeCompare(b.name, 'ru', {numeric:true}));
  const previous = refresh ? files.find(file => file.name === currentMediaFile?.name) : null;
  if (refresh && !previous && !allowDiscard()) {
    loadingStatus.textContent = uiText('Обновление отменено');
    return false;
  }
  const restore = previous && isVideo() ? videoPlayer.currentTime : 0;
  selectedFolderHandle = folder;
  reviewStore = store;
  commentsData = store.byMedia();
  mediaFiles = files;
  folderWarning.textContent = store.invalid.size ? uiText('Не удалось прочитать: ') + [...store.invalid].join(', ') +
    uiText('. Проверьте файлы и нажмите «Обновить».') : '';
  mediaList.replaceChildren(...files.map(createMediaListItem));
  setupWorkspace(folder,key,refresh);
  const selected = previous || files[0];
  if (selected) {
    // При автоматическом открытии показываем первый кадр без запуска звука.
    await selectMedia(selected, !!previous, restore);
    if (!previous) mediaList.parentElement.scrollTop = 0;
  } else {
    clearDraft();
    setExpanded(false);
    resetMedia();
    renderComments();
    filterFiles();
    emptyView.textContent = uiText('В этой папке нет поддерживаемых медиафайлов');
  }
  updateControls();
  loadMetadata(files);
  return true;
}

function createMediaListItem(media) {
  const li = document.createElement('li');
  li.className = 'media-item';
  li.title = media.name;
  li.innerHTML = uiText('<button class="checkmark-button" title="Выполнено"></button>') +
    '<div class="media-info-container"><strong></strong><div class="metadata-line">' +
    uiText('<span class="meta">Чтение…</span><span class="comment-count"></span></div></div>');
  li.querySelector('strong').textContent = media.name;
  const icon = document.createElement('span');
  icon.className = 'file-icon';
  icon.innerHTML = media.type === 'video' ? '<svg viewBox="0 0 24 24"><path d="M7 5h10C21 5 21 5 21 9v6c0 4 0 4-4 4H7c-4 0-4 0-4-4V9c0-4 0-4 4-4Z"/><path d="M10 9l5 3-5 3z"/></svg>' :
    '<svg viewBox="0 0 24 24"><path d="M7 4h10c4 0 4 0 4 4v8c0 4 0 4-4 4H7c-4 0-4 0-4-4V8c0-4 0-4 4-4Z"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="15" cy="9" r="1"/></svg>';
  li.prepend(icon);
  media.changed = document.createElement('span');
  media.changed.className = 'change-label';
  media.changed.hidden = true;
  li.querySelector('.media-info-container').append(media.changed);
  media.item = li;
  media.check = li.querySelector('button');
  media.check.innerHTML = motion.checkSvg;
  media.count = li.querySelector('.comment-count');
  media.check.addEventListener('click', event => {
    event.stopPropagation();
    persist(() => reviewStore.complete(media.name, !commentsData[media.name]?.completed));
  });
  li.addEventListener('click', () => chooseMedia(media));
  return li;
}

function chooseMedia(media, discard = false) {
  if (!media || loadingFolder || saving || rangeDrag || stroke || pan) return;
  if (currentMediaFile === media && mediaReady) {
    if (media.openStamp !== knownFiles.get(media.name)) openReplacement();
    return;
  }
  if (!discard && currentMediaFile !== media && hasDraft()) {
    if (overlayActive()) return confirmFileSwitch(media);
    if (!allowDiscard()) return;
  }
  const pause = overlayActive() && (!isVideo() || videoPlayer.paused);
  selectMedia(media, currentMediaFile === media, pause ? 0 : null);
  media.item.scrollIntoView({block:'nearest'});
}

function updateListState() {
  for (const media of mediaFiles) {
    const row = commentsData[media.name];
    const wasDone = media.check.getAttribute('aria-pressed');
    media.check.setAttribute('aria-pressed',String(!!row?.completed));
    media.check.setAttribute('aria-label',uiText('Выполнено · ') + media.name);
    media.item.classList.toggle('completed', !!row?.completed);
    if (wasDone !== null && (wasDone==='true') !== !!row?.completed)
      motion.status(media.check,!!row?.completed);
    media.item.classList.toggle('selected', media === currentMediaFile);
    if (wasDone===null) media.count.textContent = row?.comments.length || '';
    else motion.count(media.count,row?.comments.length || '');
  }
  filterFiles();
}

// Не открываем одновременно все тяжёлые файлы в папке.
async function loadMetadata(files) {
  let next = 0, finished = 0, failed = 0;
  loadingStatus.textContent = files.length ? uiText('Чтение данных…') : uiText('Медиафайлы не найдены');
  async function worker() {
    while (files === mediaFiles && next < files.length) {
      const media = files[next++];
      const label = media.item.querySelector('.meta');
      try {
        const file = await media.handle.getFile();
        if (files !== mediaFiles) return;
        trackFile(media,file);
        const info = await metadata(file,media.type);
        if (fileStamp(file) === knownFiles.get(media.name)) {
          label.textContent = (file.size / 1048576).toFixed(2) + uiText(' МБ · ') + info;
          if (label.offsetWidth) motion.appear(label,200);
        }
      } catch {
        label.textContent = uiText('Не удалось прочитать данные');
        failed++;
      }
      if (files !== mediaFiles) return;
      finished++;
      loadingStatus.textContent = finished < files.length ? uiText('Загружено ') + finished + uiText(' из ') + files.length :
        uiText('Файлов: ') + files.length + (failed ? uiText(' · Ошибок: ') + failed : '');
    }
  }
  await Promise.all(Array.from({length:Math.min(4,files.length)}, worker));
}

function dimensions(element,video) {
  if (!video) return element.naturalWidth + '×' + element.naturalHeight;
  const sec = Math.floor(element.duration);
  const duration = Number.isFinite(sec) ? ' · ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2,'0') : '';
  return element.videoWidth + '×' + element.videoHeight + duration;
}

function metadata(file, type) {
  return new Promise((resolve, reject) => {
    const video = type === 'video';
    const element = document.createElement(video ? 'video' : 'img');
    const url = URL.createObjectURL(file);
    const timer = setTimeout(() => finish(), 15000);
    function finish(info) {
      clearTimeout(timer);
      element.onerror = element.onloadedmetadata = element.onload = null;
      element.removeAttribute('src');
      URL.revokeObjectURL(url);
      if (info) resolve(info);
      else reject(Error(uiText('Нет метаданных')));
    }
    element.onerror = () => finish();
    if (video) element.preload = 'metadata';
    element[video ? 'onloadedmetadata' : 'onload'] = () => finish(dimensions(element,video));
    element.src = url;
  });
}

function resetMedia() {
  motion.stopView();
  toolbar.querySelector(':scope > .marker')?.remove();
  resetInk();
  selection++;
  hidePlayer();
  if (!commentInput.value && !currentRegion) message('');
  currentMediaFile = null;
  showReplacement();
  mediaReady = false;
  hovered = null;
  videoPlayer.pause();
  for (const element of [videoPlayer, imageViewer]) {
    element.onerror = element.onload = element.onloadeddata = null;
    element.style.display = 'none';
    element.style.width = '';
    element.removeAttribute('src');
  }
  videoPlayer.load();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  toolbar.hidden = commentCanvas.hidden = true;
  emptyView.hidden = false;
  emptyView.textContent = uiText('Открываем файл…');
  cancelStroke();
  selectTool(null);
  resetTransform();
}

async function selectMedia(media, keepDraft = false, restoreTime = null, replacing = false) {
  const previous = currentMediaFile;
  if (!keepDraft) clearDraft();
  resetMedia();
  const version = selection;
  currentMediaFile = media;
  if (!keepDraft) {
    unread.delete(media.name);
    commentsList.scrollTop = 0;
  }
  renderComments();
  updateListState();
  if (!overlayActive()) motion.shift(previous?.item,media.item);
  updateControls();
  const video = media.type === 'video';
  const element = video ? videoPlayer : imageViewer;
  const fail = () => {
    if (selection !== version) return;
    mediaReady = false;
    hidePlayer();
    element.style.display = 'none';
    commentCanvas.hidden = true;
    media.openStamp = null;
    showReplacement();
    emptyView.hidden = false;
    emptyView.textContent = uiText('Не удалось открыть «') + media.name + uiText('». Проверьте формат и доступ к файлу.');
    updateControls();
  };
  try {
    const file = await media.handle.getFile();
    if (selection !== version) return;
    trackFile(media,file);
    media.openStamp = fileStamp(file);
    showReplacement();
    element.onerror = fail;
    element[video ? 'onloadeddata' : 'onload'] = () => {
      if (selection !== version) return;
      emptyView.hidden = true;
      element.style.display = 'block';
      mediaReady = true;
      commentCanvas.hidden = false;
      media.item.querySelector('.meta').textContent = (file.size / 1048576).toFixed(2) + uiText(' МБ · ') + dimensions(element,video);
      if (replacing && media.openStamp === knownFiles.get(media.name)) dismissReplacement();
      else showReplacement();
      resetTransform();
      showPlayer(restoreTime);
      resizeCanvasToMedia();
      motion.appear(mediaContainer,135);
      updateControls();
    };
    previewUrl = URL.createObjectURL(file);
    element.src = previewUrl;
    if (video && restoreTime == null && !commentInput.value && !currentRegion) videoPlayer.play().catch(() => {});
  } catch { fail(); }
}
