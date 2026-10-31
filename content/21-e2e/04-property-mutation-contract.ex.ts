import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';
import { FC_LITE } from './fc-lite';

export const miniFastCheck = exercise({
  id: 'mini-fast-check',
  title: '🔧 Property-based тестирование с нуля',
  level: 'S+',
  starter: `
// Мини-fast-check с тем же API, что у настоящего:
//   fc.integer({ min = -100, max = 100 }) и fc.array(arb, { maxLength = 10 }) — «арбитрарии»:
//     { generate(rand) → значение, shrink(значение) → итератор более простых значений }
//     integer сжимается к 0 (или к ближайшей к 0 границе): сначала сама цель, потом value - d для d = половина,
//       четверть, … и наконец value ∓ 1;
//     array: сначала [], потом удаление кусков (половины, четверти, … по одному), потом сжатие каждого элемента
//   fc.property(...arbs, predicate) — свойство; провал = predicate вернул false или бросил
//   fc.check(property, { numRuns = 100, seed = 42 }) →
//     { failed: false } или { failed: true, counterexample: [аргументы], numRuns: номер прогона, shrinks: сколько сжатий }
//     сжатие жадное: берём первого кандидата, на котором свойство всё ещё падает, и начинаем заново
//   fc.assert(property, options) — бросает Error с текстом, содержащим JSON контрпримера
// Генератор случайных чисел с сидом уже есть — всё случайное только через него.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fc = {
  integer: ({ min = -100, max = 100 } = {}) => ({
    generate: (rand) => min + Math.floor(rand() * (max - min + 1)),
    *shrink() {},
  }),
  array: (item, { maxLength = 10 } = {}) => ({
    generate: (rand) => Array.from({ length: Math.floor(rand() * (maxLength + 1)) }, () => item.generate(rand)),
    *shrink() {},
  }),
  property: (...args) => ({ predicate: args.pop(), arbs: args }),
  check({ arbs, predicate }, { numRuns = 100, seed = 42 } = {}) {
    const rand = mulberry32(seed);
    for (let run = 1; run <= numRuns; run++) {
      const values = arbs.map((a) => a.generate(rand));
      if (predicate(...values) === false) return { failed: true, counterexample: values, numRuns: run, shrinks: 0 };
    }
    return { failed: false };
  },
  assert() {},
};
`,
  solution: FC_LITE,
  tests: `
it('верное свойство проходит', () => {
  expect(fc.check(fc.property(fc.integer(), fc.integer(), (a, b) => a + b === b + a))).toEqual({ failed: false });
});
it('число сжимается до границы', () => {
  const result = fc.check(fc.property(fc.integer({ min: 0, max: 100000 }), (n) => n < 1000));
  expect(result.failed).toBe(true);
  expect(result.counterexample).toEqual([1000]);
  expect(result.shrinks).toBeGreaterThan(0);
});
it('массив сжимается до одного минимального элемента', () => {
  const result = fc.check(fc.property(fc.array(fc.integer({ min: 0, max: 100 })), (xs) => xs.every((x) => x < 50)));
  expect(result.counterexample).toEqual([[50]]);
});
it('исключение в предикате — тоже провал', () => {
  const result = fc.check(fc.property(fc.array(fc.integer()), (xs) => {
    if (xs.length > 2) throw new Error('too long');
    return true;
  }));
  expect(result.counterexample[0]).toHaveLength(3);
  expect(result.counterexample[0]).toEqual([0, 0, 0]);
});
it('несколько аргументов: минимальный контрпример на границе', () => {
  const { counterexample } = fc.check(fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => a + b < 100));
  expect(counterexample[0] + counterexample[1]).toBe(100);
});
it('сжатие к ближайшей к нулю границе', () => {
  const { counterexample } = fc.check(fc.property(fc.integer({ min: 10, max: 1000 }), (n) => n > 20));
  expect(counterexample).toEqual([10]);
});
it('детерминизм по seed и сообщение assert', () => {
  const prop = fc.property(fc.integer({ min: 0, max: 1000 }), (n) => n < 500);
  expect(fc.check(prop, { seed: 7 })).toEqual(fc.check(prop, { seed: 7 }));
  expect(() => fc.assert(prop)).toThrow('counterexample [500]');
});
`,
  hints: [
    'integer.shrink — генератор (function*): `yield target`, затем `value - d` для d = половина, четверть… и `value - sign`.',
    'array.shrink: `yield []`, потом массивы без кусков размера size (size = половина, четверть, …, 1), потом подмена каждого элемента его сжатиями.',
    'В check после находки провала крути цикл: по каждому аргументу перебирай кандидатов, первый падающий принимай и начинай заново, пока улучшения не кончатся.',
  ],
});

