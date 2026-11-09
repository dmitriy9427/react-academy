import { exercise, quiz } from '../../src/data/types';

export const tokenStorage = quiz({
  id: 'token-storage',
  level: 'M',
  question: 'Где безопаснее всего хранить токен сессии в браузере?',
  options: [
    { text: '`localStorage`', explain: 'Любой внедрённый скрипт (XSS) прочитает его одной строкой: `localStorage.getItem("token")` — и отправит к себе.' },
    {
      text: 'Кука `HttpOnly; Secure; SameSite=Lax`',
      correct: true,
      explain: 'JS не может прочитать `HttpOnly`-куку, поэтому внедрённый скрипт её не украдёт (хотя может делать запросы от имени пользователя, пока открыта страница). От CSRF защищает `SameSite`. Подробнее — в этом уроке (раздел про токен) и в модуле про безопасность.',
    },
    { text: 'В глобальной переменной `window.token`', explain: 'XSS прочитает так же легко, к тому же токен потеряется при перезагрузке.' },
    { text: '`sessionStorage`', explain: 'Та же проблема, что у localStorage: доступно из JS, значит, доступно и XSS.' },
  ],
});

export const storageChoice = quiz({
  id: 'storage-choice',
  level: 'J',
  question:
    'Редактор заметок: пользователь вставляет в черновик картинки, документ весит около 30 МБ. Он закрывает вкладку и возвращается завтра — черновик должен быть на месте, а страница не должна «подвисать» при сохранении. Куда сохранять?',
  options: [
    {
      text: '`localStorage`',
      explain: 'Предел — порядка 5 МБ, 30 МБ не влезут (будет `QuotaExceededError`). К тому же значения только строки, а чтение и запись синхронные: на больших данных страница замирает.',
    },
    { text: '`sessionStorage`', explain: 'Данные живут только пока открыта эта вкладка: «завтра» их уже не будет. Объём тот же — порядка 5 МБ.' },
    {
      text: '`IndexedDB`',
      correct: true,
      explain: 'Асинхронная база: сотни мегабайт, записи можно хранить вместе с `Blob` (файлами и картинками) без перевода в строку, интерфейс не замирает. Переживает закрытие вкладки (пока браузер не вытеснит данные при нехватке места).',
    },
    { text: 'Кука', explain: 'Кука — около 4 КБ, и она уходит на сервер с каждым запросом к сайту: 30 МБ в заголовке `Cookie` просто не отправятся.' },
  ],
});

export const idbTransactionQuiz = quiz({
  id: 'storage-idb-transaction',
  level: 'M',
  question: 'В IndexedDB (через библиотеку `idb`) обновляем заметку данными с сервера. Что произойдёт на последней строке?',
  code: `const tx = db.transaction('notes', 'readwrite');
const store = tx.objectStore('notes');
const note = await store.get(id);
const fresh = await fetch('/api/notes/' + id).then((r) => r.json());
store.put({ ...note, ...fresh });   // что здесь?`,
  options: [
    {
      text: 'Ошибка `TransactionInactiveError`: транзакция уже завершилась',
      correct: true,
      explain: 'Транзакция IndexedDB закрывается сама, как только не осталось ожидающих запросов к базе. Пока шёл `fetch`, к базе никто не обращался — транзакция закрылась. Правильно: сначала получить данные с сервера, потом открыть транзакцию и сразу записать.',
    },
    { text: 'Запись выполнится: транзакция живёт, пока не вызвали `tx.done`', explain: '`tx.done` — это промис завершения, он ничего не удерживает. Транзакция закрывается автоматически, как только очередь запросов опустела.' },
    { text: 'Запись выполнится, но с задержкой — на время `fetch`', explain: 'Задержка тут ни при чём: после ожидания транзакции уже нет, и `put` в закрытую транзакцию — ошибка.' },
    { text: 'Весь код упадёт на строке с `fetch`: в IndexedDB нельзя вызывать сеть', explain: 'Сеть вызывать можно, если не держать при этом открытую транзакцию. `fetch` сам отработает нормально.' },
  ],
});

