// Настройка оповещений хранится отдельно от разрешений браузера.
const appTitle = document.title;
const replacedNames = new Set();
const showUpdated = byId('showUpdated');
const notifyToggle = byId('notifyToggle');
const localSound = location.protocol === 'file:' && window.Notification?.permission !== 'granted';
const notifyKey = localSound ? 'mediaCommentator.soundReplacements' : 'mediaCommentator.notifyReplacements';
let updatedOnly = false;
let alertsEnabled = false;
let desktopNotice = null;
let hintTimeout;
let alertAudio;
try { alertsEnabled = localStorage.getItem(notifyKey) === 'on'; } catch {}

function updateBell() {
  const active = alertsEnabled && (localSound || window.Notification?.permission === 'granted');
  const label = (active ? 'Выключить' : 'Включить') +
    (localSound ? ' звуковой сигнал при замене файлов' : ' системные уведомления о замене файлов');
  notifyToggle.setAttribute('aria-pressed',String(active));
  notifyToggle.setAttribute('aria-label',label);
  notifyToggle.title = label + (localSound ? '. Для уведомлений Windows откройте «Запуск.cmd».' : '');
}
function notifyHint(text) {
  clearTimeout(hintTimeout);
  byId('notifyHint').textContent = text;
  hintTimeout = setTimeout(()=> { byId('notifyHint').textContent = ''; },10000);
}
function closeDesktopNotice() {
  desktopNotice?.close();
  desktopNotice = null;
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
if (localSound) {
  // После перезагрузки аудио можно возобновить при первом действии пользователя.
  const resume = () => {
    if (alertsEnabled && alertAudio?.state !== 'running') prepareSound().catch(()=>saveAlerts(false));
  };
  document.addEventListener('pointerdown',resume);
  document.addEventListener('keydown',resume);
}

notifyToggle.addEventListener('click',async()=>{
  notifyToggle.disabled = true;
  try {
    if (notifyToggle.getAttribute('aria-pressed') === 'true') {
      closeDesktopNotice();
      saveAlerts(false);
      notifyHint('Оповещения о замене видны только во вкладке.');
      return;
    }
    if (localSound) {
      await prepareSound();
      saveAlerts(true);
      playAlert();
      notifyHint('Включён звуковой сигнал. Для системных уведомлений закройте вкладку и запустите «Запуск.cmd» из папки программы.');
      return;
    }
    if (!window.Notification) throw Error();
    const permission = Notification.permission === 'default'
      ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted' || Notification.permission !== 'granted') {
      saveAlerts(false);
      notifyHint(permission === 'denied'
        ? 'Уведомления заблокированы. Разрешите их в настройках сайта в браузере.'
        : 'Браузер не сохранил разрешение. Замены будут видны во вкладке.');
      return;
    }
    saveAlerts(true);
    notifyHint('Системные уведомления о замене файлов включены.');
  } catch {
    saveAlerts(false);
    notifyHint('Оповещения недоступны. Замены будут видны во вкладке.');
  } finally { notifyToggle.disabled = false; }
});
updateBell();
window.addEventListener('focus',updateBell);
window.addEventListener('pagehide',closeDesktopNotice);
if (!localSound && navigator.permissions) {
  navigator.permissions.query({name:'notifications'}).then(status=>{
    status.onchange = updateBell;
  }).catch(()=>{});
}

function notifyReplacements(names) {
  if (!names.length || !alertsEnabled) return;
  if (localSound) { playAlert(); return; }
  if (window.Notification?.permission !== 'granted') { updateBell(); return; }
  const failed = () => notifyHint('Не удалось показать системное уведомление. Проверьте разрешения браузера и Windows.');
  try {
    const folder = selectedFolderHandle;
    const body = names.length === 1 ? names[0] : 'Обновлено файлов: ' + names.length + ' · ' + names.slice(0,2).join(', ');
    closeDesktopNotice();
    const notice = new Notification('Замена файлов · ' + folder.name,{body});
    desktopNotice = notice;
    notice.onclick = () => {
      window.focus();
      if (selectedFolderHandle === folder && replacedNames.size && !overlayActive()) setUpdatedOnly(true);
      notice.close();
    };
    notice.onerror = failed;
  } catch { failed(); }
}

function updateReplacementSummary() {
  const count = replacedNames.size;
  if (!count) {
    updatedOnly = false;
    closeDesktopNotice();
  }
  byId('replacedFiles').hidden = !count;
  byId('replacementCount').textContent = count ? 'Обновлено файлов: ' + count : '';
  showUpdated.setAttribute('aria-pressed',String(updatedOnly));
  showUpdated.querySelector('strong').textContent = updatedOnly ? 'Назад' : 'Показать';
  document.title = (count ? '(' + count + ') ' : '') + selectedFolderHandle.name + ' · ' + appTitle;
}
function setUpdatedOnly(enabled) {
  updatedOnly = enabled;
  updateReplacementSummary();
  filterFiles();
  mediaList.parentElement.scrollTop = 0;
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
  media.changed.textContent = changed ? 'Файл обновлён' : '';
  media.item.classList.toggle('changed',changed);
}
function resetReplacementSummary(refresh) {
  if (!refresh) {
    replacedNames.clear();
    closeDesktopNotice();
  } else {
    const present = new Set(mediaFiles.map(media=>media.name));
    for (const name of replacedNames) if (!present.has(name)) replacedNames.delete(name);
    for (const media of mediaFiles) markReplacement(media);
  }
  updateReplacementSummary();
}
