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

async function loadFolder(folder, refresh = false) {
  const store = new ReviewStore(folder);
  const files = [];
  loadingStatus.textContent = 'Анализ папки…';
  await store.load();
  for await (const entry of folder.values()) {
    if (entry.kind !== 'file') continue;
    if (!isVideoFile(entry.name) && !/\.(jpe?g|png|gif)$/i.test(entry.name)) continue;
    files.push({name:entry.name, handle:entry, type:isVideoFile(entry.name) ? 'video' : 'image'});
  }
  files.sort((a,b) => a.name.localeCompare(b.name, 'ru', {numeric:true}));
  const previous = refresh ? files.find(file => file.name === currentMediaFile?.name) : null;
  if (refresh && !previous && !allowDiscard()) {
    loadingStatus.textContent = 'Обновление отменено';
    return false;
  }
  const restore = previous && isVideo() ? videoPlayer.currentTime : 0;
  selectedFolderHandle = folder;
  document.title = folder.name + ' · Медиа Комментатор 2.6';
  reviewStore = store;
  commentsData = store.byMedia();
  mediaFiles = files;
  folderWarning.textContent = store.invalid.size ? 'Не удалось прочитать: ' + [...store.invalid].join(', ') +
    '. Проверьте файлы и нажмите «Обновить».' : '';
  mediaList.replaceChildren(...files.map(createMediaListItem));
  const selected = previous || files[0];
  if (selected) {
    // При автоматическом открытии показываем первый кадр без запуска звука.
    await selectMedia(selected, !!previous, restore);
    if (!previous) mediaList.parentElement.scrollTop = 0;
  } else {
    clearDraft();
    resetMedia();
    renderComments();
    emptyView.textContent = 'В этой папке нет поддерживаемых медиафайлов';
  }
  updateControls();
  loadMetadata(files);
  return true;
}

function createMediaListItem(media) {
  const li = document.createElement('li');
  li.className = 'media-item';
  li.title = media.name;
  li.innerHTML = '<button class="checkmark-button" title="Выполнено"></button>' +
    '<div class="media-info-container"><strong></strong><div class="metadata-line">' +
    '<span class="meta">Чтение…</span><span class="comment-count"></span></div></div>';
  li.querySelector('strong').textContent = media.name;
  media.item = li;
  media.check = li.querySelector('button');
  media.count = li.querySelector('.comment-count');
  media.check.addEventListener('click', event => {
    event.stopPropagation();
    persist(() => reviewStore.complete(media.name, !commentsData[media.name]?.completed));
  });
  li.addEventListener('click', () => {
    if (loadingFolder || saving || rangeDrag || (currentMediaFile === media && mediaReady)) return;
    if (currentMediaFile !== media && !allowDiscard()) return;
    selectMedia(media, currentMediaFile === media);
  });
  return li;
}

function updateListState() {
  for (const media of mediaFiles) {
    const row = commentsData[media.name];
    media.check.textContent = row?.completed ? '✔️' : '☐';
    media.item.classList.toggle('completed', !!row?.completed);
    media.item.classList.toggle('selected', media === currentMediaFile);
    media.count.textContent = row?.comments.length || '';
  }
}

// Не открываем одновременно все тяжёлые файлы в папке.
async function loadMetadata(files) {
  let next = 0, finished = 0, failed = 0;
  loadingStatus.textContent = files.length ? 'Чтение данных…' : 'Медиафайлы не найдены';
  async function worker() {
    while (files === mediaFiles && next < files.length) {
      const media = files[next++];
      const label = media.item.querySelector('.meta');
      try {
        const file = await media.handle.getFile();
        if (files !== mediaFiles) return;
        label.textContent = (file.size / 1048576).toFixed(2) + ' МБ · ' + await metadata(file, media.type);
      } catch {
        label.textContent = 'Не удалось прочитать данные';
        failed++;
      }
      if (files !== mediaFiles) return;
      finished++;
      loadingStatus.textContent = finished < files.length ? 'Загружено ' + finished + ' из ' + files.length :
        'Файлов: ' + files.length + (failed ? ' · Ошибок: ' + failed : '');
    }
  }
  await Promise.all(Array.from({length:Math.min(4,files.length)}, worker));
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
      else reject(Error('Нет метаданных'));
    }
    element.onerror = () => finish();
    if (video) {
      element.preload = 'metadata';
      element.onloadedmetadata = () => {
        const sec = Math.floor(element.duration);
        const duration = Number.isFinite(sec) ? ' · ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2,'0') : '';
        finish(element.videoWidth + '×' + element.videoHeight + duration);
      };
    } else element.onload = () => finish(element.naturalWidth + '×' + element.naturalHeight);
    element.src = url;
  });
}

function resetMedia() {
  selection++;
  hidePlayer();
  if (!commentInput.value && !currentRegion) message('');
  currentMediaFile = null;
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
  emptyView.textContent = 'Открываем файл…';
  cancelStroke();
  selectTool(null);
  resetTransform();
}

async function selectMedia(media, keepDraft = false, restoreTime = null) {
  if (!keepDraft) clearDraft();
  resetMedia();
  const version = selection;
  currentMediaFile = media;
  renderComments();
  updateListState();
  updateControls();
  const video = media.type === 'video';
  const element = video ? videoPlayer : imageViewer;
  const fail = () => {
    if (selection !== version) return;
    mediaReady = false;
    hidePlayer();
    element.style.display = 'none';
    toolbar.hidden = commentCanvas.hidden = true;
    emptyView.hidden = false;
    emptyView.textContent = 'Не удалось открыть «' + media.name + '». Проверьте формат и доступ к файлу.';
    updateControls();
  };
  try {
    const file = await media.handle.getFile();
    if (selection !== version) return;
    element.onerror = fail;
    element[video ? 'onloadeddata' : 'onload'] = () => {
      if (selection !== version) return;
      emptyView.hidden = true;
      element.style.display = 'block';
      mediaReady = true;
      toolbar.hidden = commentCanvas.hidden = false;
      resetTransform();
      showPlayer(restoreTime);
      resizeCanvasToMedia();
      updateControls();
    };
    previewUrl = URL.createObjectURL(file);
    element.src = previewUrl;
    if (video && restoreTime == null && !commentInput.value && !currentRegion) videoPlayer.play().catch(() => {});
  } catch { fail(); }
}
