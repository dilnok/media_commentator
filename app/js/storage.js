// Каждый JSON остаётся в формате 2.2. Меняем только один документ за операцию.
const STATUS_FILE = '_completed_statuses.json';
const authorFile = name => 'comments_' + name + '.json';
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);


function parseDocument(filename, text) {
  try {
    const data = JSON.parse(text);
    if (!isRecord(data)) throw Error();
    for (const [media, row] of Object.entries(data)) {
      if (!isRecord(row) || ['__proto__', 'constructor', 'prototype'].includes(media)) throw Error();
      if (filename === STATUS_FILE) {
        if (typeof row.completed !== 'boolean') throw Error();
      } else {
        if (!Array.isArray(row.comments)) throw Error();
        for (const c of row.comments) {
          if (!isRecord(c) || typeof c.name !== 'string' || typeof c.text !== 'string') throw Error();
          if (c.region != null && (!isRecord(c.region) ||
              !['x','y','width','height'].every(k => Number.isFinite(c.region[k])))) throw Error();
        }
      }
    }
    return data;
  } catch {
    throw Error(uiText('Проверьте содержимое «') + filename + uiText('». Запись в этот файл остановлена.'));
  }
}

class ReviewStore {
  constructor(folder) {
    this.folder = folder;
    this.documents = new Map();
    this.invalid = new Set();
    this.pendingCreation = new Set();
    this.sources = new WeakMap();
  }

  async load(handles = null) {
    for await (const entry of this.folder.values()) {
      if (handles && entry.kind === 'file') handles.set(entry.name,entry);
      if (entry.kind !== 'file' || !(entry.name === STATUS_FILE || /^comments_.*\.json$/i.test(entry.name))) continue;
      try {
        const text = await (await entry.getFile()).text();
        if (!text && this.pendingCreation.has(entry.name)) continue;
        this.documents.set(entry.name, parseDocument(entry.name, text));
      } catch (error) {
        console.warn(entry.name, error);
        this.invalid.add(entry.name);
      }
    }
  }

  byMedia() {
    const result = Object.create(null);
    for (const [file, data] of this.documents) {
      for (const [media, row] of Object.entries(data)) {
        const item = result[media] ??= { comments: [], completed: false };
        if (file === STATUS_FILE) item.completed = row.completed;
        else for (const comment of row.comments) {
          item.comments.push(comment);
          this.sources.set(comment, file);
        }
      }
    }
    return result;
  }

  async change(file, mutate) {
    const update = async () => {
      if (this.invalid.has(file)) throw Error(uiText('Исправьте «') + file + uiText('» и нажмите «Обновить».'));
      let handle;
      try {
        handle = await this.folder.getFileHandle(file);
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
      }
      const conflict = () => Error(uiText('Файл «') + file + uiText('» изменился. Нажмите «Обновить» и повторите действие.'));
      if (!handle && this.documents.has(file)) throw conflict();
      if (handle && handle.name !== file) throw Error(uiText('Проверьте регистр имени в «') + handle.name + uiText('».'));
      const original = handle ? await (await handle.getFile()).text() : '';
      const retry = !original && this.pendingCreation.has(file);
      const data = handle && !retry ? parseDocument(file, original) : {};
      mutate(data);
      const output = JSON.stringify(data, null, 2);
      if (!handle) {
        handle = await this.folder.getFileHandle(file, {create: true});
        this.pendingCreation.add(file);
      }
      const writer = await handle.createWritable({mode: 'exclusive'});
      try {
        await writer.write(output);
        // Проверяем файл до фиксации, в том числе при внешней синхронизации.
        if (await (await handle.getFile()).text() !== original) throw conflict();
        await writer.close();
      } catch (error) {
        try { await writer.abort(); } catch {}
        throw error;
      }
      this.pendingCreation.delete(file);
      this.documents.set(file, data);
    };
    // Сериализация записи из вкладок одного браузера. Удалённые машины этот замок не видят.
    return navigator.locks ? navigator.locks.request('media-review/' + file, update) : update();
  }

  changeOwn(actor, mutate) {
    if (!validName(actor)) throw Error(uiText('Укажите корректное имя.'));
    const file = authorFile(actor);
    // В Windows одно имя файла может иметь несколько вариантов регистра.
    const collision = [...this.documents.keys(), ...this.invalid].some(key =>
      key !== file && key.toLowerCase() === file.toLowerCase());
    if (collision) throw Error(uiText('Проверьте регистр имени автора.'));
    return this.change(file, data => {
      if (Object.values(data).some(row => row.comments.some(c => c.name !== actor))) {
        throw Error(uiText('В файле «') + file + uiText('» есть записи другого автора. Изменения не внесены.'));
      }
      mutate(data);
    });
  }

  add(media, comment) {
    return this.changeOwn(comment.name, data => {
      const row = data[media] ??= {comments: []};
      if (!row.comments.some(c => c.id === comment.id)) row.comments.push(comment);
    });
  }

  edit(media, comment, actor, action) {
    if (!actor || actor !== comment.name) {
      throw Error(uiText('Только автор может изменять или удалять комментарий.'));
    }
    const file = this.sources.get(comment);
    if (file !== authorFile(actor)) throw Error(uiText('Комментарий находится вне файла автора. Обновите список.'));
    return this.changeOwn(actor, data => {
      const list = data[media]?.comments ?? [];
      const matches = list.filter(c => c.name === comment.name && (comment.id != null
        ? c.id === comment.id : JSON.stringify(c) === JSON.stringify(comment)));
      if (matches.length !== 1) throw Error(uiText('Комментарий изменился. Нажмите «Обновить».'));
      const target = matches[0];
      if (target.name !== actor) throw Error(uiText('Имя автора не совпадает.'));
      if (action === 'delete') {
        list.splice(list.indexOf(target), 1);
      } else if (action?.type === 'range') {
        if (target.time !== comment.time || target.endTime !== comment.endTime) {
          throw Error(uiText('Диапазон уже изменён. Нажмите «Обновить».'));
        }
        if (!Number.isFinite(action.time) || !Number.isFinite(action.endTime) ||
            action.time < 0 || action.endTime <= action.time) throw Error(uiText('Некорректный диапазон.'));
        target.time = action.time;
        target.endTime = action.endTime;
      } else {
        target.commentColor = action;
      }
    });
  }

  complete(media, completed) {
    return this.change(STATUS_FILE, data => {
      data[media] = {...data[media], completed};
    });
  }
}

