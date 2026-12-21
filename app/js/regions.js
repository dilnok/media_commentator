// Все координаты относятся к исходному кадру. Точки пера хранятся внутри
// прямоугольника, который остаётся совместимым с версиями 2.2 и 2.3.
let stroke = null;
let tool = null;
const shapeHistory = [];
const tools = document.querySelectorAll('[data-tool]');
const clamp = (x, min=0, max=1) => Math.max(min, Math.min(max,x));
const point = (x,y) => ({x:clamp(x),y:clamp(y)});

function resizeCanvasToMedia() {
  if (!mediaReady) return;
  const element = isVideo() ? videoPlayer : imageViewer;
  // Заполняем экран без растяжения и без полей внутри элемента video.
  const full = document.fullscreenElement === viewer;
  const ratio = isVideo() ? element.videoWidth / element.videoHeight : element.naturalWidth / element.naturalHeight;
  element.style.width = full && ratio ? Math.min(mediaContainer.clientWidth,mediaContainer.clientHeight*ratio) + 'px' : '';
  commentCanvas.width = element.clientWidth;
  commentCanvas.height = element.clientHeight;
  commentCanvas.style.top = element.offsetTop + 'px';
  commentCanvas.style.left = element.offsetLeft + 'px';
  redrawAllRegions();
}

const mediaObserver = new ResizeObserver(resizeCanvasToMedia);
for (const el of [mediaContainer,imageViewer,videoPlayer]) mediaObserver.observe(el);

function relativePoint(event) {
  const box = commentCanvas.getBoundingClientRect();
  return {x:(event.clientX - box.left) / box.width, y:(event.clientY - box.top) / box.height};
}

function rectangle(a, b) {
  return { x:Math.min(a.x,b.x), y:Math.min(a.y,b.y), width:Math.abs(b.x-a.x), height:Math.abs(b.y-a.y) };
}

function arrow(a,b) {
  return {...rectangle(a,b), kind:'arrow', reverseX:a.x>b.x, reverseY:a.y>b.y};
}

function pen(points, base) {
  let left = 1, top = 1, right = 0, bottom = 0;
  for (const p of points) {
    left = Math.min(left,p.x);
    top = Math.min(top,p.y);
    right = Math.max(right,p.x);
    bottom = Math.max(bottom,p.y);
  }
  if (base) {
    left = Math.min(left,base.x);
    top = Math.min(top,base.y);
    right = Math.max(right,base.x+base.width);
    bottom = Math.max(bottom,base.y+base.height);
  }
  const width = right-left, height = bottom-top;
  const local = (x,y) => [(x-left)/(width||1),(y-top)/(height||1)];
  const path = base ? base.points.map(p => p && local(base.x+p[0]*base.width, base.y+p[1]*base.height)) : [];
  if (base) path.push(null);
  for (const p of points) path.push(local(p.x,p.y));
  return {kind:'pen', x:left, y:top, width, height, points:path};
}

function selectTool(next) {
  tool = next;
  for (const button of tools) {
    const active = button.dataset.tool === tool;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  }
  byId('removeShape').hidden = !(tool || currentRegion);
  byId('undoShape').hidden = !shapeHistory.length;
  byId('drawHint').textContent = tool === 'pen' && currentRegion?.kind === 'pen'
    ? 'Добавьте штрих · Esc — закончить рисунок' : tool ? 'Проведите по кадру · Esc — отменить' :
    currentRegion ? 'Тяните за рисунок или его узлы · Esc — убрать' : 'Shift + перетаскивание — рамка';
  mediaContainer.style.cursor = tool ? 'crosshair' : 'grab';
}

function cancelStroke() {
  stroke = null;
  redrawAllRegions();
}

function clearShape() {
  shapeHistory.length = 0;
  currentRegion = null;
  selectTool(null);
  cancelStroke();
  if (!commentInput.value.trim()) {
    draftTime = null;
    syncDraftTime();
  }
}

