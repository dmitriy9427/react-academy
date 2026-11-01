import { exercise, quiz } from '../../src/data/types';

export const raceQuiz = quiz({
  id: 'sd-autocomplete-race-quiz',
  level: 'M',
  question: 'Пользователь набрал «re», затем «rea». Ответ на «rea» пришёл раньше, чем на «re». Что покажет наивная реализация и как это исправить?',
  options: [
    { text: 'Покажет подсказки для «re», хотя в поле «rea». Исправление: помнить номер последнего запроса и игнорировать ответы на более старые (или отменять их через AbortController)', correct: true, explain: 'Сеть не гарантирует порядок ответов. Принцип «побеждает последний запрос» (latest wins) делает порядок прихода неважным.' },
    { text: 'Покажет подсказки для «rea» — ответы всегда приходят в порядке отправки', explain: 'Нет: запросы идут параллельно, разные серверы, кэши и сетевые пути дают произвольный порядок.' },
    { text: 'Ничего не покажет: браузер сам отменит первый запрос', explain: 'Браузер не знает, что запрос устарел; отмена — ваша ответственность (`AbortController`).' },
    { text: 'Достаточно увеличить задержку debounce', explain: 'Задержка уменьшает число запросов, но не исключает гонку: медленный ответ на старый запрос всё равно может прийти последним.' },
  ],
});

export const throttleQuiz = quiz({
  id: 'sd-debounce-throttle-quiz',
  level: 'J',
  question: 'Что подходит для чего? (несколько ответов)',
  options: [
    { text: 'Debounce — подсказки при вводе: запрос только когда пользователь «замолчал»', correct: true, explain: 'Нужен только итоговый запрос, промежуточные бессмысленны.' },
    { text: 'Throttle — обработчик прокрутки или перетаскивания, которому нужно обновляться регулярно, но не чаще раза в N мс', correct: true, explain: 'Throttle гарантирует периодические вызовы во время непрерывного потока событий.' },
    { text: 'Debounce — «живая» позиция мыши при рисовании: пока рука двигается, линия не обновляется', explain: 'Рисование стало бы рывком после остановки. Тут нужен throttle (или requestAnimationFrame).' },
    { text: 'Throttle — автосохранение формы после остановки ввода', explain: 'Лучше debounce: сохраняем итог после паузы, а не каждые N мс во время набора.' },
  ],
});