export const storageBug = exercise({
  id: 'storage-bug',
  title: '🐞 Настройки в localStorage: четыре потерянных строки',
  level: 'J',
  kind: 'bug',
  starter: `
// createPrefs(storage) — работа с настройками поверх Storage (localStorage или его подделка).
// Storage хранит ТОЛЬКО строки: setItem превращает любое значение в строку, getItem возвращает строку или null.
//
// Контракт:
//   save(obj)        — сохраняет объект настроек под ключом 'prefs';
//   load()           — объект настроек; если ничего нет или JSON повреждён (или это не объект) — {};
//   bumpVisits()     — число визитов в ключе 'visits': нет или не число → 0; прибавить 1, записать, вернуть число;
//   setFlag(name, v) — булево значение под ключом 'flag:' + name;
//   getFlag(name)    — true или false (нет значения — false).
// В коде 4 ошибки: все — про то, что Storage хранит строки.
function createPrefs(storage) {
  return {
    save(obj) {
      storage.setItem('prefs', obj);
    },
    load() {
      return storage.getItem('prefs');
    },
    bumpVisits() {
      const n = storage.getItem('visits') + 1;
      storage.setItem('visits', n);
      return n;
    },
    setFlag(name, v) {
      storage.setItem('flag:' + name, v);
    },
    getFlag(name) {
      return storage.getItem('flag:' + name);
    },
  };
}
`,
  solution: `
function createPrefs(storage) {
  return {
    save(obj) {
      storage.setItem('prefs', JSON.stringify(obj));
    },
    load() {
      const raw = storage.getItem('prefs');
      if (raw === null) return {};
      try {
        const value = JSON.parse(raw);
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
      } catch {
        return {};
      }
    },
    bumpVisits() {
      const n = (Number(storage.getItem('visits')) || 0) + 1;
      storage.setItem('visits', String(n));
      return n;
    },
    setFlag(name, v) {
      storage.setItem('flag:' + name, v ? 'true' : 'false');
    },
    getFlag(name) {
      return storage.getItem('flag:' + name) === 'true';
    },
  };
}
`,
  tests: `
// Подделка Storage: как настоящий, превращает значения в строки.
function fakeStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

it('save кладёт JSON, load возвращает объект', () => {
  const s = fakeStorage();
  const p = createPrefs(s);
  p.save({ theme: 'dark', size: 14 });
  expect(s.getItem('prefs')).toBe('{"theme":"dark","size":14}');
  expect(p.load()).toEqual({ theme: 'dark', size: 14 });
});

it('load без данных — пустой объект', () => {
  expect(createPrefs(fakeStorage()).load()).toEqual({});
});

it('load не падает на повреждённом JSON и на не-объектах', () => {
  expect(createPrefs(fakeStorage({ prefs: '{oops' })).load()).toEqual({});
  expect(createPrefs(fakeStorage({ prefs: 'null' })).load()).toEqual({});
  expect(createPrefs(fakeStorage({ prefs: '5' })).load()).toEqual({});
  expect(createPrefs(fakeStorage({ prefs: '[1,2]' })).load()).toEqual({});
});

it('bumpVisits: первый визит — 1, дальше считает числом', () => {
  const s = fakeStorage();
  const p = createPrefs(s);
  expect(p.bumpVisits()).toBe(1);
  expect(p.bumpVisits()).toBe(2);
  expect(s.getItem('visits')).toBe('2');
  expect(p.bumpVisits()).toBe(3);
});

it('bumpVisits: мусор в ключе считается нулём', () => {
  expect(createPrefs(fakeStorage({ visits: 'abc' })).bumpVisits()).toBe(1);
  expect(createPrefs(fakeStorage({ visits: '41' })).bumpVisits()).toBe(42);
});

it('флаги: false остаётся false', () => {
  const p = createPrefs(fakeStorage());
  expect(p.getFlag('beta')).toBe(false);
  p.setFlag('beta', true);
  expect(p.getFlag('beta')).toBe(true);
  p.setFlag('beta', false);
  expect(p.getFlag('beta')).toBe(false);
  expect(typeof p.getFlag('beta')).toBe('boolean');
});

it('флаги с разными именами независимы', () => {
  const p = createPrefs(fakeStorage());
  p.setFlag('a', true);
  expect(p.getFlag('b')).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Главное правило', text: '`localStorage` хранит **только строки**. `setItem("k", 5)` кладёт `"5"`, `setItem("k", {a: 1})` — строку `"[object Object]"`, `setItem("k", false)` — `"false"`. Читая, мы получаем строку или `null`, а не исходное значение. Все четыре ошибки отсюда.' },
      { title: 'Объект — через JSON', text: 'При записи `JSON.stringify`, при чтении `JSON.parse`. Данные в хранилище могли испортиться (старая версия сайта, ручная правка в DevTools), поэтому `parse` — в `try`, а результат проверяем: нужен именно объект.', code: `storage.setItem('prefs', JSON.stringify(obj));
// чтение:
try { const v = JSON.parse(raw); return v && typeof v === 'object' ? v : {}; } catch { return {}; }` },
      { title: 'Число — через Number', text: 'Выражение `getItem("visits") + 1` склеивает строки: `null + 1` даёт `"null1"`, а `"2" + 1` даёт `"21"`. Строку сначала переводим в число, мусор и `null` считаем нулём: `Number(null)` — это 0, `Number("abc")` — `NaN`, а `NaN || 0` — 0.', code: `const n = (Number(storage.getItem('visits')) || 0) + 1;
storage.setItem('visits', String(n));` },
      { title: 'Булево — сравнением', text: 'Строка `"false"` непустая, значит, в условии она считается истиной. Поэтому сравниваем явно: `=== "true"`.', code: `return storage.getItem('flag:' + name) === 'true';` },
    ],
    mistakes: [
      'Писать `if (localStorage.getItem("dark"))` для флага: строка `"false"` — это truthy, тёмная тема включится у тех, кто её выключил.',
      'Забыть `try/catch` вокруг `JSON.parse`: одна повреждённая запись — и приложение падает при старте.',
      'Считать счётчик строкой: `getItem("n") + 1` даёт `"21"`, а не 3.',
    ],
  },
  hints: [
    'Что лежит в хранилище после `storage.setItem("prefs", { a: 1 })`? Посмотри на тест: ожидается строка JSON.',
    '`null + 1` и `"2" + 1` — не числа. Переведи значение в число до сложения.',
    'Строка `"false"` — истинное значение. Сравнивай с `"true"`.',
  ],
});

export const storageWithTtl = exercise({
  id: 'storage-with-ttl',
  title: 'Обёртка над Storage: срок жизни, JSON и переполнение',
  level: 'M',
  starter: `
// createTtlStorage(storage, now) — обёртка над Storage (localStorage или подделка в тестах).
//   storage: getItem / setItem / removeItem / key(i) / length;
//   now():   текущее время в мс (в тестах подставное).
//
// В Storage свои записи лежат под ключом 'ttl:' + key, значение — JSON вида { v: значение, e: момент_смерти_или_null }.
//
//   set(key, value, ttlMs?) — записать. Без ttlMs запись бессрочная (e = null), иначе e = now() + ttlMs.
//        Возвращает true, если записали, и false, если не удалось (JSON.stringify упал, хранилище переполнено).
//        Исключение наружу не выходит. Если setItem упал, сначала cleanup(), потом ОДНА повторная попытка.
//   get(key) — значение или undefined. Просрочена (now() >= e), повреждена или нет записи — undefined;
//        просроченную и повреждённую запись заодно удалить.
//   remove(key) — удалить.
//   cleanup() — удалить все просроченные и повреждённые записи с префиксом 'ttl:', чужие ключи не трогать;
//        вернуть, сколько удалено.
function createTtlStorage(storage, now) {
  return {
    set(key, value, ttlMs) { return false; },
    get(key) { return undefined; },
    remove(key) {},
    cleanup() { return 0; },
  };
}
`,
  solution: `
function createTtlStorage(storage, now) {
  const P = 'ttl:';

  function readEntry(raw) {
    try {
      const e = JSON.parse(raw);
      if (e && typeof e === 'object' && 'v' in e && (e.e === null || typeof e.e === 'number')) return e;
    } catch {}
    return null;
  }

  function cleanup() {
    const dead = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k === null || !k.startsWith(P)) continue;
      const e = readEntry(storage.getItem(k));
      if (e === null || (e.e !== null && now() >= e.e)) dead.push(k);
    }
    for (const k of dead) storage.removeItem(k);
    return dead.length;
  }

  return {
    set(key, value, ttlMs) {
      let raw;
      try {
        raw = JSON.stringify({ v: value, e: ttlMs === undefined ? null : now() + ttlMs });
      } catch {
        return false;
      }
      try {
        storage.setItem(P + key, raw);
        return true;
      } catch {}
      cleanup();
      try {
        storage.setItem(P + key, raw);
        return true;
      } catch {
        return false;
      }
    },
    get(key) {
      const raw = storage.getItem(P + key);
      if (raw === null) return undefined;
      const e = readEntry(raw);
      if (e === null || (e.e !== null && now() >= e.e)) {
        storage.removeItem(P + key);
        return undefined;
      }
      return e.v;
    },
    remove(key) {
      storage.removeItem(P + key);
    },
    cleanup,
  };
}
`,
  tests: `
