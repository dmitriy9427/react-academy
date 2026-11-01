import { exercise, quiz } from '../../src/data/types';

export const patternQuiz = quiz({
  id: 'design-patterns-quiz',
  level: 'M',
  question: 'Какой паттерн здесь применён?',
  code: `const ruleByKind = {
  percent: (price, v) => price * (1 - v / 100),
  fixed: (price, v) => Math.max(0, price - v),
  none: (price) => price,
};

function applyDiscount(price, discount) {
  const rule = ruleByKind[discount.kind] ?? ruleByKind.none;
  return rule(price, discount.value);
}`,
  options: [
    { text: 'Strategy: семейство взаимозаменяемых алгоритмов, выбор — по ключу', correct: true, explain: 'Каждая функция — отдельный алгоритм с одним контрактом `(price, value) → число`. Вызывающий код не знает деталей, новый вид скидки добавляется записью в таблицу.' },
    { text: 'Observer: функции подписаны на изменения цены', explain: 'Подписок и уведомлений здесь нет: функции вызываются напрямую, когда нужно.' },
    { text: 'Decorator: функции оборачивают друг друга', explain: 'Decorator возвращает функцию с тем же контрактом, добавляя поведение вокруг вызова. Здесь ничего не оборачивается.' },
    { text: 'Command: каждое правило можно отменить', explain: 'У правил нет ни `undo`, ни хранения истории. Command описывает действие как объект, чтобы его откладывать и отменять.' },
  ],
});

export const reactPatternsQuiz = quiz({
  id: 'design-patterns-react-quiz',
  level: 'M',
  question: 'Какие соответствия «паттерн → место в React-экосистеме» верны? (несколько ответов)',
  options: [
    { text: 'Observer → `useSyncExternalStore` и подписка на store (Redux, Zustand)', correct: true, explain: 'Хранилище держит список подписчиков и уведомляет их об изменении; `subscribe` возвращает функцию отписки. Это ровно Observer.' },
    { text: 'Adapter → слой, переводящий ответ бэкенда `{ first_name }` в модель интерфейса `{ firstName }`', correct: true, explain: 'Adapter приводит чужой интерфейс к нужному нам, не меняя источник. Так изолируют изменения API и сторонних библиотек.' },
    { text: 'Decorator → компонент высшего порядка (HOC) вроде `withRouter` или `memo`', correct: true, explain: 'HOC принимает компонент и возвращает компонент с тем же контрактом, добавляя поведение вокруг. Та же идея, что у обёртки функции в `retry`.' },
    { text: 'Facade → контекст (`Context`) как способ передать данные глубоко', explain: 'Контекст — это способ доставки значения вниз по дереву, а не упрощение сложной подсистемы. Facade — вроде хука `useCheckout()`, который прячет три запроса и две мутации за одним простым интерфейсом.' },
  ],
});

