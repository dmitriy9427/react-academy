import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const equalityQuiz = quiz({
  id: 'to-equal-vs-strict',
  question: '`expect({ a: 1, b: undefined }).toEqual({ a: 1 })` — что будет и чем отличается toStrictEqual?',
  options: [
    { text: 'toEqual пройдёт: он рекурсивно игнорирует свойства со значением undefined. toStrictEqual упадёт: он учитывает undefined-свойства, дыры в массивах и класс объекта', correct: true, explain: 'toStrictEqual ещё и отличает `new User()` от `{}` с теми же полями. Для DTO и ответов API он точнее.' },
    { text: 'Оба упадут', explain: 'toEqual намеренно «прощает» undefined-свойства.' },
    { text: 'Оба пройдут', explain: 'toStrictEqual строже — в этом его смысл.' },
    { text: 'toEqual сравнивает ссылки, как toBe', explain: 'toBe — Object.is, toEqual — глубокое сравнение.' },
  ],
});

export const matcherTests = exercise({
  id: 'right-matchers',
  title: 'Подобрать правильные матчеры',
  level: 'M',
  starter: `
// createUser(name) возвращает НОВЫЙ объект при каждом вызове:
//   { name, tags: [], score: 0.3 (= 0.1 + 0.2, как получится), createdAt: Date }
// Требования:
//   - результат — простой объект ровно с полями name, tags, score, createdAt (ничего лишнего, даже undefined)
//   - tags — новый массив на каждый вызов (не общий между пользователями)
//   - score ≈ 0.3
//   - createdAt — экземпляр Date
//
// toEqual здесь пропускает баги. Подбери матчеры, которые их поймают.
function testCreateUser(createUser) {
  const user = createUser('Ann');
  expect(user).toEqual({ name: 'Ann', tags: [], score: user.score, createdAt: user.createdAt });
}
`,
  solution: `
function testCreateUser(createUser) {
  const a = createUser('Ann');
  const b = createUser('Bob');

  // ровно эти поля, простой объект; createdAt — любой Date, score — около 0.3
  expect(a).toStrictEqual({
    name: 'Ann',
    tags: [],
    score: expect.closeTo(0.3),
    createdAt: expect.any(Date),
  });
  expect(a.score).toBeCloseTo(0.3);
  // у каждого свой массив
  expect(a.tags).not.toBe(b.tags);
}
`,
  tests: mutationTests({
    fn: 'testCreateUser',
    setup: `
const shared = [];
class User {
  constructor(name) {
    Object.assign(this, { name, tags: [], score: 0.1 + 0.2, createdAt: new Date() });
  }
}
const good = (name) => ({ name, tags: [], score: 0.1 + 0.2, createdAt: new Date() });
`,
    correct: [
      { name: 'литерал объекта', impl: 'good' },
      { name: 'через Object.fromEntries', impl: "(name) => Object.fromEntries([['name', name], ['tags', []], ['score', 0.3], ['createdAt', new Date(0)]])" },
    ],
    mutants: [
      { name: 'лишнее поле password: undefined', impl: '(name) => ({ ...good(name), password: undefined })' },
      { name: 'общий массив tags на всех', impl: '(name) => ({ ...good(name), tags: shared })' },
      { name: 'экземпляр класса вместо простого объекта', impl: '(name) => new User(name)' },
      { name: 'createdAt строкой', impl: '(name) => ({ ...good(name), createdAt: new Date().toISOString() })' },
      { name: 'score округлён до 0', impl: '(name) => ({ ...good(name), score: 0 })' },
    ],
  }),
  hints: [
    '`toStrictEqual` замечает undefined-свойства и класс объекта.',
    'Проверка «новый массив»: создай двух пользователей и `expect(a.tags).not.toBe(b.tags)`.',
    'Внутри toEqual/toStrictEqual можно ставить асимметричные матчеры: `createdAt: expect.any(Date)`. Для числа с плавающей точкой — `toBeCloseTo`.',
  ],
});

