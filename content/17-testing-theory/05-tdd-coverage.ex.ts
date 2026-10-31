import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const shippingTests = exercise({
  id: 'shipping-mutants',
  title: 'Убить всех мутантов shippingCost',
  level: 'M',
  starter: `
// shippingCost(total, isVip):
//   доставка 300 ₽; от 5000 ₽ включительно — бесплатно;
//   VIP платит половину, если доставка вообще платная.
//
// Этот тест даёт 100% покрытия строк и веток. Но мутанты выживают.
// Добавь проверки, которые их убьют (подсказка — визуализация выше).
function testShipping(shippingCost) {
  expect(shippingCost(100, false)).toBe(300);
  expect(shippingCost(9000, false)).toBe(0);
  expect(shippingCost(100, true)).toBe(150);
}
`,
  solution: `
function testShipping(shippingCost) {
  expect(shippingCost(100, false)).toBe(300);
  expect(shippingCost(9000, false)).toBe(0);
  expect(shippingCost(100, true)).toBe(150);
  // граница порога: ровно 5000 и на рубль меньше
  expect(shippingCost(5000, false)).toBe(0);
  expect(shippingCost(4999, false)).toBe(300);
  // VIP с бесплатной доставкой
  expect(shippingCost(9000, true)).toBe(0);
}
`,
  tests: mutationTests({
    fn: 'testShipping',
    setup: `
const ship = (bug = '') => (total, isVip) => {
  let cost = 300;
  const free = bug === 'gt' ? total > 5000 : bug === 'gte-4999' ? total >= 4999 : total >= 5000;
  if (free) cost = bug === 'one' ? 1 : 0;
  if (bug === 'or' ? isVip || cost > 0 : isVip && cost > 0) cost = bug === 'mul' ? cost * 2 : cost / 2;
  return cost;
};
const table = (total, isVip) => {
  const base = total < 5000 ? 300 : 0;
  return isVip ? base / 2 : base;
};
`,
    correct: [
      { name: 'исходная', impl: 'ship()' },
      { name: 'через таблицу', impl: 'table' },
    ],
    mutants: [
      { name: 'порог через > вместо >=', impl: "ship('gt')" },
      { name: 'порог сдвинут на 4999', impl: "ship('gte-4999')" },
      { name: 'бесплатная доставка стоит 1', impl: "ship('one')" },
      { name: 'VIP платит вдвое больше', impl: "ship('mul')" },
      { name: 'условие VIP через ||', impl: "ship('or')" },
    ],
  }),
  hints: [
    'Мутант `>` вместо `>=` переживает любые тесты, кроме проверки ровно на границе: 5000.',
    'Мутант «порог 4999» ловится значением на рубль меньше границы.',
    'Бесплатную доставку при VIP (9000, true) тоже стоит проверить: что будет, если сработает «половина от единицы»?',
  ],
});

export const parseDuration = exercise({
  id: 'tdd-parse-duration',
  title: 'TDD-ката: parseDuration',
  level: 'M',
  starter: `
// Тесты уже написаны — как в TDD, они появились раньше кода.
// Иди по ним по одному: запускай, смотри на первый красный, пиши минимум кода.
// parseDuration('5s') → 5000, '2m' → 120000, '1h 30m' → 5400000, '250ms' → 250
// мусор → throw RangeError('Bad duration: …')
function parseDuration(text) {
  throw new Error('не реализовано');
}
`,
  solution: `
const UNITS = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

function parseDuration(text) {
  const parts = text.trim().split(/\\s+/);
  let total = 0;
  for (const part of parts) {
    const match = /^(\\d+(?:\\.\\d+)?)(ms|s|m|h|d)$/.exec(part);
    if (!match) throw new RangeError('Bad duration: ' + text);
    total += Number(match[1]) * UNITS[match[2]];
  }
  return total;
}
`,
  tests: `
it('секунды', () => expect(parseDuration('5s')).toBe(5000));
it('минуты', () => expect(parseDuration('2m')).toBe(120000));
it('часы и дни', () => {
  expect(parseDuration('1h')).toBe(3600000);
  expect(parseDuration('1d')).toBe(86400000);
});
it('миллисекунды: ms — не путать с m', () => expect(parseDuration('250ms')).toBe(250));
it('несколько частей складываются', () => expect(parseDuration('1h 30m')).toBe(5400000));
it('лишние пробелы', () => expect(parseDuration('  1m   5s ')).toBe(65000));
it('дробные значения', () => expect(parseDuration('1.5s')).toBe(1500));
it.each(['', 'abc', '5', '5x', '-1s', '1h30'])('мусор «%s» → RangeError', (bad) => {
  expect(() => parseDuration(bad)).toThrow(RangeError);
});
`,
  hints: [
    'Таблица единиц: `{ ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 }`.',
    'Регулярка на одну часть: число (возможно дробное) и единица, `ms` проверяется раньше `m` или через точный конец строки `$`.',
    'Раздели по пробелам (`/\\s+/` после trim) и сложи. Пустая строка после trim тоже должна быть ошибкой.',
  ],
});

export const coverageQuiz = quiz({
  id: 'coverage-meaning',
  question: 'В проекте 95% покрытия строк. Что это гарантирует?',
  options: [
    { text: 'Что 95% строк выполнились во время тестов — и только это', correct: true, explain: 'Покрытие измеряет выполнение, а не проверку. Тест без единого expect даёт то же покрытие.' },
    { text: 'Что 95% багов будут пойманы', explain: 'Связи нет: мутант на границе условия переживает 100% покрытия.' },
    { text: 'Что все ветки проверены', explain: 'Покрытие строк ≠ покрытие веток. if без else можно «покрыть» только веткой true.' },
  ],
});
