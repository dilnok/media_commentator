const appTitle = () => uiText('Медиа Комментатор 2.11');
const replacedNames = new Set();
const showUpdated = byId('showUpdated');
const notifyToggle = byId('notifyToggle');
const notifyKey = 'mediaCommentator.soundReplacements';
let updatedOnly = false;
let alertsEnabled = false;
let hintTimeout;
let alertAudio;
try { alertsEnabled = localStorage.getItem(notifyKey) === 'on'; } catch {}

function updateBell() {
  const label = (alertsEnabled ? uiText('Выключить') : uiText('Включить')) + uiText(' звуковой сигнал при замене файлов');
  notifyToggle.setAttribute('aria-pressed',String(alertsEnabled));
  notifyToggle.setAttribute('aria-label',label);
  notifyToggle.title = label;
}
function saveAlerts(enabled) {
  alertsEnabled = enabled;
  try { localStorage.setItem(notifyKey,enabled ? 'on' : 'off'); } catch {}
  updateBell();
}

async function prepareSound() {
  alertAudio ??= new AudioContext();
  if (alertAudio.state !== 'running') await alertAudio.resume();
}
function playAlert() {
  if (alertAudio?.state !== 'running') return;
  const tone = alertAudio.createOscillator();
  const level = alertAudio.createGain();
  tone.connect(level).connect(alertAudio.destination);
  const t = alertAudio.currentTime;
  tone.frequency.setValueAtTime(660,t);
  tone.frequency.setValueAtTime(880,t+.11);
  level.gain.setValueAtTime(0,t);
  level.gain.linearRampToValueAtTime(.08,t+.02);
  level.gain.exponentialRampToValueAtTime(.0001,t+.48);
  tone.start(t);
  tone.stop(t+.5);
}

// После перезагрузки возобновляем звук при первом действии пользователя.
function resumeAlertSound() {
  if (alertsEnabled && alertAudio?.state !== 'running') prepareSound().catch(()=>saveAlerts(false));
}
document.addEventListener('pointerdown',resumeAlertSound);
document.addEventListener('keydown',resumeAlertSound);

notifyToggle.addEventListener('click',async()=>{
  notifyToggle.disabled = true;
  clearTimeout(hintTimeout);
  const hint = byId('notifyHint');
  hint.textContent = '';
  try {
    if (alertsEnabled) saveAlerts(false);
    else {
      await prepareSound();
      saveAlerts(true);
      playAlert();
      motion.rock(notifyToggle.querySelector('svg'));
    }
  } catch {
    saveAlerts(false);
    hint.textContent = uiText('Не удалось включить звуковой сигнал.');
    hintTimeout = setTimeout(()=> { hint.textContent = ''; },7000);
  } finally { notifyToggle.disabled = false; }
});
updateBell();

function updateReplacementSummary() {
  const count = replacedNames.size;
  if (!count) updatedOnly = false;
  byId('replacedFiles').hidden = !count;
  byId('replacementCount').textContent = count ? uiText('Обновлено файлов: ') + count : '';
  showUpdated.setAttribute('aria-pressed',String(updatedOnly));
  showUpdated.querySelector('strong').textContent = updatedOnly ? uiText('Назад') : uiText('Показать');
  document.title = (count ? '(' + count + ') ' : '') + selectedFolderHandle.name + ' · ' + appTitle();
}
function setUpdatedOnly(enabled) {
  updatedOnly = enabled;
  updateReplacementSummary();
  mediaList.parentElement.scrollTop = 0;
  filterFiles(true);
}
showUpdated.addEventListener('click',()=>setUpdatedOnly(!updatedOnly));
byId('clearUpdated').addEventListener('click',()=>{
  replacedNames.clear();
  for (const media of mediaFiles) markReplacement(media);
  updateReplacementSummary();
  filterFiles();
  showReplacement();
});

function markReplacement(media) {
  const changed = replacedNames.has(media.name);
  media.changed.hidden = !changed;
  media.changed.textContent = changed ? uiText('Файл обновлён') : '';
  media.item.classList.toggle('changed',changed);
}
function resetReplacementSummary(refresh) {
  if (!refresh) {
    replacedNames.clear();
  } else {
    const present = new Set(mediaFiles.map(media=>media.name));
    for (const name of replacedNames) if (!present.has(name)) replacedNames.delete(name);
    for (const media of mediaFiles) markReplacement(media);
  }
  updateReplacementSummary();
}

