// js/user_settings.js

// Ключ для хранения настроек в localStorage
const USER_SETTINGS_KEY = 'mediaCommentatorUserSettings';

/**
 * Загружает настройки пользователя (имя и цвет) из localStorage.
 */
function loadUserSettings() {
  try {
    const settingsJSON = localStorage.getItem(USER_SETTINGS_KEY);

    if (settingsJSON) {
      const settings = JSON.parse(settingsJSON);
      // commenterNameInput и commenterColorSelect - глобальные переменные из comments.js
      if (settings.name && typeof commenterNameInput !== 'undefined') {
        commenterNameInput.value = settings.name;
      }
      if (settings.color && typeof commenterColorSelect !== 'undefined') {
        commenterColorSelect.value = settings.color;
        // Обновляем цвет самого выпадающего списка для наглядности
        commenterColorSelect.style.color = settings.color;
      }
    }
  } catch (error) {
    console.error('Не удалось загрузить настройки пользователя из localStorage:', error);
  }
}

/**
 * Сохраняет текущие имя и цвет пользователя в localStorage.
 */
function saveUserSettings() {
  try {
    // Собираем данные для сохранения
    const settings = {
      name: commenterNameInput.value,
      color: commenterColorSelect.value,
    };

    // Сохраняем настройки в формате JSON
    localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(settings));

  } catch (error) {
    console.error('Не удалось сохранить настройки пользователя в localStorage:', error);
  }
}

// --- Инициализация ---

document.addEventListener('DOMContentLoaded', () => {
    // Проверяем, существуют ли элементы, прежде чем добавлять обработчики
    if (typeof commenterNameInput !== 'undefined' && typeof commenterColorSelect !== 'undefined') {
        
        // Загружаем настройки сразу при загрузке страницы
        loadUserSettings();

        // Сохраняем настройки каждый раз, когда пользователь вводит что-то в поле имени
        commenterNameInput.addEventListener('input', saveUserSettings);

        // Сохраняем настройки при выборе нового цвета
        commenterColorSelect.addEventListener('change', () => {
            saveUserSettings();
            // Также обновляем цвет самого селекта, чтобы выбор был виден сразу
            commenterColorSelect.style.color = commenterColorSelect.value;
        });

        // Устанавливаем начальный цвет селекта, если он не был загружен из настроек
        if (!commenterColorSelect.style.color) {
           commenterColorSelect.style.color = commenterColorSelect.value;
        }
    }
});