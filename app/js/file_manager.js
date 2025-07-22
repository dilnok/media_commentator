// file_manager.js

let mediaFiles = [];
let currentMediaFile;
let selectedFolderHandle;
let airtableFileRecords = new Map(); // Кэш записей из Airtable <fileName, record>

const mediaList = document.getElementById('mediaList');
const videoPlayer = document.getElementById('videoPlayer');
const imageViewer = document.getElementById('imageViewer');

/**
 * Загружает все записи из таблицы APITable, обрабатывая пагинацию.
 * Это более надежная замена встроенному методу queryAll, так как мы явно контролируем параметры на каждой странице.
 * @param {object} datasheet - Инстанс таблицы из SDK APITable.
 * @param {object} options - Опции для запроса (например, fieldKey, filterByFormula).
 * @returns {Promise<Array>} - Массив всех записей.
 */
async function queryAllRecords(datasheet, options) {
  const allRecords = [];
  let pageNum = 1;
  const pageSize = 200; // Можно настроить, 200 - хороший баланс

  while (true) {
    const response = await datasheet.records.query({
      ...options,
      pageSize,
      pageNum,
    });

    if (!response.success) {
      throw new Error(`APITable query failed: ${response.message}`);
    }

    const records = response.data.records;
    if (records && records.length > 0) {
      allRecords.push(...records);
    }

    if (!records || records.length < pageSize) {
      // Это была последняя страница
      break;
    }
    pageNum++;
  }
  return allRecords;
}

// Функция загрузки медиафайлов
async function loadMediaFiles() {
  mediaFiles = [];
  mediaList.innerHTML = '';
  airtableFileRecords.clear();

  // 1. Загружаем все записи о файлах из Airtable
  try {
    // Используем нашу собственную функцию для надежной загрузки всех записей
    const allFileRecordsFromApi = await queryAllRecords(filesDatasheet, { fieldKey: 'name' });

    for (const record of allFileRecordsFromApi) {
      // Добавим проверку, что запись и поле 'fields' существуют,
      // чтобы избежать ошибок с пустыми или поврежденными строками в базе данных.
      if (record && record.fields && record.fields.FileName) {
        // APITable SDK возвращает recordId, а не просто id
        const airtableRecord = { id: record.recordId, fields: record.fields };
        airtableFileRecords.set(record.fields.FileName, airtableRecord);
      } else {
        console.warn('Пропущена некорректная запись из APITable:', record);
      }
    }
  } catch (error) {
    console.error("Не удалось загрузить данные из APITable. Работа с комментариями и статусами невозможна.", error);
    alert("Ошибка подключения к базе данных APITable. Проверьте настройки в apitable_init.js и доступность сервера. Подробности в консоли разработчика (F12).");
    return; // Прерываем выполнение, если база недоступна
  }

  // 2. Сканируем локальную папку
  for await (const entry of selectedFolderHandle.values()) {
    if (entry.kind === 'file' && isMediaFile(entry.name)) {
      // 3. Синхронизируем с Airtable: если файла нет в базе, создаем его
      let airtableRecord = airtableFileRecords.get(entry.name);
      if (!airtableRecord) {
        try {
          // Используем SDK для создания записи
          const response = await filesDatasheet.records.create([{ fields: { "FileName": entry.name, "Completed": false } }]);
          if (!response.success) throw new Error(response.message);
          
          const newSdkRecord = response.data.records[0];
          airtableRecord = { id: newSdkRecord.recordId, fields: newSdkRecord.fields };
          airtableFileRecords.set(entry.name, airtableRecord);
        } catch (error) {
          console.error(`Не удалось создать запись для файла ${entry.name} в Airtable.`, error);
          continue; // Пропускаем этот файл, если не удалось создать запись
        }
      }

      const file = await entry.getFile();
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);

      const mediaMetadata = await getMediaMetadata(file, entry.name);
      const duration = mediaMetadata.duration ? formatDuration(mediaMetadata.duration) : 'N/A';
      const resolution = mediaMetadata.width && mediaMetadata.height ? `${mediaMetadata.width}x${mediaMetadata.height}` : 'N/A';

      mediaFiles.push({
        name: entry.name,
        handle: entry,
        size: sizeMB,
        width: mediaMetadata.width,
        height: mediaMetadata.height,
        duration: duration,
        type: mediaMetadata.type,
        resolution: resolution,
        completed: airtableRecord.fields.Completed || false,
        airtableId: airtableRecord.id, // id здесь это recordId
        // Поле 'Comments' из APITable может возвращать данные в разных форматах.
        // Этот код определяет, является ли это массивом объектов (и извлекает ID)
        // или уже готовым массивом ID.
        commentIds: (() => {
          const rawComments = airtableRecord.fields.Comments || [];
          if (rawComments.length > 0 && typeof rawComments[0] === 'object' && rawComments[0] !== null && 'recordId' in rawComments[0]) {
            // Формат: [ { recordId: '...' }, { recordId: '...' } ]
            return rawComments.map(commentLink => commentLink.recordId);
          }
          // Предполагаем, что это уже массив ID, например: [ 'rec...', 'rec...' ] или пустой массив.
          return rawComments;
        })()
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
      try {
        // Используем SDK для обновления записи
        await filesDatasheet.records.update([{ recordId: media.airtableId, fields: { "Completed": media.completed } }]);
      } catch (error) {
        console.error(`Не удалось обновить статус для файла ${media.name}`, error);
        // Можно вернуть чекбокс в исходное состояние
      }
    });

    // Создаем контейнер для информации о медиафайле
    const mediaInfo = document.createElement('div');
    mediaInfo.innerHTML = `
      <strong>${truncateText(media.name, 100)}</strong><br>
      <span> ${media.size}mb</span>
      <span> ${media.resolution}px</span>
      <span> ${media.duration}sec</span>
      <span> <span class="comment-count">${media.commentIds.length}</span></span>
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

    videoPlayer.play();
  } else if (currentMediaFile.type === 'image') {
    videoPlayer.style.display = 'none';
    imageViewer.style.display = 'block';
    imageViewer.src = url;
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