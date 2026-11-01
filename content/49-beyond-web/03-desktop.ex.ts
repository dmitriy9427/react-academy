import { exercise, quiz } from '../../src/data/types';

export const compareQuiz = quiz({
  id: 'bw-desktop-compare-quiz',
  level: 'M',
  question: 'Чем Tauri принципиально отличается от Electron? (несколько ответов)',
  options: [
    { text: 'Tauri использует системный WebView (WebKit на macOS/Linux, WebView2 на Windows) и ядро на Rust, а Electron вшивает в приложение собственный Chromium и Node.js', correct: true, explain: 'Отсюда размер: приложение Tauri — единицы мегабайт, Electron — обычно 80–150 МБ. Цена Tauri — разный движок на разных ОС и версии WebView у пользователей.' },
    { text: 'Интерфейс в Tauri можно писать на любом веб-фреймворке (React, Vue, Svelte), а нативные возможности вызываются через команды Rust', correct: true, explain: 'Фронтенд — обычное веб-приложение; обращения к системе идут из JS в команды (`invoke`) на Rust. Права ограничиваются конфигурацией (capabilities).' },
    { text: 'Tauri и Electron одинаково дают приложению Node.js внутри окна интерфейса', explain: 'В Electron Node есть в main-процессе (а в renderer — только если вы небезопасно его включили). В Tauri Node нет вообще; бэкенд — Rust.' },
    { text: 'Electron ощутимо экономнее по памяти, потому что Chromium общий для всех приложений в системе', explain: 'Наоборот: каждое Electron-приложение несёт свой Chromium и свой набор процессов — отсюда «Electron-приложения едят память». Общий движок использует как раз Tauri.' },
  ],
});

export const securityQuiz = quiz({
  id: 'bw-desktop-security-quiz',
  level: 'S',
  question: 'Какая конфигурация Electron считается безопасной для окна, которое показывает загруженный из сети контент или рендерит пользовательские данные?',
  options: [
    { text: '`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; в preload через `contextBridge` открыты только узкие функции; строгий CSP; навигация и `window.open` ограничены белым списком', correct: true, explain: 'Даже XSS в renderer тогда не получает Node API: он видит лишь тонкий API, а каждый вызов проверяется в main-процессе.' },
    { text: '`nodeIntegration: true` — так renderer напрямую читает файлы, а значит быстрее и проще', explain: 'XSS в таком окне превращается в выполнение произвольного кода на машине пользователя (RCE). Это самая известная уязвимость Electron-приложений.' },
    { text: 'Выставить весь `ipcRenderer` в `window` через `contextBridge`, чтобы renderer мог вызывать любые каналы', explain: 'Это возвращает все каналы в руки любого скрипта на странице. Открывают конкретные функции (`openFile()`), а не универсальный `send(channel, …)`.' },
    { text: 'Загружать удалённые страницы в окно с отключённым `webSecurity`, чтобы обойти CORS', explain: 'Отключение same-origin и CORS убирает основу защиты браузера. Нужные запросы делают через main-процесс или прокси.' },
  ],
});

