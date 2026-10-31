import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const fakeClock = exercise({
  id: 'own-fake-clock',
  title: '🔧 Фейковые таймеры с нуля',
  level: 'S+',
  starter: `
// createClock(start = 0) → {
//   now()                         — виртуальное время
//   setTimeout(fn, ms, ...args) → id;  setInterval(fn, ms, ...args) → id;  clearTimeout(id) / clearInterval(id)
//   advance(ms)  — выполнить всё, что наступает до now + ms, по порядку времени (при равенстве — по порядку создания);
//                  в момент выполнения now() = время таймера; таймеры, созданные по ходу и попадающие в окно, тоже выполняются;
//                  в конце now = now + ms
//   runAll()     — выполнять, пока очередь не пуста; больше 1000 таймеров → Error('Infinite timers')
//   pending()    — сколько таймеров в очереди
// }
// Интервал после срабатывания встаёт в очередь снова через ms.
function createClock(start = 0) {
  let now = start;
  const timers = [];
  return {
    now: () => now,
    setTimeout(fn, ms) {
      timers.push({ fn, at: now + ms });
      return timers.length;
    },
    advance(ms) {
      now += ms;
      timers.forEach((t) => t.fn());
    },
  };
}
`,
  solution: `
function createClock(start = 0) {
  let now = start;
  let nextId = 1;
  const timers = new Map();

  const schedule = (fn, ms, args, repeat) => {
    const id = nextId++;
    const delay = Math.max(0, ms || 0);
    timers.set(id, { id, fn, args, at: now + delay, interval: repeat ? Math.max(1, delay) : null });
    return id;
  };
  const next = (limit) => {
    let best = null;
    for (const t of timers.values()) {
      if (t.at > limit) continue;
      if (!best || t.at < best.at || (t.at === best.at && t.id < best.id)) best = t;
    }
    return best;
  };
  const fire = (t) => {
    now = t.at;
    if (t.interval === null) timers.delete(t.id);
    else t.at += t.interval;
    t.fn(...t.args);
  };

  return {
    now: () => now,
    setTimeout: (fn, ms, ...args) => schedule(fn, ms, args, false),
    setInterval: (fn, ms, ...args) => schedule(fn, ms, args, true),
    clearTimeout: (id) => void timers.delete(id),
    clearInterval: (id) => void timers.delete(id),
    advance(ms) {
      const target = now + ms;
      for (let t = next(target); t; t = next(target)) fire(t);
      now = target;
    },
    runAll() {
      for (let i = 0; i < 1000; i++) {
        const t = next(Infinity);
        if (!t) return;
        fire(t);
      }
      throw new Error('Infinite timers');
    },
    pending: () => timers.size,
  };
}
`,
  tests: `
it('таймеры по времени, равные — по порядку создания', () => {
  const c = createClock();
  const log = [];
  c.setTimeout(() => log.push('b'), 200);
  c.setTimeout(() => log.push('a'), 100);
  c.setTimeout(() => log.push('a2'), 100);
  c.advance(150);
  expect(log).toEqual(['a', 'a2']);
  expect(c.now()).toBe(150);
  c.advance(50);
  expect(log).toEqual(['a', 'a2', 'b']);
});
it('во время колбэка now() — время таймера; аргументы передаются', () => {
  const c = createClock(1000);
  const seen = [];
  c.setTimeout((x) => seen.push([x, c.now()]), 30, 'hi');
  c.advance(100);
  expect(seen).toEqual([['hi', 1030]]);
  expect(c.now()).toBe(1100);
});
it('таймер, созданный внутри окна, выполняется в том же advance', () => {
  const c = createClock();
  const log = [];
  c.setTimeout(() => {
    log.push('outer');
    c.setTimeout(() => log.push('inner'), 10);
  }, 10);
  c.advance(25);
  expect(log).toEqual(['outer', 'inner']);
});
it('интервал и clearInterval', () => {
  const c = createClock();
  let ticks = 0;
  const id = c.setInterval(() => ticks++, 100);
  c.advance(350);
  expect(ticks).toBe(3);
  c.clearInterval(id);
  c.advance(1000);
  expect(ticks).toBe(3);
  expect(c.pending()).toBe(0);
});
it('clearTimeout и pending', () => {
  const c = createClock();
  const f = vi.fn();
  const id = c.setTimeout(f, 10);
  c.setTimeout(() => {}, 20);
  expect(c.pending()).toBe(2);
  c.clearTimeout(id);
  c.advance(100);
  expect(f).not.toHaveBeenCalled();
});
it('runAll: цепочка таймеров и защита от бесконечности', () => {
  const c = createClock();
  const log = [];
  c.setTimeout(() => c.setTimeout(() => log.push('deep'), 5000), 5000);
  c.runAll();
  expect(log).toEqual(['deep']);
  expect(c.now()).toBe(10000);
  c.setInterval(() => {}, 1);
  expect(() => c.runAll()).toThrow('Infinite timers');
});
`,
  hints: [
    'Храни таймеры в Map по id: `{ id, fn, args, at, interval }`. Поиск следующего — минимальный at, при равенстве — меньший id.',
    'advance: `target = now + ms`; пока есть таймер с at <= target — выполнить его (now = at); в конце now = target.',
    'Интервал не удаляется, а сдвигается: `t.at += t.interval`.',
  ],
});

