// time сохраняет смысл начальной отметки для версии 2.4. endTime есть только у диапазонов.
let rangeMode = true;
let draftRange = null;
let rangeDrag = null;
const draftTrack = byId('draftTrack');
const markerRail = byId('markers');
const markerItems = new Map();
const hasRange = c => Number.isFinite(c.endTime) && c.endTime > c.time;
const rangeLabel = c => formatTime(c.time) + (hasRange(c) ? ' – ' + formatTime(c.endTime) : '');
const inRange = r => videoPlayer.currentTime >= r.time - .000001 && videoPlayer.currentTime <= r.endTime + .000001;

function regionVisible(comment) {
  if (!timed(comment)) return true;
  if (rangeDrag?.comment === comment) return inRange(rangeDrag.preview);
  if (hasRange(comment)) return inRange(comment);
  return videoPlayer.paused ? onFrame(comment.time) : Math.abs(videoPlayer.currentTime - comment.time) < .35;
}

function initialRange() {
  const end = duration();
  const length = Math.min(2,end);
  const time = clamp(videoPlayer.currentTime,0,end-length);
  return {time,endTime:time+length};
}

function pinDraft(drawing = false) {
  if (!isVideo() || !mediaReady) return;
  videoPlayer.pause();
  if (rangeMode && duration() && (!draftRange || (drawing && !inRange(draftRange)))) {
    draftRange = initialRange();
  }
  syncDraftTime();
}

function releaseAutoRange() {
  if (!currentRegion && !commentInput.value.trim()) draftRange = null;
  syncDraftTime();
}

function setRangeMode(active) {
  rangeMode = active;
  byId('rangeMode').setAttribute('aria-pressed',String(active));
  byId('wholeMode').setAttribute('aria-pressed',String(!active));
  syncDraftTime();
  redrawAllRegions();
}

function resetDraftTime() {
  draftRange = null;
  setRangeMode(true);
}

byId('wholeMode').addEventListener('click',()=>setRangeMode(false));
byId('rangeMode').addEventListener('click',()=>{
  setRangeMode(true);
  if (!currentRegion && !commentInput.value.trim()) return;
  pinDraft();
  if (draftRange && !inRange(draftRange)) seekTo(draftRange.time);
});
byId('draftClock').addEventListener('click',()=>{ if (draftRange) seekTo(draftRange.time); });
commentInput.addEventListener('input',()=>{
  if (commentInput.value.trim()) pinDraft();
  else releaseAutoRange();
});

function positionBar(bar,r) {
  const total = duration();
  if (!total) return;
  const start = clamp(r.time/total);
  const end = clamp((hasRange(r) ? r.endTime : r.time)/total);
  // Короткий диапазон у самого конца не должен вылезать за край шкалы.
  bar.style.left = bar.classList.contains('point') ? start*100 + '%' : 'min(' + start*100 + '%, 100% - 16px)';
  bar.style.width = (end-start)*100 + '%';
}

function syncDraftTime() {
  const active = isVideo() && mediaReady && rangeMode && !!draftRange && !!duration();
  draftTrack.hidden = !active;
  byId('draftClock').hidden = !active;
  if (!active) return;
  const label = rangeLabel(draftRange);
  byId('draftClock').textContent = label;
  draftBar.classList.toggle('has-drawing',!!currentRegion);
  draftBar.setAttribute('aria-label',uiText('Диапазон комментария ') + label + (currentRegion ? uiText(' · с рисунком') : ''));
  positionBar(draftBar,draftRange);
}

// Диапазон перемещается за середину, длительность изменяется только за края.
function changeBounds(r,part,delta) {
  const end = duration();
  const min = Math.min(end,1/frameRate(),r.endTime-r.time);
  if (part === 'start') return {time:clamp(r.time+delta,0,r.endTime-min),endTime:r.endTime};
  if (part === 'end') return {time:r.time,endTime:clamp(r.endTime+delta,r.time+min,end)};
  const shift = clamp(delta,-r.time,end-r.endTime);
  return {time:r.time+shift,endTime:r.endTime+shift};
}