export const createEmitter = exercise({
  id: 'design-create-emitter',
  title: 'Observer: мини-эмиттер событий',
  level: 'J',
  starter: `
// createEmitter() -> { on, once, off, emit }
//   on(event, fn)   подписывает fn и возвращает функцию отписки
//   once(event, fn) fn вызовется один раз, затем сама отпишется
//   off(event, fn)  отписывает fn (если не подписана — ничего не делает)
//   emit(event, ...args) вызывает подписчиков в порядке подписки и возвращает их число
// Отписка во время emit не должна влиять на текущую рассылку.
function createEmitter() {
  return null;
}
`,
  solution: `
function createEmitter() {
  const handlers = new Map();
  function on(event, fn) {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event).add(fn);
    return () => off(event, fn);
  }
  function off(event, fn) {
    const set = handlers.get(event);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) handlers.delete(event);
  }
  function once(event, fn) {
    const unsubscribe = on(event, (...args) => {
      unsubscribe();
      fn(...args);
    });
    return unsubscribe;
  }
  function emit(event, ...args) {
    const set = handlers.get(event);
    if (!set) return 0;
    const snapshot = [...set];
    snapshot.forEach((fn) => fn(...args));
    return snapshot.length;
  }
  return { on, once, off, emit };
}
`,
  tests: `
it('on подписывает, emit передаёт аргументы и возвращает число подписчиков', () => {
  const e = createEmitter();
  const calls = [];
  e.on('x', (a, b) => calls.push([a, b]));
  e.on('x', (a) => calls.push(['второй', a]));
  expect(e.emit('x', 1, 2)).toBe(2);
  expect(calls).toEqual([[1, 2], ['второй', 1]]);
});

it('emit без подписчиков возвращает 0', () => {
  expect(createEmitter().emit('нет')).toBe(0);
});

it('on возвращает отписку', () => {
  const e = createEmitter();
  let n = 0;
  const off = e.on('x', () => n++);
  e.emit('x');
  off();
  e.emit('x');
  expect(n).toBe(1);
});

it('off отписывает конкретную функцию и безопасен для неизвестной', () => {
  const e = createEmitter();
  const a = () => {};
  expect(() => e.off('x', a)).not.toThrow();
  let n = 0;
  const f = () => n++;
  e.on('x', f);
  e.on('x', a);
  e.off('x', f);
  e.emit('x');
  expect(n).toBe(0);
});

it('once срабатывает один раз', () => {
  const e = createEmitter();
  let n = 0;
  e.once('x', () => n++);
  e.emit('x');
  e.emit('x');
  expect(n).toBe(1);
});

it('события разных имён независимы', () => {
  const e = createEmitter();
  let n = 0;
  e.on('a', () => n++);
  e.emit('b');
  expect(n).toBe(0);
});

it('отписка во время emit не ломает текущую рассылку', () => {
  const e = createEmitter();
  const calls = [];
  const offFirst = e.on('x', () => { calls.push(1); offFirst(); });
  e.on('x', () => calls.push(2));
  e.emit('x');
  e.emit('x');
  expect(calls).toEqual([1, 2, 2]);
});

it('подписка во время emit попадает только в следующую рассылку', () => {
  const e = createEmitter();
  const calls = [];
  e.once('x', () => e.on('x', () => calls.push('новый')));
  e.emit('x');
  expect(calls).toEqual([]);
  e.emit('x');
  expect(calls).toEqual(['новый']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем Observer', text: 'Источник события не должен знать, кто на него реагирует. Он хранит список подписчиков и вызывает их. Так устроены DOM-события, Redux, `useSyncExternalStore` — везде, где «что-то изменилось, пусть узнают заинтересованные».' },
      { title: 'Структура данных', text: '`Map` «событие → `Set` функций»: `Set` не даёт подписать одну функцию дважды, порядок вставки сохраняется.', code: `const handlers = new Map();` },
      { title: 'Отписка — возвращаемая функция', text: '`on` возвращает замыкание, которое вызывает `off`. Это удобно в `useEffect`: `return emitter.on(...)` сразу отдаёт cleanup.', code: `return () => off(event, fn);` },
      { title: 'Копия при рассылке', text: 'Если подписчик отпишется (или подпишет другого) во время `emit`, итерация по живому `Set` даст неожиданный результат: пропущенные или лишние вызовы. Поэтому рассылаем по снимку `[...set]`.', code: `const snapshot = [...set];` },
      { title: 'once', text: 'Обёртка сначала отписывает себя, потом вызывает исходную функцию — так даже повторный `emit` внутри обработчика её не вызовет.' },
    ],
    mistakes: [
      'Итерировать по живому `Set` во время `emit`: отписка в обработчике «съедает» соседей.',
      'Не возвращать функцию отписки: подписки копятся, это классическая утечка памяти.',
      'Вызывать обработчик в `once` до отписки: рекурсивный `emit` вызовет его повторно.',
    ],
  },
  hints: [
    'Нужна структура `событие → набор функций`: `Map` с `Set` внутри.',
    'Для `emit` скопируй набор в массив перед циклом.',
    '`once`: подпишись обёрткой, которая сначала вызывает полученную отписку, потом `fn`.',
  ],
});

export const adapterWeather = exercise({
  id: 'design-adapter-weather',
  title: 'Adapter: два поставщика погоды — один интерфейс',
  level: 'M',
  starter: `
// Два чужих клиента с разными формами ответа (менять их нельзя):
//   providerA.fetch(city) -> Promise<{ temp_f: number, desc: string }>   // градусы Фаренгейта
//   providerB.load(query) -> Promise<{ main: { kelvin: number }, text: string }>  // Кельвины
// query для B — объект { q: city }.
//
// Наш интерфейс: { getWeather(city) -> Promise<{ celsius: number, text: string }> }
// celsius округлить до целого. F -> C: (f - 32) * 5 / 9; K -> C: k - 273.15
//
// adaptA(providerA), adaptB(providerB) возвращают объекты с getWeather.
// withFallback(primary, secondary) — getWeather пробует primary, при ошибке идёт во вторичный.
function adaptA(providerA) {
  return null;
}

function adaptB(providerB) {
  return null;
}

function withFallback(primary, secondary) {
  return null;
}
`,
  solution: `
function adaptA(providerA) {
  return {
    async getWeather(city) {
      const r = await providerA.fetch(city);
      return { celsius: Math.round(((r.temp_f - 32) * 5) / 9), text: r.desc };
    },
  };
}

function adaptB(providerB) {
  return {
    async getWeather(city) {
      const r = await providerB.load({ q: city });
      return { celsius: Math.round(r.main.kelvin - 273.15), text: r.text };
    },
  };
}

function withFallback(primary, secondary) {
  return {
    async getWeather(city) {
      try {
        return await primary.getWeather(city);
      } catch {
        return secondary.getWeather(city);
      }
    },
  };
}
`,
  tests: `
const providerA = { fetch: async (city) => ({ temp_f: 212, desc: 'жара в ' + city }) };
const providerB = { load: async (query) => ({ main: { kelvin: 273.15 }, text: 'лёд в ' + query.q }) };
const broken = { fetch: async () => { throw new Error('A упал'); } };

it('adaptA переводит Фаренгейты в Цельсии', async () => {
  expect(await adaptA(providerA).getWeather('Омск')).toEqual({ celsius: 100, text: 'жара в Омск' });
});

it('adaptA округляет', async () => {
  const p = { fetch: async () => ({ temp_f: 50.5, desc: '' }) };
  expect((await adaptA(p).getWeather('x')).celsius).toBe(10);
});

it('adaptB переводит Кельвины и передаёт город в query.q', async () => {
  expect(await adaptB(providerB).getWeather('Тула')).toEqual({ celsius: 0, text: 'лёд в Тула' });
});

it('у обоих адаптеров одинаковая форма результата', async () => {
  const a = await adaptA(providerA).getWeather('x');
  const b = await adaptB(providerB).getWeather('x');
  expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
});

it('withFallback берёт основной, если он работает', async () => {
  const w = withFallback(adaptA(providerA), adaptB(providerB));
  expect((await w.getWeather('x')).celsius).toBe(100);
});

it('withFallback переключается на запасной при ошибке', async () => {
  const w = withFallback(adaptA(broken), adaptB(providerB));
  expect(await w.getWeather('x')).toEqual({ celsius: 0, text: 'лёд в x' });
});

it('если упали оба, ошибка запасного пробрасывается', async () => {
  const brokenB = { load: async () => { throw new Error('B упал'); } };
  const w = withFallback(adaptA(broken), adaptB(brokenB));
  await expect(w.getWeather('x')).rejects.toThrow('B упал');
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема', text: 'У каждого поставщика свои имена полей и единицы измерения. Если код приложения знает про `temp_f` и `main.kelvin`, то смена поставщика — правка везде.' },
      { title: 'Adapter', text: 'Пишем тонкую обёртку, которая приводит чужой интерфейс к своему. Знание о формате живёт только в ней; остальной код видит `{ celsius, text }`.', code: `return { celsius: Math.round(...), text: r.desc };` },
      { title: 'Единицы и округление', text: 'Формулу применяем до округления: сначала `(f - 32) * 5 / 9`, потом `Math.round`. Для Кельвинов — `k - 273.15`.' },
      { title: 'Fallback как декоратор над адаптерами', text: 'Так как оба адаптера имеют один контракт, их можно комбинировать, не зная деталей. `await` внутри `try` важен: без него отклонённый промис не будет перехвачен.', code: `try { return await primary.getWeather(city); } catch { return secondary.getWeather(city); }` },
    ],
    mistakes: [
      'Округлять до пересчёта: накапливается ошибка.',
      'Писать `return primary.getWeather(city)` без `await` внутри `try`: `catch` не сработает на асинхронную ошибку.',
      'Протащить поле поставщика в результат («заодно пригодится»): адаптер перестаёт изолировать.',
    ],
  },
  hints: [
    'Каждая функция возвращает объект с `async getWeather(city)`.',
    'Для B вызывай `providerB.load({ q: city })`.',
    'В `withFallback` используй `try { return await ... } catch { ... }`.',
  ],
});