export const debounceTests = exercise({
  id: 'debounce-fake-timers',
  title: 'Тест debounce на фейковых таймерах',
  level: 'M',
  starter: `
// debounce(fn, ms) — вызывает fn через ms после ПОСЛЕДНЕГО вызова, с аргументами последнего вызова.
// Каждый новый вызов перезапускает отсчёт.
// Напиши тест на фейковых таймерах: vi.useFakeTimers(), vi.advanceTimersByTime(ms).
function testDebounce(debounce) {
  const fn = vi.fn();
  const d = debounce(fn, 300);
  d('a');
}
`,
  solution: `
function testDebounce(debounce) {
  vi.useFakeTimers();
  const fn = vi.fn();
  const d = debounce(fn, 300);

  d('a');
  expect(fn).not.toHaveBeenCalled();     // не сразу
  vi.advanceTimersByTime(299);
  expect(fn).not.toHaveBeenCalled();     // и не раньше срока
  vi.advanceTimersByTime(1);
  expect(fn).toHaveBeenCalledTimes(1);
  expect(fn).toHaveBeenLastCalledWith('a');

  // серия: каждый вызов перезапускает отсчёт
  d('b');
  vi.advanceTimersByTime(200);
  d('c');
  vi.advanceTimersByTime(200);
  expect(fn).toHaveBeenCalledTimes(1);   // от 'c' прошло только 200
  vi.advanceTimersByTime(100);
  expect(fn).toHaveBeenCalledTimes(2);
  expect(fn).toHaveBeenLastCalledWith('c');
}
`,
  tests: mutationTests({
    fn: 'testDebounce',
    setup: `
const makeDebounce = (bug = '') => (fn, ms) => {
  let timer = null;
  let firstArgs = null;
  return (...args) => {
    if (bug === 'leading' && timer === null) fn(...args);
    if (bug === 'no-reset' && timer !== null) return;
    if (!firstArgs) firstArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const callArgs = bug === 'first-args' ? firstArgs : args;
      firstArgs = null;
      if (bug !== 'leading') fn(...callArgs);
    }, bug === 'short' ? ms - 50 : ms);
  };
};
const viaDeadline = (fn, ms) => {
  let lastArgs;
  let deadline = 0;
  let scheduled = false;
  const tick = () => {
    const left = deadline - Date.now();
    if (left > 0) return void setTimeout(tick, left);
    scheduled = false;
    fn(...lastArgs);
  };
  return (...args) => {
    lastArgs = args;
    deadline = Date.now() + ms;
    if (!scheduled) {
      scheduled = true;
      setTimeout(tick, ms);
    }
  };
};
`,
    correct: [
      { name: 'clearTimeout', impl: 'makeDebounce()' },
      { name: 'дедлайн без clearTimeout', impl: 'viaDeadline' },
    ],
    mutants: [
      { name: 'вызывает сразу (leading)', impl: "makeDebounce('leading')" },
      { name: 'не перезапускает отсчёт', impl: "makeDebounce('no-reset')" },
      { name: 'аргументы первого вызова', impl: "makeDebounce('first-args')" },
      { name: 'срабатывает раньше срока', impl: "makeDebounce('short')" },
    ],
  }),
  hints: [
    'Начни с `vi.useFakeTimers()` — дальше время идёт только по `vi.advanceTimersByTime`.',
    'Проверь границу: через 299 мс ещё не вызвано, через 300 — вызвано.',
    'Серия вызовов с паузами меньше 300 мс: fn должен сработать один раз, с последними аргументами.',
  ],
});

