// file_selection.js

const selectFolderButton = document.getElementById('selectFolderButton');
const refreshButton = document.getElementById('refreshButton');

selectFolderButton.addEventListener('click', async () => {
  try {
    selectedFolderHandle = await window.showDirectoryPicker();
    await loadMediaFiles();
  } catch (error) {
    console.error('Ошибка при выборе папки:', error);
  }
});

refreshButton.addEventListener('click', async () => {
  if (selectedFolderHandle) {
    await loadMediaFiles();
  }
});



// Проверка, является ли файл медиафайлом
function isMediaFile(filename) {
  const extensions = ['.mp4', '.avi', '.mkv', '.jpg', '.jpeg', '.png', '.gif'];
  return extensions.some(ext => filename.toLowerCase().endsWith(ext));
}

// Определение типа медиафайла
function getMediaType(filename) {
  const videoExtensions = ['.mp4', '.avi', '.mkv'];
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif'];

  if (videoExtensions.some(ext => filename.toLowerCase().endsWith(ext))) {
    return 'video';
  } else if (imageExtensions.some(ext => filename.toLowerCase().endsWith(ext))) {
    return 'image';
  } else {
    return 'unknown';
  }
}

// Функция для выбора и отображения медиа
async function selectMedia(index) {
  currentMediaFile = mediaFiles[index];
  const file = await currentMediaFile.handle.getFile();
  const url = URL.createObjectURL(file);

  // Обновление отображаемого имени файла
  const fileNameDisplay = document.getElementById('fileNameDisplay');
  if (fileNameDisplay) {
    fileNameDisplay.textContent = currentMediaFile.name;
    console.log("Имя файла обновлено:", currentMediaFile.name);
  } else {
    console.error("Элемент 'fileNameDisplay' не найден в DOM.");
  }

  if (currentMediaFile.type === 'video') {
    videoPlayer.style.display = 'block';
    imageViewer.style.display = 'none';
    videoPlayer.src = url;

    videoPlayer.addEventListener('loadedmetadata', () => {
      commentCanvas.width = videoPlayer.clientWidth;
      commentCanvas.height = videoPlayer.clientHeight;
    });

    videoPlayer.play();
  } else if (currentMediaFile.type === 'image') {
    videoPlayer.style.display = 'none';
    imageViewer.style.display = 'block';
    imageViewer.src = url;

    imageViewer.addEventListener('load', () => {
      commentCanvas.width = imageViewer.clientWidth;
      commentCanvas.height = imageViewer.clientHeight;
    });
  } else {
    console.error('Неизвестный тип медиа файла');
  }

  clearComments();
  await loadComments();
  updateSelectedMedia(index);
}

// Обновление выбранного медиафайла
function updateSelectedMedia(index) {
  const items = document.querySelectorAll('#mediaList li');
  items.forEach((item, i) => {
    item.classList.toggle('selected', i === index);
  });
}
