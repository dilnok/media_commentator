// comments.js

let commentsData = {};
let isDrawingMode = false;
let currentRegion = null;

const commentInput = document.getElementById('commentInput');
const sendCommentButton = document.getElementById('sendCommentButton');
const commentsList = document.getElementById('commentsList');
const commenterNameInput = document.getElementById('commenterNameInput');
const commenterColorSelect = document.getElementById('commenterColorSelect');
const drawRegionButton = document.getElementById('drawRegionButton');

drawRegionButton.addEventListener('click', () => {
  isDrawingMode = !isDrawingMode;
  drawRegionButton.classList.toggle('active', isDrawingMode);
  commentCanvas.style.pointerEvents = isDrawingMode ? 'auto' : 'none';
  if (isDrawingMode) {
    commentInput.placeholder = 'Нарисуйте область на медиа, а затем введите комментарий...';
  } else {
    commentInput.placeholder = 'Введите комментарий...';
    clearTempRegion(); // Очищаем временную область, если вышли из режима рисования
  }
});

async function save() {
  const text = commentInput.value;
  const name = commenterNameInput.value || 'Аноним';
  const color = commenterColorSelect.value || '#000000';
  
  if (text.trim()) {
    //await loadMediaFiles(); // Обновляем списокфайлов после отправки комментария
    addComment(name, color, text, currentRegion);

    // Сбрасываем режим рисования после добавления комментария
    isDrawingMode = false;
    drawRegionButton.classList.remove('active');
    commentCanvas.style.pointerEvents = 'none';
    currentRegion = null;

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

/**
 * Загружает все комментарии и статусы выполнения из папки.
 * 1. Ищет все файлы `comments_*.json` и объединяет их.
 * 2. Загружает статусы выполнения из `_completed_statuses.json`.
 */
async function loadAllComments() {
  commentsData = {};

  try {
    // 1. Загружаем все комментарии
    for await (const entry of selectedFolderHandle.values()) {
      if (entry.kind === 'file' && entry.name.startsWith('comments_') && entry.name.endsWith('.json')) {
        const file = await entry.getFile();
        const text = await file.text();
        if (text) {
          const userCommentsData = JSON.parse(text);
          // Объединяем комментарии
          for (const filename in userCommentsData) {
            if (!commentsData[filename]) {
              commentsData[filename] = { comments: [], completed: false };
            }
            commentsData[filename].comments.push(...userCommentsData[filename].comments);
          }
        }
      }
    }

    // 2. Загружаем статусы выполнения
    try {
      const completedFileHandle = await selectedFolderHandle.getFileHandle('_completed_statuses.json');
      const file = await completedFileHandle.getFile();
      const text = await file.text();
      if (text) {
        const completedStatuses = JSON.parse(text);
        for (const filename in completedStatuses) {
          // Если для этого файла еще нет данных (т.е. нет комментариев), создаем запись.
          if (!commentsData[filename]) {
            commentsData[filename] = { comments: [], completed: false };
          }
          // Применяем статус "выполнено".
          commentsData[filename].completed = completedStatuses[filename].completed;
        }
      }
    } catch (error) {
      if (error.name !== 'NotFoundError') console.warn('Файл _completed_statuses.json не найден, будет создан новый.');
    }
  } catch (error) {
    console.error('Ошибка при полной загрузке комментариев:', error);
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

/**
 * Сохраняет данные.
 * - Комментарии текущего пользователя сохраняются в его личный файл `comments_[имя].json`.
 * - Статусы "выполнено" сохраняются в общий файл `_completed_statuses.json`.
 */
async function saveComments() {
  try {
    const commenterName = commenterNameInput.value || 'Аноним';
    const userCommentsFilename = `comments_${commenterName}.json`;

    const userCommentsData = {};
    const completedStatuses = {};

    // Разделяем данные для сохранения
    for (const filename in commentsData) {
      const fileData = commentsData[filename];
      const currentUserComments = fileData.comments.filter(c => c.name === commenterName);

      if (currentUserComments.length > 0) {
        userCommentsData[filename] = { comments: currentUserComments };
      }
      completedStatuses[filename] = { completed: fileData.completed };
    }

    // 1. Сохраняем комментарии пользователя
    const userCommentsFileHandle = await selectedFolderHandle.getFileHandle(userCommentsFilename, { create: true });
    const userWritable = await userCommentsFileHandle.createWritable();
    await userWritable.write(JSON.stringify(userCommentsData, null, 2));
    await userWritable.close();

    // 2. Сохраняем статусы "выполнено"
    const completedFileHandle = await selectedFolderHandle.getFileHandle('_completed_statuses.json', { create: true });
    const completedWritable = await completedFileHandle.createWritable();
    await completedWritable.write(JSON.stringify(completedStatuses, null, 2));
    await completedWritable.close();

  } catch (error) {
    console.error('Ошибка при сохранении данных:', error);
  }
}

// Добавление комментария
function addComment(name, color, text, region) {
  if (!commentsData[currentMediaFile.name]) {
    commentsData[currentMediaFile.name] = { comments: [], completed: false };
  }

  const comment = {
    id: `comment-${Date.now()}-${Math.random()}`, // Уникальный ID для связи
    name,
    color,
    text,
    commentColor: '#000000', // Цвет текста комментария по умолчанию
    timestamp: new Date().toISOString()
  };

  if (region) {
    comment.region = region;
  }

  commentsData[currentMediaFile.name].comments.push(comment);
  displayComment(comment);
  updateCommentCount();
}

// Отображение комментария в списке
function displayComment(comment) {
  const commentElement = document.createElement('div');
  commentElement.className = 'comment';
  commentElement.dataset.commentId = comment.id;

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

  // Если у комментария есть область, добавляем иконку
  if (comment.region) {
    const regionIcon = document.createElement('span');
    regionIcon.className = 'region-indicator';
    regionIcon.title = 'К этому комментарию привязана область';
    regionIcon.textContent = '🖼️';
    commentContent.appendChild(regionIcon);
  }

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

  // Добавляем обработчики для подсветки
  if (comment.region) {
    commentElement.addEventListener('mouseenter', () => {
      highlightRegion(comment.id, true);
    });
    commentElement.addEventListener('mouseleave', () => {
      highlightRegion(comment.id, false);
      // redrawAllRegions(); // Перерисовываем все, чтобы убрать подсветку
    });
  }
}

// Удаление комментария
function deleteComment(comment) {
  const fileComments = commentsData[currentMediaFile.name].comments;
  const index = fileComments.indexOf(comment);
  if (index > -1) {
    fileComments.splice(index, 1);
    redrawAllRegions(); // Перерисовываем canvas после удаления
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