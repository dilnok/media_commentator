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
  if (text === uiText('Сохранено')) savedNoticeTimer = setTimeout(() => message(''), 2200);
  saveStatus.textContent = text;
  saveStatus.classList.toggle('error', error);
}

function updateControls() {
  const busy = saving || loadingFolder;
  updatePlayerControls();
  commentInput.disabled = sendCommentButton.disabled = busy || !currentMediaFile;
  for (const button of document.querySelectorAll('#annotationBar button, #annotationBar input, #annotationBar select, #cancelReply, .reply-button')) {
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
  cancelReply();
  commentInput.value = '';
  resetDraftTime();
  clearShape();
  message('');
}

function hasDraft() {
  return !!(commentInput.value || currentRegion);
}

function allowDiscard() {
  return !hasDraft() || confirm(uiText('Удалить черновик и продолжить?'));
}

async function persist(change, sent = false) {
  if (saving || loadingFolder || rangeDrag || !reviewStore) return;
  syncGeneration++;
  saving = true;
  updateControls();
  const origin = sent && !draftTrack.hidden ? draftBar.getBoundingClientRect() : null;
  message(uiText('Сохранение…'));
  try {
    await change();
    if (sent) clearDraft();
    message(uiText('Сохранено'));
  } catch (error) {
    const detail = error.name === 'NotAllowedError' ? uiText('Разрешите запись в папку.') : error.message;
    message(uiText('Не сохранено. ') + detail, true);
    if (sent) motion.shake();
    renderMarkers();
    redrawAllRegions();
    console.error(error);
    return;
  } finally {
    saving = false;
    updateControls();
  }
  commentsData = reviewStore.byMedia();
  const name = currentMediaFile?.name;
  const pending = unread.get(name);
  if (pending) {
    const live = new Set(commentsData[name]?.comments.map(commentKey));
    for (const id of pending) if (!live.has(id)) pending.delete(id);
    if (!pending.size) unread.delete(name);
  }
  updateListState();
  renderComments(true);
  redrawAllRegions();
  if (sent) {
    const added = commentsData[currentMediaFile.name].comments.find(c=>c.id === sent.id);
    if (added) {
      scrollToNote(added);
      motion.sent(added,origin);
    }
    commentInput.blur();
  }
}

async function save() {
  if (saving || loadingFolder || !currentMediaFile) return;
  if (!commentInput.value.trim() || !requireName()) return motion.shake();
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
  if (currentRegion) {
    comment.region = currentRegion;
    if (otherShapes.length) comment.extraRegions = otherShapes;
  }
  if (replyTarget) {
    comment.replyTo = replyTarget.id;
    comment.replyName = replyTarget.name;
  }
  await persist(() => reviewStore.add(currentMediaFile.name, comment), comment);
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

// Ответ хранится в обычном массиве своего автора. Для старых записей без id
// используем воспроизводимый ключ, не меняя исходный документ.
const commentKey = c => c.id ?? JSON.stringify([c.name,c.timestamp,c.text]);
let replyTarget = null;
const commentItems = new Map();
const replyContext = document.getElementById('replyContext');

function cancelReply() {
  replyTarget = null;
  replyContext.hidden = true;
  commentInput.placeholder = uiText('Введите комментарий…');
  sendCommentButton.textContent = uiText('Отправить');
}
document.getElementById('cancelReply').addEventListener('click',cancelReply);

function replyTo(c) {
  if (saving || loadingFolder || rangeDrag) return;
  if (isVideo()) videoPlayer.pause();
  if (!replyTarget && !commentInput.value && !currentRegion && !draftRange) setRangeMode(false);
  replyTarget = {id:commentKey(c),name:c.name};
  replyContext.firstElementChild.textContent = uiText('Ответ для ') + c.name + ' · ' + c.text;
  replyContext.hidden = false;
  commentInput.placeholder = uiText('Напишите ответ…');
  sendCommentButton.textContent = uiText('Ответить');
  commentInput.focus({preventScroll:true});
}

function orderDiscussion(list) {
  const sorted = list.slice().sort((a,b) => (Date.parse(a.timestamp)||0)-(Date.parse(b.timestamp)||0));
  const index = new Map(sorted.map(c=>[commentKey(c),c]));
  const children = new Map();
  for (const c of sorted) {
    if (!index.has(c.replyTo)) continue;
    if (!children.has(c.replyTo)) children.set(c.replyTo,[]);
    children.get(c.replyTo).push(c);
  }
  const seen = new Set(), ordered = [];
  function visit(root) {
    const stack = [[root,0]];
    while (stack.length) {
      const [c,depth] = stack.pop();
      if (seen.has(c)) continue;
      seen.add(c);
      ordered.push({c,depth,parent:index.get(c.replyTo)});
      const replies = children.get(commentKey(c)) || [];
      for (let i=replies.length-1;i>=0;i--) stack.push([replies[i],depth+1]);
    }
  }
  for (const c of sorted) if (!index.has(c.replyTo)) visit(c);
  for (const c of sorted) if (!seen.has(c)) visit(c);
  return ordered;
}

function scrollToNote(c) {
  const item = commentItems.get(c);
  if (!item) return;
  if (!commentsList.clientHeight) return;
  commentsList.scrollTo({top:item.offsetTop - (commentsList.clientHeight - item.offsetHeight)/2,
    behavior:motion.enabled()?'smooth':'instant'});
  motion.flash(item,c.color);
}

function noteButton(className,title,icon,click) {
  const button = document.createElement('button');
  button.className = className;
  button.title = title;
  button.setAttribute('aria-label',title);
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icon + '"/></svg>';
  button.addEventListener('click',click);
  return button;
}

function renderComments(animate = false) {
  const before = animate && motion.enabled() && motion.rows(commentsList,motion.notes());
  const position = commentsList.scrollTop;
  const list = commentsData[currentMediaFile?.name]?.comments ?? [];
  commentsList.replaceChildren();
  commentItems.clear();
  hovered = null;
  if (animate) motion.count(byId('discussionCount'),list.length);
  else byId('discussionCount').textContent = list.length;
  commentsList.dataset.empty = currentMediaFile ? uiText('Пока нет комментариев') : uiText('Выберите файл для обсуждения');
  for (const {c,depth,parent} of orderDiscussion(list)) {
    const item = document.createElement('article');
    item.className = 'comment';
    commentItems.set(c,item);
    if (depth) {
      item.classList.add('reply');
      item.style.setProperty('--level', Math.min(3,depth));
    }
    const content = document.createElement('div');
    content.className = 'comment-content';
    const meta = document.createElement('div');
    meta.className = 'note-meta';
    const name = document.createElement('strong');
    name.textContent = c.name;
    name.style.setProperty('--author',c.color);
    meta.append(name);
    if (c.replyTo != null) {
      const context = document.createElement('span');
      context.textContent = parent ? '↳ ' + parent.name : uiText('Ответ для ') + (c.replyName || uiText('автора')) + uiText(' · исходная запись недоступна');
      if (parent) context.title = parent.text;
      meta.append(context);
    }
    if (timed(c)) {
      const badge = document.createElement('button');
      badge.className = 'timecode';
      badge.textContent = rangeLabel(c);
      badge.title = hasRange(c) ? uiText('К началу диапазона') : uiText('Перейти к кадру');
      badge.addEventListener('click', () => jumpTo(c));
      meta.append(badge);
    }
    if (c.region) {
      const shape = noteButton('region-indicator',uiText('Показать пометку'),'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M9 9h6v6H9z',()=>{
        if (timed(c)) jumpTo(c);
        else { resetTransform(); highlight(c); }
      });
      meta.append(shape);
      item.addEventListener('mouseenter', () => highlight(c));
      item.addEventListener('mouseleave', () => highlight(null));
    }
    if (Number.isFinite(Date.parse(c.timestamp))) {
      const time = document.createElement('time');
      const date = new Date(c.timestamp);
      time.textContent = date.toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
      time.title = date.toLocaleString('ru-RU');
      meta.append(time);
    }
    const text = document.createElement('div');
    text.className = 'note-text';
    text.textContent = c.text;
    text.style.color = c.commentColor;
    content.append(meta,text);
    const actions = document.createElement('div');
    actions.className = 'note-actions';
    const reply = noteButton('reply-button',uiText('Ответить'),'M10 5 3 12l7 7v-5c5 0 8 1 11 5-1-8-4-10-11-10z',()=>replyTo(c));
    actions.append(reply);
    const group = document.createElement('div');
    group.className = 'button-group';
    group.dataset.owner = c.name;
    for (const [type,path,title,action] of [
      ['flag','M5 21V4h14l-3 5 3 5H5',uiText('Важно'),'#ff0032'],
      ['check','M4 12l5 5L20 6',uiText('Выполнено'),'#11a900'],
      ['delete','M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7',uiText('Удалить свой комментарий'),'delete']
    ]) {
      const active = c.commentColor === action;
      const button = noteButton(type+'-button',active ? uiText('Снять отметку') : title,path,()=>{
        if (!requireName() || profileName() !== c.name) return;
        persist(() => reviewStore.edit(currentMediaFile.name,c,profileName(),active ? '#000000' : action));
      });
      if (type !== 'delete') button.setAttribute('aria-pressed',String(active));
      group.append(button);
    }
    actions.append(group);
    item.append(content,actions);
    commentsList.append(item);
  }
  renderMarkers();
  commentsList.scrollTop = position;
  updateAuthorActions();
  updateUnread();
  if (before) motion.rearrange(before,motion.notes(),true);
}

window.addEventListener('beforeunload', event => {
  if (saving || commentInput.value || currentRegion) {
    event.preventDefault();
    event.returnValue = true;
  }
});
