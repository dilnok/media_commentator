// zoom_pan.js

let scale = 1;
let originX = 0;
let originY = 0;

const zoomInButton = document.getElementById('zoomInButton');
const zoomOutButton = document.getElementById('zoomOutButton');
const resetViewButton = document.getElementById('resetViewButton');
const mediaContainer = document.querySelector('.media-container');

function updateTransform() {
  const mediaElement = currentMediaFile.type === 'video' ? videoPlayer : imageViewer;
  mediaElement.style.transform = `translate(${originX}px, ${originY}px) scale(${scale})`;
  mediaElement.style.transformOrigin = 'center center';
}

zoomInButton.addEventListener('click', () => {
  adjustZoom(1.1);
});

zoomOutButton.addEventListener('click', () => {
  adjustZoom(1 / 1.1);
});

resetViewButton.addEventListener('click', () => {
  scale = 1;
  originX = 0;
  originY = 0;
  updateTransform();
});

mediaContainer.addEventListener('mousedown', (e) => {
  e.preventDefault();
  let isPanning = true;
  const startX = e.clientX - originX;
  const startY = e.clientY - originY;

  function onMouseMove(e) {
    if (!isPanning) return;
    originX = e.clientX - startX;
    originY = e.clientY - startY;
    updateTransform();
  }

  function onMouseUp() {
    isPanning = false;
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
  }

  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);
});

mediaContainer.addEventListener('wheel', (e) => {
  e.preventDefault();
  const scaleAmount = e.deltaY > 0 ? 0.9 : 1.1;
  adjustZoom(scaleAmount, e.clientX, e.clientY);
});

function adjustZoom(scaleAmount, clientX, clientY) {
  const rect = mediaContainer.getBoundingClientRect();
  const dx = (clientX - rect.left) - rect.width / 2;
  const dy = (clientY - rect.top) - rect.height / 2;

  scale *= scaleAmount;
  originX -= dx * (scaleAmount - 1);
  originY -= dy * (scaleAmount - 1);

  updateTransform();
}