export const miniRunner = exercise({
  id: 'mini-test-runner',
  title: '🔧 Свой тест-раннер: describe, it, хуки',
  level: 'S',
  starter: `
// createRunner() → { describe, it, beforeEach, afterEach, run }
//   describe(name, fn) — вызывает fn СРАЗУ (фаза сбора), вложенные describe дают имя 'внешний › внутренний › тест'
//   it(name, fn)       — регистрирует тест (fn может быть async), но НЕ запускает
//   beforeEach/afterEach(fn) — хук текущего describe (или корня)
//   run() → Promise<Array<{ name, status: 'pass' | 'fail', error?: string }>>
//     тесты — по очереди, в порядке объявления;
//     перед тестом beforeEach от внешнего к внутреннему, после — afterEach от внутреннего к внешнему;
//     afterEach выполняется, даже если тест упал;
//     если упал beforeEach — тело теста не выполняется, тест 'fail';
//     error — message ошибки.
function createRunner() {
  const tests = [];
  return {
    describe(name, fn) {},
    it(name, fn) {
      tests.push({ name, fn });
    },
    beforeEach(fn) {},
    afterEach(fn) {},
    async run() {
      return tests.map((t) => ({ name: t.name, status: 'pass' }));
    },
  };
}
`,
  solution: `
function createRunner() {
  const root = { name: '', parent: null, before: [], after: [] };
  let current = root;
  const tests = [];

  const chainOf = (suite) => {
    const chain = [];
    for (let s = suite; s; s = s.parent) chain.unshift(s);
    return chain;
  };

  return {
    describe(name, fn) {
      const suite = { name, parent: current, before: [], after: [] };
      current = suite;
      try {
        fn();
      } finally {
        current = suite.parent;
      }
    },
    it(name, fn) {
      const names = chainOf(current).map((s) => s.name).filter(Boolean);
      tests.push({ name: [...names, name].join(' › '), fn, suite: current });
    },
    beforeEach(fn) {
      current.before.push(fn);
    },
    afterEach(fn) {
      current.after.push(fn);
    },
    async run() {
      const results = [];
      for (const test of tests) {
        const chain = chainOf(test.suite);
        let error = null;
        try {
          for (const s of chain) for (const hook of s.before) await hook();
          await test.fn();
        } catch (e) {
          error = e;
        }
        for (const s of [...chain].reverse()) {
          for (const hook of s.after) {
            try {
              await hook();
            } catch (e) {
              error = error ?? e;
            }
          }
        }
        results.push(error ? { name: test.name, status: 'fail', error: error.message } : { name: test.name, status: 'pass' });
      }
      return results;
    },
  };
}
`,
  tests: `
it('собирает имена с вложенностью и не запускает тесты до run()', async () => {
  const r = createRunner();
  const ran = [];
  r.it('a', () => ran.push('a'));
  r.describe('math', () => {
    r.describe('sum', () => {
      r.it('works', () => ran.push('works'));
    });
  });
  expect(ran).toEqual([]);
  const res = await r.run();
  expect(res.map((x) => x.name)).toEqual(['a', 'math › sum › works']);
  expect(ran).toEqual(['a', 'works']);
});

it('ловит падения, в том числе async', async () => {
  const r = createRunner();
  r.it('sync', () => { throw new Error('boom'); });
  r.it('async', async () => { await null; throw new Error('later'); });
  r.it('ok', async () => {});
  expect(await r.run()).toEqual([
    { name: 'sync', status: 'fail', error: 'boom' },
    { name: 'async', status: 'fail', error: 'later' },
    { name: 'ok', status: 'pass' },
  ]);
});

it('порядок хуков: before снаружи внутрь, after изнутри наружу', async () => {
  const r = createRunner();
  const log = [];
  r.beforeEach(() => log.push('root.before'));
  r.afterEach(() => log.push('root.after'));
  r.describe('d', () => {
    r.beforeEach(() => log.push('d.before'));
    r.afterEach(() => log.push('d.after'));
    r.it('t', () => log.push('t'));
  });
  r.it('top', () => log.push('top'));
  await r.run();
  expect(log).toEqual(['root.before', 'd.before', 't', 'd.after', 'root.after', 'root.before', 'top', 'root.after']);
});

it('тесты идут строго по очереди', async () => {
  const r = createRunner();
  const log = [];
  r.it('slow', async () => {
    log.push('slow:start');
    await new Promise((resolve) => setTimeout(resolve, 20));
    log.push('slow:end');
  });
  r.it('fast', () => log.push('fast'));
  await r.run();
  expect(log).toEqual(['slow:start', 'slow:end', 'fast']);
});

it('afterEach после упавшего теста; упавший beforeEach пропускает тело', async () => {
  const r = createRunner();
  const log = [];
  r.describe('broken setup', () => {
    r.beforeEach(() => { throw new Error('setup failed'); });
    r.afterEach(() => log.push('cleanup'));
    r.it('body', () => log.push('body'));
  });
  const res = await r.run();
  expect(res).toEqual([{ name: 'broken setup › body', status: 'fail', error: 'setup failed' }]);
  expect(log).toEqual(['cleanup']);
});

it('хуки describe не действуют на соседние тесты', async () => {
  const r = createRunner();
  const log = [];
  r.describe('a', () => {
    r.beforeEach(() => log.push('a.before'));
    r.it('x', () => {});
  });
  r.it('y', () => log.push('y'));
  await r.run();
  expect(log).toEqual(['a.before', 'y']);
});
`,
  hints: [
    'Храни дерево сьютов: `{ name, parent, before: [], after: [] }` и указатель current. describe меняет current, вызывает fn и возвращает current обратно (в finally).',
    'Каждый тест помнит свой сьют. Цепочка от корня до сьюта даёт и имя, и хуки.',
    'В run: try { before-хуки; тело } catch → ошибка; после — after-хуки в обратном порядке (каждый в своём try).',
  ],
});