export const debounceExercise = exercise({
  id: 'sd-debounce',
  title: 'debounce с внедряемыми таймерами',
  level: 'M',
  starter: `
// debounce(fn, ms, timers) -> функция-обёртка с методом cancel().
//   timers = { setTimeout, clearTimeout } — таймеры приходят снаружи (в тестах они «ненастоящие»).
// Поведение (trailing): каждый вызов обёртки откладывает запуск fn ещё на ms; fn вызывается ОДИН раз,
// когда после последнего вызова прошло ms мс, и получает аргументы ПОСЛЕДНЕГО вызова.
// cancel() отменяет ожидающий запуск (если он есть). Возвращаемое значение fn не нужно.
function debounce(fn, ms, timers) {
  const wrapped = (...args) => {};
  wrapped.cancel = () => {};
  return wrapped;
}
`,
  solution: `
function debounce(fn, ms, timers) {
  let id = null;
  const wrapped = (...args) => {
    if (id !== null) timers.clearTimeout(id);
    id = timers.setTimeout(() => {
      id = null;
      fn(...args);
    }, ms);
  };
  wrapped.cancel = () => {
    if (id !== null) timers.clearTimeout(id);
    id = null;
  };
  return wrapped;
}
`,
  tests: `
function fakeTimers() {
  let now = 0;
  let nextId = 0;
  const queue = new Map();
  return {
    setTimeout(fn, ms) { const id = ++nextId; queue.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { queue.delete(id); },
    advance(ms) {
      const target = now + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of queue) if (t.at <= target && (!next || t.at < next[1].at)) next = [id, t];
        if (!next) break;
        queue.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = target;
    },
  };
}

it('вызывает fn один раз после паузы с последними аргументами', () => {
  const timers = fakeTimers();
  const calls = [];
  const d = debounce((q) => calls.push(q), 300, timers);
  d('r');
  timers.advance(100);
  d('re');
  timers.advance(100);
  d('rea');
  timers.advance(299);
  expect(calls).toEqual([]);
  timers.advance(1);
  expect(calls).toEqual(['rea']);
});

it('каждый вызов сдвигает срок', () => {
  const timers = fakeTimers();
  const calls = [];
  const d = debounce(() => calls.push(1), 100, timers);
  d();
  timers.advance(90);
  d();
  timers.advance(90);
  expect(calls.length).toBe(0);
  timers.advance(10);
  expect(calls.length).toBe(1);
});

it('после срабатывания работает снова', () => {
  const timers = fakeTimers();
  const calls = [];
  const d = debounce((x) => calls.push(x), 50, timers);
  d('a');
  timers.advance(50);
  d('b');
  timers.advance(50);
  expect(calls).toEqual(['a', 'b']);
});

it('cancel отменяет ожидающий вызов и безопасен без него', () => {
  const timers = fakeTimers();
  const calls = [];
  const d = debounce(() => calls.push(1), 50, timers);
  d.cancel();
  d();
  d.cancel();
  timers.advance(200);
  expect(calls).toEqual([]);
  d();
  timers.advance(50);
  expect(calls.length).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Debounce («устранение дребезга») превращает серию быстрых вызовов в один — после паузы. Для этого достаточно хранить идентификатор таймера и при каждом вызове перезапускать его.' },
      { title: 'Перезапуск', text: 'Новый вызов сбрасывает прежний таймер и ставит новый с актуальными аргументами. Благодаря замыканию `args` в сработавшем таймере — всегда аргументы последнего вызова.', code: `if (id !== null) timers.clearTimeout(id);\nid = timers.setTimeout(() => { id = null; fn(...args); }, ms);` },
      { title: 'cancel и таймеры снаружи', text: '`cancel` нужен, чтобы при размонтировании компонента отложенный вызов не сработал на «мёртвом» состоянии. Таймеры передаём параметром — так код проверяется без реального ожидания.' },
    ],
    mistakes: [
      'Не обнулять `id` после срабатывания: следующий `cancel` вызовет `clearTimeout` по устаревшему значению.',
      'Запоминать аргументы первого вызова, а не последнего.',
      'Создавать debounce заново на каждый рендер React-компонента: у каждого рендера свой таймер, и «дребезг» не гасится.',
    ],
  },
  hints: [
    'Нужна одна переменная: идентификатор таймера.',
    'Перед установкой нового таймера сбросьте старый.',
    'Внутри колбэка таймера вызывайте `fn(...args)`, где `args` — аргументы текущего вызова обёртки.',
  ],
});

export const searchExercise = exercise({
  id: 'sd-create-search',
  title: '🔧 createSearch: автокомплит без гонок',
  level: 'S',
  starter: `
// Ядро автокомплита: debounce, кэш с вытеснением, «побеждает последний запрос», выбор стрелками.
// createSearch({ fetch, ms, timers, cacheSize }) -> { search(query), move(delta), select(), getState() }
//   fetch(key) -> Promise<string[]>; timers = { setTimeout, clearTimeout }; ms — задержка debounce;
//   cacheSize — сколько ответов хранить (вытесняется давно не использованный — LRU).
// Состояние: { query, status, results, error, active }
//   query — введённая строка как есть; status: 'idle' | 'loading' | 'ready' | 'error';
//   results — подсказки (пока идёт загрузка остаются прежние); error — message или null; active — индекс или -1.
// search(query):
//   • query запоминается сразу; ключ = query.trim().toLowerCase();
//   • любой ожидающий запуск отменяется, ответы на все ранее отправленные запросы теперь игнорируются;
//   • пустой ключ: status 'idle', results [], без запроса;
//   • ключ в кэше: status 'ready', results из кэша сразу (без задержки и fetch), ключ становится «свежим»;
//   • иначе status 'loading', через ms вызывается fetch(key);
//   • ответ (если не устарел): кладётся в кэш, status 'ready', results; ошибка (если не устарела):
//     status 'error', error = err.message; в обоих случаях active = -1.
//   При любом новом search active сбрасывается в -1.
// move(delta) — сдвиг active по кругу (-1 → при delta -1 переходит на последний; после последнего — на первый);
//   при пустых results ничего не делает. select() -> results[active] или null.
function createSearch({ fetch, ms, timers, cacheSize }) {
  return {
    search() {},
    move() {},
    select: () => null,
    getState: () => ({ query: '', status: 'idle', results: [], error: null, active: -1 }),
  };
}
`,
  solution: `
function createSearch({ fetch, ms, timers, cacheSize }) {
  let state = { query: '', status: 'idle', results: [], error: null, active: -1 };
  const cache = new Map();
  let timer = null;
  let token = 0;

  const set = (patch) => { state = { ...state, ...patch }; };

  function remember(key, results) {
    cache.delete(key);
    cache.set(key, results);
    while (cache.size > cacheSize) cache.delete(cache.keys().next().value);
  }

  function search(query) {
    const key = query.trim().toLowerCase();
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
    const my = ++token;
    set({ query, active: -1 });

    if (key === '') {
      set({ status: 'idle', results: [], error: null });
      return;
    }
    if (cache.has(key)) {
      const hit = cache.get(key);
      remember(key, hit);
      set({ status: 'ready', results: hit, error: null });
      return;
    }
    set({ status: 'loading', error: null });
    timer = timers.setTimeout(() => {
      timer = null;
      fetch(key).then(
        (res) => {
          if (my !== token) return;
          remember(key, res);
          set({ status: 'ready', results: res, error: null, active: -1 });
        },
        (err) => {
          if (my !== token) return;
          set({ status: 'error', error: err.message, active: -1 });
        },
      );
    }, ms);
  }

  function move(delta) {
    const n = state.results.length;
    if (n === 0) return;
    const from = state.active === -1 && delta < 0 ? 0 : state.active;
    set({ active: (((from + delta) % n) + n) % n });
  }

  return {
    search,
    move,
    select: () => (state.active === -1 ? null : state.results[state.active]),
    getState: () => state,
  };
}
`,
  tests: `
function fakeTimers() {
  let now = 0;
  let nextId = 0;
  const queue = new Map();
  return {
    setTimeout(fn, ms) { const id = ++nextId; queue.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { queue.delete(id); },
    advance(ms) {
      const target = now + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of queue) if (t.at <= target && (!next || t.at < next[1].at)) next = [id, t];
        if (!next) break;
        queue.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = target;
    },
  };
}
function setup(cacheSize = 5) {
  const timers = fakeTimers();
  const calls = [];
  const fetch = (key) => new Promise((resolve, reject) => calls.push({ key, resolve, reject }));
  const s = createSearch({ fetch, ms: 200, timers, cacheSize });
  return { s, timers, calls };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

it('debounce: серия нажатий — один запрос с последним ключом', () => {
  const { s, timers, calls } = setup();
  s.search('r');
  timers.advance(100);
  s.search('re');
  timers.advance(100);
  s.search(' Rea ');
  expect(s.getState()).toMatchObject({ query: ' Rea ', status: 'loading' });
  timers.advance(199);
  expect(calls.length).toBe(0);
  timers.advance(1);
  expect(calls.map((c) => c.key)).toEqual(['rea']);
});

it('ответ кладётся в состояние', async () => {
  const { s, timers, calls } = setup();
  s.search('rea');
  timers.advance(200);
  calls[0].resolve(['react', 'readme']);
  await flush();
  expect(s.getState()).toMatchObject({ status: 'ready', results: ['react', 'readme'], error: null, active: -1 });
});

it('пустой запрос: idle, результаты сброшены, ожидающий запуск отменён', () => {
  const { s, timers, calls } = setup();
  s.search('rea');
  s.search('   ');
  timers.advance(500);
  expect(calls.length).toBe(0);
  expect(s.getState()).toMatchObject({ status: 'idle', results: [] });
});

it('побеждает последний запрос: поздний ответ на старый игнорируется', async () => {
  const { s, timers, calls } = setup();
  s.search('re');
  timers.advance(200);
  s.search('rea');
  timers.advance(200);
  expect(calls.map((c) => c.key)).toEqual(['re', 'rea']);
  calls[1].resolve(['rea-1']);
  await flush();
  calls[0].resolve(['re-1']);
  await flush();
  expect(s.getState().results).toEqual(['rea-1']);
  expect(s.getState().status).toBe('ready');
});

it('ответ на запрос, устаревший ещё до отправки или до ответа, не показывается', async () => {
  const { s, timers, calls } = setup();
  s.search('re');
  timers.advance(200);
  s.search('');
  calls[0].resolve(['re-1']);
  await flush();
  expect(s.getState()).toMatchObject({ status: 'idle', results: [] });
});

it('кэш: повторный ключ — мгновенно, без fetch, регистр не важен', async () => {
  const { s, timers, calls } = setup();
  s.search('rea');
  timers.advance(200);
  calls[0].resolve(['react']);
  await flush();
  s.search('re');
  timers.advance(200);
  calls[1].resolve(['re-1']);
  await flush();
  s.search('REA');
  expect(s.getState()).toMatchObject({ status: 'ready', results: ['react'] });
  timers.advance(1000);
  expect(calls.length).toBe(2);
});

it('кэш вытесняет давно не использованное (LRU)', async () => {
  const { s, timers, calls } = setup(2);
  for (const q of ['a', 'b']) {
    s.search(q);
    timers.advance(200);
    calls[calls.length - 1].resolve([q + '1']);
    await flush();
  }
  s.search('a'); // «a» становится свежим, «b» — самым старым
  s.search('c');
  timers.advance(200);
  calls[calls.length - 1].resolve(['c1']);
  await flush();
  const before = calls.length;
  s.search('a');
  expect(s.getState().status).toBe('ready');
  expect(calls.length).toBe(before);
  s.search('b');
  expect(s.getState().status).toBe('loading');
  timers.advance(200);
  expect(calls.length).toBe(before + 1);
});

it('ошибка попадает в состояние, следующий поиск восстанавливает', async () => {
  const { s, timers, calls } = setup();
  s.search('x');
  timers.advance(200);
  calls[0].reject(new Error('500'));
  await flush();
  expect(s.getState()).toMatchObject({ status: 'error', error: '500' });
  s.search('xy');
  timers.advance(200);
  calls[1].resolve(['xyz']);
  await flush();
  expect(s.getState()).toMatchObject({ status: 'ready', error: null, results: ['xyz'] });
});

it('клавиатура: стрелки по кругу, select, сброс при новом поиске', async () => {
  const { s, timers, calls } = setup();
  s.search('a');
  timers.advance(200);
  calls[0].resolve(['x', 'y', 'z']);
  await flush();
  expect(s.select()).toBe(null);
  s.move(1);
  expect(s.getState().active).toBe(0);
  s.move(-1);
  expect(s.getState().active).toBe(2);
  s.move(1);
  expect(s.getState().active).toBe(0);
  s.move(1);
  expect(s.select()).toBe('y');
  s.search('ab');
  expect(s.getState().active).toBe(-1);
});

it('стрелка вверх без выбора идёт на последний; пустой список — ничего', async () => {
  const { s, timers, calls } = setup();
  s.move(1);
  expect(s.getState().active).toBe(-1);
  s.search('a');
  timers.advance(200);
  calls[0].resolve(['x', 'y', 'z']);
  await flush();
  s.move(-1);
  expect(s.getState().active).toBe(2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Токен вместо флага', text: 'Каждый вызов `search` увеличивает счётчик `token`, а ответ запоминает «свой» номер. Если к приходу ответа номер не совпал — пользователь уже ввёл что-то другое, и ответ выбрасывается. Так порядок прихода ответов перестаёт иметь значение. В настоящем коде к этому добавляют `AbortController`, чтобы ещё и не тратить трафик.', code: `const my = ++token;\n…\nif (my !== token) return;` },
      { title: 'Порядок проверок', text: 'Сначала пустой ключ (сброс), потом кэш (мгновенный ответ без задержки), и только затем таймер с запросом. Любая ветка уже сделала `++token` и отменила таймер, поэтому ни один старый запрос не «воскреснет».' },
      { title: 'LRU на Map', text: '`Map` помнит порядок вставки. При чтении удаляем ключ и вставляем заново — он становится «самым свежим»; при переполнении удаляем первый ключ — самый старый.', code: `cache.delete(key);\ncache.set(key, value);\nif (cache.size > cacheSize) cache.delete(cache.keys().next().value);` },
      { title: 'Стрелки', text: 'Индекс по кругу: `((i + d) % n + n) % n` — вторая прибавка `n` нужна, потому что `%` в JS возвращает отрицательный остаток. Из состояния «ничего не выбрано» стрелка вверх идёт на последний элемент.' },
    ],
    mistakes: [
      'Обновлять состояние в любом ответе без проверки токена: подсказки «мигают» и показывают результат устаревшего ввода.',
      'Не отменять таймер при пустом запросе или попадании в кэш: через `ms` улетит ненужный запрос и перезапишет результат.',
      'Ключ кэша без нормализации: «React» и «react » — разные записи, кэш почти не работает.',
      'Не сбрасывать `active` при новых результатах: Enter выберет элемент, которого пользователь не видит.',
    ],
  },
  hints: [
    'Заведите `token`, `timer` и `Map` для кэша; в начале `search` отмените таймер и увеличьте `token`.',
    'Ответ применяйте, только если `token` не изменился с момента отправки.',
    'Для LRU при чтении и записи делайте `delete` + `set`, при переполнении — удаляйте `cache.keys().next().value`.',
    'Индекс по кругу: `((from + delta) % n + n) % n`; из `-1` вниз начинается с 0, вверх — с последнего.',
  ],
});