export const commandHistory = exercise({
  id: 'design-command-history',
  title: '🔧 Command: история с undo и redo',
  level: 'S',
  starter: `
// createHistory() -> { execute, undo, redo, canUndo, canRedo }
// Команда — объект { do(), undo() }.
//   execute(cmd)  вызывает cmd.do(), кладёт команду в стек отмены, очищает стек повтора
//   undo()        вызывает undo() последней команды и переносит её в стек повтора; возвращает true/false (было ли что отменять)
//   redo()        повторно вызывает do() последней отменённой команды; возвращает true/false
//   canUndo(), canRedo() — булевы
// Если cmd.do() бросает ошибку, команда в историю не попадает и ошибка пробрасывается.
function createHistory() {
  return null;
}
`,
  solution: `
function createHistory() {
  const undoStack = [];
  let redoStack = [];
  return {
    execute(cmd) {
      cmd.do();
      undoStack.push(cmd);
      redoStack = [];
    },
    undo() {
      const cmd = undoStack.pop();
      if (!cmd) return false;
      cmd.undo();
      redoStack.push(cmd);
      return true;
    },
    redo() {
      const cmd = redoStack.pop();
      if (!cmd) return false;
      cmd.do();
      undoStack.push(cmd);
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
  };
}
`,
  tests: `
function counter() {
  const state = { value: 0 };
  const add = (n) => ({ do: () => { state.value += n; }, undo: () => { state.value -= n; } });
  return { state, add };
}

it('execute выполняет команду', () => {
  const h = createHistory();
  const { state, add } = counter();
  h.execute(add(5));
  expect(state.value).toBe(5);
  expect(h.canUndo()).toBe(true);
  expect(h.canRedo()).toBe(false);
});

it('undo откатывает в обратном порядке', () => {
  const h = createHistory();
  const { state, add } = counter();
  h.execute(add(1));
  h.execute(add(10));
  expect(h.undo()).toBe(true);
  expect(state.value).toBe(1);
  expect(h.undo()).toBe(true);
  expect(state.value).toBe(0);
  expect(h.undo()).toBe(false);
  expect(h.canUndo()).toBe(false);
});

it('redo повторяет отменённое', () => {
  const h = createHistory();
  const { state, add } = counter();
  h.execute(add(3));
  h.undo();
  expect(h.canRedo()).toBe(true);
  expect(h.redo()).toBe(true);
  expect(state.value).toBe(3);
  expect(h.redo()).toBe(false);
});

it('новая команда после undo очищает redo', () => {
  const h = createHistory();
  const { state, add } = counter();
  h.execute(add(1));
  h.execute(add(2));
  h.undo();
  h.execute(add(100));
  expect(h.canRedo()).toBe(false);
  expect(h.redo()).toBe(false);
  expect(state.value).toBe(101);
});

it('undo и redo вызывают именно undo() и do() команды столько раз, сколько нужно', () => {
  const log = [];
  const cmd = { do: () => log.push('do'), undo: () => log.push('undo') };
  const h = createHistory();
  h.execute(cmd);
  h.undo();
  h.redo();
  h.undo();
  expect(log).toEqual(['do', 'undo', 'do', 'undo']);
});

it('если do() бросает, команда не попадает в историю и redo не стирается', () => {
  const h = createHistory();
  const { add } = counter();
  h.execute(add(1));
  h.undo();
  expect(() => h.execute({ do: () => { throw new Error('нельзя'); }, undo: () => {} })).toThrow('нельзя');
  expect(h.canUndo()).toBe(false);
  expect(h.canRedo()).toBe(true);
});

it('история независима у разных экземпляров', () => {
  const a = createHistory();
  const b = createHistory();
  a.execute({ do() {}, undo() {} });
  expect(b.canUndo()).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Действие как объект', text: 'Command превращает «сделай это» в значение: его можно сохранить, отложить, отправить, **отменить**. Для отмены команда должна знать и как выполнить, и как откатить себя.', code: `{ do() { ... }, undo() { ... } }` },
      { title: 'Два стека', text: 'Выполненные команды лежат в стеке отмены, отменённые — в стеке повтора. `undo` переносит верхнюю из первого во второй, `redo` — обратно.' },
      { title: 'Новое действие обрывает «будущее»', text: 'После `undo` и нового `execute` старая ветка повтора теряет смысл: состояние уже другое. Поэтому `redoStack = []`. Так работают редакторы текста и графики.' },
      { title: 'Порядок: сначала do, потом запись', text: 'Если `do()` бросит ошибку, до `push` дело не дойдёт: в историю попадают только выполненные команды. Вызов `redoStack = []` стоит после `do()`, значит неудачная команда не стирает повтор.', code: `cmd.do();\nundoStack.push(cmd);\nredoStack = [];` },
    ],
    mistakes: [
      'Очищать `redoStack` до выполнения `do()`: ошибка в команде уничтожит возможность повтора.',
      'Хранить в команде новое состояние, а не способ вернуть старое: `undo` невозможно, если другое действие успело его изменить.',
      'Делить один стек на «всё» с индексом без усечения хвоста: после `undo` + `execute` появляется «призрачное» будущее.',
    ],
  },
  hints: [
    'Два массива: `undoStack` и `redoStack`.',
    '`execute`: `cmd.do()`, затем `push` и очистка повтора.',
    '`undo`/`redo`: `pop` из одного, действие, `push` в другой; если пусто — `false`.',
  ],
});

export const decorators = exercise({
  id: 'design-decorators',
  title: '🔧 Decorator: withRetry и withMemo',
  level: 'S',
  starter: `
// Декоратор принимает функцию и возвращает функцию с тем же контрактом.
//
// withRetry(fn, { times, shouldRetry }) — fn асинхронная. Всего попыток до times (по умолчанию 3).
//   Ошибка → повтор, если shouldRetry(error) !== false (по умолчанию повторяем всегда).
//   После последней попытки (или если shouldRetry вернул false) пробросить последнюю ошибку.
//
// withMemo(fn, keyFn) — кэш по ключу keyFn(...args) (по умолчанию — первый аргумент).
//   Для асинхронных функций кэшируется промис, но при отклонении запись удаляется,
//   чтобы следующий вызов попробовал снова.
//   У результата есть метод clear().
function withRetry(fn, options) {
  return null;
}

function withMemo(fn, keyFn) {
  return null;
}
`,
  solution: `
function withRetry(fn, { times = 3, shouldRetry = () => true } = {}) {
  return async (...args) => {
    let lastError;
    for (let attempt = 1; attempt <= times; attempt++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
        if (shouldRetry(error) === false) break;
      }
    }
    throw lastError;
  };
}

function withMemo(fn, keyFn = (first) => first) {
  const cache = new Map();
  const memoized = (...args) => {
    const key = keyFn(...args);
    if (cache.has(key)) return cache.get(key);
    const result = fn(...args);
    cache.set(key, result);
    if (result && typeof result.then === 'function') {
      result.catch(() => {
        if (cache.get(key) === result) cache.delete(key);
      });
    }
    return result;
  };
  memoized.clear = () => cache.clear();
  return memoized;
}
`,
  tests: `
function flaky(failures, value = 'ok') {
  let calls = 0;
  const fn = async (...args) => {
    calls++;
    if (calls <= failures) throw new Error('сбой ' + calls);
    return value + ':' + args.join(',');
  };
  fn.calls = () => calls;
  return fn;
}

it('withRetry возвращает результат с первой попытки', async () => {
  const fn = flaky(0);
  expect(await withRetry(fn)('a')).toBe('ok:a');
  expect(fn.calls()).toBe(1);
});

it('withRetry повторяет и передаёт аргументы', async () => {
  const fn = flaky(2);
  expect(await withRetry(fn)('x', 'y')).toBe('ok:x,y');
  expect(fn.calls()).toBe(3);
});

it('withRetry по умолчанию делает 3 попытки и бросает последнюю ошибку', async () => {
  const fn = flaky(10);
  await expect(withRetry(fn)()).rejects.toThrow('сбой 3');
  expect(fn.calls()).toBe(3);
});

it('withRetry учитывает times', async () => {
  const fn = flaky(10);
  await expect(withRetry(fn, { times: 5 })()).rejects.toThrow('сбой 5');
  expect(fn.calls()).toBe(5);
});

it('withRetry не повторяет, если shouldRetry вернул false', async () => {
  const fn = flaky(10);
  await expect(withRetry(fn, { shouldRetry: () => false })()).rejects.toThrow('сбой 1');
  expect(fn.calls()).toBe(1);
});

it('shouldRetry получает ошибку', async () => {
  let n = 0;
  const fn = async () => { n++; throw n === 1 ? new Error('временная') : new Error('фатальная'); };
  await expect(withRetry(fn, { shouldRetry: (e) => e.message === 'временная' })()).rejects.toThrow('фатальная');
  expect(n).toBe(2);
});

it('withMemo вызывает функцию один раз на ключ', () => {
  let calls = 0;
  const f = withMemo((x) => { calls++; return x * 2; });
  expect(f(2)).toBe(4);
  expect(f(2)).toBe(4);
  expect(f(3)).toBe(6);
  expect(calls).toBe(2);
});

it('withMemo использует keyFn', () => {
  let calls = 0;
  const f = withMemo((a, b) => { calls++; return a + b; }, (a, b) => a + ':' + b);
  expect(f(1, 2)).toBe(3);
  expect(f(1, 3)).toBe(4);
  expect(f(1, 2)).toBe(3);
  expect(calls).toBe(2);
});

it('withMemo кэширует и undefined', () => {
  let calls = 0;
  const f = withMemo(() => { calls++; });
  f('k');
  f('k');
  expect(calls).toBe(1);
});

it('withMemo: параллельные вызовы делят один промис', async () => {
  const fn = flaky(0);
  const f = withMemo(fn);
  const [a, b] = await Promise.all([f('q'), f('q')]);
  expect(a).toBe(b);
  expect(fn.calls()).toBe(1);
});

it('withMemo не хранит отклонённый промис', async () => {
  const fn = flaky(1);
  const f = withMemo(fn);
  await expect(f('k')).rejects.toThrow('сбой 1');
  expect(await f('k')).toBe('ok:k');
  expect(fn.calls()).toBe(2);
});

it('clear сбрасывает кэш', () => {
  let calls = 0;
  const f = withMemo((x) => { calls++; return x; });
  f(1);
  f.clear();
  f(1);
  expect(calls).toBe(2);
});

it('декораторы композируются: retry внутри memo', async () => {
  const fn = flaky(2);
  const f = withMemo(withRetry(fn));
  expect(await f('z')).toBe('ok:z');
  expect(await f('z')).toBe('ok:z');
  expect(fn.calls()).toBe(3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое декоратор функции', text: 'Функция, которая принимает функцию и возвращает новую **с тем же контрактом**, добавляя поведение вокруг вызова. Благодаря одному контракту декораторы можно складывать в любом порядке: `withMemo(withRetry(fn))`.' },
      { title: 'withRetry: цикл попыток', text: 'Запоминаем последнюю ошибку и повторяем в цикле. `await` внутри `try` обязателен, иначе `catch` не поймает отклонение. Если `shouldRetry` вернул `false`, выходим из цикла сразу.', code: `for (let attempt = 1; attempt <= times; attempt++) { try { return await fn(...args); } catch (e) { ... } }` },
      { title: 'withMemo: кэш в замыкании', text: 'Проверяем `cache.has(key)`, а не значение: так кэшируется и `undefined`. Для асинхронной функции кладём в кэш сам промис, и параллельные вызовы делят один запрос.', code: `if (cache.has(key)) return cache.get(key);` },
      { title: 'Не кэшировать неудачу', text: 'Если промис отклонён, удаляем запись. Проверка `cache.get(key) === result` защищает от удаления более новой записи, добавленной после `clear()`.' },
    ],
    mistakes: [
      'Проверять `if (cache[key])` вместо `has`: `0`, `\'\'`, `undefined` не кэшируются.',
      'Кэшировать отклонённый промис навсегда: один сбой сети «залипает» до перезагрузки страницы.',
      '`return fn(...)` без `await` в `try` внутри retry: повтора не будет.',
      'Менять контракт декорируемой функции (возвращать другой тип): декораторы перестают комбинироваться.',
    ],
  },
  hints: [
    'В `withRetry` цикл `for` от 1 до `times`, внутри `try { return await fn(...args) } catch`.',
    '`withMemo` держит `Map`; проверяй `cache.has(key)`.',
    'Для промиса навесь `.catch` на результат: при ошибке удали ключ из `Map`.',
  ],
});