// Подделка Storage с лимитом: считает символы ключей и значений, как настоящий считает свой объём.
function fakeStorage(limit = Infinity) {
  const m = new Map();
  const size = () => [...m].reduce((s, [k, v]) => s + k.length + v.length, 0);
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      v = String(v);
      const old = m.has(k) ? k.length + m.get(k).length : 0;
      if (size() - old + k.length + v.length > limit) {
        const e = new Error('quota');
        e.name = 'QuotaExceededError';
        throw e;
      }
      m.set(k, v);
    },
    removeItem: (k) => { m.delete(k); },
  };
}
let t = 0;
const clock = () => t;
beforeEach(() => { t = 0; });

it('значения любого типа возвращаются как были', () => {
  const s = createTtlStorage(fakeStorage(), clock);
  expect(s.set('a', { x: [1, 2], y: null })).toBe(true);
  expect(s.get('a')).toEqual({ x: [1, 2], y: null });
  s.set('n', 5);
  s.set('b', false);
  s.set('nul', null);
  expect(s.get('n')).toBe(5);
  expect(s.get('b')).toBe(false);
  expect(s.get('nul')).toBe(null);
  expect(s.get('нет')).toBe(undefined);
});

it('записи лежат под ключом с префиксом, в виде JSON с моментом смерти', () => {
  const raw = fakeStorage();
  const s = createTtlStorage(raw, clock);
  t = 100;
  s.set('a', 'x', 50);
  s.set('b', 'y');
  expect(JSON.parse(raw.getItem('ttl:a'))).toEqual({ v: 'x', e: 150 });
  expect(JSON.parse(raw.getItem('ttl:b'))).toEqual({ v: 'y', e: null });
  expect(raw.getItem('a')).toBe(null);
});

