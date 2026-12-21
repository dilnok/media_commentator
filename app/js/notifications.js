// Список замен относится только к открытой папке. Разрешение на системные
// уведомления запрашиваем исключительно при нажатии на колокольчик.
const appTitle = document.title;
const replacedNames = new Set();
const showUpdated = byId('showUpdated');
const notifyToggle = byId('notifyToggle');
const notifyKey = 'mediaCommentator.notifyReplacements';
let updatedOnly = false;
let desktopEnabled = false;
let desktopNotice = null;
let hintTimeout;
try { desktopEnabled = localStorage.getItem(notifyKey) === 'on'; } catch {}

function updateBell() {
  const active = desktopEnabled && window.Notification?.permission === 'granted';
  notifyToggle.setAttribute('aria-pressed',String(active));
  notifyToggle.title = (active ? 'Выключить' : 'Включить') + ' системные уведомления о замене файлов в фоне';
}
function notifyHint(text) {
  clearTimeout(hintTimeout);
  byId('notifyHint').textContent = text;
  hintTimeout = setTimeout(()=> { byId('notifyHint').textContent = ''; },7000);
}
function closeDesktopNotice() {
  desktopNotice?.close();
  desktopNotice = null;
}
notifyToggle.addEventListener('click',async()=>{
  const enable = notifyToggle.getAttribute('aria-pressed') !== 'true';
  notifyToggle.disabled = true;
  try {
    if (enable) {
      if (!window.Notification) throw Error();
      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission() : Notification.permission;
      if (permission !== 'granted') {
        notifyHint(permission === 'denied'
          ? 'Браузер заблокировал уведомления. Отметки о замене останутся во вкладке.'
          : 'Разрешение не получено. Замены будут видны во вкладке.');
        return;
      }
    } else closeDesktopNotice();
    desktopEnabled = enable;
    try { localStorage.setItem(notifyKey,enable ? 'on' : 'off'); } catch {}
    notifyHint(enable ? 'О замене файлов в фоновой вкладке сообщит системное уведомление.'
      : 'Оповещения о замене видны только во вкладке.');
  } catch {
    notifyHint('Системные уведомления недоступны. Замены будут видны во вкладке.');
  } finally {
    updateBell();
    notifyToggle.disabled = false;
  }
});
updateBell();
window.addEventListener('focus',()=>{ closeDesktopNotice(); updateBell(); });
window.addEventListener('pagehide',closeDesktopNotice);

function notifyBackground(names) {
  if (!names.length || !desktopEnabled || (!document.hidden && document.hasFocus())) return;
  if (window.Notification?.permission !== 'granted') return;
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
    notice.onerror = () => notifyHint('Браузер не смог показать системное уведомление.');
  } catch { notifyHint('Системные уведомления недоступны. Проверьте разрешения браузера.'); }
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