export const sortUniqueProperty = exercise({
  id: 'property-sort-unique',
  title: 'Свойства вместо примеров',
  level: 'S',
  starter: `
// sortUnique(xs) — числа без повторов, по возрастанию: [3, 1, 3, -2] → [-2, 1, 3]
// Тест на примерах ниже проходит, но мутанты выживают: нужные входы сложно придумать.
// Перепиши его на свойства с fc (мини-fast-check из прошлой задачи уже подключён):
//   fc.assert(fc.property(fc.array(fc.integer({ min: -50, max: 50 })), (xs) => { … вернуть true/false }))
// Какие свойства верны для ЛЮБОГО входа?
function testSortUnique(sortUnique) {
  expect(sortUnique([3, 1, 2])).toEqual([1, 2, 3]);
  expect(sortUnique([2, 2])).toEqual([2]);
}
`,
  solution: `
function testSortUnique(sortUnique) {
  fc.assert(
    fc.property(fc.array(fc.integer({ min: -50, max: 50 }), { maxLength: 15 }), (xs) => {
      const out = sortUnique(xs);
      // 1. строго по возрастанию (значит, и без повторов)
      for (let i = 1; i < out.length; i++) if (!(out[i - 1] < out[i])) return false;
      // 2. ничего не потеряно и 3. ничего не добавлено
      return xs.every((x) => out.includes(x)) && out.every((x) => xs.includes(x));
    }),
  );
  // свойство идемпотентности: повторное применение ничего не меняет
  fc.assert(fc.property(fc.array(fc.integer()), (xs) => {
    const once = sortUnique(xs);
    return JSON.stringify(sortUnique(once)) === JSON.stringify(once);
  }));
}
`,
  tests: mutationTests({
    fn: 'testSortUnique',
    setup: `${FC_LITE}
const viaSet = (xs) => [...new Set(xs)].sort((a, b) => a - b);
const viaLoop = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted.filter((x, i) => i === 0 || x !== sorted[i - 1]);
};
const mutants = {
  lexicographic: (xs) => [...new Set(xs)].sort(),
  keepsDuplicates: (xs) => [...xs].sort((a, b) => a - b).filter((x, i, arr) => i < 2 || x !== arr[i - 1]),
  dropsLast: (xs) => viaSet(xs).slice(0, 5),
  noNegatives: (xs) => viaSet(xs).map(Math.abs).filter((x, i, arr) => arr.indexOf(x) === i).sort((a, b) => a - b),
};
`,
    correct: [
      { name: 'через Set', impl: 'viaSet' },
      { name: 'сортировка и фильтр соседей', impl: 'viaLoop' },
    ],
    mutants: [
      { name: 'сортировка по умолчанию — как строки', impl: 'mutants.lexicographic' },
      { name: 'дубли в начале не удаляются', impl: 'mutants.keepsDuplicates' },
      { name: 'теряет элементы после пятого', impl: 'mutants.dropsLast' },
      { name: 'отрицательные превращаются в положительные', impl: 'mutants.noNegatives' },
    ],
  }),
  hints: [
    'Свойство 1: результат строго возрастает — проверь соседей `out[i - 1] < out[i]`.',
    'Свойство 2 и 3: каждый элемент входа есть в выходе, каждый элемент выхода есть во входе.',
    'Массивы до 15 элементов из диапазона -50..50 — так быстро находятся и повторы, и отрицательные, и двузначные числа.',
  ],
});

export const contractQuiz = quiz({
  id: 'contract-testing',
  question: 'Фронтенд и бэкенд деплоятся независимо. Бэкенд переименовал поле в ответе, фронтовые тесты с MSW зелёные, прод сломан. Что поймало бы это до деплоя?',
  options: [
    { text: 'Контрактные тесты (consumer-driven, Pact): фронтенд публикует ожидания к API, бэкенд в своём CI проверяет, что их выполняет', correct: true, explain: 'Ожидания потребителя становятся тестом провайдера. Переименование поля сломает CI бэкенда, а не прод.' },
    { text: 'Больше unit-тестов на фронтенде', explain: 'Они проверяют фронтенд против моков — мок не узнает, что бэкенд изменился.' },
    { text: 'Увеличить покрытие MSW-обработчиками', explain: 'Обработчики пишет та же команда фронтенда; они расходятся с реальным API ровно так же. Помогает генерация из общей схемы (OpenAPI).' },
  ],
});