it('запись живёт до момента смерти, в сам момент уже просрочена', () => {
  const s = createTtlStorage(fakeStorage(), clock);
  s.set('a', 1, 10);
  t = 9;
  expect(s.get('a')).toBe(1);
  t = 10;
  expect(s.get('a')).toBe(undefined);
});

it('бессрочная запись не умирает', () => {
  const s = createTtlStorage(fakeStorage(), clock);
  s.set('a', 1);
  t = 1e12;
  expect(s.get('a')).toBe(1);
});

it('просроченная запись удаляется при чтении', () => {
  const raw = fakeStorage();
  const s = createTtlStorage(raw, clock);
  s.set('a', 1, 10);
  t = 20;
  s.get('a');
  expect(raw.getItem('ttl:a')).toBe(null);
});

it('повреждённая запись — undefined и удаляется', () => {
  const raw = fakeStorage();
  raw.setItem('ttl:a', '{oops');
  raw.setItem('ttl:b', '"просто строка"');
  const s = createTtlStorage(raw, clock);
  expect(s.get('a')).toBe(undefined);
  expect(s.get('b')).toBe(undefined);
  expect(raw.getItem('ttl:a')).toBe(null);
  expect(raw.getItem('ttl:b')).toBe(null);
});

it('запись без значения или со сроком не числом — повреждённая', () => {
  const raw = fakeStorage();
  raw.setItem('ttl:a', '{"e":null}');
  raw.setItem('ttl:b', '{"v":1,"e":"скоро"}');
  raw.setItem('ttl:c', '{"v":1}');
  const s = createTtlStorage(raw, clock);
  expect(s.get('a')).toBe(undefined);
  expect(s.get('b')).toBe(undefined);
  expect(s.get('c')).toBe(undefined);
  expect(raw.getItem('ttl:a')).toBe(null);
  expect(raw.getItem('ttl:b')).toBe(null);
  expect(raw.getItem('ttl:c')).toBe(null);
});

it('cleanup: запись, срок которой истёк ровно сейчас, уже удаляется', () => {
  const s = createTtlStorage(fakeStorage(), clock);
  s.set('a', 1, 10);
  t = 10;
  expect(s.cleanup()).toBe(1);
});

