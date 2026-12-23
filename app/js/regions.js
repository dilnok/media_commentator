// Все координаты относятся к исходному кадру. Точки пера хранятся внутри
// прямоугольника, который остаётся совместимым с версиями 2.2 и 2.3.
let stroke = null;
let tool = null;
const shapeHistory = [];
const redoHistory = [];
let otherShapes = [];
const weight = byId('lineWeight');
function snapshot() { return {region:currentRegion,others:otherShapes,range:draftRange}; }
function rememberShape() {
  shapeHistory.push(snapshot());
  if (shapeHistory.length>30) shapeHistory.shift();
  redoHistory.length = 0;
}
function restoreShape(from,to) {
  if (!from.length || stroke || saving) return;
  resetInk();
  to.push(snapshot());
  const previous = from.pop();
  currentRegion = previous.region;
  if (currentRegion) inkEffect('handles',currentRegion,150);
  otherShapes = previous.others;
  if (currentRegion && !draftRange && previous.range && rangeMode && isVideo()) {
    draftRange = previous.range;
    if (!inRange(draftRange)) seekTo(draftRange.time);
  }
  releaseAutoRange();
  selectTool(currentRegion?.kind === 'pen' && tool === 'pen' ? 'pen' : null);
  redrawAllRegions();
}
function savedShapes(comment) {
  const valid = r => r && ['x','y','width','height'].every(k=>Number.isFinite(r[k]));
  return [comment.region,...(Array.isArray(comment.extraRegions) ? comment.extraRegions : [])].filter(valid);
}
const tools = document.querySelectorAll('[data-tool]');
const clamp = (x, min=0, max=1) => Math.max(min, Math.min(max,x));
const point = (x,y) => ({x:clamp(x),y:clamp(y)});

function resizeCanvasToMedia() {
  if (!mediaReady) return;
  const element = isVideo() ? videoPlayer : imageViewer;
  // Заполняем экран без растяжения и без полей внутри элемента video.
  const full = overlayActive();
  const ratio = isVideo() ? element.videoWidth / element.videoHeight : element.naturalWidth / element.naturalHeight;
  element.style.width = full && ratio ? Math.min(mediaContainer.clientWidth,mediaContainer.clientHeight*ratio) + 'px' : '';
  commentCanvas.width = element.clientWidth;
  commentCanvas.height = element.clientHeight;
  commentCanvas.style.top = element.offsetTop + 'px';
  commentCanvas.style.left = element.offsetLeft + 'px';
  redrawAllRegions();
}

const mediaObserver = new ResizeObserver(() => requestAnimationFrame(resizeCanvasToMedia));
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
  const oldButton=document.querySelector('[data-tool].active');
  tool = next;
  for (const button of tools) {
    const active = button.dataset.tool === tool;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  }
  motion.shift(oldButton,document.querySelector('[data-tool].active'));
  byId('removeShape').hidden = !(tool || currentRegion);
  byId('undoShape').hidden = !shapeHistory.length;
  byId('redoShape').hidden = !redoHistory.length;
  if (currentRegion && !next) weight.value = String(currentRegion.weight || 2);
  document.querySelector('.weight-sample').style.setProperty('--weight',weight.value+'px');
  byId('drawHint').textContent = tool === 'pen' && currentRegion?.kind === 'pen'
    ? uiText('Добавьте штрих · Esc — закончить рисунок') : tool ? uiText('Проведите по кадру · Esc — отменить') :
    currentRegion ? uiText('Тяните за рисунок или его узлы · Esc — убрать') : uiText('Shift + перетаскивание — рамка');
  mediaContainer.style.cursor = tool ? 'crosshair' : 'grab';
}

function cancelStroke() {
  stroke = null;
  redrawAllRegions();
}

