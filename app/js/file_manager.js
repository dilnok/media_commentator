// file_manager.js

let mediaFiles = [];
let currentMediaFile;
let selectedFolderHandle;

const mediaList = document.getElementById('mediaList');
const videoPlayer = document.getElementById('videoPlayer');
const imageViewer = document.getElementById('imageViewer');
const commentCanvas = document.getElementById('commentCanvas');
const loadingStatus = document.getElementById('loadingStatus');

/**
 * Загружает медиафайлы из выбранной папки с отображением прогресса.
 * 1. Собирает все файловые записи.
 * 2. Фильтрует медиафайлы.
 * 3. Асинхронно обрабатывает каждый медиафайл, получая его метаданные.
 * 4. По мере обработки добавляет файлы в `mediaFiles` и обновляет UI.
 * 5. После завершения сортирует массив `mediaFiles` и перерисовывает список.
 */
async function loadMediaFiles() {
  // 1. Очистка и подготовка
  mediaFiles = [];
  mediaList.innerHTML = '';
  loadingStatus.textContent = 'Анализ папки...';
  loadingStatus.style.display = 'block';

  await loadAllComments(); // Загружаем все комментарии для подсчета

  // 2. Сбор и фильтрация файловых записей
  let allEntries = [];
  for await (const entry of selectedFolderHandle.values()) {
    allEntries.push(entry);
  }

  const mediaEntries = allEntries.filter(entry => entry.kind === 'file' && isMediaFile(entry.name));
  const totalFiles = mediaEntries.length;
  let loadedFilesCount = 0;
  
  if (totalFiles === 0) {
    loadingStatus.textContent = 'Медиафайлы не найдены.';
    return;
  }

  loadingStatus.textContent = `Загружено ${loadedFilesCount} из ${totalFiles}`;
  
  // 3. Асинхронная обработка каждого файла
  const filePromises = mediaEntries.map(async (entry) => {
    try {
      const file = await entry.getFile();
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      const mediaMetadata = await getMediaMetadata(file, entry.name);

      const fileCommentsData = commentsData[entry.name] || { comments: [], completed: false };

      const mediaData = {
        name: entry.name,
        handle: entry,
        size: sizeMB,
        width: mediaMetadata.width,
        height: mediaMetadata.height,
        duration: mediaMetadata.duration ? formatDuration(mediaMetadata.duration) : 'N/A',
        type: mediaMetadata.type,
        resolution: mediaMetadata.width && mediaMetadata.height ? `${mediaMetadata.width}x${mediaMetadata.height}` : 'N/A',
        completed: fileCommentsData.completed
      };
      
      mediaFiles.push(mediaData);

      // Обновляем счетчик и текст статуса после каждой успешной загрузки
      loadedFilesCount++;
      loadingStatus.textContent = `Загружено ${loadedFilesCount} из ${totalFiles}...`;

    } catch (error) {
      console.error(`Ошибка при обработке файла ${entry.name}:`, error);
      // Можно добавить обработку ошибок, например, пропустить файл
    }
  });

  // Ожидаем завершения обработки всех файлов
  await Promise.all(filePromises);

  // 4. Финальная сортировка и отрисовка
  sortAndRenderMediaList();

  loadingStatus.textContent = `Загружено ${totalFiles} файлов.`;
  // Прячем статус через несколько секунд для удобства
  setTimeout(() => {
    loadingStatus.style.display = 'none';
  }, 3000);
}

/**
 * Сортирует массив `mediaFiles` и отрисовывает полный список.
 */
function sortAndRenderMediaList() {
  // Сортируем массив mediaFiles по имени
  mediaFiles.sort((a, b) => a.name.localeCompare(b.name));

  // Очищаем список перед отрисовкой
  mediaList.innerHTML = '';

  // Отрисовываем каждый элемент
  mediaFiles.forEach((media) => {
    const listItem = createMediaListItem(media);
    mediaList.appendChild(listItem);
  });
}

/**
 * Создает DOM-элемент (<li>) для одного медиафайла.
 * @param {object} media - Объект с данными медиафайла.
 * @returns {HTMLLIElement} Готовый элемент списка.
 */
function createMediaListItem(media) {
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
    
    if (!commentsData[media.name]) {
      commentsData[media.name] = { comments: [], completed: false };
    }
    commentsData[media.name].completed = media.completed;
    await saveComments();
  });

  // Создаем контейнер для информации о медиафайле
  const mediaInfo = document.createElement('div');
  mediaInfo.className = 'media-info-container';
  const commentCount = commentsData[media.name]?.comments?.length || 0;
  
  mediaInfo.innerHTML = `
    <strong>${truncateText(media.name, 100)}</strong>
    <div class="metadata-line">
      <div>
        <span>${media.size}mb</span>
        <span>${media.resolution}px</span>
        <span>${media.duration}sec</span>
      </div>
      <div>
        <span ${commentCount > 0 ? 'class="comment-count"' : ''}>${commentCount}</span>
      </div>
    </div>
  `;

  // Собираем элемент списка
  listItem.appendChild(checkmarkButton);
  listItem.appendChild(mediaInfo);

  if (media.completed) {
    listItem.classList.add('completed');
  }

  // Обработчик клика по элементу списка
  listItem.addEventListener('click', async () => {
    // Находим актуальный индекс в отсортированном массиве mediaFiles
    const currentIndex = mediaFiles.findIndex(item => item.name === media.name);
    if (currentIndex !== -1) {
      await selectMedia(currentIndex);
    }
  });

  return listItem;
}


