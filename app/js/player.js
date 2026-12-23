// Панель относится к проигрывателю, но находится вне самого кадра.
const byId = id => document.getElementById(id);
const viewer = document.querySelector('.viewer');
const seek = byId('seek');
const fps = byId('fps');
const volume = byId('volume');
const rate = byId('rate');
let autoFPS = 25;
let animationId = 0;
let frameCallback = null;
const isVideo = () => currentMediaFile?.type === 'video';
const duration = () => Number.isFinite(videoPlayer.duration) ? videoPlayer.duration : 0;
const timed = comment => isVideo() && Number.isFinite(comment.time) && comment.time >= 0;
const frameRate = () => Number(fps.value) || autoFPS;
const onFrame = time => Math.abs(videoPlayer.currentTime - time) <= .51 / frameRate();

function formatTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const pad = n => String(n).padStart(2,'0');
  return (ms >= 3600000 ? pad(Math.floor(ms/3600000)) + ':' : '') +
    pad(Math.floor(ms/60000)%60) + ':' + pad(Math.floor(ms/1000)%60) + '.' + String(ms%1000).padStart(3,'0');
}

function jumpTo(comment) {
  if (!mediaReady || !timed(comment)) return;
  seekTo(comment.time);
  if (comment.region) resetTransform();
  scrollToNote(comment);
  highlight(comment);
}

function syncPlayback(continuous = false) {
  if (!mediaReady || !isVideo()) return;
  const current = videoPlayer.currentTime;
  if (continuous !== true) {
    seek.max = duration() || 1;
    seek.disabled = !duration();
    const label = videoPlayer.paused ? uiText('Воспроизвести') : uiText('Пауза');
    byId('play').title = label + uiText(' (Пробел)');
    byId('play').setAttribute('aria-label',label);
    byId('play').classList.toggle('playing',!videoPlayer.paused);
  }
  seek.value = current;
  seek.style.setProperty('--played', (100*current/seek.max) + '%');
  seek.setAttribute('aria-valuetext',formatTime(current));
  byId('clock').textContent = rangeDrag ? rangeLabel(rangeDrag.preview) :
    formatTime(current) + ' / ' + formatTime(duration());
  syncDraftTime();
  if (continuous !== true || currentRegion || commentsData[currentMediaFile.name]?.comments.some(c=>c.region && timed(c))) {
    redrawAllRegions();
  }
}

function tick(time) {
  cancelAnimationFrame(animationId);
  syncPlayback(typeof time === 'number' && !videoPlayer.paused);
  if (mediaReady && isVideo() && !videoPlayer.paused) animationId = requestAnimationFrame(tick);
}

function seekTo(seconds) {
  if (!isVideo() || !mediaReady || !duration()) return;
  videoPlayer.pause();
  videoPlayer.currentTime = Math.max(0, Math.min(duration(),seconds));
  syncPlayback();
}

function stepFrame(direction) {
  const hz = frameRate();
  const last = Math.ceil(duration()*hz - .001)-1;
  const frame = Math.min(last, Math.floor(videoPlayer.currentTime*hz + .001));
  seekTo(Math.max(0,Math.min(last,frame+direction))/hz + .00001);
}

function togglePlayback() {
  if (!mediaReady || !isVideo()) return;
  if (videoPlayer.paused) videoPlayer.play().catch(() => message(uiText('Не удалось запустить видео.'), true));
  else videoPlayer.pause();
}

// Оцениваем шаг по времени декодированных кадров, а не по частоте обновления экрана.
function measureFPS() {
  const samples = [];
  let previous;
  const version = selection;
  function sample(_, frame) {
    if (version !== selection || !mediaReady) return;
    if (previous && frame.presentedFrames === previous.presentedFrames + 1 && !videoPlayer.seeking) {
      const dt = frame.mediaTime - previous.mediaTime;
      if (dt > .006 && dt < .125) samples.push(dt);
    }
    previous = frame;
    if (samples.length >= 8) {
      const hz = 1/samples.sort((a,b)=>a-b)[4];
      const standard = [24000/1001,24,25,30000/1001,30,50,60000/1001,60,120];
      const nearest = standard.reduce((a,b)=>Math.abs(a-hz) < Math.abs(b-hz) ? a : b);
      autoFPS = Math.abs(nearest-hz) < .15 ? nearest : hz;
      fps.options[0].textContent = '≈' + Number(autoFPS.toFixed(2)) + ' fps';
      frameCallback = null;
      return;
    }
    frameCallback = videoPlayer.requestVideoFrameCallback(sample);
  }
  if (videoPlayer.requestVideoFrameCallback) frameCallback = videoPlayer.requestVideoFrameCallback(sample);
}