it('remove удаляет', () => {
  const s = createTtlStorage(fakeStorage(), clock);
  s.set('a', 1);
  s.remove('a');
  expect(s.get('a')).toBe(undefined);
});

it('set возвращает false, если значение нельзя превратить в JSON', () => {
  const s = createTtlStorage(fakeStorage(), clock);
  const loop = {};
  loop.self = loop;
  expect(s.set('a', loop)).toBe(false);
});

it('cleanup удаляет все просроченные подряд, чужие ключи и живые не трогает', () => {
  const raw = fakeStorage();
  const s = createTtlStorage(raw, clock);
  raw.setItem('other', 'не моё');
  s.set('a', 1, 10);
  s.set('b', 2, 10);
  s.set('c', 3, 10);
  s.set('keep', 4, 1000);
  s.set('forever', 5);
  raw.setItem('ttl:bad', '{oops');
  t = 100;
  expect(s.cleanup()).toBe(4);
  expect(raw.getItem('ttl:a')).toBe(null);
  expect(raw.getItem('ttl:b')).toBe(null);
  expect(raw.getItem('ttl:c')).toBe(null);
  expect(raw.getItem('ttl:bad')).toBe(null);
  expect(s.get('keep')).toBe(4);
  expect(s.get('forever')).toBe(5);
  expect(raw.getItem('other')).toBe('не моё');
  expect(s.cleanup()).toBe(0);
});

it('при переполнении set чистит просроченное и пробует ещё раз', () => {
  const raw = fakeStorage(50);
  const s = createTtlStorage(raw, clock);
  expect(s.set('a', 'x', 10)).toBe(true);
  expect(s.set('b', 'x', 1000)).toBe(true);
  t = 20;
  expect(s.set('c', 'x', 1000)).toBe(true);
  expect(s.get('c')).toBe('x');
  expect(s.get('b')).toBe('x');
  expect(raw.getItem('ttl:a')).toBe(null);
});

