// Bind only original UI nodes. User names, comments and paths are never translated.
const uiText = (() => {
  const english = {
  "Медиа Комментатор 2.11": "Media Commentator 2.11",
  "Для доступа к папке требуется ваше разрешение.": "This folder requires your permission.",
  "Разрешить доступ": "Allow access",
  "Медиа Комментатор": "Media Commentator",
  "Звуковой сигнал при замене файлов": "Sound alert when files are replaced",
  "Выбрать папку с медиа": "Choose a media folder",
  "Выбрать папку": "Choose folder",
  "Обновить папку": "Refresh folder",
  "Обновить файлы и комментарии": "Refresh files and comments",
  "Поиск по файлам": "Search files",
  "Фильтр файлов": "Filter files",
  "Все": "All",
  "В работе": "In progress",
  "С отзывами": "With comments",
  "Готово": "Done",
  "Нет файлов": "No files",
  "Проверка комментариев в открытой папке каждые 5 секунд": "Check for comments in the open folder every 5 seconds",
  "Показать": "Show",
  "Скрыть все отметки о замене": "Clear all file replacement indicators",
  "Нет подходящих файлов": "No matching files",
  "Мой профиль": "My profile",
  "Ваше имя": "Your name",
  "Цвет автора": "Author color",
  "Изменить ширину панели": "Resize sidebar",
  "Удалить черновик и перейти к другому файлу?": "Discard your draft and switch files?",
  "Остаться": "Stay",
  "Удалить и перейти": "Discard and switch",
  "Выберите папку с медиа": "Choose a media folder",
  "Изображение": "Image",
  "Открыть обновление": "Open update",
  "Закрыть": "Close",
  "Позиция видео": "Video position",
  "Кадр назад (←)": "Previous frame (←)",
  "Кадр назад": "Previous frame",
  "Воспроизвести (Пробел)": "Play (Space)",
  "Воспроизвести": "Play",
  "Кадр вперёд (→)": "Next frame (→)",
  "Кадр вперёд": "Next frame",
  "Звук (M)": "Audio (M)",
  "Звук": "Audio",
  "Громкость": "Volume",
  "Скорость воспроизведения": "Playback speed",
  "Скорость": "Speed",
  "Кадров в секунду": "Frames per second",
  "Частота для шага на кадр": "Frame rate for frame stepping",
  "Авто": "Auto",
  "Переключение файлов": "Switch files",
  "Предыдущий файл (Page Up)": "Previous file (Page Up)",
  "Предыдущий файл": "Previous file",
  "Файлы в папке": "Files in folder",
  "Следующий файл (Page Down)": "Next file (Page Down)",
  "Следующий файл": "Next file",
  "Уменьшить": "Zoom out",
  "Исходный размер": "Actual size",
  "Увеличить": "Zoom in",
  "Сбросить вид": "Reset view",
  "Вписать": "Fit",
  "Развернуть на всю вкладку (T)": "Expand to full tab (T)",
  "На всю вкладку": "Full tab",
  "Во весь экран (F)": "Full screen (F)",
  "Во весь экран": "Full screen",
  "Высота области просмотра": "Viewer height",
  "Потяните для изменения высоты · Двойной щелчок — сброс": "Drag to resize · Double-click to reset",
  "Комментарии": "Comments",
  "Отменить ответ": "Cancel reply",
  "Привязка комментария": "Comment scope",
  "Привязать к интервалу на шкале": "Attach to a time range",
  "Диапазон": "Range",
  "Оставить общий комментарий": "Comment on the whole video",
  "Всё видео": "Entire video",
  "Перейти к началу диапазона": "Jump to range start",
  "Рамка (Shift и перетаскивание)": "Rectangle (Shift + drag)",
  "Рамка": "Rectangle",
  "Эллипс": "Ellipse",
  "Стрелка": "Arrow",
  "Карандаш": "Pencil",
  "Толщина линии": "Stroke width",
  "Отменить последнее изменение рисунка": "Undo the last drawing change",
  "Отменить изменение рисунка": "Undo drawing change",
  "Повторить изменение рисунка": "Redo drawing change",
  "Повторить": "Redo",
  "Убрать рисунок (Esc)": "Clear drawing (Esc)",
  "Убрать рисунок": "Clear drawing",
  "Комментарий": "Comment",
  "Введите комментарий...": "Add a comment...",
  "Отправить": "Send",
  "Сохранено": "Saved",
  "Удалить черновик и продолжить?": "Discard draft and continue?",
  "Сохранение…": "Saving…",
  "Разрешите запись в папку.": "Allow write access to this folder.",
  "Не сохранено. ": "Not saved. ",
  "Введите комментарий…": "Add a comment…",
  "Ответ для ": "Reply to ",
  "Напишите ответ…": "Write a reply…",
  "Ответить": "Reply",
  "Пока нет комментариев": "No comments yet",
  "Выберите файл для обсуждения": "Choose a file to discuss",
  "автора": "author",
  " · исходная запись недоступна": " · original comment unavailable",
  "К началу диапазона": "Go to range start",
  "Перейти к кадру": "Go to frame",
  "Показать пометку": "Show annotation",
  "Важно": "Important",
  "Выполнено": "Done",
  "Удалить свой комментарий": "Delete my comment",
  "Снять отметку": "Remove mark",
  "Анализ папки…": "Scanning folder…",
  "Обновление отменено": "Refresh canceled",
  "Не удалось прочитать: ": "Could not read: ",
  ". Проверьте файлы и нажмите «Обновить».": ". Check the files and click Refresh.",
  "В этой папке нет поддерживаемых медиафайлов": "No supported media in this folder",
  "<button class=\"checkmark-button\" title=\"Выполнено\"></button>": "<button class=\"checkmark-button\" title=\"Done\"></button>",
  "<span class=\"meta\">Чтение…</span><span class=\"comment-count\"></span></div></div>": "<span class=\"meta\">Reading…</span><span class=\"comment-count\"></span></div></div>",
  "Выполнено · ": "Done · ",
  "Чтение данных…": "Reading data…",
  "Медиафайлы не найдены": "No media files found",
  " МБ · ": " MB · ",
  "Не удалось прочитать данные": "Could not read metadata",
  "Загружено ": "Loaded ",
  " из ": " of ",
  "Файлов: ": "Files: ",
  " · Ошибок: ": " · Errors: ",
  "Нет метаданных": "No metadata",
  "Открываем файл…": "Opening file…",
  "Не удалось открыть «": "Could not open “",
  "». Проверьте формат и доступ к файлу.": "”. Check the format and file permissions.",
  "Не удалось открыть папку. ": "Could not open folder. ",
  "Откройте программу в Chrome или Edge на компьютере.": "Open the app in Chrome or Edge on a computer.",
  "Нет ключа папки": "Missing folder key",
  "Папка открыта. Браузер не смог запомнить ссылку на неё.": "Folder opened. The browser could not save its link.",
  "Выберите «": "Select “",
  "» вручную.": "” manually.",
  "Разрешите доступ к папке «": "Allow access to folder “",
  "Доступ запрещён. Выберите папку вручную.": "Access denied. Choose the folder manually.",
  "Выключить": "Disable",
  "Включить": "Enable",
  " звуковой сигнал при замене файлов": " sound alerts for file replacements",
  "Не удалось включить звуковой сигнал.": "Could not enable sound alerts.",
  "Обновлено файлов: ": "Updated files: ",
  "Назад": "Back",
  "Файл обновлён": "File updated",
  "Пауза": "Pause",
  " (Пробел)": " (Space)",
  "Не удалось запустить видео.": "Could not play video.",
  "Авто · 25 fps": "Auto · 25 fps",
  "Свернуть": "Collapse",
  "Вернуться к комментариям (Esc)": "Return to comments (Esc)",
  "Браузер не разрешил полноэкранный режим.": "The browser blocked full screen mode.",
  "Выйти из полноэкранного режима (Esc)": "Exit full screen (Esc)",
  "Диапазон комментария ": "Comment range ",
  " · с рисунком": " · with drawing",
  "Изменить начало": "Adjust start",
  "Изменить конец": "Adjust end",
  "Тяните за середину, чтобы переместить, за края — чтобы изменить длину": "Drag the middle to move or the edges to resize",
  "Добавьте штрих · Esc — закончить рисунок": "Add a stroke · Esc to finish",
  "Проведите по кадру · Esc — отменить": "Drag on the frame · Esc to cancel",
  "Тяните за рисунок или его узлы · Esc — убрать": "Drag the drawing or its handles · Esc to remove",
  "Shift + перетаскивание — рамка": "Shift + drag to draw a rectangle",
  "Проверьте содержимое «": "Check the contents of “",
  "». Запись в этот файл остановлена.": "”. Writes to this file are paused.",
  "Исправьте «": "Fix “",
  "» и нажмите «Обновить».": "” and click Refresh.",
  "Файл «": "File “",
  "» изменился. Нажмите «Обновить» и повторите действие.": "” has changed. Click Refresh and try again.",
  "Проверьте регистр имени в «": "Check capitalization in “",
  "Укажите корректное имя.": "Enter a valid name.",
  "Проверьте регистр имени автора.": "Check the capitalization of the author’s name.",
  "В файле «": "The file “",
  "» есть записи другого автора. Изменения не внесены.": "” contains another author’s comments. No changes were made.",
  "Только автор может изменять или удалять комментарий.": "Only the author can edit or delete a comment.",
  "Комментарий находится вне файла автора. Обновите список.": "This comment is outside the author’s file. Refresh the list.",
  "Комментарий изменился. Нажмите «Обновить».": "The comment has changed. Click Refresh.",
  "Имя автора не совпадает.": "Author name mismatch.",
  "Диапазон уже изменён. Нажмите «Обновить».": "The range has changed. Click Refresh.",
  "Некорректный диапазон.": "Invalid range.",
  "Автообновление": "Auto-refresh",
  "Нет доступа": "No access",
  "Проверка папки каждые 5 секунд": "Checking folder every 5 seconds",
  "Не удалось прочитать папку. Проверьте доступ.": "Cannot read the folder. Check permissions.",
  "Новые · ": "New · ",
  "Проверка папки": "Checking folder",
  "Уберите недопустимые в имени файла символы.": "Remove characters that are invalid in file names.",
  "Укажите имя, чтобы оставить комментарий.": "Enter a name to comment.",
  "Неверный формат сохранённых настроек.": "Invalid saved settings format.",
  "Недопустимый символ в имени.": "Invalid character in name.",
  "Укажите имя для комментариев.": "Enter a name for comments.",
  "Имя и цвет сохранены в браузере": "Name and color saved in this browser",
  "Браузер не сохранил настройки. Они действуют до закрытия страницы.": "Settings could not be saved. They will last until you close this page.",
  "Не удалось восстановить профиль": "Could not restore profile",
  "Сменить папку · ": "Change folder · ",
  "Файл изменился с прошлого просмотра. Обсуждение сохранено.": "File changed since your last visit. Discussion kept.",
  "В папке появилась новая редакция файла.": "A new version is available in this folder.",
  "Чтение…": "Reading…",
  "».": "”."
};
  const select = document.getElementById('appLanguage');
  const key = 'mediaCommentator.language';
  const url = new URL(location.href);
  let lang = url.searchParams.get('lang');
  if (!['ru','en'].includes(lang)) {
    try { lang = localStorage.getItem(key); } catch {}
  }
  const translate = text => lang === 'en' && Object.hasOwn(english,text) ? english[text] : text;
  const bindings = [];
  const originalTitle = document.title;
  const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, raw = node.data, ru = raw.trim();
    if (Object.hasOwn(english,ru)) bindings.push(() => {
      if (node.isConnected) node.data = raw.replace(ru,translate(ru));
    });
  }
  for (const attr of ['aria-label','placeholder','title','alt']) {
    for (const node of document.querySelectorAll('['+attr+']')) {
      const ru = node.getAttribute(attr);
      if (Object.hasOwn(english,ru)) bindings.push(() => {
        if ([ru,english[ru]].includes(node.getAttribute(attr))) node.setAttribute(attr,translate(ru));
      });
    }
  }
  function apply(value) {
    lang = value === 'en' ? 'en' : 'ru';
    document.documentElement.lang = select.value = lang;
    document.title = translate(originalTitle);
    try { localStorage.setItem(key,lang); } catch {}
    bindings.forEach(update => update());
  }
  apply(lang);

  select.addEventListener('change',() => {
    const previous = lang;
    apply(select.value);
    const currentURL = new URL(location.href);
    currentURL.searchParams.set('lang',lang);
    try { history.replaceState(history.state,'',currentURL.href); } catch {}
    // Only statuses generated by the app. Do not scan editable fields or media names.
    const pairs = Object.entries(english).map(([ru,en])=>previous==='en'?[en,ru]:[ru,en]);
    for (const node of document.querySelectorAll('#emptyView,#profileStatus,#saveStatus,#drawHint,#loadingStatus,#changes span,#fps option:first-child,#expandTab')) {
      const match = pairs.find(([from])=>node.textContent === from);
      if (match) node.textContent = match[1];
    }
    const progress = byId('loadingStatus');
    for (const ru of ['Файлов: ',' · Ошибок: ','Загружено ',' из ']) {
      progress.textContent = progress.textContent.replace(previous==='en'?english[ru]:ru,translate(ru));
    }
    if (pendingFolderHandle) byId('permission-text').textContent =
      translate('Разрешите доступ к папке «') + decodeURIComponent(location.hash.slice(8)) + translate('».');
    if (selectedFolderHandle) {
      byId('selectFolderButton').title = translate('Сменить папку · ') + selectedFolderHandle.name;
      updateReplacementSummary();
      for (const media of mediaFiles) {
        media.check.title = translate('Выполнено');
        media.check.setAttribute('aria-label',translate('Выполнено · ')+media.name);
        if (!media.changed.hidden) media.changed.textContent = translate('Файл обновлён');
        const meta = media.item.querySelector('.meta');
        for (const ru of [' МБ · ','Не удалось прочитать данные','Чтение…']) {
          meta.textContent = meta.textContent.replace(previous==='en'?english[ru]:ru,translate(ru));
        }
      }
    }
    updateBell();
    syncStatus(!byId('syncState').classList.contains('offline'));
    if (replyTarget) {
      const label = replyContext.firstElementChild;
      label.textContent = translate('Ответ для ') + label.textContent.slice((previous==='en'?english['Ответ для ']:'Ответ для ').length);
    }
    commentInput.placeholder = translate(replyTarget?'Напишите ответ…':'Введите комментарий…');
    sendCommentButton.textContent = translate(replyTarget?'Ответить':'Отправить');
    byId('expandTab').title = translate(viewer.classList.contains('expanded')?'Вернуться к комментариям (Esc)':'Развернуть на всю вкладку (T)');
    renderComments();
    syncPlayback();
  });
  return translate;
})();
