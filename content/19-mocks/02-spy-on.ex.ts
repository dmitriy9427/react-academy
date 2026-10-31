import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const ownSpyOn = exercise({
  id: 'own-spy-on',
  title: '🔧 spyOn с нуля',
  level: 'S',
  starter: `
// spy(obj, key) — заменяет метод obj[key] шпионом:
//   по умолчанию вызывает оригинал (с тем же this и аргументами) и возвращает его результат
//   spy.calls — массив аргументов вызовов
//   spy.mockImplementation(fn) — подменить поведение (вернуть spy)
//   spy.restore() — вернуть всё как было:
//     если метод был СОБСТВЕННЫМ свойством объекта — вернуть оригинал;
//     если метод жил в ПРОТОТИПЕ — удалить собственное свойство, чтобы снова работал прототип
//   нет такого метода → TypeError
function spy(obj, key) {
  const original = obj[key];
  const wrapper = (...args) => {
    wrapper.calls.push(args);
    return original(...args);
  };
  wrapper.calls = [];
  obj[key] = wrapper;
  return wrapper;
}
`,
  solution: `
function spy(obj, key) {
  const original = obj[key];
  if (typeof original !== 'function') throw new TypeError(key + ' is not a function');
  const wasOwn = Object.prototype.hasOwnProperty.call(obj, key);
  let impl = original;

  function wrapper(...args) {
    wrapper.calls.push(args);
    return impl.apply(this, args);
  }
  wrapper.calls = [];
  wrapper.mockImplementation = (fn) => ((impl = fn), wrapper);
  wrapper.restore = () => {
    if (wasOwn) obj[key] = original;
    else delete obj[key];
  };
  obj[key] = wrapper;
  return wrapper;
}
`,
  tests: `
it('вызывает оригинал с this и аргументами', () => {
  const counter = { n: 10, add(x) { return (this.n += x); } };
  const s = spy(counter, 'add');
  expect(counter.add(5)).toBe(15);
  expect(counter.n).toBe(15);
  expect(s.calls).toEqual([[5]]);
});
it('mockImplementation подменяет поведение', () => {
  const api = { load: () => 'real' };
  spy(api, 'load').mockImplementation(() => 'fake');
  expect(api.load()).toBe('fake');
});
it('restore собственного метода', () => {
  const load = () => 'real';
  const api = { load };
  spy(api, 'load').mockImplementation(() => 'fake').restore();
  expect(api.load).toBe(load);
});
it('restore метода из прототипа удаляет собственное свойство', () => {
  class Store { get() { return 'proto'; } }
  const store = new Store();
  const s = spy(store, 'get');
  expect(Object.prototype.hasOwnProperty.call(store, 'get')).toBe(true);
  expect(store.get()).toBe('proto');
  s.restore();
  expect(Object.prototype.hasOwnProperty.call(store, 'get')).toBe(false);
  expect(store.get()).toBe('proto');
});
it('не метод — TypeError', () => {
  expect(() => spy({ x: 1 }, 'x')).toThrow(TypeError);
  expect(() => spy({}, 'nope')).toThrow(TypeError);
});
`,
  hints: [
    'Обёртка — обычная `function`, чтобы передать this: `impl.apply(this, args)`.',
    'До замены запомни `Object.prototype.hasOwnProperty.call(obj, key)` — от этого зависит restore.',
    'Подмена поведения — переменная impl, которую меняет mockImplementation.',
  ],
});

export const warnOnceTests = exercise({
  id: 'warn-once-spy',
  title: 'Шпион на console.warn',
  level: 'M',
  starter: `
// warnOnce(key, message) — предупреждение в консоль, но для каждого key только один раз:
//   console.warn('[deprecated] ' + message)
// Напиши тест: подмени console.warn шпионом, который ещё и глушит вывод,
// проверь, что выводится и сколько раз. Не забудь вернуть console.warn на место.
function testWarnOnce(warnOnce) {
  warnOnce('a', 'old API');
}
`,
  solution: `
function testWarnOnce(warnOnce) {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    warnOnce('a', 'old API');
    warnOnce('a', 'old API');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('[deprecated] old API');

    warnOnce('b', 'other');
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenLastCalledWith('[deprecated] other');
  } finally {
    warn.mockRestore();
  }
}
`,
  tests: mutationTests({
    fn: 'testWarnOnce',
    setup: `
const makeWarnOnce = (bug = '') => {
  const seen = new Set();
  let any = false;
  return (key, message) => {
    if (bug === 'global' ? any : bug !== 'always' && seen.has(key)) return;
    seen.add(key);
    any = true;
    const text = bug === 'format' ? 'deprecated: ' + message : '[deprecated] ' + message;
    (bug === 'log' ? console.log : console.warn)(text);
  };
};
const viaObject = () => {
  const seen = {};
  return (key, message) => {
    if (seen[key]) return;
    seen[key] = true;
    console.warn(\`[deprecated] \${message}\`);
  };
};
`,
    correct: [
      { name: 'на Set', impl: 'makeWarnOnce()' },
      { name: 'на объекте', impl: 'viaObject()' },
    ],
    mutants: [
      { name: 'предупреждает каждый раз', impl: "makeWarnOnce('always')" },
      { name: 'один раз на все ключи', impl: "makeWarnOnce('global')" },
      { name: 'другой формат сообщения', impl: "makeWarnOnce('format')" },
      { name: 'console.log вместо warn', impl: "makeWarnOnce('log')" },
    ],
  }),
  hints: [
    '`const warn = vi.spyOn(console, "warn").mockImplementation(() => {})` — шпион без вывода.',
    'Проверь один ключ дважды (один вызов) и второй ключ (ещё один вызов).',
    'Верни оригинал в finally: `warn.mockRestore()` — иначе шпион протечёт в другие тесты.',
  ],
});

export const resetQuiz = quiz({
  id: 'clear-reset-restore',
  question: 'В конфиге `restoreMocks: true` (Vitest 3+). Что происходит после каждого теста?',
  options: [
    { text: 'Шпионы vi.spyOn снимаются — объектам возвращаются оригинальные методы. Моки vi.fn не трогаются: их история и реализации остаются', correct: true, explain: 'С Vitest 3 restoreAllMocks касается только шпионов, созданных vi.spyOn. Для vi.fn нужны clearMocks / mockReset.' },
    { text: 'Все моки очищаются и становятся пустыми функциями', explain: 'Так было в Jest и старых версиях Vitest для mockReset — и это часто ломало моки модулей.' },
    { text: 'Ничего: restore работает только при явном вызове', explain: 'Опции clearMocks / mockReset / restoreMocks как раз автоматизируют вызов после каждого теста.' },
  ],
});