// Усечение текста для длинных имён файлов
function truncateText(text, maxLength) {
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

// Форматирование длительности видео
function formatDuration(seconds) {
  if (seconds === null || isNaN(seconds)) return 'N/A';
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
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true; // Важно для автовоспроизведения в некоторых браузерах

      video.onloadedmetadata = () => {
        URL.revokeObjectURL(video.src); // Освобождаем память
        resolve({
          width: video.videoWidth,
          height: video.videoHeight,
          duration: video.duration,
          type: 'video'
        });
      };

      video.onerror = () => {
        URL.revokeObjectURL(video.src);
        console.error(`Не удалось загрузить метаданные для видео: ${filename}`);
        resolve(mediaMetadata); // Возвращаем пустые метаданные
      };

      video.src = URL.createObjectURL(file);
    });
  } else if (isImageFile(filename)) {
    mediaMetadata.type = 'image';
    return new Promise((resolve) => {
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(img.src);
        resolve({
          width: img.width,
          height: img.height,
          duration: null,
          type: 'image'
        });
      };

      img.onerror = () => {
        URL.revokeObjectURL(img.src);
        console.error(`Не удалось загрузить метаданные для изображения: ${filename}`);
        resolve(mediaMetadata);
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
  if (index < 0 || index >= mediaFiles.length) return;
  
  currentMediaFile = mediaFiles[index];
  const file = await currentMediaFile.handle.getFile();
  const url = URL.createObjectURL(file);

  // Отключаем предыдущий источник, если он есть, чтобы освободить память
  if (videoPlayer.src) URL.revokeObjectURL(videoPlayer.src);
  if (imageViewer.src) URL.revokeObjectURL(imageViewer.src);

  if (currentMediaFile.type === 'video') {
    videoPlayer.style.display = 'block';
    imageViewer.style.display = 'none';
    videoPlayer.src = url;

    videoPlayer.addEventListener('loadeddata', () => {
      setTimeout(() => {
        resizeCanvasToMedia();
        redrawAllRegions();
      }, 100);
    }, { once: true });

    videoPlayer.play().catch(e => console.error("Ошибка воспроизведения видео:", e));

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

  clearComments();
  await loadComments();
  redrawAllRegions();
  updateSelectedMediaUI(index);
}


// Обновление выделенного элемента в списке
function updateSelectedMediaUI(index) {
    const items = document.querySelectorAll('#mediaList .media-item');
    items.forEach((item, i) => {
        const itemFilename = item.dataset.filename;
        const selectedFilename = mediaFiles[index]?.name;
        item.classList.toggle('selected', itemFilename === selectedFilename);
    });
}


/**
 * Изменяет размер canvas в соответствии с размером отображаемого медиа.
 */
function resizeCanvasToMedia() {
  const mediaElement = currentMediaFile.type === 'video' ? videoPlayer : imageViewer;
  if (mediaElement && mediaElement.offsetParent) { // Проверяем, видим ли элемент
    commentCanvas.width = mediaElement.clientWidth;
    commentCanvas.height = mediaElement.clientHeight;
    commentCanvas.style.top = `${mediaElement.offsetTop}px`;
    commentCanvas.style.left = `${mediaElement.offsetLeft}px`;
  }
}


// Перерисовываем canvas при изменении размера окна
window.addEventListener('resize', () => {
    if (currentMediaFile) {
        // Используем requestAnimationFrame для более плавного ресайза
        requestAnimationFrame(() => {
            resizeCanvasToMedia();
            redrawAllRegions();
        });
    }
});

let currentlyHoveredCommentId = null;
mediaContainer = document.querySelector('.media-container');

// Обработчик для подсветки комментария при наведении на его область
mediaContainer.addEventListener('mousemove', (e) => {
    if (isDrawingMode || !currentMediaFile) return;

    const rect = commentCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Применяем обратное преобразование, чтобы получить координаты на масштабированном canvas
    const transformedX = (mouseX - originX) / scale;
    const transformedY = (mouseY - originY) / scale;

    const comments = commentsData[currentMediaFile.name]?.comments || [];
    let foundCommentId = null;

    for (const comment of comments) {
        if (comment.region && isPointInRegion(transformedX, transformedY, comment.region)) {
            foundCommentId = comment.id;
            break;
        }
    }

    if (foundCommentId !== currentlyHoveredCommentId) {
        if (currentlyHoveredCommentId) {
            highlightRegion(currentlyHoveredCommentId, false);
        }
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
  // Применяем обратное преобразование к координатам начала
  startX = (e.clientX - rect.left - originX) / scale;
  startY = (e.clientY - rect.top - originY) / scale;
  
  clearTempRegion();
});


commentCanvas.addEventListener('mousemove', (e) => {
  if (!isDrawing || !isDrawingMode) return;
  const rect = commentCanvas.getBoundingClientRect();
  const currentX = (e.clientX - rect.left - originX) / scale;
  const currentY = (e.clientY - rect.top - originY) / scale;

  const width = currentX - startX;
  const height = currentY - startY;

  clearTempRegion();
  ctx.save();
  ctx.strokeStyle = '#ff0032';
  ctx.lineWidth = 2 / scale; // Корректируем толщину линии с учетом масштаба
  ctx.strokeRect(startX, startY, width, height);
  ctx.restore();
});


commentCanvas.addEventListener('mouseup', (e) => {
  if (!isDrawingMode) return;
  isDrawing = false;
  const rect = commentCanvas.getBoundingClientRect();
  const endX = (e.clientX - rect.left - originX) / scale;
  const endY = (e.clientY - rect.top - originY) / scale;

  // Сохраняем относительные координаты, не зависящие от текущего масштаба и положения
  const canvasWidth = commentCanvas.width / scale;
  const canvasHeight = commentCanvas.height / scale;

  currentRegion = {
    x: Math.min(startX, endX) / canvasWidth,
    y: Math.min(startY, endY) / canvasHeight,
    width: Math.abs(endX - startX) / canvasWidth,
    height: Math.abs(endY - startY) / canvasHeight
  };

  commentInput.focus();
  isDrawingMode = false;
  drawRegionButton.classList.remove('active');
  commentCanvas.style.pointerEvents = 'none';
  redrawAllRegions(); // Перерисовываем все, чтобы показать новый регион в постоянном стиле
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
    // Очищаем canvas с учетом текущей трансформации
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, commentCanvas.width, commentCanvas.height);
    ctx.restore();

    if (!commentsData[currentMediaFile?.name]?.comments) return;

    commentsData[currentMediaFile.name].comments.forEach(comment => {
        if (comment.region) {
            drawRegion(comment.region, comment.color, comment.id === currentlyHoveredCommentId);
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
    ctx.save();

    const canvasWidth = commentCanvas.width / scale;
    const canvasHeight = commentCanvas.height / scale;

    const absX = region.x * canvasWidth;
    const absY = region.y * canvasHeight;
    const absWidth = region.width * canvasWidth;
    const absHeight = region.height * canvasHeight;
    const cornerRadius = 10 / scale; // Масштабируем радиус

    ctx.strokeStyle = color;
    ctx.lineWidth = (isHighlighted ? 4 : 2) / scale; // Масштабируем толщину линии
    ctx.globalAlpha = isHighlighted ? 1.0 : 0.7;
    ctx.setLineDash(isHighlighted ? [] : [10 / scale, 5 / scale]);

    ctx.beginPath();
    ctx.moveTo(absX + cornerRadius, absY);
    ctx.arcTo(absX + absWidth, absY, absX + absWidth, absY + absHeight, cornerRadius);
    ctx.arcTo(absX + absWidth, absY + absHeight, absX, absY + absHeight, cornerRadius);
    ctx.arcTo(absX, absY + absHeight, absX, absY, cornerRadius);
    ctx.arcTo(absX, absY, absX + absWidth, absY, cornerRadius);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
}


/**
 * Подсвечивает регион, связанный с комментарием.
 * @param {string} commentId - ID комментария.
 * @param {boolean} highlight - Включить или выключить подсветку.
 */
function highlightRegion(commentId, highlight) {
    currentlyHoveredCommentId = highlight ? commentId : null;
    redrawAllRegions(); // Перерисовываем все регионы
    
    const commentElement = document.querySelector(`.comment[data-comment-id="${commentId}"]`);
    if (commentElement) {
        commentElement.classList.toggle('highlighted', highlight);
    }
}


/**
 * Проверяет, находится ли точка (x, y) внутри заданной области.
 * @param {number} x - Координата X точки (уже в системе координат canvas).
 * @param {number} y - Координата Y точки (уже в системе координат canvas).
 * @param {object} region - Объект области {x, y, width, height}.
 * @returns {boolean}
 */
function isPointInRegion(x, y, region) {
    const canvasWidth = commentCanvas.width / scale;
    const canvasHeight = commentCanvas.height / scale;

    const absX = region.x * canvasWidth;
    const absY = region.y * canvasHeight;
    const absWidth = region.width * canvasWidth;
    const absHeight = region.height * canvasHeight;

    return x >= absX && x <= absX + absWidth && y >= absY && y <= absY + absHeight;
}