export const relativeTimeTests = exercise({
  id: 'relative-time-system-time',
  title: 'Тест времени: vi.setSystemTime',
  level: 'M',
  starter: `
// relativeTime(timestamp) — подпись к сообщению относительно ТЕКУЩЕГО момента:
//   меньше 60 секунд назад → 'только что'
//   меньше 60 минут        → 'N мин назад'  (N — целые минуты, округление вниз)
//   меньше 24 часов        → 'N ч назад'    (целые часы, вниз)
//   иначе                  → 'давно'
// Напиши тест. Реальное время использовать нельзя — тест должен быть детерминированным:
// vi.useFakeTimers() и vi.setSystemTime(...).
function testRelativeTime(relativeTime) {
  expect(relativeTime(Date.now())).toBe('только что');
}
`,
  solution: `
function testRelativeTime(relativeTime) {
  vi.useFakeTimers();
  const base = new Date('2026-05-01T12:00:00Z').getTime();
  vi.setSystemTime(base);
  const ago = (ms) => relativeTime(base - ms);
  const SEC = 1000;
  const MIN = 60 * SEC;
  const HOUR = 60 * MIN;

  expect(ago(59 * SEC)).toBe('только что');
  expect(ago(60 * SEC)).toBe('1 мин назад');
  expect(ago(90 * SEC)).toBe('1 мин назад');      // вниз, не 2
  expect(ago(59 * MIN)).toBe('59 мин назад');
  expect(ago(2 * HOUR + 59 * MIN)).toBe('2 ч назад');
  expect(ago(24 * HOUR)).toBe('давно');

  // время пошло дальше — та же метка «стареет»
  const posted = base - 30 * SEC;
  expect(relativeTime(posted)).toBe('только что');
  vi.setSystemTime(base + 10 * MIN);
  expect(relativeTime(posted)).toBe('10 мин назад');
}
`,
  tests: mutationTests({
    fn: 'testRelativeTime',
    setup: `
const makeRelative = (bug = '') => {
  const createdAt = Date.now();
  return (ts) => {
    const now = bug === 'frozen' ? createdAt : Date.now();
    const sec = (now - ts) / 1000;
    const round = bug === 'round' ? Math.round : Math.floor;
    if (bug === 'boundary' ? sec <= 60 : sec < 60) return 'только что';
    if (sec < 3600) return round(sec / 60) + ' мин назад';
    if (sec < 86400) return round(sec / (bug === 'hours' ? 60 : 3600)) + ' ч назад';
    return 'давно';
  };
};
const viaTable = () => (ts) => {
  const diff = Date.now() - ts;
  const steps = [[60e3, () => 'только что'], [36e5, (d) => Math.floor(d / 6e4) + ' мин назад'], [864e5, (d) => Math.floor(d / 36e5) + ' ч назад']];
  for (const [limit, text] of steps) if (diff < limit) return text(diff);
  return 'давно';
};
`,
    correct: [
      { name: 'условия', impl: 'makeRelative()' },
      { name: 'таблица порогов', impl: 'viaTable()' },
    ],
    mutants: [
      { name: 'текущее время запомнено при создании', impl: "makeRelative('frozen')" },
      { name: 'округление вместо отбрасывания', impl: "makeRelative('round')" },
      { name: 'граница 60 секунд включительно', impl: "makeRelative('boundary')" },
      { name: 'часы считаются как минуты', impl: "makeRelative('hours')" },
    ],
  }),
  hints: [
    '`vi.useFakeTimers(); vi.setSystemTime(base)` — теперь Date.now() возвращает base, пока ты не сдвинешь время.',
    'Проверь границы: 59 и 60 секунд, 90 секунд (округление), часы.',
    'Мутант «время запомнено при создании» ловится, только если сдвинуть системное время и спросить ту же метку ещё раз.',
  ],
});

export const asyncTimersQuiz = quiz({
  id: 'timers-and-promises',
  question: 'Код: `await sleep(1000); setDone(true)`, где sleep — промис на setTimeout. В тесте `vi.advanceTimersByTime(1000)`, а done всё ещё false. Почему?',
  options: [
    { text: 'Колбэк таймера разрешил промис, но продолжение после await — микрозадача, и она ещё не выполнилась. Нужно `await vi.advanceTimersByTimeAsync(1000)`', correct: true, explain: 'Async-версия между таймерами даёт отработать микрозадачам — then-цепочки и код после await успевают выполниться.' },
    { text: 'Фейковые таймеры не работают с промисами вообще', explain: 'Работают, если дать очереди микрозадач выполниться.' },
    { text: 'Нужно было runAllTimers вместо advanceTimersByTime', explain: 'Синхронная версия runAllTimers имеет ту же проблему.' },
  ],
});
