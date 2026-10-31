import { exercise, quiz } from '../../src/data/types';

export const leaks = quiz({
  id: 'leaks',
  question: 'Какие из этих ситуаций приводят к утечке памяти в SPA?',
  options: [
    { text: '`window.addEventListener("resize", handler)` в компоненте без удаления при размонтировании', correct: true, explain: 'window живёт всегда и держит handler, а handler через замыкание держит всё, что видел: props, state, DOM-узлы компонента.' },
    { text: '`setInterval` без `clearInterval`', correct: true, explain: 'Таймер держит колбэк, колбэк — своё замыкание. Плюс он продолжает работать вхолостую.' },
    { text: 'Кэш в модульной `Map`, куда только добавляют', correct: true, explain: 'Растёт бесконечно. Нужен лимит (LRU) или WeakMap, если ключи — объекты.' },
    { text: 'Локальная переменная с большим массивом внутри функции', explain: 'После выхода из функции (если её не захватило замыкание) массив станет недостижимым и будет собран GC.' },
  ],
});

export const weakQuiz = quiz({
  id: 'weak',
  question: 'Чем `WeakMap` отличается от `Map`?',
  options: [
    { text: 'Ключи — только объекты, и WeakMap не мешает сборщику мусора их удалить', correct: true, explain: 'Если на объект-ключ больше нет ссылок, запись исчезнет вместе с ним. Поэтому WeakMap нельзя перебрать и у неё нет `size`: содержимое может измениться в любой момент.' },
    { text: 'WeakMap быстрее', explain: 'Дело не в скорости, а в семантике ссылок.' },
    { text: 'WeakMap хранит значения в сжатом виде', explain: 'Нет, это про слабые ссылки на ключи.' },
  ],
});

export const weakMemo = exercise({
  id: 'weak-memo',
  title: 'Мемоизация без утечек',
  level: 'S',
  starter: `
// memoizeByObject(fn) кэширует результат fn(obj) для объектов-аргументов.
// Кэш не должен удерживать объекты в памяти после того, как они больше нигде не нужны.
function memoizeByObject(fn) {
  const cache = new Map();
  return (obj) => {
    if (!cache.has(obj)) cache.set(obj, fn(obj));
    return cache.get(obj);
  };
}
`,
  solution: `
function memoizeByObject(fn) {
  const cache = new WeakMap();
  return (obj) => {
    if (!cache.has(obj)) cache.set(obj, fn(obj));
    return cache.get(obj);
  };
}
`,
  tests: `
describe('memoizeByObject', () => {
  it('кэширует по ссылке', () => {
    const fn = vi.fn((o) => o.items.length);
    const m = memoizeByObject(fn);
    const a = { items: [1, 2] };
    expect(m(a)).toBe(2);
    expect(m(a)).toBe(2);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('разные объекты — разные записи', () => {
    const fn = vi.fn(() => 1);
    const m = memoizeByObject(fn);
    m({});
    m({});
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('кэш не держит объекты (WeakMap)', () => {
    const OriginalMap = Map;
    let usedStrongMap = false;
    // подменяем глобальный Map на время создания, чтобы узнать, что использует решение
    globalThis.Map = class extends OriginalMap {
      constructor(...args) {
        super(...args);
        usedStrongMap = true;
      }
    };
    try {
      memoizeByObject((x) => x);
    } finally {
      globalThis.Map = OriginalMap;
    }
    expect(usedStrongMap).toBe(false);
  });
});
`,
  hints: ['Одна замена: какая коллекция держит ключи «слабо»?'],
});

export const storeLeak = exercise({
  id: 'store-leak',
  title: 'Подписка, от которой нельзя отписаться',
  kind: 'bug',
  level: 'M',
  starter: `
// Мини-стор. Компоненты подписываются, но после размонтирования
// их слушатели остаются в store навсегда — утечка и лишние вызовы.
// Почини: subscribe должен возвращать функцию отписки.
function createStore(initial) {
  let state = initial;
  const listeners = [];
  return {
    getState: () => state,
    setState(next) {
      state = next;
      listeners.forEach((l) => l(state));
    },
    subscribe(listener) {
      listeners.push(listener);
    },
  };
}
`,
  solution: `
function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    getState: () => state,
    setState(next) {
      state = next;
      listeners.forEach((l) => l(state));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
`,
  tests: `
describe('createStore', () => {
  it('оповещает подписчиков', () => {
    const store = createStore(0);
    const l = vi.fn();
    store.subscribe(l);
    store.setState(1);
    expect(l).toHaveBeenCalledWith(1);
  });
  it('subscribe возвращает отписку', () => {
    const store = createStore(0);
    const l = vi.fn();
    const unsubscribe = store.subscribe(l);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
    store.setState(1);
    expect(l).not.toHaveBeenCalled();
  });
  it('отписка одного не трогает других', () => {
    const store = createStore(0);
    const a = vi.fn();
    const b = vi.fn();
    const offA = store.subscribe(a);
    store.subscribe(b);
    offA();
    store.setState(5);
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledWith(5);
  });
});
`,
  hints: ['Верни из `subscribe` функцию, которая удаляет именно этого слушателя. С `Set` это одна строка.'],
});
