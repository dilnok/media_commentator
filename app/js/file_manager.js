// file_manager.js

let mediaFiles = [];
let currentMediaFile;
let selectedFolderHandle;

const mediaList = document.getElementById('mediaList');
const videoPlayer = document.getElementById('videoPlayer');
const imageViewer = document.getElementById('imageViewer');
const commentCanvas = document.getElementById('commentCanvas');

// Функция загрузки медиафайлов
async function loadMediaFiles() {
  mediaFiles = [];
  mediaList.innerHTML = '';

  await loadAllComments(); // Загружаем все данные из comments.json, включая completed

  for await (const entry of selectedFolderHandle.values()) {
    if (entry.kind === 'file' && isMediaFile(entry.name)) {
      const file = await entry.getFile();
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);

      const mediaMetadata = await getMediaMetadata(file, entry.name);
      const duration = mediaMetadata.duration ? formatDuration(mediaMetadata.duration) : 'N/A';
      const resolution = mediaMetadata.width && mediaMetadata.height ? `${mediaMetadata.width}x${mediaMetadata.height}` : 'N/A';

      // Проверяем, есть ли данные о файле в commentsData, и берём completed оттуда
      const fileCommentsData = commentsData[entry.name] || { comments: [], completed: false };

      mediaFiles.push({
        name: entry.name,
        handle: entry,
        size: sizeMB,
        width: mediaMetadata.width,
        height: mediaMetadata.height,
        duration: duration,
        type: mediaMetadata.type,
        resolution: resolution,
        completed: fileCommentsData.completed // Состояние выполнения из commentsData
      });
    }
  }

  // Сортируем файлы по имени
  mediaFiles.sort((a, b) => a.name.localeCompare(b.name));

  mediaFiles.forEach((media, index) => {
    const listItem = document.createElement('li');
    listItem.classList.add('media-item');
    listItem.dataset.filename = media.name;

    // Создаем кнопку-галочку
    const checkmarkButton = document.createElement('button');
    checkmarkButton.className = 'checkmark-button';
    checkmarkButton.innerHTML = media.completed ? '✔️' : '☐';

    // Обработчик клика по кнопке-галочке
    checkmarkButton.addEventListener('click', async (event) => {
      event.stopPropagation(); // Предотвращаем срабатывание выбора файла
      media.completed = !media.completed;
      checkmarkButton.innerHTML = media.completed ? '✔️' : '☐';
      listItem.classList.toggle('completed', media.completed);
      // Обновляем completed в commentsData
      if (!commentsData[media.name]) {
        commentsData[media.name] = { comments: [], completed: false };
      }
      commentsData[media.name].completed = media.completed;
      await saveComments(); // Сохраняем в comments.json
    });

    // Создаем контейнер для информации о медиафайле
    const mediaInfo = document.createElement('div');
    mediaInfo.innerHTML = `
      <strong>${truncateText(media.name, 100)}</strong><br>
      <span> ${media.size}mb</span>
      <span> ${media.resolution}px</span>
      <span> ${media.duration}sec</span>
      <span> <span class="comment-count">${commentsData[media.name] && commentsData[media.name].comments ? commentsData[media.name].comments.length : 0}</span></span>
    `;

    // Собираем элемент списка
    listItem.appendChild(checkmarkButton);
    listItem.appendChild(mediaInfo);

    // Применяем класс 'completed', если файл уже отмечен
    if (media.completed) {
      listItem.classList.add('completed');
    }

    // Обработчик клика по элементу списка для выбора медиафайла
    listItem.addEventListener('click', async () => {
      await selectMedia(index);
      updateSelectedMedia(index);
    });

    mediaList.appendChild(listItem);
  });
}

// Усечение текста для длинных имён файлов
function truncateText(text, maxLength) {
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

// Форматирование длительности видео
function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
}

// Получение метаданных медиафайла
async function getMediaMetadata(file, filename) {
  const mediaMetadata = {
    width: null,
    height: null,
    duration: null,
    type: null
  };

  if (isVideoFile(filename)) {
    mediaMetadata.type = 'video';
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';

      video.onloadedmetadata = () => {
        resolve({
          width: video.videoWidth,
          height: video.videoHeight,
          duration: video.duration,
          type: 'video'
        });
      };

      video.onerror = (error) => {
        reject(error);
      };

      video.src = URL.createObjectURL(file);
    });
  } else if (isImageFile(filename)) {
    mediaMetadata.type = 'image';
    return new Promise((resolve, reject) => {
      const img = new Image();

      img.onload = () => {
        resolve({
          width: img.width,
          height: img.height,
          duration: null,
          type: 'image'
        });
      };

      img.onerror = (error) => {
        reject(error);
      };

      img.src = URL.createObjectURL(file);
    });
  } else {
    return Promise.resolve(mediaMetadata);
  }
}