function hidePlayer() {
  cancelAnimationFrame(animationId);
  cancelRangeDrag();
  if (frameCallback !== null) videoPlayer.cancelVideoFrameCallback(frameCallback);
  frameCallback = null;
  byId('transport').hidden = byId('timeline').hidden = byId('annotationBar').hidden = true;
  byId('timeOptions').hidden = true;
  byId('markers').replaceChildren();
}

function showPlayer(restoreTime) {
  byId('annotationBar').hidden = false;
  byId('transport').hidden = byId('timeline').hidden = byId('timeOptions').hidden = !isVideo();
  if (!isVideo()) return;
  autoFPS = 25;
  fps.value = '0';
  fps.options[0].textContent = uiText('Авто · 25 fps');
  videoPlayer.playbackRate = Number(rate.value);
  measureFPS();
  if (restoreTime != null) seekTo(restoreTime);
  renderMarkers();
  tick();
}

for (const name of ['play','pause','ended','seeked']) videoPlayer.addEventListener(name,tick);
videoPlayer.addEventListener('durationchange', () => { renderMarkers(); syncPlayback(); });
byId('play').addEventListener('click',togglePlayback);
videoPlayer.addEventListener('dblclick', togglePlayback);
byId('prevFrame').addEventListener('click',()=>stepFrame(-1));
byId('nextFrame').addEventListener('click',()=>stepFrame(1));
seek.addEventListener('pointerdown',()=>videoPlayer.pause());
seek.addEventListener('input',()=>seekTo(Number(seek.value)));
rate.addEventListener('change',()=>{ videoPlayer.playbackRate = Number(rate.value); });
fps.addEventListener('change',syncPlayback);