export const updateExercise = exercise({
  id: 'bw-should-update',
  title: 'shouldUpdate: сравнение версий для автообновления',
  level: 'J',
  starter: `
// Автообновление спрашивает у сервера последнюю версию и решает, предлагать ли обновление.
// shouldUpdate(current, latest) -> true, если latest строго новее current.
//   • версии вида "1.2.3"; необязательный префикс "v" ("v1.2.3") игнорируется;
//   • недостающие части — нули ("1.2" равно "1.2.0");
//   • сравнение по частям как ЧИСЕЛ: "1.10.0" новее "1.9.0" (а не наоборот, как у строк);
//   • одинаковые версии — false.
function shouldUpdate(current, latest) {
  return false;
}
`,
  solution: `
function shouldUpdate(current, latest) {
  const parse = (v) =>
    String(v)
      .replace(/^v/i, '')
      .split('.')
      .map((p) => parseInt(p, 10) || 0);
  const a = parse(current);
  const b = parse(latest);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (y > x) return true;
    if (y < x) return false;
  }
  return false;
}
`,
  tests: `
it('новее по патчу, минору и мажору', () => {
  expect(shouldUpdate('1.2.3', '1.2.4')).toBe(true);
  expect(shouldUpdate('1.2.3', '1.3.0')).toBe(true);
  expect(shouldUpdate('1.2.3', '2.0.0')).toBe(true);
});

it('числа, а не строки: 1.10.0 новее 1.9.0', () => {
  expect(shouldUpdate('1.9.0', '1.10.0')).toBe(true);
  expect(shouldUpdate('1.10.0', '1.9.0')).toBe(false);
});

it('равные и старые версии — false', () => {
  expect(shouldUpdate('1.2.3', '1.2.3')).toBe(false);
  expect(shouldUpdate('2.0.0', '1.99.99')).toBe(false);
});

it('префикс v и недостающие части', () => {
  expect(shouldUpdate('v1.2.0', '1.2')).toBe(false);
  expect(shouldUpdate('1.2', 'v1.2.1')).toBe(true);
  expect(shouldUpdate('1', '1.0.1')).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда берётся «последняя версия»', text: 'Приложение (через `electron-updater`, `autoUpdater` или встроенный апдейтер Tauri) запрашивает у сервера манифест вида `{ "version": "1.4.0", "url": "…", "signature": "…" }`. Дальше нужен один вопрос: новее ли присланная версия установленной.' },
      { title: 'Почему не сравнивать строки', text: 'Строка `"1.10.0"` лексикографически меньше `"1.9.0"`: сравнение идёт посимвольно, и `"1"` < `"9"`. Версии разбирают на числа по точкам и сравнивают по очереди: мажор, минор, патч — [semver](https://semver.org).', code: `String(v).replace(/^v/i, '').split('.').map((p) => parseInt(p, 10) || 0)` },
      { title: 'Что здесь опущено', text: 'Предрелизные метки (`1.2.0-beta.1` старше `1.2.0`), метаданные сборки, каналы (stable/beta) и обязательные обновления с минимальной поддерживаемой версией. В реальном продукте эти правила тоже нужны — их даёт библиотека `semver`.' },
    ],
    mistakes: [
      'Сравнивать версии как строки (`"1.10.0" > "1.9.0"` ложно).',
      'Считать «1.2» и «1.2.0» разными версиями: обновление предлагалось бы бесконечно.',
      'Не отбросить префикс `v`: `parseInt("v1")` даёт `NaN`.',
    ],
  },
  hints: [
    'Разбейте версию по `.` и превратите части в числа.',
    'Сравнивайте части попарно слева направо; недостающую часть считайте нулём.',
    'Первая отличающаяся часть решает ответ.',
  ],
});

export const deepLinkExercise = exercise({
  id: 'bw-parse-deep-link',
  title: 'Разбор deep link пользовательской схемы',
  level: 'M',
  starter: `
// Десктопное приложение регистрирует схему (myapp://…), и ссылка из браузера или письма открывает нужный экран.
// parseDeepLink(url, scheme) -> { path, query, hash } или null
//   • схема сравнивается без учёта регистра ("MyApp://…" подходит); чужая схема или не строка → null;
//   • всё после "scheme://" до "?" или "#" — путь: делится по "/", пустые сегменты отбрасываются,
//     каждый сегмент декодируется через decodeURIComponent ("myapp://open/my%20doc" → ['open', 'my doc']);
//   • сегмент "." или ".." (в том числе закодированный, %2e%2e) → null: ссылка не должна выходить за пределы;
//   • query — объект: "+" означает пробел, значения декодируются; повторяющийся ключ даёт массив;
//     ключ без "=" получает ''; ключи '__proto__', 'constructor', 'prototype' пропускаются;
//   • hash — часть после "#" без декодирования ('' если её нет);
//   • некорректное процентное кодирование ("%E0%A4%A") → null. Ссылка — недоверенный ввод!
function parseDeepLink(url, scheme) {
  return null;
}
`,
  solution: `
function parseDeepLink(url, scheme) {
  const prefix = scheme.toLowerCase() + '://';
  if (typeof url !== 'string' || !url.toLowerCase().startsWith(prefix)) return null;
  let rest = url.slice(prefix.length);
  let hash = '';
  const h = rest.indexOf('#');
  if (h !== -1) {
    hash = rest.slice(h + 1);
    rest = rest.slice(0, h);
  }
  let queryStr = '';
  const q = rest.indexOf('?');
  if (q !== -1) {
    queryStr = rest.slice(q + 1);
    rest = rest.slice(0, q);
  }
  try {
    const path = rest
      .split('/')
      .filter(Boolean)
      .map((s) => decodeURIComponent(s));
    if (path.some((s) => s === '.' || s === '..')) return null;
    const banned = new Set(['__proto__', 'constructor', 'prototype']);
    const query = {};
    for (const pair of queryStr.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const dec = (s) => decodeURIComponent(s.replace(/\\+/g, ' '));
      const key = dec(eq === -1 ? pair : pair.slice(0, eq));
      const value = eq === -1 ? '' : dec(pair.slice(eq + 1));
      if (banned.has(key)) continue;
      if (Object.prototype.hasOwnProperty.call(query, key)) {
        query[key] = [].concat(query[key], value);
      } else {
        query[key] = value;
      }
    }
    return { path, query, hash };
  } catch {
    return null;
  }
}
`,
  tests: `
it('путь, запрос и фрагмент', () => {
  expect(parseDeepLink('myapp://project/42?tab=files#comments', 'myapp')).toEqual({
    path: ['project', '42'],
    query: { tab: 'files' },
    hash: 'comments',
  });
});

it('регистр схемы не важен; чужая схема и не строка — null', () => {
  expect(parseDeepLink('MyApp://open', 'myapp')).toEqual({ path: ['open'], query: {}, hash: '' });
  expect(parseDeepLink('https://example.com', 'myapp')).toBeNull();
  expect(parseDeepLink(undefined, 'myapp')).toBeNull();
});

it('декодирование и пустые сегменты', () => {
  expect(parseDeepLink('myapp://open//my%20doc/', 'myapp').path).toEqual(['open', 'my doc']);
  expect(parseDeepLink('myapp://', 'myapp')).toEqual({ path: [], query: {}, hash: '' });
});

it('query: плюс — пробел, повторы — массив, ключ без значения', () => {
  expect(parseDeepLink('myapp://s?q=a+b&tag=x&tag=y&flag&n=%D1%8F', 'myapp').query).toEqual({
    q: 'a b',
    tag: ['x', 'y'],
    flag: '',
    n: 'я',
  });
});

it('выход за пределы пути блокируется, в том числе закодированный', () => {
  expect(parseDeepLink('myapp://open/../secret', 'myapp')).toBeNull();
  expect(parseDeepLink('myapp://open/%2e%2e/secret', 'myapp')).toBeNull();
  expect(parseDeepLink('myapp://open/./x', 'myapp')).toBeNull();
});

it('опасные ключи пропускаются; битая кодировка — null', () => {
  const r = parseDeepLink('myapp://x?__proto__=1&constructor=2&ok=3', 'myapp');
  expect(r.query).toEqual({ ok: '3' });
  expect({}.polluted).toBeUndefined();
  expect(parseDeepLink('myapp://x/%E0%A4%A', 'myapp')).toBeNull();
  expect(parseDeepLink('myapp://x?a=%E0%A4%A', 'myapp')).toBeNull();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем deep links', text: 'Приложение регистрирует в системе пользовательскую схему `myapp://` (или, надёжнее, обычные https-ссылки: Universal Links на macOS/iOS, App Links на Android). Клик по ссылке запускает приложение и передаёт ему адрес — так работают «Открыть в приложении», вход через OAuth ([32/04](/learn/32-security/04-oauth-pkce)) и приглашения в рабочую область.' },
      { title: 'Почему вручную, а не `new URL`', text: 'Для пользовательских схем разбор `URL` ведёт себя по-разному в движках: часть после `scheme://` может стать «хостом» или путём. Для предсказуемости ссылку разбирают сами: схема → хвост → `#` → `?` → путь по `/`.', code: `const h = rest.indexOf('#'); const q = rest.indexOf('?')` },
      { title: 'Ссылка — недоверенный ввод', text: 'Любой сайт может отправить пользователю `myapp://…`. Поэтому приложение само проверяет формат: запрещает `..`, не принимает «пути к файлам» и команды, отбрасывает ключи `__proto__` (иначе загрязнение прототипа), проверяет подпись или состояние (`state`) в потоках входа и никогда не выполняет действие вроде «удалить» без подтверждения.' },
      { title: 'Ошибки кодирования', text: '`decodeURIComponent("%E0%A4%A")` бросает `URIError`. Исключение нужно перехватить и вернуть `null`, иначе кривая ссылка уронит main-процесс.' },
    ],
    mistakes: [
      'Передавать значения query сразу в `fs`, `shell.openExternal` или `eval`: ссылка может быть злонамеренной.',
      'Проверять `..` до декодирования: `%2e%2e` пройдёт проверку и всё равно станет `..`.',
      'Присваивать `query[key] = value` без фильтра ключей: `__proto__` меняет прототип.',
    ],
  },
  hints: [
    'Схема: `url.toLowerCase().startsWith(scheme.toLowerCase() + "://")`, остаток — `url.slice(…)`.',
    'Сначала отделите `#hash`, затем `?query`, потом режьте путь по `/` и фильтруйте пустое.',
    'Декодирование оберните в `try/catch`, а `..` проверяйте уже после декодирования.',
    'Повторяющийся ключ: если он уже есть, превратите значение в массив и добавьте новое.',
  ],
});

