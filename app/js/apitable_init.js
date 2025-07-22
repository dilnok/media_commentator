// js/apitable_init.js

// --- НАСТРОЙКИ ПОДКЛЮЧЕНИЯ К ВАШЕМУ APITABLE ---
const APITABLE_CONFIG = {
  // Замените на ваш API токен из APITable
  TOKEN: 'YOUR_TOKEN',

  // URL вашего сервера APITable
  HOST: 'YOUR_HOST',

  // ID ваших таблиц (datasheets)
  FILES_DATASHEET_ID: 'YOUR_FILES_DATASHEET_ID', // Замените на ID таблицы с файлами
  COMMENTS_DATASHEET_ID: 'YOUR_COMMENTS_DATASHEET_ID' // Замените на ID таблицы с комментариями
};
// -----------------------------------------

// Инициализация клиента APITable
const apitable = new APITable({
  token: APITABLE_CONFIG.TOKEN,
  host: APITABLE_CONFIG.HOST,
  // Явно указываем, что будем работать с полями по их ИМЕНАМ (например, "FileName", "Author").
  // Это соответствует тому, как написан остальной код проекта.
  fieldKey: 'name'
});

// Создаем "обертки" для работы с таблицами для удобства
const filesDatasheet = apitable.datasheet(APITABLE_CONFIG.FILES_DATASHEET_ID);
const commentsDatasheet = apitable.datasheet(APITABLE_CONFIG.COMMENTS_DATASHEET_ID);