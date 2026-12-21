let scale = 1, originX = 0, originY = 0;
let pan = null;

let zoomAnimations=[];
function stopZoom() {
  for (const a of zoomAnimations) a?.cancel();
  zoomAnimations=[];
}
function updateTransform(animate=false) {
  const before=animate && mediaReady && motion.enabled()
    ? getComputedStyle(commentCanvas).transform : null;
  stopZoom();
  const transform = 'translate(' + originX + 'px, ' + originY + 'px) scale(' + scale + ')';
  for (const element of [videoPlayer, imageViewer, commentCanvas]) element.style.transform = transform;
  if (before && before!=='none') for (const el of [isVideo()?videoPlayer:imageViewer,commentCanvas]) {
    zoomAnimations.push(motion.play(el,[{transform:before},{transform}],150));
  }
  redrawAllRegions();
}

function resetTransform(animate=false) {
  pan = null;
  originX = originY = 0;
  scale = 1;
  updateTransform(animate);
}

function adjustZoom(factor, event) {
  if (!mediaReady || stroke) return;
  motion.stopView();
  if (event) stopZoom();
  const box = commentCanvas.getBoundingClientRect();
  const next = Math.min(64, Math.max(0.05, scale * factor));
  if (event) {
    const delta = next / scale - 1;
    originX -= (event.clientX - box.left - box.width / 2) * delta;
    originY -= (event.clientY - box.top - box.height / 2) * delta;
  }
  scale = next;
  updateTransform(!event);
}

document.getElementById('zoomInButton').addEventListener('click', () => adjustZoom(1.1));
document.getElementById('zoomOutButton').addEventListener('click', () => adjustZoom(1 / 1.1));
document.getElementById('resetViewButton').addEventListener('click', ()=>resetTransform(true));
document.getElementById('zoom1to1Button').addEventListener('click', () => {
  if (!mediaReady) return;
  const video = currentMediaFile.type === 'video';
  const width = video ? videoPlayer.videoWidth : imageViewer.naturalWidth;
  if (width && commentCanvas.width) {
    scale = width / commentCanvas.width;
    updateTransform(true);
  }
});

mediaContainer.addEventListener('pointerdown',()=>{ stopZoom(); motion.stopView(); },true);
mediaContainer.addEventListener('pointerdown', event => {
  if (!mediaReady || event.defaultPrevented || stroke || pan ||
      (event.button !== 1 && (event.button !== 0 || tool))) return;
  if (event.button === 1) event.preventDefault();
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

