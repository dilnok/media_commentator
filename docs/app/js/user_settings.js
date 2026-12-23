// Сохраняем ключ 2.2.
const USER_SETTINGS_KEY = 'mediaCommentatorUserSettings';
const profileStatus = document.getElementById('profileStatus');

function profileName() {
  return commenterNameInput.value.trim();
}

function validName(name) {
  return name && !/[<>:"/\\|?*\x00-\x1f]/.test(name);
}

function requireName() {
  if (validName(profileName())) return true;
  profileStatus.textContent = profileName() ? uiText('Уберите недопустимые в имени файла символы.') : uiText('Укажите имя, чтобы оставить комментарий.');
  profileStatus.classList.add('error');
  if (overlayActive()) {
    quickName.hidden = false;
    quickName.setAttribute('aria-invalid','true');
    message(profileStatus.textContent,true);
    quickName.focus();
  } else commenterNameInput.focus();
  return false;
}

function applyProfile(settings) {
  if (typeof settings?.name !== 'string' || !validName(settings.name.trim()) ||
      !Array.from(commenterColorSelect.options).some(option => option.value === settings.color)) {
    throw Error(uiText('Неверный формат сохранённых настроек.'));
  }
  commenterNameInput.value = settings.name.trim();
  commenterColorSelect.value = settings.color;
}

function currentProfile() {
  return { name: profileName(), color: commenterColorSelect.value };
}

function updateProfile() {
  commenterColorSelect.style.color = commenterColorSelect.value;
  document.getElementById('profileDot').style.backgroundColor = commenterColorSelect.value;
  updateAuthorActions();
  profileStatus.classList.remove('error');
  const profile = currentProfile();
  if (!validName(profile.name)) {
    profileStatus.textContent = profile.name ? uiText('Недопустимый символ в имени.') : uiText('Укажите имя для комментариев.');
    return;
  }
  try {
    localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(profile));
    profileStatus.textContent = uiText('Имя и цвет сохранены в браузере');
  } catch {
    profileStatus.textContent = uiText('Браузер не сохранил настройки. Они действуют до закрытия страницы.');
    profileStatus.classList.add('error');
  }
}

commenterNameInput.addEventListener('input', updateProfile);
commenterColorSelect.addEventListener('change', updateProfile);

try {
  const saved = localStorage.getItem(USER_SETTINGS_KEY);
  if (saved) applyProfile(JSON.parse(saved));
} catch (error) {
  console.warn(uiText('Не удалось восстановить профиль'), error);
}
updateProfile();