// Проверка, является ли файл медиафайлом
function isMediaFile(filename) {
  const extensions = ['.mp4', '.avi', '.mkv', '.jpg', '.jpeg', '.png', '.gif'];
  return extensions.some(ext => filename.toLowerCase().endsWith(ext));
}

// Проверка, является ли файл видео
function isVideoFile(filename) {
  const extensions = ['.mp4', '.avi', '.mkv'];
  return extensions.some(ext => filename.toLowerCase().endsWith(ext));
}

// Проверка, является ли файл изображением
function isImageFile(filename) {
  const extensions = ['.jpg', '.jpeg', '.png', '.gif'];
  return extensions.some(ext => filename.toLowerCase().endsWith(ext));
}

// Выбор и отображение медиафайла
async function selectMedia(index) {
  currentMediaFile = mediaFiles[index];
  const file = await currentMediaFile.handle.getFile();
  const url = URL.createObjectURL(file);

  if (currentMediaFile.type === 'video') {
    videoPlayer.style.display = 'block';
    imageViewer.style.display = 'none';
    videoPlayer.src = url;

    videoPlayer.addEventListener('loadeddata', () => {
      // Небольшая задержка, чтобы убедиться, что размеры videoPlayer обновились
      setTimeout(() => {
        resizeCanvasToMedia();
        redrawAllRegions();
      }, 100);
    }, { once: true });

    videoPlayer.play();
  } else if (currentMediaFile.type === 'image') {
    videoPlayer.style.display = 'none';
    imageViewer.style.display = 'block';
    imageViewer.src = url;

    imageViewer.addEventListener('load', () => {
      resizeCanvasToMedia();
      redrawAllRegions();
    }, { once: true });
  } else {
    console.error('Неизвестный тип медиафайла');
  }

  clearComments(); // Очистка комментариев
  await loadComments(); // Загрузка и отображение комментариев
  redrawAllRegions(); // Перерисовка всех регионов для нового файла
  updateSelectedMedia(index);
}

// Обновление выделенного элемента в списке
function updateSelectedMedia(index) {
  const items = document.querySelectorAll('#mediaList .media-item');
  items.forEach((item, i) => {
    item.classList.toggle('selected', i === index);
  });
}

/**
 * Изменяет размер canvas в соответствии с размером отображаемого медиа.
 */
function resizeCanvasToMedia() {
  const mediaElement = currentMediaFile.type === 'video' ? videoPlayer : imageViewer;
  if (mediaElement) {
    commentCanvas.width = mediaElement.clientWidth;
    commentCanvas.height = mediaElement.clientHeight;
    commentCanvas.style.top = `${mediaElement.offsetTop}px`;
    commentCanvas.style.left = `${mediaElement.offsetLeft}px`;
  }
}

// Перерисовываем canvas при изменении размера окна
window.addEventListener('resize', () => {
    if (currentMediaFile) {
        resizeCanvasToMedia();
        redrawAllRegions();
    }
});

let currentlyHoveredCommentId = null;
mediaContainer = document.querySelector('.media-container');

// Обработчик для подсветки комментария при наведении на его область
mediaContainer.addEventListener('mousemove', (e) => {
    // Не выполняем, если мы в режиме рисования или нет открытого файла
    if (isDrawingMode || !currentMediaFile) return;

    const rect = commentCanvas.getBoundingClientRect();
    // Координаты мыши относительно элемента canvas
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    // Применяем обратное преобразование, чтобы получить координаты на масштабированном canvas
    const transformedX = (mouseX - originX) / scale;
    const transformedY = (mouseY - originY) / scale;

    const comments = commentsData[currentMediaFile.name]?.comments || [];
    let foundCommentId = null;

    // Ищем комментарий, в область которого попадает курсор
    for (const comment of comments) {
        if (comment.region && isPointInRegion(transformedX, transformedY, comment.region)) {
            foundCommentId = comment.id;
            break; // Нашли первый, выходим
        }
    }

    // Если мышь над новой областью или ушла из старой
    if (foundCommentId !== currentlyHoveredCommentId) {
        // Убираем старую подсветку
        if (currentlyHoveredCommentId) {
            highlightRegion(currentlyHoveredCommentId, false);
        }
        // Добавляем новую подсветку
        if (foundCommentId) {
            highlightRegion(foundCommentId, true);
        }
        currentlyHoveredCommentId = foundCommentId;
    }
});

const ctx = commentCanvas.getContext('2d');
let startX, startY, isDrawing = false;

commentCanvas.addEventListener('mousedown', (e) => {
  if (!isDrawingMode) return;
  isDrawing = true;
  const rect = commentCanvas.getBoundingClientRect();
  startX = e.clientX - rect.left;
  startY = e.clientY - rect.top;
  clearTempRegion(); // Очищаем предыдущую временную область
});

