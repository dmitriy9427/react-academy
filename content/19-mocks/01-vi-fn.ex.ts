import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const ownFn = exercise({
  id: 'own-mock-fn',
  title: '🔧 vi.fn() с нуля',
  level: 'S',
  starter: `
// createMock(impl?) — функция-шпион:
//   вызов записывает аргументы в mock.calls, this — в mock.contexts,
//   результат — в mock.results: { type: 'return', value } или { type: 'throw', value: ошибка } (и пробрасывает)
//   mockImplementation(fn) / mockImplementationOnce(fn) — основная реализация / очередь разовых
//   mockReturnValue(v) / mockReturnValueOnce(v), mockResolvedValue(v) / mockRejectedValue(e)
//   mockClear() — стереть calls/results/contexts
//   mockReset() — mockClear + очередь Once + реализация снова impl, переданная при создании
//   все mock*-методы возвращают сам мок (цепочки)
//   без реализации мок возвращает undefined
function createMock(impl) {
  const mock = (...args) => {
    mock.mock.calls.push(args);
    return impl?.(...args);
  };
  mock.mock = { calls: [], results: [], contexts: [] };
  return mock;
}
`,
  solution: `
function createMock(initial) {
  let implementation = initial;
  const once = [];

  function mock(...args) {
    mock.mock.calls.push(args);
    mock.mock.contexts.push(this);
    const impl = once.length > 0 ? once.shift() : implementation;
    try {
      const value = impl ? impl.apply(this, args) : undefined;
      mock.mock.results.push({ type: 'return', value });
      return value;
    } catch (error) {
      mock.mock.results.push({ type: 'throw', value: error });
      throw error;
    }
  }

  mock.mock = { calls: [], results: [], contexts: [] };
  const chain = (fn) => (...a) => (fn(...a), mock);
  mock.mockImplementation = chain((fn) => (implementation = fn));
  mock.mockImplementationOnce = chain((fn) => once.push(fn));
  mock.mockReturnValue = (v) => mock.mockImplementation(() => v);
  mock.mockReturnValueOnce = (v) => mock.mockImplementationOnce(() => v);
  mock.mockResolvedValue = (v) => mock.mockImplementation(() => Promise.resolve(v));
  mock.mockRejectedValue = (e) => mock.mockImplementation(() => Promise.reject(e));
  mock.mockClear = chain(() => {
    mock.mock.calls = [];
    mock.mock.results = [];
    mock.mock.contexts = [];
  });
  mock.mockReset = chain(() => {
    mock.mockClear();
    once.length = 0;
    implementation = initial;
  });
  return mock;
}
`,
  tests: `
it('записывает вызовы и this', () => {
  const m = createMock();
  const obj = { m };
  expect(m(1, 2)).toBeUndefined();
  obj.m('x');
  expect(m.mock.calls).toEqual([[1, 2], ['x']]);
  expect(m.mock.contexts[1]).toBe(obj);
});
it('результаты: возврат и исключение', () => {
  const m = createMock((x) => {
    if (x < 0) throw new Error('neg');
    return x * 2;
  });
  expect(m(2)).toBe(4);
  expect(() => m(-1)).toThrow('neg');
  expect(m.mock.results[0]).toEqual({ type: 'return', value: 4 });
  expect(m.mock.results[1].type).toBe('throw');
  expect(m.mock.results[1].value.message).toBe('neg');
});
it('Once-очередь раньше основной реализации, цепочки', () => {
  const m = createMock().mockReturnValue('default').mockReturnValueOnce('first').mockReturnValueOnce('second');
  expect([m(), m(), m(), m()]).toEqual(['first', 'second', 'default', 'default']);
});
it('mockImplementation и mockImplementationOnce', () => {
  const m = createMock((a) => a + 1);
  m.mockImplementationOnce((a) => a * 10);
  expect([m(1), m(1)]).toEqual([10, 2]);
  m.mockImplementation(() => 'new');
  expect(m()).toBe('new');
});
it('промисы', async () => {
  const ok = createMock().mockResolvedValue(42);
  await expect(ok()).resolves.toBe(42);
  const bad = createMock().mockRejectedValue(new Error('nope'));
  await expect(bad()).rejects.toThrow('nope');
});
it('mockClear оставляет реализацию, mockReset возвращает исходную', () => {
  const m = createMock(() => 'initial').mockReturnValue('changed').mockReturnValueOnce('once');
  m.mockClear();
  expect(m.mock.calls).toEqual([]);
  expect(m()).toBe('once');
  m.mockReturnValueOnce('again');
  m.mockReset();
  expect(m.mock.calls).toEqual([]);
  expect(m()).toBe('initial');
  expect(createMock().mockReturnValue(1).mockReset()()).toBeUndefined();
});
`,
  hints: [
    'Используй обычную функцию `function mock(...args)`, а не стрелку: иначе this не записать.',
    'Очередь Once — массив функций. В вызове: `const impl = once.length ? once.shift() : implementation`.',
    'Запомни начальную реализацию в отдельной переменной — к ней вернётся mockReset.',
  ],
});

