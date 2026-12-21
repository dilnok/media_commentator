let commentsData = Object.create(null);
let reviewStore;
let saving = false;
let currentRegion = null;
const commentInput = document.getElementById('commentInput');
const sendCommentButton = document.getElementById('sendCommentButton');
const commentsList = document.getElementById('commentsList');
const commenterNameInput = document.getElementById('commenterNameInput');
const commenterColorSelect = document.getElementById('commenterColorSelect');
const saveStatus = document.getElementById('saveStatus');

let savedNoticeTimer;
function message(text, error = false) {
  clearTimeout(savedNoticeTimer);
  if (text === 'Сохранено') savedNoticeTimer = setTimeout(() => message(''), 2200);
  saveStatus.textContent = text;
  saveStatus.classList.toggle('error', error);
}

function updateControls() {
  const busy = saving || loadingFolder;
  commentInput.disabled = sendCommentButton.disabled = busy || !currentMediaFile;
  for (const button of document.querySelectorAll('#annotationBar button, #annotationBar input')) {
    button.disabled = commentInput.disabled || !mediaReady;
  }
  selectFolderButton.disabled = grantPermissionButton.disabled = busy;
  refreshButton.disabled = busy || !selectedFolderHandle;
  quickName.disabled = commenterNameInput.disabled = commenterColorSelect.disabled = saving;
  for (const button of document.querySelectorAll('.button-group button, .checkmark-button')) {
    button.disabled = busy;
  }
}

function clearDraft() {
  commentInput.value = '';
  resetDraftTime();
  clearShape();
  message('');
}

function allowDiscard() {
  return !(commentInput.value || currentRegion) || confirm('Удалить черновик и продолжить?');
}

async function persist(change, sent = false) {
  if (saving || loadingFolder || rangeDrag || !reviewStore) return;
  saving = true;
  updateControls();
  message('Сохранение…');
  try {
    await change();
    if (sent) clearDraft();
    message('Сохранено');
  } catch (error) {
    const detail = error.name === 'NotAllowedError' ? 'Разрешите запись в папку.' : error.message;
    message('Не сохранено. ' + detail, true);
    renderMarkers();
    redrawAllRegions();
    console.error(error);
    return;
  } finally {
    saving = false;
    updateControls();
  }
  commentsData = reviewStore.byMedia();
  updateListState();
  renderComments();
  redrawAllRegions();
  if (sent) {
    commentsList.scrollTop = commentsList.scrollHeight;
    commentInput.blur();
  }
}

async function save() {
  if (saving || loadingFolder || !currentMediaFile || !commentInput.value.trim() || !requireName()) return;
  const comment = {
    id: 'comment-' + crypto.randomUUID(),
    name: profileName(),
    color: commenterColorSelect.value,
    text: commentInput.value,
    commentColor: '#000000',
    timestamp: new Date().toISOString()
  };
  if (stroke || rangeDrag) return;
  if (isVideo() && mediaReady) {
    pinDraft();
    if (rangeMode && draftRange) Object.assign(comment,draftRange);
  }
  if (currentRegion) comment.region = currentRegion;
  await persist(() => reviewStore.add(currentMediaFile.name, comment), true);
}

sendCommentButton.addEventListener('click', save);
commentInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    save();
  }
});

function updateAuthorActions() {
  for (const group of commentsList.querySelectorAll('.button-group')) {
    group.hidden = !profileName() || group.dataset.owner !== profileName();
  }
}

function renderComments() {
  const position = commentsList.scrollTop;
  commentsList.replaceChildren();
  hovered = null;
  for (const comment of commentsData[currentMediaFile?.name]?.comments ?? []) {
    const item = document.createElement('div');
    item.className = 'comment';
    const content = document.createElement('div');
    content.className = 'comment-content';
    const name = document.createElement('strong');
    name.textContent = comment.name + ': ';
    name.style.color = comment.color;
    const text = document.createElement('span');
    text.textContent = comment.text;
    text.style.color = comment.commentColor;
    if (timed(comment)) {
      const badge = document.createElement('button');
      badge.className = 'timecode';
      badge.textContent = rangeLabel(comment);
      badge.title = hasRange(comment) ? 'К началу диапазона' : 'Перейти к кадру';
      badge.addEventListener('click', () => jumpTo(comment));
      content.append(badge);
    }
    content.append(name, text);
    if (comment.region) {
      const icon = document.createElement('span');
      icon.className = 'region-indicator';
      icon.textContent = '🖼️';
      icon.title = 'К комментарию привязана область';
      content.append(icon);
      item.addEventListener('mouseenter', () => highlight(comment));
      item.addEventListener('mouseleave', () => highlight(null));
    }
    const group = document.createElement('div');
    group.className = 'button-group';
    group.dataset.owner = comment.name;
    for (const [type, icon, title, action] of [
      ['flag', '🚩', 'Отметить важным', '#ff0032'],
      ['check', '✔️', 'Отметить выполненным', '#11a900'],
      ['delete', '🗑️', 'Удалить свой комментарий', 'delete']
    ]) {
      const button = document.createElement('button');
      button.className = type + '-button';
      button.textContent = icon;
      button.title = title;
      button.addEventListener('click', () => {
        if (!requireName() || profileName() !== comment.name) return;
        persist(() => reviewStore.edit(currentMediaFile.name, comment, profileName(), action));
      });
      group.append(button);
    }
    item.append(content, group);
    commentsList.append(item);
  }
  renderMarkers();
  commentsList.scrollTop = position;
  updateAuthorActions();
}

window.addEventListener('beforeunload', event => {
  if (saving || commentInput.value || currentRegion) {
    event.preventDefault();
    event.returnValue = true;
  }
});
