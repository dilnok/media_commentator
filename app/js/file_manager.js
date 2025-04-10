// file_manager.js

let mediaFiles = [];
let currentMediaFile;
let selectedFolderHandle;

const mediaList = document.getElementById('mediaList');
const videoPlayer = document.getElementById('videoPlayer');
const imageViewer = document.getElementById('imageViewer');
const commentCanvas = document.createElement('canvas');

commentCanvas.style.display = 'none'; // Скрываем canvas, если он не нужен на экране
document.body.appendChild(commentCanvas);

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
      await loadMediaFiles();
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

    videoPlayer.addEventListener('loadedmetadata', () => {
      commentCanvas.width = videoPlayer.clientWidth;
      commentCanvas.height = videoPlayer.clientHeight;
    }, { once: true });

    videoPlayer.play();
  } else if (currentMediaFile.type === 'image') {
    videoPlayer.style.display = 'none';
    imageViewer.style.display = 'block';
    imageViewer.src = url;

    imageViewer.addEventListener('load', () => {
      commentCanvas.width = imageViewer.clientWidth;
      commentCanvas.height = imageViewer.clientHeight;
    }, { once: true });
  } else {
    console.error('Неизвестный тип медиафайла');
  }

  clearComments(); // Очистка комментариев
  await loadComments(); // Загрузка комментариев
  updateSelectedMedia(index);
}

// Обновление выделенного элемента в списке
function updateSelectedMedia(index) {
  const items = document.querySelectorAll('#mediaList .media-item');
  items.forEach((item, i) => {
    item.classList.toggle('selected', i === index);
  });
}