function attachBarEvents(bar,comment) {
  const owner = () => !comment || (profileName() && profileName() === comment.name);
  bar.addEventListener('pointerdown', event => {
    if (event.button !== 0 || rangeDrag || !owner() || !duration() || saving || loadingFolder || stroke) return;
    event.preventDefault();
    videoPlayer.pause();
    const source = comment || draftRange;
    if (!source) return;
    const range = {time:source.time,endTime:source.endTime};
    const part = event.target.dataset.edge || 'move';
    bar.setPointerCapture(event.pointerId);
    rangeDrag = {id:event.pointerId,bar,comment,part,startX:event.clientX,original:range,preview:range,
      width:bar.parentElement.getBoundingClientRect().width,previousTime:videoPlayer.currentTime,
      previousDraft:draftRange,moved:false};
    bar.classList.add('dragging');
  });
  bar.addEventListener('pointermove',event => {
    const d = rangeDrag;
    if (!d || d.id !== event.pointerId || d.bar !== bar) return;
    const dx = event.clientX-d.startX;
    if (!d.moved && Math.abs(dx)<2) return;
    d.moved = true;
    d.preview = changeBounds(d.original,d.part,dx/d.width*duration());
    if (!comment) draftRange = d.preview;
    positionBar(bar,d.preview);
    seekTo(d.part === 'end' ? d.preview.endTime : d.preview.time);
  });
  bar.addEventListener('pointerup',event => {
    if (rangeDrag?.bar !== bar || rangeDrag.id !== event.pointerId) return;
    const {moved,preview,original} = rangeDrag;
    endDrag();
    if (!moved) {
      if (comment) jumpTo(comment);
      else seekTo(original.time);
    } else if (comment && owner() && (preview.time !== original.time || preview.endTime !== original.endTime)) {
      persist(() => reviewStore.edit(currentMediaFile.name,comment,profileName(),{type:'range',...preview}));
    }
    redrawAllRegions();
  });
  bar.addEventListener('lostpointercapture',event => {
    if (rangeDrag?.bar === bar && rangeDrag.id === event.pointerId) cancelRangeDrag();
  });
  bar.addEventListener('click',event => {
    // Щелчок мыши уже обработан в pointerup, клавиатура создаёт click без pointerup.
    if (event.detail === 0) {
      if (comment) jumpTo(comment);
      else if (draftRange) seekTo(draftRange.time);
    }
  });
}

function endDrag() {
  const {bar,id} = rangeDrag;
  rangeDrag = null;
  bar.classList.remove('dragging');
  if (bar.hasPointerCapture(id)) bar.releasePointerCapture(id);
  syncPlayback();
}

function cancelRangeDrag() {
  if (!rangeDrag) return;
  const {bar,original,previousDraft,previousTime} = rangeDrag;
  endDrag();
  draftRange = previousDraft;
  positionBar(bar,original);
  seekTo(previousTime);
}
document.addEventListener('keydown',event => {
  if (rangeDrag && event.key === 'Escape') {
    event.preventDefault();
    cancelRangeDrag();
  }
});
window.addEventListener('blur',cancelRangeDrag);

function makeBar(comment = null) {
  const bar = document.createElement('button');
  bar.className = comment ? 'marker' : 'draft-bar';
  const movable = !comment || (hasRange(comment) && comment.name === profileName() && !!profileName() &&
    comment.endTime <= duration() + .000001);
  if (!comment || hasRange(comment)) {
    // Полноразмерная кнопка принимает клики и между штрихами, и над линией.
    bar.innerHTML = '<svg aria-hidden="true"><line x1="0" x2="100%" y1="50%" y2="50%"/></svg>';
    if (comment) bar.classList.toggle('has-drawing',!!comment.region);
    for (const edge of ['start','end']) {
      const handle = document.createElement('span');
      handle.dataset.edge = edge;
      if (movable) handle.title = edge === 'start' ? uiText('Изменить начало') : uiText('Изменить конец');
      bar.append(handle);
    }
  }
  if (movable) {
    bar.classList.add('movable');
    attachBarEvents(bar,comment);
  } else bar.addEventListener('click',()=>jumpTo(comment));
  const help = uiText('Тяните за середину, чтобы переместить, за края — чтобы изменить длину');
  if (!comment) bar.title = help;
  else {
    bar.classList.toggle('point', !hasRange(comment));
    bar.classList.toggle('done',comment.commentColor === '#11a900');
    bar.style.color = comment.color;
    const label = rangeLabel(comment) + (comment.region ? uiText(' · с рисунком') : '') + ' · ' + comment.name + ' — ' + comment.text;
    bar.title = movable ? label + '\n' + help : label;
    bar.setAttribute('aria-label',label);
    positionBar(bar,comment);
  }
  return bar;
}
const draftBar = makeBar();
draftTrack.append(draftBar);

function renderMarkers() {
  if (rangeDrag) return;
  markerRail.replaceChildren();
  markerItems.clear();
  markerRail.style.height = '0px';
  if (!isVideo() || !mediaReady || !duration()) return;
  const list = (commentsData[currentMediaFile.name]?.comments ?? []).filter(timed).sort((a,b)=>a.time-b.time);
  const ends = [];
  const width = Math.max(1,markerRail.clientWidth);
  for (const comment of list) {
    const start = clamp(comment.time/duration())*width;
    const end = hasRange(comment) ? clamp(comment.endTime/duration())*width : start;
    let lane = ends.findIndex(right => right <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = Math.max(start+10,end)+24;
    const bar = makeBar(comment);
    markerItems.set(comment,bar);
    bar.addEventListener('mouseenter',()=>highlight(comment));
    bar.addEventListener('mouseleave',()=>{ if (hovered===comment && !rangeDrag) highlight(null); });
    bar.style.top = (lane*18+2)+'px';
    markerRail.append(bar);
  }
  markerRail.style.height = (ends.length*18)+'px';
}
let lastWidth = 0;
new ResizeObserver(([entry])=>{
  if (lastWidth !== entry.contentRect.width) {
    lastWidth = entry.contentRect.width;
    requestAnimationFrame(renderMarkers);
  }
}).observe(markerRail);
commenterNameInput.addEventListener('input',renderMarkers);