commentCanvas.addEventListener('mousemove', (e) => {
  if (!isDrawing || !isDrawingMode) return;
  const rect = commentCanvas.getBoundingClientRect();
  const currentX = e.clientX - rect.left;
  const currentY = e.clientY - rect.top;

  const width = currentX - startX;
  const height = currentY - startY;

  clearTempRegion();
  ctx.strokeStyle = '#ff0032';
  ctx.lineWidth = 2;
  ctx.strokeRect(startX, startY, width, height);
});

commentCanvas.addEventListener('mouseup', (e) => {
  if (!isDrawingMode) return;
  isDrawing = false;
  const rect = commentCanvas.getBoundingClientRect();
  const endX = e.clientX - rect.left;
  const endY = e.clientY - rect.top;

  // Сохраняем относительные координаты
  currentRegion = {
    x: Math.min(startX, endX) / commentCanvas.width,
    y: Math.min(startY, endY) / commentCanvas.height,
    width: Math.abs(endX - startX) / commentCanvas.width,
    height: Math.abs(endY - startY) / commentCanvas.height
  };

  commentInput.focus(); // Фокусируемся на вводе комментария
});

/**
 * Очищает временный прямоугольник, который рисуется в данный момент.
 */
function clearTempRegion() {
    ctx.clearRect(0, 0, commentCanvas.width, commentCanvas.height);
    redrawAllRegions(); // Восстанавливаем все постоянные регионы
}

/**
 * Перерисовывает все сохраненные регионы для текущего медиафайла.
 */
function redrawAllRegions() {
    ctx.clearRect(0, 0, commentCanvas.width, commentCanvas.height);
    if (!commentsData[currentMediaFile?.name]?.comments) return;

    commentsData[currentMediaFile.name].comments.forEach(comment => {
        if (comment.region) {
            drawRegion(comment.region, comment.color);
        }
    });
}

/**
 * Рисует одну область на canvas.
 * @param {object} region - Объект с относительными координатами {x, y, width, height}.
 * @param {string} color - Цвет рамки.
 * @param {boolean} isHighlighted - Если true, область будет выделена.
 */
function drawRegion(region, color, isHighlighted = false) {
    ctx.save(); // Сохраняем текущее состояние контекста

    const { x, y, width, height } = region;
    const absX = x * commentCanvas.width;
    const absY = y * commentCanvas.height;
    const absWidth = width * commentCanvas.width;
    const absHeight = height * commentCanvas.height;
    const cornerRadius = 10;

    ctx.strokeStyle = color;
    ctx.lineWidth = isHighlighted ? 4 : 2;
    ctx.globalAlpha = isHighlighted ? 1.0 : 0.7;

    // Устанавливаем пунктирную линию
    ctx.setLineDash(isHighlighted ? [] : [10, 5]); // Сплошная при подсветке, пунктирная в обычном состоянии

    // Рисуем прямоугольник со скругленными углами
    ctx.beginPath();
    ctx.moveTo(absX + cornerRadius, absY);
    ctx.arcTo(absX + absWidth, absY, absX + absWidth, absY + absHeight, cornerRadius);
    ctx.arcTo(absX + absWidth, absY + absHeight, absX, absY + absHeight, cornerRadius);
    ctx.arcTo(absX, absY + absHeight, absX, absY, cornerRadius);
    ctx.arcTo(absX, absY, absX + absWidth, absY, cornerRadius);
    ctx.closePath();
    ctx.stroke();

    ctx.restore(); // Восстанавливаем состояние (убираем setLineDash и др.)
}

/**
 * Подсвечивает регион, связанный с комментарием.
 * @param {string} commentId - ID комментария.
 * @param {boolean} highlight - Включить или выключить подсветку.
 */
function highlightRegion(commentId, highlight) {
    redrawAllRegions(); // Перерисовываем все регионы в их обычном состоянии
    const comment = commentsData[currentMediaFile.name].comments.find(c => c.id === commentId);
    if (comment && comment.region) {
        drawRegion(comment.region, comment.color, highlight);
    }
    const commentElement = document.querySelector(`.comment[data-comment-id="${commentId}"]`);
    if (commentElement) {
        commentElement.classList.toggle('highlighted', highlight);
    }
}

/**
 * Проверяет, находится ли точка (x, y) внутри заданной области.
 * @param {number} x - Координата X точки.
 * @param {number} y - Координата Y точки.
 * @param {object} region - Объект области {x, y, width, height}.
 * @returns {boolean}
 */
function isPointInRegion(x, y, region) {
    const absX = region.x * commentCanvas.width;
    const absY = region.y * commentCanvas.height;
    const absWidth = region.width * commentCanvas.width;
    const absHeight = region.height * commentCanvas.height;

    return x >= absX && x <= absX + absWidth && y >= absY && y <= absY + absHeight;
}