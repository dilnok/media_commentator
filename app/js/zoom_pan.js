let scale = 1, originX = 0, originY = 0;
let pan = null;

function updateTransform() {
  const transform = 'translate(' + originX + 'px, ' + originY + 'px) scale(' + scale + ')';
  for (const element of [videoPlayer, imageViewer, commentCanvas]) element.style.transform = transform;
  redrawAllRegions();
}

function resetTransform() {
  pan = null;
  originX = originY = 0;
  scale = 1;
  updateTransform();
}

function adjustZoom(factor, event) {
  if (!mediaReady || stroke) return;
  const box = commentCanvas.getBoundingClientRect();
  const next = Math.min(64, Math.max(0.05, scale * factor));
  if (event) {
    const delta = next / scale - 1;
    originX -= (event.clientX - box.left - box.width / 2) * delta;
    originY -= (event.clientY - box.top - box.height / 2) * delta;
  }
  scale = next;
  updateTransform();
}

document.getElementById('zoomInButton').addEventListener('click', () => adjustZoom(1.1));
document.getElementById('zoomOutButton').addEventListener('click', () => adjustZoom(1 / 1.1));
document.getElementById('resetViewButton').addEventListener('click', resetTransform);
document.getElementById('zoom1to1Button').addEventListener('click', () => {
  if (!mediaReady) return;
  const video = currentMediaFile.type === 'video';
  const width = video ? videoPlayer.videoWidth : imageViewer.naturalWidth;
  if (width && commentCanvas.width) {
    scale = width / commentCanvas.width;
    updateTransform();
  }
});

mediaContainer.addEventListener('pointerdown', event => {
  if (!mediaReady || isDrawingMode || event.button !== 0 || toolbar.contains(event.target) || pan) return;
  pan = {id:event.pointerId, x:event.clientX - originX, y:event.clientY - originY};
  event.target.setPointerCapture(event.pointerId);
});
mediaContainer.addEventListener('dragstart', event => event.preventDefault());
mediaContainer.addEventListener('pointermove', event => {
  if (event.pointerId !== pan?.id) return;
  originX = event.clientX - pan.x;
  originY = event.clientY - pan.y;
  updateTransform();
});
mediaContainer.addEventListener('lostpointercapture', () => { pan = null; });
mediaContainer.addEventListener('wheel', event => {
  event.preventDefault();
  adjustZoom(event.deltaY > 0 ? 1/1.1 : 1.1, event);
}, {passive:false});

videoPlayer.addEventListener('dblclick', () => {
  if (videoPlayer.paused) videoPlayer.play().catch(() => message('Не удалось запустить видео.', true));
  else videoPlayer.pause();
});
