import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const asyncTests = exercise({
  id: 'fix-async-tests',
  title: 'Тест, который всегда зелёный',
  kind: 'bug',
  level: 'M',
  starter: `
// loadUser(id) → Promise:
//   id > 0 и не 404 → { id, name }   (для id 1 — name 'Ann')
//   id <= 0         → reject Error('bad id')
//   id === 404      → reject объект ошибки со status: 404
//
// Тест ниже зелёный на ЛЮБОЙ реализации, даже на сломанной. Найди три причины и исправь.
async function testLoadUser(loadUser) {
  loadUser(1).then((user) => {
    expect(user.name).toBe('Ann');
  });

  expect(loadUser(-1)).rejects.toThrow('bad id');

  try {
    await loadUser(404);
  } catch (error) {
    expect(error.status).toBe(404);
  }
}
`,
  solution: `
async function testLoadUser(loadUser) {
  // 1. ждём промис — иначе проверка выполнится после окончания теста
  const user = await loadUser(1);
  expect(user.name).toBe('Ann');

  // 2. rejects возвращает промис — его тоже нужно ждать
  await expect(loadUser(-1)).rejects.toThrow('bad id');

  // 3. try/catch проходит молча, если ошибки не было. rejects упадёт, если промис выполнился
  await expect(loadUser(404)).rejects.toMatchObject({ status: 404 });
}
`,
  tests: mutationTests({
    fn: 'testLoadUser',
    setup: `
const makeLoad = (bug = '') => async (id) => {
  await new Promise((r) => setTimeout(r, 5));
  if (id <= 0 && bug !== 'no-validation') throw new Error('bad id');
  if (id === 404 && bug !== 'found') throw Object.assign(new Error('not found'), { status: 404 });
  return { id, name: bug === 'name' ? 'Bob' : id === 1 ? 'Ann' : 'User ' + id };
};
`,
    correct: [{ name: 'эталон', impl: 'makeLoad()' }],
    mutants: [
      { name: 'не то имя', impl: "makeLoad('name')" },
      { name: 'нет проверки id', impl: "makeLoad('no-validation')" },
      { name: '404 возвращается как успех', impl: "makeLoad('found')" },
    ],
  }),
  hints: [
    'Первая проверка живёт в then, а тест не ждёт этот промис. Пиши `const user = await loadUser(1)`.',
    '`expect(p).rejects…` возвращает промис. Без await тест закончится раньше проверки.',
    'try/catch: если промис выполнился успешно, catch не сработает и тест пройдёт. Используй `await expect(…).rejects.toMatchObject({ status: 404 })` или `expect.assertions(n)`.',
  ],
});