export const ipcExercise = exercise({
  id: 'bw-create-ipc',
  title: '🔧 createIpc: безопасный мост main ↔ renderer',
  level: 'S',
  starter: `
// В Electron окно интерфейса (renderer) не должно иметь прямого доступа к системе. Главный процесс (main) регистрирует обработчики,
// а preload через contextBridge открывает окну только узкий API. Смоделируйте это.
// createIpc() -> { main, createBridge }
//   main.handle(channel, fn) -> функция отмены регистрации; один обработчик на канал — повторная регистрация бросает
//     Error('duplicate: ' + channel); fn(...args) может быть асинхронной;
//   main.send(channel, data) — рассылает событие подписчикам канала (каждому — собственную копию data);
//   createBridge(allowed) -> { invoke, on }  — API для окна, allowed — массив разрешённых каналов:
//     • invoke(channel, ...args) -> Promise: канал вне allowed → отказ Error('forbidden: ' + channel);
//       нет обработчика → Error('no handler: ' + channel); аргументы и результат ПЕРЕДАЮТСЯ КОПИЕЙ (structuredClone):
//       функция в аргументах → отказ Error('not cloneable'); ошибка обработчика → отказ Error с тем же message (без стека и класса);
//     • on(channel, cb) -> функция отписки; канал вне allowed → синхронно бросает Error('forbidden: ' + channel);
//     • у моста нет других методов (в частности — доступа к main).
function createIpc() {
  return {
    main: { handle: () => () => {}, send: () => {} },
    createBridge: () => ({ invoke: async () => undefined, on: () => () => {} }),
  };
}
`,
  solution: `
function createIpc() {
  const handlers = new Map();
  const listeners = [];

  const main = {
    handle(channel, fn) {
      if (handlers.has(channel)) throw new Error('duplicate: ' + channel);
      handlers.set(channel, fn);
      return () => {
        if (handlers.get(channel) === fn) handlers.delete(channel);
      };
    },
    send(channel, data) {
      for (const l of [...listeners]) {
        if (l.channel === channel) l.cb(structuredClone(data));
      }
    },
  };

  function createBridge(allowedChannels) {
    const allowed = new Set(allowedChannels);
    return {
      async invoke(channel, ...args) {
        if (!allowed.has(channel)) throw new Error('forbidden: ' + channel);
        const fn = handlers.get(channel);
        if (!fn) throw new Error('no handler: ' + channel);
        let cloned;
        try {
          cloned = structuredClone(args);
        } catch {
          throw new Error('not cloneable');
        }
        try {
          return structuredClone(await fn(...cloned));
        } catch (e) {
          throw new Error(e instanceof Error ? e.message : String(e));
        }
      },
      on(channel, cb) {
        if (!allowed.has(channel)) throw new Error('forbidden: ' + channel);
        const entry = { channel, cb };
        listeners.push(entry);
        return () => {
          const i = listeners.indexOf(entry);
          if (i !== -1) listeners.splice(i, 1);
        };
      },
    };
  }

  return { main, createBridge };
}
`,
  tests: `
it('invoke вызывает обработчик main и возвращает результат', async () => {
  const { main, createBridge } = createIpc();
  main.handle('math:add', async (a, b) => a + b);
  const api = createBridge(['math:add']);
  expect(await api.invoke('math:add', 2, 3)).toBe(5);
});

it('канал вне белого списка и канал без обработчика отклоняются', async () => {
  const { main, createBridge } = createIpc();
  let called = false;
  main.handle('fs:read', () => { called = true; return 'secret'; });
  const api = createBridge(['app:version']);
  await expect(api.invoke('fs:read', '/etc/passwd')).rejects.toThrow('forbidden: fs:read');
  expect(called).toBe(false);
  await expect(api.invoke('app:version')).rejects.toThrow('no handler: app:version');
});

it('ошибка обработчика приходит только сообщением', async () => {
  const { main, createBridge } = createIpc();
  main.handle('boom', () => { throw new TypeError('плохо'); });
  const err = await createBridge(['boom']).invoke('boom').catch((e) => e);
  expect(err).toBeInstanceOf(Error);
  expect(err).not.toBeInstanceOf(TypeError);
  expect(err.message).toBe('плохо');
});

it('аргументы и результат копируются', async () => {
  const { main, createBridge } = createIpc();
  const state = { user: { name: 'A' } };
  main.handle('mutate', (obj) => { obj.touched = true; return state; });
  const api = createBridge(['mutate']);
  const input = { x: 1 };
  const out = await api.invoke('mutate', input);
  expect(input).toEqual({ x: 1 });
  out.user.name = 'B';
  expect(state.user.name).toBe('A');
});

it('функцию передать нельзя', async () => {
  const { main, createBridge } = createIpc();
  main.handle('run', (f) => f());
  await expect(createBridge(['run']).invoke('run', () => 1)).rejects.toThrow('not cloneable');
});

it('повторная регистрация канала запрещена, отмена освобождает его', () => {
  const { main } = createIpc();
  const off = main.handle('a', () => 1);
  expect(() => main.handle('a', () => 2)).toThrow('duplicate: a');
  off();
  expect(() => main.handle('a', () => 3)).not.toThrow();
});

it('события main → окно: подписка, копии, отписка, запрет чужих каналов', () => {
  const { main, createBridge } = createIpc();
  const api = createBridge(['menu:open']);
  const got = [];
  const off = api.on('menu:open', (d) => { d.mutated = true; got.push(d); });
  const other = [];
  api.on('menu:open', (d) => other.push(d));
  const payload = { file: 'a.txt' };
  main.send('menu:open', payload);
  expect(got).toHaveLength(1);
  expect(payload).toEqual({ file: 'a.txt' });
  expect(other[0]).toEqual({ file: 'a.txt' });
  off();
  main.send('menu:open', payload);
  expect(got).toHaveLength(1);
  expect(() => api.on('secret', () => {})).toThrow('forbidden: secret');
});

it('мост не раскрывает ничего, кроме invoke и on', () => {
  const { createBridge } = createIpc();
  expect(Object.keys(createBridge([])).sort()).toEqual(['invoke', 'on']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Три процесса Electron', text: '**Main** — Node.js: окна, файлы, меню, всё системное. **Renderer** — Chromium: ваш интерфейс. **Preload** — скрипт, который запускается в окне до страницы и имеет доступ и к Electron API, и к странице. Общаются они сообщениями (IPC), как главный поток и воркер в [48/04](/learn/48-platform/04-workers-wasm).' },
      { title: 'Белый список — граница доверия', text: 'Если renderer взломан (XSS, подгруженный скрипт), всё, что ему доступно, доступно злоумышленнику. Поэтому в `contextBridge` открывают не `ipcRenderer.send(channel, …)`, а именованные функции, и список каналов фиксируют: `forbidden` для всего остального.', code: `if (!allowed.has(channel)) throw new Error('forbidden: ' + channel)` },
      { title: 'Копирование', text: 'Данные между процессами проходят структурное клонирование: функции и экземпляры классов не передаются, а объект с той стороны — копия. Моделируем `structuredClone`: окно не может изменить объект main по ссылке.' },
      { title: 'Ошибки', text: 'Из ошибки обработчика окну уходит только `message`: стек пути файлов, внутренние классы и детали реализации не должны утекать в renderer. Проверка и очистка входных данных — в самом обработчике main: канал `fs:read` с произвольным путём превращает окно в файловый сервер.' },
    ],
    mistakes: [
      'Выставить в окно общий `send(channel, …)` или весь `ipcRenderer`: белый список теряет смысл.',
      'Доверять аргументам: `fs:read(path)` без проверки пути даёт чтение любых файлов.',
      'Возвращать в окно живые объекты main (классы, дескрипторы) вместо данных-копий.',
      'Не отписываться от событий окна при перезагрузке страницы: обработчики накапливаются.',
    ],
  },
  hints: [
    'Два хранилища: `Map` обработчиков по каналу и массив слушателей `{ channel, cb }`.',
    'Мост — замыкание над `new Set(allowed)`; `invoke` должна быть `async`, чтобы отказы были отклонёнными промисами.',
    'Аргументы клонируйте в `try/catch`; результат — `structuredClone(await fn(...))`.',
    'Ошибку обработчика пересоздайте: `new Error(e.message)`.',
  ],
});
