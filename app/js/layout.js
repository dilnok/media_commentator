// Размер панелей сохраняем долей высоты, чтобы при другом размере окна
// оставались доступны и управление плеером, и поле ввода.
const splitter = byId('viewSplitter');
const composer = document.querySelector('.composer');
const quickName = byId('quickName');
const splitKey = 'mediaCommentatorSplit';
const defaultSplit = .66;
let splitRatio = defaultSplit;
let resizing = null;
try {
  const saved = Number(localStorage.getItem(splitKey));
  if (saved > 0 && saved < 1) splitRatio = saved;
} catch {}

function overlayActive() {
  return document.fullscreenElement === viewer || viewer.classList.contains('expanded');
}

function splitBounds() {
  const height = viewer.clientHeight;
  const min = toolbar.offsetHeight + 84;
  const header = document.querySelector('.discussion-header').offsetHeight;
  const max = Math.max(0,height - splitter.offsetHeight - header - composer.offsetHeight - 48);
  return {height,min:Math.min(min,max),max};
}

function applySplit() {
  if (overlayActive()) return;
  const {height,min,max} = splitBounds();
  if (!height) return;
  const value = clamp(Math.round(height * splitRatio),min,max);
  viewer.style.setProperty('--comments-height', (height - value - splitter.offsetHeight) + 'px');
  for (const [key,px] of Object.entries({min,max,now:value})) {
    splitter.setAttribute('aria-value' + key, String(Math.round(px/height*100)));
  }
}

function saveSplit() {
  try { localStorage.setItem(splitKey, String(splitRatio)); } catch {}
}

function moveSplit(y) {
  const {height,min,max} = splitBounds();
  if (!height || min >= max) return;
  splitRatio = clamp(y,min,max)/height;
  applySplit();
}

function resetSplit() {
  splitRatio = defaultSplit;
  applySplit();
  saveSplit();
}

splitter.addEventListener('pointerdown', event => {
  if (event.button !== 0 || resizing || overlayActive()) return;
  splitter.setPointerCapture(event.pointerId);
  resizing = {id:event.pointerId,offset:event.clientY-splitter.getBoundingClientRect().top,original:splitRatio};
  splitter.classList.add('resizing');
});
splitter.addEventListener('pointermove', event => {
  if (resizing?.id !== event.pointerId) return;
  moveSplit(event.clientY - viewer.getBoundingClientRect().top - resizing.offset);
});
function endResize(commit) {
  if (!resizing) return;
  const {id,original} = resizing;
  resizing = null;
  if (splitter.hasPointerCapture(id)) splitter.releasePointerCapture(id);
  splitter.classList.remove('resizing');
  if (commit) saveSplit();
  else {
    splitRatio = original;
    applySplit();
  }
}
splitter.addEventListener('pointerup', event => {
  if (resizing?.id === event.pointerId) endResize(true);
});
splitter.addEventListener('lostpointercapture', event => {
  if (resizing?.id === event.pointerId) endResize(false);
});
splitter.addEventListener('dblclick',resetSplit);
splitter.addEventListener('keydown',event => {
  const {min,max} = splitBounds();
  const top = splitter.getBoundingClientRect().top - viewer.getBoundingClientRect().top;
  const step = event.shiftKey ? 40 : 10;
  switch (event.key) {
    case 'ArrowUp': moveSplit(top - step); break;
    case 'ArrowDown': moveSplit(top + step); break;
    case 'Home': moveSplit(min); break;
    case 'End': moveSplit(max); break;
    case 'Enter': resetSplit(); break;
    default: return;
  }
  event.preventDefault();
  saveSplit();
});

// Изменение сетки переносим за пределы текущего цикла ResizeObserver.
const layoutObserver = new ResizeObserver(() => requestAnimationFrame(applySplit));
for (const el of [viewer, toolbar, composer]) layoutObserver.observe(el);
applySplit();

// Имя можно указать, даже когда профиль в боковой панели скрыт.
quickName.addEventListener('input', () => {
  commenterNameInput.value = quickName.value;
  commenterNameInput.dispatchEvent(new Event('input'));
  quickName.removeAttribute('aria-invalid');
});
quickName.addEventListener('keydown',event => {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    if (requireName()) commentInput.focus();
  }
});

function updateViewLayout() {
  motion.stopView();
  endResize(false);
  const overlay = overlayActive();
  document.querySelector('.sidebar').inert = overlay;
  quickName.hidden = !overlay || !!validName(profileName());
  quickName.value = commenterNameInput.value;
  updateFileNavigation();
  updatePlayerControls();
  applySplit();
  resetTransform();
  resizeCanvasToMedia();
}
