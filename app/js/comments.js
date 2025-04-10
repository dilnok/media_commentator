// comments.js

let commentsData = {};

const commentInput = document.getElementById('commentInput');
const sendCommentButton = document.getElementById('sendCommentButton');
const commentsList = document.getElementById('commentsList');
const commenterNameInput = document.getElementById('commenterNameInput');
const commenterColorSelect = document.getElementById('commenterColorSelect');

async function save() {
  const text = commentInput.value;
  const name = commenterNameInput.value || 'Аноним';
  const color = commenterColorSelect.value || '#000000';
  
  if (text.trim()) {
    await loadMediaFiles();

    addComment(name, color, text);
    commentInput.value = '';

    await saveComments();
  }
}

// Обработчик отправки комментария при нажатии на кнопку "Отправить"
sendCommentButton.addEventListener('click', async () => {
  await save();
});

// Обработчик отправки комментария по нажатию Enter (без Shift)
commentInput.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();

    await save();
  }
});

// Загрузка всех данных из файла comments.json
async function loadAllComments() {
  commentsData = {};

  try {
    const commentsFileHandle = await selectedFolderHandle.getFileHandle('comments.json', { create: true });
    const file = await commentsFileHandle.getFile();
    const text = await file.text();
    if (text) {
      commentsData = JSON.parse(text);
    }
  } catch (error) {
    console.error('Ошибка при загрузке комментариев:', error);
  }
}

// Загрузка комментариев для текущего медиафайла
async function loadComments() {
  commentsList.innerHTML = '';

  if (commentsData[currentMediaFile.name] && commentsData[currentMediaFile.name].comments) {
    commentsData[currentMediaFile.name].comments.forEach(comment => displayComment(comment));
  }

  updateCommentCount();
}

// Сохранение данных в файл comments.json
async function saveComments() {
  try {
    const commentsFileHandle = await selectedFolderHandle.getFileHandle('comments.json', { create: true });
    const writable = await commentsFileHandle.createWritable();
    await writable.write(JSON.stringify(commentsData, null, 2));
    await writable.close();
  } catch (error) {
    console.error('Ошибка при сохранении комментариев:', error);
  }
}

// Добавление комментария
function addComment(name, color, text) {
  if (!commentsData[currentMediaFile.name]) {
    commentsData[currentMediaFile.name] = { comments: [], completed: false };
  }

  const comment = {
    name,
    color,
    text,
    commentColor: '#000000', // Цвет текста комментария по умолчанию
    timestamp: new Date().toISOString()
  };

  commentsData[currentMediaFile.name].comments.push(comment);
  displayComment(comment);
  updateCommentCount();
}

// Отображение комментария в списке
function displayComment(comment) {
  const commentElement = document.createElement('div');
  commentElement.className = 'comment';

  const commentContent = document.createElement('div');
  commentContent.className = 'comment-content';

  const commentName = document.createElement('strong');
  commentName.textContent = `${comment.name}: `;
  commentName.style.color = comment.color;

  const commentText = document.createElement('span');
  commentText.textContent = comment.text;
  commentText.style.color = comment.commentColor;

  commentContent.appendChild(commentName);
  commentContent.appendChild(commentText);

  const flagButton = document.createElement('button');
  flagButton.className = 'flag-button';
  flagButton.textContent = '🚩';
  flagButton.addEventListener('click', async () => {
    commentText.style.color = '#ff0032';
    comment.commentColor = '#ff0032';
    await saveComments();
  });

  const checkButton = document.createElement('button');
  checkButton.className = 'check-button';
  checkButton.textContent = '✔️';
  checkButton.addEventListener('click', async () => {
    commentText.style.color = '#11a900';
    comment.commentColor = '#11a900';
    await saveComments();
  });

  const deleteButton = document.createElement('button');
  deleteButton.className = 'delete-button';
  deleteButton.textContent = '🗑️';
  deleteButton.addEventListener('click', async () => {
    deleteComment(comment);
    commentsList.removeChild(commentElement);
    await saveComments();
    updateCommentCount();
  });

  const buttonGroup = document.createElement('div');
  buttonGroup.className = 'button-group';
  buttonGroup.appendChild(flagButton);
  buttonGroup.appendChild(checkButton);
  buttonGroup.appendChild(deleteButton);

  commentElement.appendChild(commentContent);
  commentElement.appendChild(buttonGroup);
  commentsList.appendChild(commentElement);
}

// Удаление комментария
function deleteComment(comment) {
  const fileComments = commentsData[currentMediaFile.name].comments;
  const index = fileComments.indexOf(comment);
  if (index > -1) {
    fileComments.splice(index, 1);
  }
}

// Обновление количества комментариев
function updateCommentCount() {
  const listItem = document.querySelector(`#mediaList li[data-filename="${currentMediaFile.name}"]`);
  if (listItem) {
    const commentCount = commentsData[currentMediaFile.name] && commentsData[currentMediaFile.name].comments ? commentsData[currentMediaFile.name].comments.length : 0;
    let commentBadge = listItem.querySelector('.comment-count');
    if (!commentBadge) {
      commentBadge = document.createElement('span');
      commentBadge.className = 'comment-count';
      listItem.appendChild(commentBadge);
    }
    commentBadge.textContent = commentCount;
  }
}

// Очистка списка комментариев
function clearComments() {
  commentsList.innerHTML = '';
}