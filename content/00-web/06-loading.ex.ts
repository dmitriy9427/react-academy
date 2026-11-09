import { exercise, quiz } from '../../src/data/types';

// Перенесено из 05-rendering с теми же id (по ним хранится прогресс).
export const renderBlocking = quiz({
  id: 'render-blocking',
  level: 'J',
  question: 'Что из этого **блокирует первую отрисовку** страницы?',
  options: [
    { text: '`<link rel="stylesheet" href="app.css">` в `<head>`', correct: true, explain: 'CSS блокирует отрисовку: без стилей нечего рисовать, иначе пользователь увидел бы голый HTML, который через долю секунды «перепрыгнет» (FOUC).' },
    { text: 'Синхронный `<script src="app.js">` в `<head>`', correct: true, explain: 'Он останавливает парсер: всё, что ниже, ещё не попало в DOM, рисовать нечего, пока скрипт не скачается и не выполнится.' },
    { text: '`<link rel="stylesheet" href="print.css" media="print">`', explain: 'Медиазапрос не совпадает с экраном — браузер скачает файл с низким приоритетом и не будет его ждать.' },
    { text: '`<img src="hero.jpg">` без размеров', explain: 'Картинки не блокируют отрисовку: страница нарисуется, а картинка появится позже. Без `width`/`height` она сдвинет макет (CLS), но это другая проблема.' },
    { text: '`<script type="module" src="app.js">`', explain: 'Модули отложены по умолчанию, как `defer`: грузятся параллельно, выполняются после разбора.' },
  ],
});

export const scriptsQuiz = quiz({
  id: 'scripts',
  level: 'J',
  question: 'Чем `<script defer>` отличается от `<script async>`?',
  options: [
    {
      text: 'Оба грузятся параллельно с разбором. `defer` выполняется после разбора HTML и строго по порядку в документе, `async` — сразу по готовности, в любом порядке',
      correct: true,
      explain: 'Для кода приложения — `defer` (или `type="module"`, он отложен по умолчанию). Для независимых скриптов вроде аналитики — `async`.',
    },
    { text: 'Ничем, это синонимы', explain: 'Различаются момент выполнения и гарантия порядка.' },
    { text: '`async` блокирует разбор, а `defer` нет', explain: 'Загрузка не блокирует ни там, ни там. Но выполнение `async` прерывает разбор, если скрипт скачался раньше, чем HTML разобран до конца.' },
    { text: '`defer` выполняется после события `load`, `async` — до него', explain: '`defer` выполняется **до** `DOMContentLoaded`, а `load` ждёт и `defer`, и `async`, и картинки.' },
  ],
});

