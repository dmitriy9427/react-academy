import { exercise, predict } from '../../src/data/types';

export const genOrder = predict({
  id: 'generator-order',
  level: 'M',
  code: `
function* steps() {
  console.log('старт');
  const x = yield 1;
  console.log('получили', x);
  yield x * 2;
  console.log('финиш');
  return 'готово';
}

const it = steps();
console.log('создали');
console.log(it.next());
console.log(it.next(10));
console.log(it.next());
console.log(it.next());
`,
  expected: [
    'создали',
    'старт',
    '{ value: 1, done: false }',
    'получили 10',
    '{ value: 20, done: false }',
    'финиш',
    "{ value: 'готово', done: true }",
    '{ value: undefined, done: true }',
  ],
});

export const range = exercise({
  id: 'range',
  title: 'Итерируемый range',
  level: 'M',
  starter: `
// range(start, end, step = 1) возвращает ИТЕРИРУЕМЫЙ объект (не массив!),
// который отдаёт числа от start (включительно) до end (не включительно).
// Должны работать for...of, spread и повторный обход.
function range(start, end, step = 1) {
  // твой код
}
`,
  solution: `
function range(start, end, step = 1) {
  return {
    *[Symbol.iterator]() {
      for (let i = start; step > 0 ? i < end : i > end; i += step) yield i;
    },
  };
}
`,
  tests: `
describe('range', () => {
  it('spread', () => expect([...range(0, 5)]).toEqual([0, 1, 2, 3, 4]));
  it('шаг', () => expect([...range(0, 10, 3)]).toEqual([0, 3, 6, 9]));
  it('отрицательный шаг', () => expect([...range(5, 0, -2)]).toEqual([5, 3, 1]));
  it('не массив', () => expect(Array.isArray(range(0, 3))).toBe(false));
  it('можно обойти дважды', () => {
    const r = range(1, 3);
    expect([...r]).toEqual([1, 2]);
    expect([...r]).toEqual([1, 2]);
  });
  it('ленивый: огромный диапазон не занимает память', () => {
    const out = [];
    for (const n of range(0, 1e12)) {
      if (n > 2) break;
      out.push(n);
    }
    expect(out).toEqual([0, 1, 2]);
  });
});
`,
  hints: [
    'Объект итерируемый, если у него есть метод `[Symbol.iterator]`, возвращающий итератор.',
    'Проще всего сделать этот метод генератором: `*[Symbol.iterator]() { ... yield i ... }`.',
  ],
});

export const lazy = exercise({
  id: 'lazy-pipeline',
  title: 'Ленивые take, map, filter',
  level: 'S',
  starter: `
// Реализуй генераторы, работающие с ЛЮБЫМ итерируемым (в том числе бесконечным):
//   map(iterable, fn), filter(iterable, predicate), take(iterable, n)
// Они должны быть ленивыми: не обрабатывать элементы, которые не понадобились.
function* map(iterable, fn) {}
function* filter(iterable, predicate) {}
function* take(iterable, n) {}
`,
  solution: `
function* map(iterable, fn) {
  for (const item of iterable) yield fn(item);
}
function* filter(iterable, predicate) {
  for (const item of iterable) if (predicate(item)) yield item;
}
function* take(iterable, n) {
  if (n <= 0) return;
  let count = 0;
  for (const item of iterable) {
    yield item;
    if (++count >= n) return;
  }
}
`,
  tests: `
function* naturals() {
  let n = 1;
  while (true) yield n++;
}
describe('ленивый конвейер', () => {
  it('работает с бесконечной последовательностью', () => {
    const evensSquared = take(map(filter(naturals(), (n) => n % 2 === 0), (n) => n * n), 3);
    expect([...evensSquared]).toEqual([4, 16, 36]);
  });
  it('не вызывает fn лишний раз', () => {
    const spy = vi.fn((x) => x);
    [...take(map(naturals(), spy), 2)];
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it('take(0)', () => expect([...take([1, 2], 0)]).toEqual([]));
  it('работает с массивами и строками', () => {
    expect([...map('abc', (c) => c.toUpperCase())]).toEqual(['A', 'B', 'C']);
    expect([...filter([1, 2, 3, 4], (x) => x > 2)]).toEqual([3, 4]);
  });
});
`,
  hints: [
    'Каждая функция — `for...of` по входу и `yield` нужных значений.',
    'В `take` выходи через `return` сразу после n-го элемента — не запрашивай следующий, иначе бесконечный источник посчитает лишнее.',
  ],
});

export const paginate = exercise({
  id: 'paginate',
  title: 'Асинхронный генератор для пагинации',
  level: 'S',
  starter: `
// fetchPage(cursor) — асинхронная функция, возвращает { items, next }.
// next === null, если страниц больше нет. Первый вызов — fetchPage(null).
// Напиши асинхронный генератор paginate(fetchPage), который отдаёт ВСЕ элементы по одному,
// подгружая страницы по мере необходимости.
async function* paginate(fetchPage) {
  // твой код
}
`,
  solution: `
async function* paginate(fetchPage) {
  let cursor = null;
  do {
    const { items, next } = await fetchPage(cursor);
    yield* items;
    cursor = next;
  } while (cursor !== null);
}
`,
  tests: `
const pages = { null: { items: [1, 2], next: 'p2' }, p2: { items: [3], next: 'p3' }, p3: { items: [4, 5], next: null } };
const makeFetch = () => vi.fn(async (cursor) => pages[cursor]);

describe('paginate', () => {
  it('отдаёт все элементы', async () => {
    const out = [];
    for await (const item of paginate(makeFetch())) out.push(item);
    expect(out).toEqual([1, 2, 3, 4, 5]);
  });
  it('грузит страницы лениво', async () => {
    const fetchPage = makeFetch();
    for await (const item of paginate(fetchPage)) {
      if (item === 2) break;
    }
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
`,
  hints: ['Цикл: загрузи страницу по курсору, отдай её элементы через `yield* items`, перейди к `next`.', 'Используй `for await (const x of paginate(...))` для проверки.'],
});
