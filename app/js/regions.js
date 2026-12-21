// Координаты храним относительно видимых границ медиа, включая CSS-преобразование.
let stroke = null;
function resizeCanvasToMedia() {
  if (!mediaReady) return;
  const element = currentMediaFile.type === 'video' ? videoPlayer : imageViewer;
  commentCanvas.width = element.clientWidth;
  commentCanvas.height = element.clientHeight;
  commentCanvas.style.top = element.offsetTop + 'px';
  commentCanvas.style.left = element.offsetLeft + 'px';
  redrawAllRegions();
}

const mediaObserver = new ResizeObserver(resizeCanvasToMedia);
mediaObserver.observe(mediaContainer);
mediaObserver.observe(imageViewer);
mediaObserver.observe(videoPlayer);

function relativePoint(event) {
  const box = commentCanvas.getBoundingClientRect();
  return {x:(event.clientX - box.left) / box.width, y:(event.clientY - box.top) / box.height};
}

function rectangle(start, end) {
  const x = Math.max(0, Math.min(1, end.x));
  const y = Math.max(0, Math.min(1, end.y));
  return { x:Math.min(start.x,x), y:Math.min(start.y,y),
    width:Math.abs(start.x-x), height:Math.abs(start.y-y) };
}

function cancelStroke() {
  stroke = null;
  redrawAllRegions();
}

commentCanvas.addEventListener('pointerdown', event => {
  if (!isDrawingMode || !mediaReady || event.button !== 0 || stroke || saving || loadingFolder) return;
  commentCanvas.setPointerCapture(event.pointerId);
  stroke = {id:event.pointerId, start:relativePoint(event)};
});
commentCanvas.addEventListener('pointermove', event => {
  if (stroke?.id !== event.pointerId) return;
  stroke.region = rectangle(stroke.start, relativePoint(event));
  redrawAllRegions();
});
commentCanvas.addEventListener('pointerup', event => {
  if (stroke?.id !== event.pointerId) return;
  const region = rectangle(stroke.start, relativePoint(event));
  stroke = null;
  if (region.width * commentCanvas.width * scale > 2 && region.height * commentCanvas.height * scale > 2) {
    currentRegion = region;
    setDrawing(false);
    commentInput.focus();
  }
  redrawAllRegions();
});
commentCanvas.addEventListener('lostpointercapture', cancelStroke);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !saving && (isDrawingMode || currentRegion)) {
    currentRegion = null;
    setDrawing(false);
    cancelStroke();
  }
});

function highlight(comment) {
  if (hovered === comment) return;
  hovered = comment;
  const list = commentsData[currentMediaFile?.name]?.comments ?? [];
  const index = list.indexOf(comment);
  commentsList.querySelector('.highlighted')?.classList.remove('highlighted');
  commentsList.children[index]?.classList.add('highlighted');
  redrawAllRegions();
}

mediaContainer.addEventListener('pointermove', event => {
  if (isDrawingMode || !mediaReady) return;
  const {x,y} = relativePoint(event);
  const list = commentsData[currentMediaFile.name]?.comments ?? [];
  highlight(list.find(({region:r}) => r && x >= r.x && x <= r.x+r.width && y >= r.y && y <= r.y+r.height) ?? null);
});
mediaContainer.addEventListener('pointerleave', () => highlight(null));

function redrawAllRegions() {
  const {width:w, height:h} = commentCanvas;
  ctx.clearRect(0,0,w,h);
  if (!mediaReady) return;
  function draw(region, color, active) {
    if (!region) return;
    ctx.save();
    ctx.strokeStyle = color || '#ff0032';
    ctx.lineWidth = (active ? 3 : 2) / scale;
    ctx.setLineDash(active ? [] : [10 / scale, 5 / scale]);
    ctx.beginPath();
    ctx.roundRect(region.x*w,region.y*h,region.width*w,region.height*h,6/scale);
    ctx.stroke();
    ctx.restore();
  }
  for (const comment of commentsData[currentMediaFile.name]?.comments ?? []) {
    draw(comment.region, comment.color, comment === hovered);
  }
  draw(stroke?.region || currentRegion, '#ff0032', true);
}