for (const button of tools) {
  button.addEventListener('click', () => {
    const next = tool === button.dataset.tool ? null : button.dataset.tool;
    if (next && isVideo()) videoPlayer.pause();
    selectTool(next);
    redrawAllRegions();
    button.blur();
  });
}
byId('removeShape').addEventListener('click',clearShape);
byId('undoShape').addEventListener('click', () => {
  if (!shapeHistory.length || stroke) return;
  const previous = shapeHistory.pop();
  currentRegion = previous.region;
  draftTime = previous.time;
  if (!currentRegion && !commentInput.value.trim()) draftTime = null;
  selectTool(currentRegion?.kind === 'pen' && tool === 'pen' ? 'pen' : null);
  syncDraftTime();
  redrawAllRegions();
});
document.addEventListener('keydown',event => {
  if (event.key !== 'Escape' || saving || document.fullscreenElement) return;
  if (stroke || tool) { selectTool(null); cancelStroke(); }
  else if (currentRegion) clearShape();
});

function handles(region) {
  const {x,y,width:w,height:h} = region;
  if (region.kind === 'arrow') return [
    {x:region.reverseX ? x+w : x,y:region.reverseY ? y+h : y},
    {x:region.reverseX ? x : x+w,y:region.reverseY ? y : y+h}
  ];
  return [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
}

function distance(a,b) {
  return Math.hypot((a.x-b.x)*commentCanvas.width,(a.y-b.y)*commentCanvas.height)*scale;
}
function contains(r,p,pad=0) {
  const dx = pad/(commentCanvas.width*scale);
  const dy = pad/(commentCanvas.height*scale);
  return p.x >= r.x-dx && p.x <= r.x+r.width+dx && p.y >= r.y-dy && p.y <= r.y+r.height+dy;
}

function draftVisible() {
  return currentRegion && (!isVideo() || draftTime === null || onFrame(draftTime));
}
function actionAt(p,shift) {
  if (shift || tool) return {type:shift ? 'box' : tool, cursor:'crosshair'};
  if (!draftVisible()) return null;
  const i = handles(currentRegion).findIndex(handle => distance(handle,p) <= 9);
  if (i !== -1) return {type:'resize',i,cursor:currentRegion.kind === 'arrow' ? 'crosshair' : i%2 ? 'nesw-resize' : 'nwse-resize'};
  if (contains(currentRegion,p,4)) return {type:'move',cursor:'move'};
  return null;
}

function changedShape(p) {
  const {type,start,source,i,points} = stroke;
  if (type === 'move') {
    return {...source, x:clamp(source.x+p.x-start.x,0,1-source.width),
      y:clamp(source.y+p.y-start.y,0,1-source.height)};
  }
  if (type === 'resize') {
    const corners = handles(source);
    if (source.kind === 'arrow') return i ? arrow(corners[0],p) : arrow(p,corners[1]);
    return {...source,...rectangle(p,corners[(i+2)%4])};
  }
  if (type === 'arrow') return arrow(start,p);
  if (type === 'pen') {
    if (distance(points[points.length-1],p) >= 1.5) points.push(p);
    return pen(points,stroke.base);
  }
  return rectangle(start,p);
}

mediaContainer.addEventListener('pointerdown', event => {
  if (!mediaReady || event.button !== 0 || stroke || saving || loadingFolder || pan) return;
  const p = relativePoint(event);
  if (p.x<0 || p.y<0 || p.x>1 || p.y>1) return;
  const action = actionAt(p,event.shiftKey);
  if (!action) return;
  event.preventDefault();
  mediaContainer.setPointerCapture(event.pointerId);
  const base = action.type === 'pen' && draftVisible() && currentRegion.kind === 'pen' ? currentRegion : null;
  if (isVideo()) videoPlayer.pause();
  highlight(null);
  stroke = {...action,id:event.pointerId,start:p,source:currentRegion,points:[p],base};
});

mediaContainer.addEventListener('pointermove', event => {
  if (!mediaReady || pan) return;
  const p = relativePoint(event);
  if (stroke) {
    if (event.pointerId === stroke.id) {
      stroke.region = changedShape(point(p.x,p.y));
      redrawAllRegions();
    }
    return;
  }
  const action = actionAt(p,event.shiftKey);
  mediaContainer.style.cursor = action?.cursor || 'grab';
  const list = commentsData[currentMediaFile.name]?.comments ?? [];
  highlight(action ? null : list.find(c => c.region && regionVisible(c) && contains(c.region,p,3)) ?? null);
});

mediaContainer.addEventListener('pointerup', event => {
  if (stroke?.id !== event.pointerId) return;
  const p = relativePoint(event);
  const region = changedShape(point(p.x,p.y));
  const {type,points} = stroke;
  stroke = null;
  if (type === 'pen' && points.length < 2) { redrawAllRegions(); return; }
  const w = region.width*commentCanvas.width*scale;
  const h = region.height*commentCanvas.height*scale;
  if (region.kind ? Math.max(w,h)>5 : Math.min(w,h)>4) {
    shapeHistory.push({region:currentRegion,time:draftTime});
    if (shapeHistory.length > 30) shapeHistory.shift();
    pinDraft(true);
    currentRegion = region;
    selectTool(type === 'pen' ? 'pen' : null);
    if (!document.fullscreenElement) commentInput.focus({preventScroll:true});
  }
  redrawAllRegions();
});
mediaContainer.addEventListener('lostpointercapture', event => {
  if (stroke?.id === event.pointerId) cancelStroke();
});
mediaContainer.addEventListener('pointerleave', () => highlight(null));

function highlight(comment) {
  if (hovered === comment) return;
  hovered = comment;
  const list = commentsData[currentMediaFile?.name]?.comments ?? [];
  const index = list.indexOf(comment);
  commentsList.querySelector('.highlighted')?.classList.remove('highlighted');
  commentsList.children[index]?.classList.add('highlighted');
  redrawAllRegions();
}

function drawShape(r,color,active,draft=false) {
  const {width:w,height:h} = commentCanvas;
  const x = r.x*w, y = r.y*h, width = r.width*w, height = r.height*h;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = (active ? 3 : 2)/scale;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  if (r.kind === 'arrow') {
    const [a,b] = handles(r);
    const angle = Math.atan2((b.y-a.y)*h,(b.x-a.x)*w);
    const size = Math.min(15, distance(a,b)*.45)/scale;
    ctx.moveTo(a.x*w,a.y*h);
    ctx.lineTo(b.x*w,b.y*h);
    for (const sign of [-1,1]) {
      ctx.moveTo(b.x*w,b.y*h);
      ctx.lineTo(b.x*w-size*Math.cos(angle+sign*.5), b.y*h-size*Math.sin(angle+sign*.5));
    }
  } else if (r.kind === 'pen' && Array.isArray(r.points)) {
    let start = true;
    for (const pair of r.points) {
      if (pair === null) { start = true; continue; }
      if (Array.isArray(pair) && Number.isFinite(pair[0]) && Number.isFinite(pair[1])) {
        if (start) ctx.moveTo(x+pair[0]*width,y+pair[1]*height);
        else ctx.lineTo(x+pair[0]*width,y+pair[1]*height);
        start = false;
      }
    }
  } else {
    if (!active) ctx.setLineDash([9/scale,5/scale]);
    ctx.roundRect(x,y,width,height,4/scale);
  }
  // Двойной контур сохраняет контраст и на чёрном, и на светлом фоне.
  ctx.save();
  ctx.lineWidth += 2/scale;
  ctx.strokeStyle = color === '#000000' ? '#ffffffbd' : '#00000085';
  ctx.stroke();
  ctx.restore();
  ctx.stroke();
  if (draft && !tool) {
    ctx.fillStyle = '#fff';
    ctx.lineWidth = 2/scale;
    for (const handle of handles(r)) {
      ctx.beginPath();
      ctx.arc(handle.x*w,handle.y*h,4/scale,0,Math.PI*2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function redrawAllRegions() {
  ctx.clearRect(0,0,commentCanvas.width,commentCanvas.height);
  if (!mediaReady) return;
  for (const comment of commentsData[currentMediaFile.name]?.comments ?? []) {
    if (comment.region && regionVisible(comment)) drawShape(comment.region,comment.color,comment===hovered);
  }
  const draft = stroke?.region || (draftVisible() && currentRegion);
  if (draft) drawShape(draft,commenterColorSelect.value,true,!stroke);
}
commenterColorSelect.addEventListener('change',redrawAllRegions);