export const eachTitles = exercise({
  id: 'each-under-the-hood',
  title: '🔧 test.each под капотом',
  level: 'S',
  starter: `
// createEach(register) → each(table) → (template, fn) => void
// Для каждой строки таблицы вызывает register(title, run), где run() вызывает fn с аргументами:
//   строка-массив [a, b]  → fn(a, b)
//   строка-объект {a, b}  → fn({a, b})
//   примитив 5            → fn(5)
// title — шаблон с подстановками (по порядку берутся элементы массива-строки):
//   %s — String(v) для примитивов, JSON.stringify для объектов   %d — Number(v)   %i — Math.trunc(Number(v))
//   %j — JSON.stringify(v)   %# — индекс строки   %% — знак процента
//   $name, $user.name — поле строки-объекта (если поля нет — оставить как есть)
function createEach(register) {
  return (table) => (template, fn) => {
    table.forEach((row) => register(template, () => fn(row)));
  };
}
`,
  solution: `
function createEach(register) {
  const show = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v));
  const format = (template, row, index) => {
    const args = Array.isArray(row) ? [...row] : [row];
    let title = template.replace(/%([sdij#%])/g, (match, flag) => {
      if (flag === '%') return '%';
      if (flag === '#') return String(index);
      if (args.length === 0) return match;
      const value = args.shift();
      if (flag === 's') return show(value);
      if (flag === 'd') return String(Number(value));
      if (flag === 'i') return String(Math.trunc(Number(value)));
      return JSON.stringify(value);
    });
    if (row !== null && typeof row === 'object' && !Array.isArray(row)) {
      title = title.replace(/\\$([\\w.]+)/g, (match, path) => {
        let value = row;
        for (const key of path.split('.')) value = value?.[key];
        return value === undefined ? match : show(value);
      });
    }
    return title;
  };

  return (table) => (template, fn) => {
    table.forEach((row, index) => {
      const args = Array.isArray(row) ? row : [row];
      register(format(template, row, index), () => fn(...args));
    });
  };
}
`,
  tests: `
const collect = (table, template, fn = () => {}) => {
  const registered = [];
  createEach((title, run) => registered.push({ title, run }))(table)(template, fn);
  return registered;
};

it('массивы: позиционные подстановки и аргументы', () => {
  const calls = [];
  const reg = collect([[1, 2, 3], [2, 2, 4]], 'sum(%i, %i) = %i', (a, b, c) => calls.push([a, b, c]));
  expect(reg.map((r) => r.title)).toEqual(['sum(1, 2) = 3', 'sum(2, 2) = 4']);
  reg.forEach((r) => r.run());
  expect(calls).toEqual([[1, 2, 3], [2, 2, 4]]);
});
it('%s, %d, %i, %j, %#, %%', () => {
  expect(collect([['x', '7', 3.9, { a: 1 }]], '%# %s %d %i %j 100%%').map((r) => r.title)).toEqual(['0 x 7 3 {"a":1} 100%']);
  expect(collect([[{ a: [1] }]], 'obj %s').map((r) => r.title)).toEqual(['obj {"a":[1]}']);
});
it('лишние флаги без аргументов остаются как есть', () => {
  expect(collect([[1]], '%s и %s').map((r) => r.title)).toEqual(['1 и %s']);
});
it('объекты: $поле и вложенные пути, аргумент — сам объект', () => {
  const got = [];
  const reg = collect([{ user: { name: 'Ann' }, age: 30 }], '$user.name ($age) $missing', (row) => got.push(row));
  expect(reg[0].title).toBe('Ann (30) $missing');
  reg[0].run();
  expect(got).toEqual([{ user: { name: 'Ann' }, age: 30 }]);
});
it('примитивы: одна строка — один аргумент', () => {
  const got = [];
  const reg = collect([10, 20], 'n=%d #%#', (n) => got.push(n));
  expect(reg.map((r) => r.title)).toEqual(['n=10 #0', 'n=20 #1']);
  reg.forEach((r) => r.run());
  expect(got).toEqual([10, 20]);
});
`,
  hints: [
    'Сначала сделай копию аргументов строки: `Array.isArray(row) ? [...row] : [row]` — и снимай их по одному через shift при каждом флаге.',
    'Один replace по `/%([sdij#%])/g`: флаги %% и %# не потребляют аргумент.',
    'Для $-путей второй replace по `/\\$([\\w.]+)/g` — только когда строка таблицы — объект (не массив).',
  ],
});

export const concurrentQuiz = quiz({
  id: 'concurrent-tests',
  question: 'Внутри файла тесты помечены `test.concurrent`. Какой риск появляется?',
  options: [
    { text: 'Тесты, которые делят изменяемое состояние (переменную модуля, мок, фейковые таймеры, DOM), начинают мешать друг другу; expect нужно брать из контекста теста', correct: true, explain: 'Конкурентные тесты пересекаются по времени. `test.concurrent("…", async ({ expect }) => …)` — локальный expect, чтобы снапшоты и expect.assertions относились к своему тесту.' },
    { text: 'Тесты начнут выполняться в разных процессах', explain: 'Нет, concurrent — это параллельные промисы в одном воркере. Разные процессы — это уровень файлов (pool).' },
    { text: 'Никакого: concurrent всегда безопасен', explain: 'Безопасен только для независимых асинхронных тестов, например, ходящих в разные моки сети.' },
  ],
});