function clearShape() {
  resetInk();
  shapeHistory.length = 0;
  redoHistory.length = 0;
  otherShapes = [];
  currentRegion = null;
  selectTool(null);
  cancelStroke();
  releaseAutoRange();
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
function removeSelectedShape() {
  if (saving || stroke) return;
  if (currentRegion) {
    rememberShape();
    if (draftVisible()) inkEffect('remove',currentRegion,150,{color:commenterColorSelect.value});
    currentRegion = otherShapes.at(-1) || null;
    otherShapes = otherShapes.slice(0,-1);
  }
  selectTool(null);
  releaseAutoRange();
  redrawAllRegions();
}
byId('removeShape').addEventListener('click',removeSelectedShape);
byId('undoShape').addEventListener('click',()=>restoreShape(shapeHistory,redoHistory));
byId('redoShape').addEventListener('click',()=>restoreShape(redoHistory,shapeHistory));
weight.addEventListener('change',()=>{
  document.querySelector('.weight-sample').style.setProperty('--weight',weight.value+'px');
  if (!currentRegion || stroke || (tool && tool!=='pen')) return;
  rememberShape();
  const previous=currentRegion.weight || 2;
  currentRegion = {...currentRegion,weight:Number(weight.value)};
  inkEffect('weight',currentRegion,150,{previous});
  selectTool(tool);
  redrawAllRegions();
});
document.addEventListener('keydown',event => {
  if (event.defaultPrevented || event.key !== 'Escape' || saving || document.fullscreenElement) return;
  if (stroke || tool) { selectTool(null); cancelStroke(); }
  else if (currentRegion) removeSelectedShape();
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
  return currentRegion && (!isVideo() || !rangeMode || !draftRange || inRange(draftRange));
}
function actionAt(p,shift) {
  if (shift || tool) return {type:shift ? 'box' : tool, cursor:'crosshair'};
  if (!draftVisible()) return null;
  const candidates = [currentRegion,...otherShapes.slice().reverse()];
  for (const shape of candidates) {
    const i = handles(shape).findIndex(handle => distance(handle,p) <= 9);
    if (i !== -1) return {type:'resize',source:shape,i,cursor:shape.kind === 'arrow' ? 'crosshair' : i%2 ? 'nesw-resize' : 'nwse-resize'};
  }
  const source = candidates.find(shape=>contains(shape,p,4));
  return source ? {type:'move',source,cursor:'move'} : null;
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
  if (type === 'ellipse') return {...rectangle(start,p),kind:'ellipse'};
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
  stroke = {...action,id:event.pointerId,start:p,points:[p],base};
});

mediaContainer.addEventListener('pointermove', event => {
  if (!mediaReady || pan) return;
  const p = relativePoint(event);
  if (stroke) {
    if (event.pointerId === stroke.id) {
      stroke.region = changedShape(point(p.x,p.y));
      stroke.region.weight = stroke.source?.weight || Number(weight.value);
      redrawAllRegions();
    }
    return;
  }
  const action = actionAt(p,event.shiftKey);
  hoverHandle(action?.source===currentRegion && action.type==='resize' ? action.i : -1);
  mediaContainer.style.cursor = action?.cursor || 'grab';
  const list = commentsData[currentMediaFile.name]?.comments ?? [];
  highlight(action ? null : list.find(c => c.region && regionVisible(c) &&
    savedShapes(c).some(shape=>contains(shape,p,3))) ?? null);
});

mediaContainer.addEventListener('pointerup', event => {
  if (stroke?.id !== event.pointerId) return;
  const p = relativePoint(event);
  const region = changedShape(point(p.x,p.y));
  const {type,points,source,base} = stroke;
  stroke = null;
  if (type === 'pen' && points.length < 2) { redrawAllRegions(); return; }
  const w = region.width*commentCanvas.width*scale;
  const h = region.height*commentCanvas.height*scale;
  if (source || (['arrow','pen'].includes(region.kind) ? Math.max(w,h)>5 : Math.min(w,h)>4)) {
    if (type === 'resize' && Math.max(w,h)<4) return redrawAllRegions();
    rememberShape();
    if (currentRegion && draftVisible()) {
      otherShapes = [...otherShapes,currentRegion].filter(shape=>shape !== (source || base));
    } else otherShapes = [];
    region.weight = source?.weight || Number(weight.value);
    currentRegion = region;
    hotHandle=-1;
    if (!source) inkEffect('handles',region,150);
    pinDraft(true);
    selectTool(type === 'pen' ? 'pen' : null);
    commentInput.focus({preventScroll:true});
  }
  redrawAllRegions();
});
mediaContainer.addEventListener('lostpointercapture', event => {
  if (stroke?.id === event.pointerId) cancelStroke();
});
mediaContainer.addEventListener('pointerleave', () => { hoverHandle(-1); highlight(null); });

function highlight(comment) {
  if (hovered === comment) return;
  hovered = comment;
  if (comment?.region) inkEffect('light',comment,380);
  commentsList.querySelector('.highlighted')?.classList.remove('highlighted');
  commentItems.get(comment)?.classList.add('highlighted');
  redrawAllRegions();
}

// Краткие эффекты рисуем тем же холстом в координатах исходного кадра.
// Анимации не входят в историю действий и не записываются в JSON.
const inkEffects = new Map();
let inkFrame = 0;
let hotHandle = -1;
function inkEffect(key,shape,ms,extra={}) {
  if (!motion.enabled() || !mediaReady) return;
  inkEffects.set(key,{shape,start:performance.now(),ms,progress:0,...extra});
  if (!inkFrame) inkFrame=requestAnimationFrame(advanceInk);
}
function advanceInk(now) {
  inkFrame=0;
  if (!motion.enabled() || !mediaReady) inkEffects.clear();
  for (const [key,effect] of inkEffects) {
    effect.progress=clamp((now-effect.start)/effect.ms);
    if (effect.progress>=1) inkEffects.delete(key);
  }
  redrawAllRegions();
  if (inkEffects.size) inkFrame=requestAnimationFrame(advanceInk);
}
function resetInk() {
  cancelAnimationFrame(inkFrame);
  inkFrame=0;
  inkEffects.clear();
  hotHandle=-1;
}
function hoverHandle(index) {
  if (index===hotHandle) return;
  const previous=hotHandle;
  hotHandle=index;
  inkEffect('hover',currentRegion,110,{previous});
  redrawAllRegions();
}

// Углы рамки приближают суперэллипс четырьмя кривыми Безье.
function boxPath(x,y,w,h) {
  const r=Math.min(w/2,h/2,6/scale), k=r*.09, right=x+w, bottom=y+h;
  ctx.moveTo(x+r,y);
  ctx.lineTo(right-r,y);
  ctx.bezierCurveTo(right-k,y,right,y+k,right,y+r);
  ctx.lineTo(right,bottom-r);
  ctx.bezierCurveTo(right,bottom-k,right-k,bottom,right-r,bottom);
  ctx.lineTo(x+r,bottom);
  ctx.bezierCurveTo(x+k,bottom,x,bottom-k,x,bottom-r);
  ctx.lineTo(x,y+r);
  ctx.bezierCurveTo(x,y+k,x+k,y,x+r,y);
  ctx.closePath();
}

function drawShape(r,color,active,draft=false,lit=false) {
  const {width:w,height:h} = commentCanvas;
  const x = r.x*w, y = r.y*h, width = r.width*w, height = r.height*h;
  ctx.save();
  ctx.strokeStyle = color;
  let sizePx = [2,4,6].includes(r.weight) ? r.weight : 2;
  const changing=inkEffects.get('weight');
  if (changing?.shape===r) sizePx+=(changing.previous-sizePx)*(1-changing.progress);
  if (lit) {
    ctx.shadowColor=color;
    ctx.shadowBlur=9*Math.sin(Math.PI*inkEffects.get('light').progress);
  }
  ctx.lineWidth = (sizePx + (active ? 1 : 0))/scale;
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
  } else if (r.kind === 'ellipse') {
    ctx.ellipse(x+width/2,y+height/2,Math.abs(width/2),Math.abs(height/2),0,0,Math.PI*2);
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
    boxPath(x,y,width,height);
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
    const show=inkEffects.get('handles'), hover=inkEffects.get('hover');
    const growth=show?.shape===r ? 1-(1-show.progress)**3 : 1;
    ctx.globalAlpha=growth;
    for (const [i,handle] of handles(r).entries()) {
      const t=hover?.shape===r ? hover.progress : 1;
      const focus=i===hotHandle ? t : i===hover?.previous ? 1-t : 0;
      ctx.beginPath();
      ctx.arc(handle.x*w,handle.y*h,(4+2*focus)*growth/scale,0,Math.PI*2);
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
    if (comment.region && regionVisible(comment)) {
      for (const r of savedShapes(comment)) drawShape(r,comment.color,comment===hovered,false,
        comment===hovered && inkEffects.get('light')?.shape===comment);
    }
  }
  if (draftVisible()) {
    for (const r of [...otherShapes,currentRegion]) {
      if (stroke?.region && (r===stroke.source || r===stroke.base)) continue;
      drawShape(r,commenterColorSelect.value,true,!stroke && r===currentRegion);
    }
  }
  const removed=inkEffects.get('remove');
  if (removed) {
    ctx.save();
    ctx.globalAlpha=1-removed.progress;
    drawShape(removed.shape,removed.color,true);
    ctx.restore();
  }
  if (stroke?.region) drawShape(stroke.region,commenterColorSelect.value,true);
}
commenterColorSelect.addEventListener('change',redrawAllRegions);