export const blockingKind = exercise({
  id: 'loading-blocking-kind',
  title: 'Что блокирует этот тег',
  level: 'J',
  starter: `
// Тег из <head> описан объектом. Вернуть:
//   'render' — блокирует отрисовку (стили, которые применятся к экрану),
//   'parser' — останавливает разбор HTML (скрипт, который выполнится сразу),
//   'none'   — не блокирует ничего.
//
// el:
//   { tag: 'link', rel: 'stylesheet' | 'preload' | 'preconnect' | ..., media?: string }
//   { tag: 'script', src?: string, type?: string, async?: boolean, defer?: boolean }
//   { tag: 'img', src: string }
// matches(media) -> true, если медиазапрос совпадает с текущим экраном.
//
// Правила:
// - stylesheet без media или с совпавшим media -> 'render'; с несовпавшим -> 'none';
// - любые другие rel -> 'none';
// - script: type не задан, '' или 'text/javascript' — обычный; 'module' — модуль;
//   любой другой type (например 'application/ld+json') — данные, не выполняются;
// - модуль -> 'none' (отложен по умолчанию);
// - обычный с src и async или defer -> 'none';
// - обычный без src (встроенный) -> 'parser': async и defer на нём не действуют;
// - img -> 'none'.
function blockingKind(el, matches) {
  return 'none';
}
`,
  solution: `
function blockingKind(el, matches) {
  if (el.tag === 'link') {
    if (el.rel !== 'stylesheet') return 'none';
    if (el.media && !matches(el.media)) return 'none';
    return 'render';
  }
  if (el.tag === 'script') {
    const type = el.type ?? '';
    if (type === 'module') return 'none';
    if (type !== '' && type !== 'text/javascript') return 'none';
    if (el.src && (el.async || el.defer)) return 'none';
    return 'parser';
  }
  return 'none';
}
`,
  tests: `
const screen = (m) => m === 'all' || m === 'screen' || m === '(min-width: 600px)';

it('стили без media блокируют отрисовку', () => {
  expect(blockingKind({ tag: 'link', rel: 'stylesheet' }, screen)).toBe('render');
});
it('стили для печати и для широкого экрана на телефоне — нет', () => {
  expect(blockingKind({ tag: 'link', rel: 'stylesheet', media: 'print' }, screen)).toBe('none');
  expect(blockingKind({ tag: 'link', rel: 'stylesheet', media: '(min-width: 1200px)' }, screen)).toBe('none');
});
it('совпавший media блокирует', () => {
  expect(blockingKind({ tag: 'link', rel: 'stylesheet', media: '(min-width: 600px)' }, screen)).toBe('render');
  expect(blockingKind({ tag: 'link', rel: 'stylesheet', media: 'all' }, screen)).toBe('render');
});
it('preload и preconnect ничего не блокируют', () => {
  expect(blockingKind({ tag: 'link', rel: 'preload' }, screen)).toBe('none');
  expect(blockingKind({ tag: 'link', rel: 'preconnect' }, screen)).toBe('none');
});
it('обычный скрипт останавливает парсер', () => {
  expect(blockingKind({ tag: 'script', src: 'a.js' }, screen)).toBe('parser');
  expect(blockingKind({ tag: 'script', src: 'a.js', type: 'text/javascript' }, screen)).toBe('parser');
});
it('async и defer с src — нет', () => {
  expect(blockingKind({ tag: 'script', src: 'a.js', async: true }, screen)).toBe('none');
  expect(blockingKind({ tag: 'script', src: 'a.js', defer: true }, screen)).toBe('none');
});
it('defer и async на встроенном скрипте игнорируются', () => {
  expect(blockingKind({ tag: 'script', defer: true }, screen)).toBe('parser');
  expect(blockingKind({ tag: 'script', async: true }, screen)).toBe('parser');
});
it('модуль отложен, даже встроенный', () => {
  expect(blockingKind({ tag: 'script', src: 'm.js', type: 'module' }, screen)).toBe('none');
  expect(blockingKind({ tag: 'script', type: 'module' }, screen)).toBe('none');
});
it('блок данных не выполняется', () => {
  expect(blockingKind({ tag: 'script', type: 'application/ld+json' }, screen)).toBe('none');
});
it('картинка не блокирует', () => {
  expect(blockingKind({ tag: 'img', src: 'hero.jpg' }, screen)).toBe('none');
});
`,
  walkthrough: {
    steps: [
      { title: 'Две разные блокировки', text: 'CSS блокирует **отрисовку**: разбор идёт дальше, но рисовать нельзя. Обычный скрипт блокирует **разбор**: парсер стоит. Поэтому ответов три, а не два.' },
      { title: 'Стили', text: 'Только `rel="stylesheet"` применяется к странице. Медиазапрос, который не совпал, браузер не ждёт — файл скачается с низким приоритетом.', code: `if (el.rel !== 'stylesheet') return 'none';
if (el.media && !matches(el.media)) return 'none';
return 'render';` },
      { title: 'Тип скрипта', text: 'Сначала решаем, выполняется ли скрипт вообще и как: `module` отложен, незнакомый `type` — блок данных (так кладут JSON-LD для поисковиков).', code: `const type = el.type ?? '';
if (type === 'module') return 'none';
if (type !== '' && type !== 'text/javascript') return 'none';` },
      { title: 'async и defer', text: 'Они работают только вместе с `src`: у встроенного скрипта нечего «загружать параллельно», и браузер выполняет его сразу.', code: `if (el.src && (el.async || el.defer)) return 'none';
return 'parser';` },
    ],
    mistakes: [
      'Проверять `el.defer` без `el.src`: встроенный `<script defer>` всё равно выполнится сразу — так написано в спецификации HTML.',
      'Считать `media="print"` блокирующим: файл скачивается, но отрисовку не держит.',
      'Возвращать `parser` для модуля: `type="module"` отложен по умолчанию, `defer` ему не нужен.',
    ],
  },
  hints: [
    'Начни с `el.tag`: у ссылки смотрим `rel` и `media`, у скрипта — `type`, `src`, `async`, `defer`.',
    'Незнакомый `type` (не пустой, не `text/javascript`, не `module`) — это данные, а не код.',
    '`async`/`defer` действуют только при наличии `src`.',
  ],
});

