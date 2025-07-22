// comments.js

const commentInput = document.getElementById('commentInput');
const sendCommentButton = document.getElementById('sendCommentButton');
const commentsList = document.getElementById('commentsList');
const commenterNameInput = document.getElementById('commenterNameInput');
const commenterColorSelect = document.getElementById('commenterColorSelect');

/**
 * Получает одну запись о файле с сервера, явно указывая fieldKey.
 * Это более надежный способ, чем filesDatasheet.records.get, который может не передавать глобальные настройки.
 * @param {string} recordId - ID записи файла.
 * @returns {Promise<object>} - Объект записи с сервера.
 */
async function getFileRecord(recordId) {
  const response = await apitable.request({
    path: `/datasheets/${APITABLE_CONFIG.FILES_DATASHEET_ID}/records`,
    method: 'get',
    params: {
      recordIds: [recordId],
      fieldKey: 'name' // Явно указываем, чтобы гарантированно получить поля по имени
    }
  });
  if (!response.success || !response.data.records || !response.data.records.length) {
    throw new Error(response.message || "Не удалось найти запись о файле для обновления.");
  }
  return response.data.records[0];
}

async function postComment() {
  const text = commentInput.value;
  const name = commenterNameInput.value || 'Аноним';
  const color = commenterColorSelect.value || '#000000';
  
  if (text.trim()) {
    const originalButtonText = sendCommentButton.textContent;
    sendCommentButton.disabled = true;
    commentInput.disabled = true;
    sendCommentButton.textContent = 'Отправка...';

    try {
      // 1. Создаем новую запись комментария.
      const response = await addComment(name, color, text);
      if (!response.success) throw new Error(response.message);

      const newCommentRecord = response.data.records[0];
      const newCommentId = newCommentRecord.recordId;

      // 2. Получаем АКТУАЛЬНОЕ состояние записи файла из базы данных, чтобы избежать гонки данных.
      const fileRecord = await getFileRecord(currentMediaFile.airtableId);
      const rawComments = fileRecord.fields.Comments || [];
      let existingCommentIds = (rawComments.length > 0 && typeof rawComments[0] === 'object')
        ? rawComments.map(link => link.recordId)
        : rawComments;

      // 3. Добавляем новый ID, избегая дубликатов.
      if (!existingCommentIds.includes(newCommentId)) {
        existingCommentIds.push(newCommentId);
      }

      // 4. Обновляем запись файла с полным и актуальным списком комментариев.
      await filesDatasheet.records.update([
        {
          recordId: currentMediaFile.airtableId,
          fields: { "Comments": existingCommentIds }
        }
      ]);

      // 5. Обновляем локальный кэш и UI.
      currentMediaFile.commentIds = existingCommentIds;
      displayComment(newCommentRecord.fields, newCommentId);
      commentInput.value = '';
      await updateCommentCount(currentMediaFile.name, existingCommentIds.length);
    } catch (error) {
      console.error("Не удалось отправить комментарий:", error);
      alert("Не удалось отправить комментарий. Пожалуйста, попробуйте еще раз.");
    } finally {
      sendCommentButton.disabled = false;
      commentInput.disabled = false;
      sendCommentButton.textContent = originalButtonText;
    }
  }
}

// Обработчик отправки комментария при нажатии на кнопку "Отправить"
sendCommentButton.addEventListener('click', async () => {
  await postComment();
});

// Обработчик отправки комментария по нажатию Enter (без Shift)
commentInput.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    await postComment();
  }
});

// Загрузка комментариев для текущего медиафайла
async function loadComments() {
  clearComments();
  if (!currentMediaFile || !currentMediaFile.commentIds || currentMediaFile.commentIds.length === 0) {
    return;
  }

  try {
    // Используем SDK APITable для получения комментариев по их ID
    const response = await commentsDatasheet.records.get(currentMediaFile.commentIds);
    if (response.success) {
      // APITable SDK возвращает recordId, а не просто id
      response.data.records.forEach(record => {
        // Добавляем проверку на случай, если комментарий был удален или поврежден в базе
        if (record && record.fields) {
          displayComment(record.fields, record.recordId);
        }
      });
    }
  } catch (error) {
    console.error("Ошибка при загрузке комментариев из APITable:", error);
  }
}