function toggleMute() {
  if (!videoPlayer.volume) { videoPlayer.volume = 1; videoPlayer.muted = false; }
  else videoPlayer.muted = !videoPlayer.muted;
}
byId('mute').addEventListener('click',toggleMute);
volume.addEventListener('input',()=> {
  videoPlayer.volume = Number(volume.value);
  videoPlayer.muted = false;
});
videoPlayer.addEventListener('volumechange',()=> {
  const muted = videoPlayer.muted || !videoPlayer.volume;
  volume.value = muted ? 0 : videoPlayer.volume;
  byId('soundIcon').setAttribute('d',muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14');
  byId('mute').setAttribute('aria-pressed',String(muted));
});

// В T и F боковая панель скрыта. Сохраняем её сортировку и активные фильтры.
const fileNav = byId('fileNav');
const filePicker = byId('filePicker');
const prevFile = byId('prevFile');
const nextFile = byId('nextFile');
let navigationFiles = [];
const switchDialog = byId('switchDialog');

// Системный confirm в Edge закрывает полноэкранный просмотр даже при отмене.
function confirmFileSwitch(media) {
  if (switchDialog.open) return;
  const source = currentMediaFile;
  byId('switchTarget').textContent = media.name;
  switchDialog.returnValue = 'stay';
  switchDialog.addEventListener('close',()=>{
    if (switchDialog.returnValue === 'discard' && source === currentMediaFile && mediaFiles.includes(media)) {
      chooseMedia(media,true);
    }
  },{once:true});
  switchDialog.showModal();
}
switchDialog.addEventListener('keydown',event=>event.stopPropagation());

function updateFileNavigation() {
  fileNav.hidden = !overlayActive() || !currentMediaFile;
  if (fileNav.hidden) {
    navigationFiles = [];
    filePicker.replaceChildren();
    return;
  }
  // Если фильтр перестал включать открытый файл, оставляем его до перехода.
  const files = mediaFiles.filter(file => !file.item.hidden || file === currentMediaFile);
  if (files.length !== navigationFiles.length || files.some((file,i)=>file !== navigationFiles[i])) {
    navigationFiles = files;
    filePicker.replaceChildren(...files.map((file,i)=>
      new Option((i+1) + ' / ' + files.length + ' · ' + file.name, file.name)));
  }
  filePicker.value = currentMediaFile.name;
  filePicker.title = currentMediaFile.name;
  updatePlayerControls();
}

function updatePlayerControls() {
  const navigating = overlayActive() && !!currentMediaFile;
  // При ошибке чтения остаются доступны соседние файлы и выход из T и F.
  toolbar.hidden = !navigating && !mediaReady && changes.hidden;
  toolbar.querySelector('.controls').hidden = !navigating && !mediaReady;
  const index = filePicker.selectedIndex;
  const busy = saving || loadingFolder;
  filePicker.disabled = busy || navigationFiles.length < 2;
  prevFile.disabled = busy || index <= 0;
  nextFile.disabled = busy || index < 0 || index >= navigationFiles.length-1;
}

function stepFile(direction) {
  if (!fileNav.hidden) chooseMedia(navigationFiles[filePicker.selectedIndex + direction]);
}
prevFile.addEventListener('click',()=>stepFile(-1));
nextFile.addEventListener('click',()=>stepFile(1));
filePicker.addEventListener('change',()=>{
  const target = navigationFiles[filePicker.selectedIndex];
  filePicker.blur();
  // При отмене перехода в списке остаётся имя открытого файла.
  filePicker.value = currentMediaFile.name;
  chooseMedia(target);
});

// Режим вкладки не меняет системное состояние браузера.
function setExpanded(expanded) {
  const button = byId('expandTab');
  if (expanded === viewer.classList.contains('expanded')) return;
  const before = motion.viewBefore();
  viewer.classList.toggle('expanded',expanded);
  button.setAttribute('aria-pressed',String(expanded));
  button.textContent = expanded ? uiText('Свернуть') : uiText('На всю вкладку');
  button.title = expanded ? uiText('Вернуться к комментариям (Esc)') : uiText('Развернуть на всю вкладку (T)');
  updateViewLayout();
  motion.viewAfter(before,expanded);
}
byId('expandTab').addEventListener('click',()=>setExpanded(!viewer.classList.contains('expanded')));
imageViewer.addEventListener('dblclick',()=>{ if (!document.fullscreenElement) setExpanded(!viewer.classList.contains('expanded')); });
document.addEventListener('keydown',event => {
  if (event.key !== 'Escape' || document.fullscreenElement || rangeDrag || !viewer.classList.contains('expanded')) return;
  event.preventDefault();
  setExpanded(false);
});

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await viewer.requestFullscreen();
  } catch { message(uiText('Браузер не разрешил полноэкранный режим.'),true); }
}
byId('fullscreen').addEventListener('click', fullscreen);
document.addEventListener('fullscreenchange', () => {
  byId('fullscreen').title = document.fullscreenElement ? uiText('Выйти из полноэкранного режима (Esc)') : uiText('Во весь экран (F)');
  updateViewLayout();
});

// После клика мышью пробел и стрелки снова управляют воспроизведением.
toolbar.addEventListener('click', e => {
  if (e.detail && !e.target.closest('select')) document.activeElement.blur();
});
for (const select of [rate,fps]) select.addEventListener('change',()=>select.blur());
document.addEventListener('keydown', event => {
  if (rangeDrag || (!mediaReady && !overlayActive()) || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
      event.target.closest('input,textarea,select,[contenteditable=true]') ||
      (event.code === 'Space' && event.target.closest('button'))) return;
  if (overlayActive() && (event.code === 'PageUp' || event.code === 'PageDown')) {
    if (!event.repeat) stepFile(event.code === 'PageUp' ? -1 : 1);
  } else if (event.code === 'KeyT') {
    if (!event.repeat && !document.fullscreenElement) setExpanded(!viewer.classList.contains('expanded'));
  } else if (event.code === 'KeyF') {
    if (!event.repeat) fullscreen();
  } else if (mediaReady && isVideo()) {
    switch(event.code) {
      case 'Space': if (!event.repeat) togglePlayback(); break;
      case 'KeyM': if (!event.repeat) toggleMute(); break;
      case 'Home': seekTo(0); break;
      case 'End': seekTo(duration()); break;
      case 'ArrowLeft':
      case 'ArrowRight': {
        const direction = event.code === 'ArrowLeft' ? -1 : 1;
        if (event.shiftKey) seekTo(videoPlayer.currentTime + 5*direction);
        else stepFrame(direction);
        break;
      }
      default: return;
    }
  } else return;
  event.preventDefault();
});