export const scriptOrder = exercise({
  id: 'loading-script-order',
  title: '🔧 Модель загрузки скриптов: порядок и DOMContentLoaded',
  level: 'S',
  starter: `
// Все скрипты стоят в <head> в порядке массива. Preload-сканер начал качать всё в момент 0.
//   scripts: [{ name, type: 'classic' | 'async' | 'defer' | 'module', load }]
//     load — момент (мс), когда файл скачан;
//   opts.parse — сколько мс занимает разбор HTML после <head>;
//   opts.css   — когда скачан CSS из <head> (0 или не задан — CSS нет).
// Выполнение скрипта мгновенное (0 мс).
//
// Правила:
// 1. Парсер идёт по тегам по порядку. Обычный скрипт останавливает его:
//    выполняется в момент max(текущее время, load, css), и только потом парсер идёт дальше.
// 2. async, defer, module парсер не останавливают.
// 3. После тегов парсер разбирает остальной HTML: время += parse.
// 4. defer и module выполняются после разбора, строго по порядку документа,
//    каждый в момент max(текущее время, load, css).
// 5. DOMContentLoaded — сразу после последнего defer/module (или конца разбора, если их нет).
// 6. async выполняется ровно в момент load: не ждёт ни CSS, ни парсер, ни другие скрипты.
//
// Вернуть { order, at, domContentLoaded }:
//   at — { имя: момент выполнения }, order — имена по возрастанию момента
//   (при равенстве — в порядке документа).
function scriptOrder(scripts, opts) {
  return { order: [], at: {}, domContentLoaded: 0 };
}
`,
  solution: `
function scriptOrder(scripts, opts) {
  const css = opts.css ?? 0;
  const at = {};
  let t = 0;
  for (const s of scripts) {
    if (s.type === 'classic') {
      t = Math.max(t, s.load, css);
      at[s.name] = t;
    }
  }
  t += opts.parse;
  for (const s of scripts) {
    if (s.type === 'defer' || s.type === 'module') {
      t = Math.max(t, s.load, css);
      at[s.name] = t;
    }
  }
  const domContentLoaded = t;
  for (const s of scripts) {
    if (s.type === 'async') at[s.name] = s.load;
  }
  const order = scripts
    .map((s, i) => ({ name: s.name, t: at[s.name], i }))
    .sort((a, b) => a.t - b.t || a.i - b.i)
    .map((x) => x.name);
  return { order, at, domContentLoaded };
}
`,
  tests: `
const three = (type) => [
  { name: 'vendor', type, load: 80 },
  { name: 'app', type, load: 40 },
  { name: 'stats', type, load: 30 },
];

it('обычные: парсер ждёт vendor до 80, разбор заканчивается на 180', () => {
  const r = scriptOrder(three('classic'), { parse: 100 });
  expect(r.order).toEqual(['vendor', 'app', 'stats']);
  expect(r.at).toEqual({ vendor: 80, app: 80, stats: 80 });
  expect(r.domContentLoaded).toBe(180);
});
it('defer: разбор не ждёт, скрипты — после него и по порядку', () => {
  const r = scriptOrder(three('defer'), { parse: 100 });
  expect(r.order).toEqual(['vendor', 'app', 'stats']);
  expect(r.at).toEqual({ vendor: 100, app: 100, stats: 100 });
  expect(r.domContentLoaded).toBe(100);
});
it('defer ждёт медленного соседа выше по документу', () => {
  const r = scriptOrder(
    [{ name: 'big', type: 'defer', load: 300 }, { name: 'small', type: 'defer', load: 10 }],
    { parse: 50 },
  );
  expect(r.order).toEqual(['big', 'small']);
  expect(r.at.small).toBe(300);
  expect(r.domContentLoaded).toBe(300);
});
it('module ведёт себя как defer', () => {
  const r = scriptOrder([{ name: 'm', type: 'module', load: 20 }, { name: 'd', type: 'defer', load: 5 }], { parse: 10 });
  expect(r.order).toEqual(['m', 'd']);
  expect(r.at).toEqual({ m: 20, d: 20 });
});
it('async: по готовности, порядок документа не важен', () => {
  const r = scriptOrder(three('async'), { parse: 100 });
  expect(r.order).toEqual(['stats', 'app', 'vendor']);
  expect(r.at).toEqual({ vendor: 80, app: 40, stats: 30 });
  expect(r.domContentLoaded).toBe(100);
});
it('DOMContentLoaded не ждёт async', () => {
  const r = scriptOrder([{ name: 'ads', type: 'async', load: 900 }, { name: 'app', type: 'defer', load: 50 }], { parse: 100 });
  expect(r.domContentLoaded).toBe(100);
  expect(r.order).toEqual(['app', 'ads']);
});
it('CSS держит обычные и defer, но не async', () => {
  const r = scriptOrder(
    [
      { name: 'a', type: 'classic', load: 10 },
      { name: 'b', type: 'async', load: 20 },
      { name: 'c', type: 'defer', load: 30 },
    ],
    { parse: 40, css: 150 },
  );
  expect(r.at).toEqual({ a: 150, b: 20, c: 190 });
  expect(r.order).toEqual(['b', 'a', 'c']);
  expect(r.domContentLoaded).toBe(190);
});
it('второй обычный скрипт ждёт первого, даже если скачан раньше', () => {
  const r = scriptOrder([{ name: 'slow', type: 'classic', load: 200 }, { name: 'fast', type: 'classic', load: 5 }], { parse: 0 });
  expect(r.at).toEqual({ slow: 200, fast: 200 });
  expect(r.order).toEqual(['slow', 'fast']);
});
it('при равном времени — порядок документа', () => {
  const r = scriptOrder([{ name: 'x', type: 'async', load: 50 }, { name: 'y', type: 'classic', load: 50 }], { parse: 0 });
  expect(r.order).toEqual(['x', 'y']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Три фазы', text: 'Время идёт в три этапа: теги в `<head>` (здесь стоят обычные скрипты), разбор остального HTML, отложенные скрипты. async живёт сам по себе — его момент известен сразу.' },
      { title: 'Обычные скрипты', text: 'Каждый ждёт и своей загрузки, и CSS (скрипт может спросить стили через `getComputedStyle`), и предыдущих — потому что `t` только растёт.', code: `for (const s of scripts) {
  if (s.type === 'classic') {
    t = Math.max(t, s.load, css);
    at[s.name] = t;
  }
}
t += opts.parse;` },
      { title: 'Отложенные', text: 'Тот же приём после разбора: `Math.max` с текущим `t` и даёт «строго по порядку» — быстрый скрипт ждёт медленного соседа выше.', code: `for (const s of scripts) {
  if (s.type === 'defer' || s.type === 'module') {
    t = Math.max(t, s.load, css);
    at[s.name] = t;
  }
}
const domContentLoaded = t;` },
      { title: 'async и сортировка', text: 'async выполняется в момент загрузки. Порядок — сортировка по моменту; при равенстве берём индекс в документе, поэтому сохраняем его до сортировки.', code: `for (const s of scripts) if (s.type === 'async') at[s.name] = s.load;
const order = scripts
  .map((s, i) => ({ name: s.name, t: at[s.name], i }))
  .sort((a, b) => a.t - b.t || a.i - b.i)
  .map((x) => x.name);` },
    ],
    mistakes: [
      'Считать DOMContentLoaded после async-скриптов: событие ждёт только отложенные, async может выполниться и до, и после.',
      'Ставить defer в момент `max(parse, load)` без учёта соседей: тогда маленький скрипт обгонит большой, а `defer` гарантирует порядок.',
      'Заставлять async ждать CSS: ждут только скрипты, которые вставил парсер в обычном порядке; async выполняется сразу по готовности.',
      'Сортировать `Object.keys(at)`: ключи идут в порядке добавления (обычные, потом отложенные, потом async), а не в порядке документа, и при равных моментах порядок окажется неверным.',
    ],
  },
  hints: [
    'Заведи одну переменную `t` — «текущее время главного потока» — и двигай её только вперёд через `Math.max`.',
    'Сначала проход по обычным, потом `t += parse`, потом проход по defer/module.',
    'Для `order` сохрани индекс: `scripts.map((s, i) => ...)`.',
  ],
});

export const criticalPath = exercise({
  id: 'loading-critical-path',
  title: 'Длина критического пути в RTT',
  level: 'M',
  starter: `
// Сколько кругов (RTT) пройдёт до первой отрисовки.
// resources: [{ name, from, bytes, blocking, newOrigin, preconnect?, preload? }]
//   from      — кто обнаружил ресурс (имя) или null для HTML (он один);
//   blocking  — ресурс нужен для первой отрисовки;
//   newOrigin — ресурс с домена, к которому ещё нет соединения;
//   preconnect — в HTML есть <link rel="preconnect"> на этот домен;
//   preload   — в HTML есть <link rel="preload"> на этот ресурс.
//
// Модель:
// - ресурс начинает грузиться, когда полностью скачан тот, кто его обнаружил;
//   с preload — когда скачан HTML (его находит парсер в <head>);
// - новое соединение: DNS + TCP + TLS 1.3 = 3 круга;
//   с preconnect соединение начинают готовить, когда скачан HTML,
//   значит запрос можно отправить не раньше (конец HTML + 3);
// - сам ответ: медленный старт TCP, окно 14 600 байт и удваивается:
//   до 14 600 байт — 1 круг, до 43 800 — 2, до 102 200 — 3 ...
//
// Вернуть { rounds, path }: rounds — момент (в кругах), когда скачан последний
// блокирующий ресурс; path — цепочка имён от HTML до него (при равенстве — первый в массиве).
function criticalPath(resources) {
  return { rounds: 0, path: [] };
}
`,
  solution: `
function roundsFor(bytes) {
  let got = 0;
  let win = 14600;
  let n = 0;
  while (got < bytes) {
    got += win;
    win *= 2;
    n++;
  }
  return Math.max(n, 1);
}

function criticalPath(resources) {
  const byName = {};
  for (const r of resources) byName[r.name] = r;
  const root = resources.find((r) => r.from === null);
  const parentOf = (r) => (r.from === null ? null : r.preload ? root : byName[r.from]);
  const memo = {};
  const finish = (r) => {
    if (r.name in memo) return memo[r.name];
    const parent = parentOf(r);
    let start = parent ? finish(parent) : 0;
    if (r.newOrigin) {
      start = r.preconnect && parent ? Math.max(start, finish(root) + 3) : start + 3;
    }
    memo[r.name] = start + roundsFor(r.bytes);
    return memo[r.name];
  };
  let last = null;
  for (const r of resources) {
    if (r.blocking && (!last || finish(r) > finish(last))) last = r;
  }
  const path = [];
  for (let r = last; r; r = parentOf(r)) path.unshift(r.name);
  return { rounds: finish(last), path };
}
`,
  tests: `
const html = { name: 'index.html', from: null, bytes: 30000, blocking: true, newOrigin: true };
const css = { name: 'style.css', from: 'index.html', bytes: 40000, blocking: true, newOrigin: false };
const font = { name: 'brand.woff2', from: 'style.css', bytes: 20000, blocking: true, newOrigin: true };
const js = { name: 'app.js', from: 'index.html', bytes: 300000, blocking: false, newOrigin: false };

it('только HTML: 3 круга соединения + 2 круга ответа', () => {
  expect(criticalPath([html])).toEqual({ rounds: 5, path: ['index.html'] });
});
it('медленный старт: 14 600 — 1 круг, 14 601 — 2, 100 000 — 3, 102 201 — 4', () => {
  const one = (bytes) => criticalPath([{ ...html, bytes, newOrigin: false }]).rounds;
  expect(one(1000)).toBe(1);
  expect(one(14600)).toBe(1);
  expect(one(14601)).toBe(2);
  expect(one(100000)).toBe(3);
  expect(one(102201)).toBe(4);
});
it('HTML → CSS → шрифт с чужого домена: 12 кругов', () => {
  expect(criticalPath([html, css, font, js])).toEqual({ rounds: 12, path: ['index.html', 'style.css', 'brand.woff2'] });
});
it('неблокирующий большой скрипт не удлиняет путь', () => {
  expect(criticalPath([html, css, js]).rounds).toBe(7);
});
it('preconnect: соединение готово к 8-му кругу, шрифт к 10-му', () => {
  expect(criticalPath([html, css, { ...font, preconnect: true }, js]).rounds).toBe(10);
});
it('preconnect не помогает, если родитель скачан позже, чем готово соединение', () => {
  const bigCss = { ...css, bytes: 200000 };
  expect(criticalPath([html, bigCss, { ...font, preconnect: true }]).rounds).toBe(5 + 4 + 2);
});
it('preload шрифта с чужого домена: 5 + 3 + 2 = 10, путь CSS обходит', () => {
  expect(criticalPath([html, css, { ...font, preload: true }])).toEqual({ rounds: 10, path: ['index.html', 'brand.woff2'] });
});
it('свой домен + preload: путь упирается в CSS, 7 кругов', () => {
  const r = criticalPath([html, css, { ...font, newOrigin: false, preload: true }]);
  expect(r).toEqual({ rounds: 7, path: ['index.html', 'style.css'] });
});
it('при равенстве — первый в массиве', () => {
  const r = criticalPath([html, css, { ...font, newOrigin: false, preload: true, bytes: 40000 }]);
  expect(r.path).toEqual(['index.html', 'style.css']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Круги ответа', text: 'Медленный старт из 00/01: окно 14 600 байт и удваивается. Считаем, сколько окон нужно, чтобы накопить `bytes`. Пустой или крошечный файл — всё равно 1 круг (запрос и ответ).', code: `function roundsFor(bytes) {
  let got = 0, win = 14600, n = 0;
  while (got < bytes) { got += win; win *= 2; n++; }
  return Math.max(n, 1);
}` },
      { title: 'Кто родитель', text: 'Обычно — тот, кто обнаружил ресурс. preload переносит обнаружение в HTML: браузер видит ссылку в `<head>`, не дожидаясь CSS.', code: `const parentOf = (r) => (r.from === null ? null : r.preload ? root : byName[r.from]);` },
      { title: 'Момент окончания', text: 'Рекурсия с запоминанием: старт = окончание родителя. Новое соединение добавляет 3 круга; с preconnect они идут параллельно, начиная с конца HTML, — поэтому `max`.', code: `let start = parent ? finish(parent) : 0;
if (r.newOrigin) {
  start = r.preconnect && parent ? Math.max(start, finish(root) + 3) : start + 3;
}
memo[r.name] = start + roundsFor(r.bytes);` },
      { title: 'Самый поздний блокирующий', text: 'Отрисовка ждёт все блокирующие ресурсы, значит ответ — максимум. Цепочку восстанавливаем, поднимаясь по `parentOf`.', code: `for (let r = last; r; r = parentOf(r)) path.unshift(r.name);` },
    ],
    mistakes: [
      'Складывать круги всех ресурсов: параллельные загрузки не суммируются, путь — это самая длинная цепочка.',
      'Считать preconnect бесплатным: он экономит круги, только если соединение успевает подготовиться, пока скачивается родитель.',
      'Брать 1 круг на любой файл: 40 КБ CSS на свежем соединении — уже 2 круга, 200 КБ — 4.',
    ],
  },
  hints: [
    'Напиши отдельную функцию «сколько кругов на ответ из N байт».',
    'Функция `finish(r)` вызывает себя для родителя; запоминай результат в объекте.',
    'С preconnect запрос можно отправить в момент `max(конец родителя, конец HTML + 3)`.',
  ],
});

export const hintsQuiz = quiz({
  id: 'loading-hints-choice',
  level: 'M',
  question: 'Где подсказка загрузки выбрана **правильно**?',
  options: [
    { text: 'Пользователь на странице товара почти всегда идёт в корзину → `<link rel="prefetch" href="/cart.js">`', correct: true, explain: 'prefetch качает с самым низким приоритетом то, что понадобится на **следующей** странице, и кладёт в HTTP-кэш.' },
    { text: 'Главная картинка задана в CSS как `background-image` → `<link rel="preload" as="image" href="/hero.avif" fetchpriority="high">`', correct: true, explain: 'Картинку из CSS preload-сканер не видит: она обнаружится только после загрузки CSS и расчёта стилей. preload переносит её в начало.' },
    { text: '`main.js` (модуль) импортирует `router.js` и `store.js` → `<link rel="modulepreload">` на оба', correct: true, explain: 'Без подсказки импорты обнаружатся только после загрузки и разбора `main.js` — лишний круг. `modulepreload` ещё и разбирает модуль заранее.' },
    { text: 'Карта грузит плитки с 20 поддоменов, неизвестно, понадобятся ли все → `preconnect` на все 20', explain: 'Каждое соединение стоит памяти и процессора, а неиспользованное браузер закроет через ~10 с. Для «может быть» — `dns-prefetch`, для 2–4 точно нужных доменов — `preconnect`.' },
    { text: 'Шрифт с `fonts.example` → `<link rel="preload" href="https://fonts.example/inter.woff2" as="font" type="font/woff2">`', explain: 'Нет `crossorigin`. Шрифты всегда запрашиваются в режиме CORS, а preload без атрибута — в режиме без CORS: запросы не совпадут, шрифт скачается дважды.' },
  ],
});

export const lazyHeroBug = quiz({
  id: 'loading-lazy-hero-bug',
  level: 'M',
  question: 'LCP (момент отрисовки самого большого элемента первого экрана) — 4 с, хотя HTML и CSS приходят за 1 с. Что исправить?',
  code: `<head>
  <link rel="stylesheet" href="/style.css">
  <!-- в style.css:
       @font-face { font-family: Brand; src: url(/fonts/brand.woff2); }
       h1 { font-family: Brand; } -->
</head>
<body>
  <img src="/hero.jpg" loading="lazy" width="1200" height="600" alt="Новая коллекция">
  <h1>Новая коллекция</h1>
  <script src="/app.js" defer></script>
</body>`,
  options: [
    { text: 'Убрать `loading="lazy"` у главной картинки и добавить `fetchpriority="high"`', correct: true, explain: 'Ленивая картинка не грузится, пока браузер не посчитает layout и не убедится, что она рядом с экраном, — сканер её пропускает. Картинка первого экрана должна грузиться сразу и с высоким приоритетом.' },
    { text: 'Добавить `<link rel="preload" href="/fonts/brand.woff2" as="font" type="font/woff2" crossorigin>`', correct: true, explain: 'Шрифт обнаруживается поздно: после CSS и после того, как браузер найдёт текст с этим шрифтом. preload начинает загрузку сразу. `crossorigin` нужен даже для своего домена — шрифты всегда идут в режиме CORS.' },
    { text: 'Убрать `defer` у `app.js`, чтобы он выполнился раньше', explain: 'Обычный скрипт в конце `body` ничего не ускорит, а `defer` и так не мешает отрисовке. Проблема в картинке и шрифте.' },
    { text: 'Перенести `<link rel="stylesheet">` в конец `body`', explain: 'Тогда страница сначала нарисуется без стилей и «перепрыгнет» (FOUC), а картинка и шрифт всё равно останутся поздними.' },
  ],
});
