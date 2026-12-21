// Панель относится к проигрывателю, но находится вне самого кадра.
const byId = id => document.getElementById(id);
const viewer = document.querySelector('.viewer');
const seek = byId('seek');
const withTime = byId('withTime');
const fps = byId('fps');
const volume = byId('volume');
const rate = byId('rate');
let draftTime = null;
let autoFPS = 25;
let animationId = 0;
let frameCallback = null;
const isVideo = () => currentMediaFile?.type === 'video';
const duration = () => Number.isFinite(videoPlayer.duration) ? videoPlayer.duration : 0;
const timed = comment => isVideo() && Number.isFinite(comment.time) && comment.time >= 0;
const frameRate = () => Number(fps.value) || autoFPS;
const onFrame = time => Math.abs(videoPlayer.currentTime - time) <= .51 / frameRate();
const regionVisible = comment => !timed(comment) || (videoPlayer.paused
  ? onFrame(comment.time) : Math.abs(videoPlayer.currentTime - comment.time) < .35);

function formatTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const pad = n => String(n).padStart(2,'0');
  return (ms >= 3600000 ? pad(Math.floor(ms/3600000)) + ':' : '') +
    pad(Math.floor(ms/60000)%60) + ':' + pad(Math.floor(ms/1000)%60) + '.' + String(ms%1000).padStart(3,'0');
}

function syncDraftTime() {
  const time = draftTime ?? videoPlayer.currentTime;
  byId('draftClock').textContent = withTime.checked ? 'К кадру ' + formatTime(time) : 'Ко всему видео';
  byId('repin').hidden = !withTime.checked || draftTime === null || onFrame(time);
}

function pinDraft(force = false) {
  if (!isVideo() || !mediaReady) return;
  videoPlayer.pause();
  if (withTime.checked && (force || draftTime === null)) draftTime = videoPlayer.currentTime;
  syncDraftTime();
}

function resetDraftTime() {
  draftTime = null;
  withTime.checked = true;
  syncDraftTime();
}

withTime.addEventListener('change', () => {
  draftTime = null;
  if (withTime.checked) pinDraft(true);
  syncDraftTime();
  redrawAllRegions();
});
byId('repin').addEventListener('click', () => { pinDraft(true); redrawAllRegions(); });
commentInput.addEventListener('input', () => {
  if (commentInput.value.trim()) pinDraft();
  else if (!currentRegion) { draftTime = null; syncDraftTime(); }
});

function jumpTo(comment) {
  if (!mediaReady || !timed(comment)) return;
  seekTo(comment.time);
  if (comment.region) resetTransform();
  const index = commentsData[currentMediaFile.name].comments.indexOf(comment);
  const item = commentsList.children[index];
  if (!item) return;
  commentsList.scrollTop += item.getBoundingClientRect().top - commentsList.getBoundingClientRect().top - (commentsList.clientHeight - item.offsetHeight)/2;
  highlight(comment);
  item.animate([{background:'#ffbdce'},{background:'transparent'}],{duration:900});
}

function renderMarkers() {
  const rail = byId('markers');
  rail.replaceChildren();
  if (!isVideo() || !mediaReady || !duration()) return;
  const list = (commentsData[currentMediaFile.name]?.comments ?? []).filter(timed).sort((a,b) => a.time-b.time);
  // Соседние отметки раскладываем по рядам. При совпадении времён каждая остаётся доступна.
  const ends = [];
  const width = Math.max(1,rail.clientWidth);
  for (const comment of list) {
    const fraction = Math.min(1, comment.time/duration());
    const pos = fraction * width;
    let lane = ends.findIndex(end => end <= pos);
    if (lane < 0) lane = ends.length;
    ends[lane] = pos + 13;
    const dot = document.createElement('button');
    dot.className = 'marker';
    dot.style.left = (fraction * 100) + '%';
    dot.style.bottom = (lane * 13) + 'px';
    dot.style.backgroundColor = comment.color;
    dot.classList.toggle('done',comment.commentColor === '#11a900');
    dot.title = formatTime(comment.time) + ' · ' + comment.name + ' — ' + comment.text;
    dot.setAttribute('aria-label', dot.title);
    dot.addEventListener('click', () => jumpTo(comment));
    rail.append(dot);
  }
  rail.style.height = (Math.max(1,ends.length)*13) + 'px';
}

let previousWidth = 0;
new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  if (previousWidth !== width) { previousWidth = width; renderMarkers(); }
}).observe(byId('timeline'));

function syncPlayback(continuous = false) {
  if (!mediaReady || !isVideo()) return;
  const current = videoPlayer.currentTime;
  if (continuous !== true) {
    seek.max = duration() || 1;
    seek.disabled = !duration();
    const label = videoPlayer.paused ? 'Воспроизвести' : 'Пауза';
    byId('play').title = label + ' (Пробел)';
    byId('play').setAttribute('aria-label',label);
    byId('playIcon').setAttribute('d',videoPlayer.paused ? 'M6 4v16l13-8z' : 'M6 4h4v16H6zM14 4h4v16h-4z');
  }
  seek.value = current;
  seek.style.setProperty('--played', (100*current/seek.max) + '%');
  seek.setAttribute('aria-valuetext',formatTime(current));
  byId('clock').textContent = formatTime(current) + ' / ' + formatTime(duration());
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
  if (videoPlayer.paused) videoPlayer.play().catch(() => message('Не удалось запустить видео.', true));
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
  fps.options[0].textContent = 'Авто · 25 fps';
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

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await viewer.requestFullscreen();
  } catch { message('Браузер не разрешил полноэкранный режим.',true); }
}
byId('fullscreen').addEventListener('click', fullscreen);
document.addEventListener('fullscreenchange', () => {
  byId('fullscreen').title = document.fullscreenElement ? 'Выйти из полноэкранного режима (Esc)' : 'Во весь экран (F)';
  requestAnimationFrame(() => { resetTransform(); resizeCanvasToMedia(); });
});

// После клика мышью пробел и стрелки снова управляют воспроизведением.
toolbar.addEventListener('click', e => {
  if (e.detail && !e.target.closest('select')) document.activeElement.blur();
});
for (const select of [rate,fps]) select.addEventListener('change',()=>select.blur());
document.addEventListener('keydown', event => {
  if (!mediaReady || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
      event.target.closest('input,textarea,select,[contenteditable=true]') ||
      (event.code === 'Space' && event.target.closest('button'))) return;
  if (event.code === 'KeyF') {
    if (!event.repeat) fullscreen();
  } else if (isVideo()) {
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