it('если места нет и чистить нечего — false, исключения нет, старое цело', () => {
  const s = createTtlStorage(fakeStorage(50), clock);
  expect(s.set('a', 'x', 1000)).toBe(true);
  expect(s.set('b', 'x', 1000)).toBe(true);
  let result;
  expect(() => { result = s.set('c', 'x', 1000); }).not.toThrow();
  expect(result).toBe(false);
  expect(s.get('a')).toBe('x');
  expect(s.get('b')).toBe('x');
  expect(s.get('c')).toBe(undefined);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем конверт', text: 'У Storage нет срока жизни: запись лежит, пока её не удалят. Поэтому срок записываем сами: вместо значения кладём «конверт» `{ v: значение, e: момент_смерти }`. Так же работает кэш на коротком сроке: токен, ответ API, подсказка «не показывать баннер 7 дней». Префикс `ttl:` отделяет наши записи от чужих.', code: `raw = JSON.stringify({ v: value, e: ttlMs === undefined ? null : now() + ttlMs });
storage.setItem('ttl:' + key, raw);` },
      { title: 'Чтение и просрочка', text: 'Достаём конверт, проверяем срок: просрочена — удаляем и возвращаем `undefined`. Граница: в момент `e` запись уже мёртвая (`now() >= e`). Повреждённый JSON — тоже «нет записи», иначе одна испорченная строка уронит приложение.', code: `if (e === null || (e.e !== null && now() >= e.e)) {
  storage.removeItem(P + key);
  return undefined;
}
return e.v;` },
      { title: 'cleanup: сначала собрать, потом удалять', text: 'Если удалять в том же цикле, где идём по `storage.key(i)`, индексы сдвигаются и каждый второй просроченный ключ пропускается. Сначала собираем список ключей, потом удаляем.', code: `const dead = [];
for (let i = 0; i < storage.length; i++) { /* ... dead.push(k) */ }
for (const k of dead) storage.removeItem(k);
return dead.length;` },
      { title: 'Переполнение не роняет приложение', text: '`setItem` бросает `QuotaExceededError`, когда места нет. Ловим любую ошибку: сначала освобождаем место через `cleanup()` (просроченное уже никому не нужно) и пробуем ещё раз; не вышло — возвращаем `false`, вызывающий решит, что делать (например, не кэшировать).', code: `try { storage.setItem(P + key, raw); return true; } catch {}
cleanup();
try { storage.setItem(P + key, raw); return true; } catch { return false; }` },
    ],
    mistakes: [
      'Удалять ключи прямо в цикле по индексам `storage.key(i)`: после удаления индексы сдвигаются, часть просроченных записей остаётся.',
      'Не ловить ошибку `setItem`: в приватном режиме Safari или при заполненном хранилище приложение падает при обычной записи.',
      'Сравнивать срок строго (`now() > e`): запись, срок которой истёк ровно сейчас, ещё считается живой.',
    ],
  },
  hints: [
    'Запись — `JSON.stringify({ v: value, e })`, где `e` — `null` или `now() + ttlMs`; ключ — `"ttl:" + key`.',
    'Общий кусок вынеси в функцию `readEntry(raw)`: `JSON.parse` в `try`, вернуть конверт или `null`.',
    'В `cleanup` сначала набери массив ключей на удаление, потом удали.',
  ],
});

export const crossTabSync = exercise({
  id: 'storage-cross-tab',
  title: '🔧 Модель события `storage`: две вкладки и общий localStorage',
  level: 'S',
  starter: `
// createBrowser() — один «сайт» (origin), в котором можно открывать вкладки.
//   openTab() → { localStorage, sessionStorage, onStorage(fn), close() }
//
// localStorage — ОДИН на все вкладки сайта; sessionStorage — у каждой вкладки свой.
// Оба — как настоящие: значения превращаются в строки; методы
//   length (свойство), key(i) (в порядке добавления; нет такого индекса — null),
//   getItem(k) (нет — null), setItem(k, v), removeItem(k), clear().
//
// Событие 'storage' (только для localStorage):
//   setItem  — событие, если значение ИЗМЕНИЛОСЬ (то же самое значение — тишина);
//   removeItem — событие, если ключ был; ключа нет — тишина;
//   clear — одно событие, если что-то было; пустое — тишина.
// Событие приходит во ВСЕ ОТКРЫТЫЕ вкладки, кроме той, что сделала изменение, в порядке открытия вкладок:
//   { key, oldValue, newValue, storageArea: 'local' }
//   (oldValue — null, если ключа не было; newValue — null при удалении; при clear key, oldValue и newValue — null).
// onStorage(fn) подписывает функцию; возвращает функцию отписки.
// close() закрывает вкладку: событий она больше не получает (данные сайта это не меняет).
// Новая вкладка видит текущее содержимое localStorage, о прошлых изменениях событий не получает.
// Два createBrowser() не знают друг о друге.
function createBrowser() {
  return {
    openTab() {
      return null;
    },
  };
}
`,
  solution: `
function createBrowser() {
  const local = new Map();
  const tabs = [];

  function makeArea(map, notify) {
    return {
      get length() { return map.size; },
      key(i) { return [...map.keys()][i] ?? null; },
      getItem(k) { k = String(k); return map.has(k) ? map.get(k) : null; },
      setItem(k, v) {
        k = String(k);
        v = String(v);
        const old = map.has(k) ? map.get(k) : null;
        if (old === v) return;
        map.set(k, v);
        notify({ key: k, oldValue: old, newValue: v });
      },
      removeItem(k) {
        k = String(k);
        if (!map.has(k)) return;
        const old = map.get(k);
        map.delete(k);
        notify({ key: k, oldValue: old, newValue: null });
      },
      clear() {
        if (map.size === 0) return;
        map.clear();
        notify({ key: null, oldValue: null, newValue: null });
      },
    };
  }

  return {
    openTab() {
      const me = { listeners: new Set() };
      tabs.push(me);
      const localStorage = makeArea(local, (e) => {
        for (const tab of [...tabs]) {
          if (tab === me) continue;
          for (const fn of [...tab.listeners]) fn({ ...e, storageArea: 'local' });
        }
      });
      const sessionStorage = makeArea(new Map(), () => {});
      return {
        localStorage,
        sessionStorage,
        onStorage(fn) {
          me.listeners.add(fn);
          return () => { me.listeners.delete(fn); };
        },
        close() {
          const i = tabs.indexOf(me);
          if (i !== -1) tabs.splice(i, 1);
        },
      };
    },
  };
}
`,
  tests: `
function setup(n = 2) {
  const browser = createBrowser();
  const tabs = [];
  const logs = [];
  for (let i = 0; i < n; i++) {
    const tab = browser.openTab();
    const log = [];
    tab.onStorage((e) => log.push(e));
    tabs.push(tab);
    logs.push(log);
  }
  return { browser, tabs, logs };
}

it('вкладка видит данные другой вкладки, свою — без события', () => {
  const { tabs, logs } = setup();
  tabs[0].localStorage.setItem('theme', 'dark');
  expect(tabs[1].localStorage.getItem('theme')).toBe('dark');
  expect(logs[0]).toEqual([]);
  expect(logs[1]).toEqual([{ key: 'theme', oldValue: null, newValue: 'dark', storageArea: 'local' }]);
});

it('значения — строки, нет значения — null', () => {
  const { tabs, logs } = setup();
  tabs[0].localStorage.setItem('n', 5);
  expect(tabs[0].localStorage.getItem('n')).toBe('5');
  expect(tabs[0].localStorage.getItem('нет')).toBe(null);
  expect(logs[1][0].newValue).toBe('5');
});

it('то же значение — тишина, новое — событие со старым значением', () => {
  const { tabs, logs } = setup();
  tabs[0].localStorage.setItem('k', 'a');
  tabs[0].localStorage.setItem('k', 'a');
  tabs[0].localStorage.setItem('k', 'b');
  expect(logs[1].map((e) => [e.oldValue, e.newValue])).toEqual([[null, 'a'], ['a', 'b']]);
});

it('значение 5 и строка "5" — одно и то же значение', () => {
  const { tabs, logs } = setup();
  tabs[0].localStorage.setItem('k', '5');
  tabs[0].localStorage.setItem('k', 5);
  expect(logs[1]).toHaveLength(1);
});

it('removeItem: событие только если ключ был', () => {
  const { tabs, logs } = setup();
  tabs[0].localStorage.removeItem('нет');
  expect(logs[1]).toEqual([]);
  tabs[0].localStorage.setItem('k', 'a');
  tabs[0].localStorage.removeItem('k');
  expect(logs[1][1]).toEqual({ key: 'k', oldValue: 'a', newValue: null, storageArea: 'local' });
  expect(tabs[1].localStorage.getItem('k')).toBe(null);
});

it('clear: одно событие с key null, пустой clear — тишина', () => {
  const { tabs, logs } = setup();
  tabs[0].localStorage.clear();
  expect(logs[1]).toEqual([]);
  tabs[0].localStorage.setItem('a', '1');
  tabs[0].localStorage.setItem('b', '2');
  tabs[0].localStorage.clear();
  expect(logs[1]).toHaveLength(3);
  expect(logs[1][2]).toEqual({ key: null, oldValue: null, newValue: null, storageArea: 'local' });
  expect(tabs[1].localStorage.length).toBe(0);
});

it('length и key(i) в порядке добавления', () => {
  const { tabs } = setup(1);
  const ls = tabs[0].localStorage;
  ls.setItem('a', '1');
  ls.setItem('b', '2');
  expect(ls.length).toBe(2);
  expect(ls.key(0)).toBe('a');
  expect(ls.key(1)).toBe('b');
  expect(ls.key(2)).toBe(null);
});

it('ключи тоже превращаются в строки', () => {
  const { tabs, logs } = setup();
  tabs[0].localStorage.setItem(1, 'a');
  expect(tabs[0].localStorage.getItem('1')).toBe('a');
  expect(tabs[0].localStorage.getItem(1)).toBe('a');
  tabs[0].localStorage.removeItem(1);
  expect(tabs[0].localStorage.getItem('1')).toBe(null);
  expect(logs[1][1]).toEqual({ key: '1', oldValue: 'a', newValue: null, storageArea: 'local' });
});

it('sessionStorage у каждой вкладки свой и событий не шлёт', () => {
  const { tabs, logs } = setup();
  tabs[0].sessionStorage.setItem('k', 'a');
  expect(tabs[0].sessionStorage.getItem('k')).toBe('a');
  expect(tabs[1].sessionStorage.getItem('k')).toBe(null);
  expect(logs[1]).toEqual([]);
  expect(tabs[0].localStorage.getItem('k')).toBe(null);
});

it('событие получают все остальные вкладки, в порядке открытия', () => {
  const { browser, tabs } = setup(3);
  const order = [];
  tabs[0].onStorage(() => order.push(0));
  tabs[1].onStorage(() => order.push(1));
  tabs[2].onStorage(() => order.push(2));
  tabs[1].localStorage.setItem('k', 'v');
  expect(order).toEqual([0, 2]);
});

it('закрытая вкладка событий не получает, данные остаются', () => {
  const { tabs, logs } = setup(3);
  tabs[2].close();
  tabs[0].localStorage.setItem('k', 'v');
  expect(logs[1]).toHaveLength(1);
  expect(logs[2]).toHaveLength(0);
  tabs[2].close();
  expect(tabs[1].localStorage.getItem('k')).toBe('v');
});

it('отписка работает и касается только своей функции', () => {
  const { tabs } = setup(2);
  const a = [];
  const b = [];
  const offA = tabs[1].onStorage((e) => a.push(e.key));
  tabs[1].onStorage((e) => b.push(e.key));
  tabs[0].localStorage.setItem('x', '1');
  offA();
  tabs[0].localStorage.setItem('y', '1');
  expect(a).toEqual(['x']);
  expect(b).toEqual(['x', 'y']);
});

it('новая вкладка видит данные, но прошлых событий не получает', () => {
  const browser = createBrowser();
  const first = browser.openTab();
  first.localStorage.setItem('k', 'v');
  const late = browser.openTab();
  const log = [];
  late.onStorage((e) => log.push(e));
  expect(late.localStorage.getItem('k')).toBe('v');
  expect(log).toEqual([]);
  first.localStorage.setItem('k', 'w');
  expect(log).toHaveLength(1);
});

it('два сайта не знают друг о друге', () => {
  const one = createBrowser().openTab();
  const two = createBrowser().openTab();
  const log = [];
  two.onStorage((e) => log.push(e));
  one.localStorage.setItem('k', 'v');
  expect(two.localStorage.getItem('k')).toBe(null);
  expect(log).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что моделируем', text: 'Три факта о `localStorage`: он один на все вкладки одного сайта; изменение в одной вкладке даёт событие `storage` **в остальных**, а не в той, что изменила; событие приходит только при реальном изменении. На этом строится синхронизация вкладок: вышел из аккаунта в одной — остальные узнали.' },
      { title: 'Общее и своё', text: 'Данные `localStorage` лежат в одной `Map` на «сайт», у `sessionStorage` — своя `Map` на каждую вкладку. Объект хранилища для каждой вкладки свой, но смотрит на общую `Map`. Общий код вынесен в `makeArea(map, notify)`: хранилище отличается только тем, что делать при изменении.', code: `const local = new Map();          // одна на сайт
const localStorage = makeArea(local, notifyOthers);
const sessionStorage = makeArea(new Map(), () => {});   // у вкладки своя` },
      { title: 'Когда событие не нужно', text: 'Сравниваем со старым значением **после** перевода в строку: `setItem("k", 5)` при лежащей `"5"` ничего не меняет. `removeItem` несуществующего ключа и `clear()` пустого хранилища тоже молчат.', code: `const old = map.has(k) ? map.get(k) : null;
if (old === v) return;` },
      { title: 'Кому слать', text: 'Всем открытым вкладкам, кроме автора, в порядке открытия. Закрытая вкладка выбывает из списка. Обходим **копию** списка слушателей: слушатель может отписаться прямо в обработчике.', code: `for (const tab of [...tabs]) {
  if (tab === me) continue;
  for (const fn of [...tab.listeners]) fn({ ...e, storageArea: 'local' });
}` },
    ],
    mistakes: [
      'Слать событие во вкладку-автора: в настоящем браузере она его не получает, а код, который ждёт `storage` в той же вкладке, никогда не сработает.',
      'Сравнивать новое значение со старым до `String(v)`: число 5 и строка "5" будут считаться разными, и придёт лишнее событие.',
      'Один общий `sessionStorage` на все вкладки: он у каждой свой.',
    ],
  },
  hints: [
    'Сделай функцию `makeArea(map, notify)`, возвращающую объект с `getItem/setItem/removeItem/clear/key/length`; для `sessionStorage` `notify` — пустая функция.',
    'В `setItem` сначала `String(k)` и `String(v)`, потом сравнение со старым значением.',
    'Список вкладок — массив в порядке открытия; в `notify` пропусти вкладку-автора и пройди по копии списка.',
  ],
});