export const retryTests = exercise({
  id: 'retry-with-vi-fn',
  title: 'Тест retry на сценариях vi.fn',
  level: 'M',
  starter: `
// retry(fn, attempts) — вызывает async fn; при ошибке пробует снова, всего не больше attempts раз.
//   успех → возвращает результат сразу (без лишних вызовов)
//   все попытки упали → отклоняется ПОСЛЕДНЕЙ ошибкой
//
// Напиши тест. Сценарии собирай из vi.fn():
//   vi.fn().mockRejectedValueOnce(new Error('1')).mockResolvedValue('ok')
async function testRetry(retry) {
  const fn = vi.fn().mockResolvedValue('ok');
  expect(await retry(fn, 3)).toBe('ok');
}
`,
  solution: `
async function testRetry(retry) {
  // успех с первого раза — ровно один вызов
  const ok = vi.fn().mockResolvedValue('ok');
  expect(await retry(ok, 3)).toBe('ok');
  expect(ok).toHaveBeenCalledTimes(1);

  // две ошибки, потом успех
  const flaky = vi.fn()
    .mockRejectedValueOnce(new Error('1'))
    .mockRejectedValueOnce(new Error('2'))
    .mockResolvedValue('finally');
  expect(await retry(flaky, 3)).toBe('finally');
  expect(flaky).toHaveBeenCalledTimes(3);

  // всё время падает — ровно attempts попыток и последняя ошибка
  const broken = vi.fn()
    .mockRejectedValueOnce(new Error('first'))
    .mockRejectedValueOnce(new Error('second'))
    .mockRejectedValueOnce(new Error('last'));
  await expect(retry(broken, 3)).rejects.toThrow('last');
  expect(broken).toHaveBeenCalledTimes(3);
}
`,
  tests: mutationTests({
    fn: 'testRetry',
    setup: `
const makeRetry = (bug = '') => async (fn, attempts) => {
  let lastError;
  const max = bug === 'off-by-one' ? attempts + 1 : attempts;
  for (let i = 0; i < max; i++) {
    try {
      const value = await fn();
      if (bug === 'extra-call') await fn();
      return value;
    } catch (error) {
      if (bug === 'first-error' && !lastError) lastError = error;
      else if (bug !== 'first-error') lastError = error;
      if (bug === 'no-retry') break;
    }
  }
  if (bug === 'swallow') return undefined;
  throw lastError;
};
const recursive = (fn, attempts) => fn().catch((error) => (attempts <= 1 ? Promise.reject(error) : recursive(fn, attempts - 1)));
`,
    correct: [
      { name: 'цикл', impl: 'makeRetry()' },
      { name: 'рекурсия', impl: 'recursive' },
    ],
    mutants: [
      { name: 'на одну попытку больше', impl: "makeRetry('off-by-one')" },
      { name: 'не повторяет после ошибки', impl: "makeRetry('no-retry')" },
      { name: 'лишний вызов после успеха', impl: "makeRetry('extra-call')" },
      { name: 'проглатывает ошибку', impl: "makeRetry('swallow')" },
      { name: 'отдаёт первую ошибку, а не последнюю', impl: "makeRetry('first-error')" },
    ],
  }),
  hints: [
    'Три сценария: успех сразу, успех после ошибок, все попытки неудачны.',
    'Количество попыток — `expect(fn).toHaveBeenCalledTimes(n)`. Это внешний эффект retry, его можно проверять.',
    'Для «последней ошибки» сделай разные сообщения у каждой ошибки и проверь `.rejects.toThrow("last")`.',
  ],
});

export const mockReturnQuiz = quiz({
  id: 'mock-once-order',
  question: '`const f = vi.fn(() => "base").mockReturnValueOnce("a").mockReturnValue("b").mockReturnValueOnce("c")` — что вернут четыре вызова подряд?',
  options: [
    { text: '"a", "c", "b", "b"', correct: true, explain: 'Once-значения образуют очередь и всегда идут первыми, в порядке добавления. Когда очередь пуста — основная реализация, которую mockReturnValue заменил на "b".' },
    { text: '"a", "b", "c", "base"', explain: 'mockReturnValue не встаёт в очередь — он заменяет основную реализацию.' },
    { text: '"base", "a", "b", "c"', explain: 'Начальная реализация используется, только когда нет Once-значений и её никто не заменил.' },
  ],
});