// Добавление комментария
async function addComment(name, color, text) {
  const commentFields = {
    "Text": text,
    "Author": name,
    "AuthorColor": color,
    "StatusColor": '#000000',
    "File": [currentMediaFile.airtableId] // Связываем с записью файла
  };

  // Используем SDK для создания одной записи
  return await commentsDatasheet.records.create([{ fields: commentFields }]);
}

// Отображение комментария в списке
function displayComment(commentFields, recordId) {
  const commentElement = document.createElement('div');
  commentElement.className = 'comment';
  commentElement.dataset.recordId = recordId; // Сохраняем ID для будущих действий

  const commentContent = document.createElement('div');
  commentContent.className = 'comment-content';

  const commentName = document.createElement('strong');
  commentName.textContent = `${commentFields.Author}: `;
  commentName.style.color = commentFields.AuthorColor;

  const commentText = document.createElement('span');
  commentText.textContent = commentFields.Text;
  commentText.style.color = commentFields.StatusColor;

  commentContent.appendChild(commentName);
  commentContent.appendChild(commentText);

  // Функция для обновления статуса комментария
  const updateStatus = async (color) => {
    try {
      commentText.style.color = color;
      // Используем SDK для обновления одной записи
      await commentsDatasheet.records.update([{ recordId: recordId, fields: { "StatusColor": color } }]);
    } catch (error) {
      console.error("Не удалось обновить статус комментария:", error);
      alert("Не удалось обновить статус.");
    }
  };

  const flagButton = document.createElement('button');
  flagButton.className = 'flag-button';
  flagButton.textContent = '🚩';
  flagButton.addEventListener('click', () => updateStatus('#ff0032'));

  const checkButton = document.createElement('button');
  checkButton.className = 'check-button';
  checkButton.textContent = '✔️';
  checkButton.addEventListener('click', () => updateStatus('#11a900'));

  const deleteButton = document.createElement('button');
  deleteButton.className = 'delete-button';
  deleteButton.textContent = '🗑️';
  deleteButton.addEventListener('click', () => deleteComment(recordId, commentElement));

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
async function deleteComment(recordId, element) {
  // Блокируем кнопку, чтобы избежать двойного нажатия
  const deleteButton = element.querySelector('.delete-button');
  if (deleteButton) deleteButton.disabled = true;

  try {
    // 1. Получаем АКТУАЛЬНОЕ состояние записи файла из базы данных.
    const fileRecord = await getFileRecord(currentMediaFile.airtableId);
    const rawComments = fileRecord.fields.Comments || [];
    let existingCommentIds = (rawComments.length > 0 && typeof rawComments[0] === 'object')
      ? rawComments.map(link => link.recordId)
      : rawComments;

    // 2. Удаляем ID из списка.
    const updatedCommentIds = existingCommentIds.filter(id => id !== recordId);

    // 3. Обновляем запись файла с новым списком.
    await filesDatasheet.records.update([
      {
        recordId: currentMediaFile.airtableId,
        fields: { "Comments": updatedCommentIds }
      }
    ]);

    // 4. Удаляем саму запись комментария.
    await commentsDatasheet.records.delete([recordId]);

    // 5. Обновляем локальный кэш и UI.
    currentMediaFile.commentIds = updatedCommentIds;
    commentsList.removeChild(element);
    await updateCommentCount(currentMediaFile.name, updatedCommentIds.length);
  } catch (error) {
    console.error("Ошибка при удалении комментария:", error);
    alert("Не удалось удалить комментарий.");
    // Разблокируем кнопку в случае ошибки
    if (deleteButton) deleteButton.disabled = false;
  }
}

// Обновление количества комментариев
async function updateCommentCount(fileName, newCount) {
  const listItem = document.querySelector(`#mediaList li[data-filename="${fileName}"]`);
  if (listItem) {
    const commentBadge = listItem.querySelector('.comment-count');
    commentBadge.textContent = newCount;
  }
}

// Очистка списка комментариев
function clearComments() {
  commentsList.innerHTML = '';
}