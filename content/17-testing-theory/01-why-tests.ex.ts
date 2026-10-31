import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const formatPriceTests = exercise({
  id: 'format-price-tests',
  title: 'Тест, который ловит баги форматирования цены',
  level: 'J',
  starter: `
// Спецификация formatPrice(kopecks):
//   formatPrice(123450)    → '1 234,50 ₽'      (пробел между тысячами)
//   formatPrice(5)         → '0,05 ₽'          (копейки всегда двумя цифрами)
//   formatPrice(-1000)     → '-10,00 ₽'        (минус сохраняется)
//   formatPrice(100000000) → '1 000 000,00 ₽'
//
// Напиши тест. Его запустят на правильных реализациях (он должен пройти)
// и на пяти реализациях с багами (он должен упасть на каждой).
// Не подглядывай в «Тесты» сразу — сначала подумай, какие баги возможны.
function testFormatPrice(formatPrice) {
  expect(formatPrice(123450)).toBe('1 234,50 ₽');
}
`,
  solution: `
function testFormatPrice(formatPrice) {
  // обычный случай
  expect(formatPrice(123450)).toBe('1 234,50 ₽');
  // граница: меньше рубля, ведущий ноль у копеек
  expect(formatPrice(5)).toBe('0,05 ₽');
  expect(formatPrice(0)).toBe('0,00 ₽');
  // отрицательные
  expect(formatPrice(-1000)).toBe('-10,00 ₽');
  // несколько разделителей тысяч
  expect(formatPrice(100000000)).toBe('1 000 000,00 ₽');
  // копейки ≥ 50 — ловит округление вместо отбрасывания
  expect(formatPrice(199)).toBe('1,99 ₽');
}
`,
  tests: mutationTests({
    fn: 'testFormatPrice',
    setup: `
function groupThousands(n) {
  const s = String(n);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ' ';
    out += s[i];
  }
  return out;
}
const make = ({ group = groupThousands, pad = true, sign = true, round = Math.floor } = {}) => (kop) => {
  const abs = Math.abs(kop);
  const rub = round(abs / 100);
  const k = String(abs % 100);
  return (sign && kop < 0 ? '-' : '') + group(rub) + ',' + (pad ? k.padStart(2, '0') : k) + ' ₽';
};
const viaArray = (kop) => {
  const abs = Math.abs(kop);
  const digits = String(Math.trunc(abs / 100)).split('').reverse();
  const groups = [];
  for (let i = 0; i < digits.length; i += 3) groups.push(digits.slice(i, i + 3).reverse().join(''));
  const cents = ('0' + (abs % 100)).slice(-2);
  return (kop < 0 ? '-' : '') + groups.reverse().join(' ') + ',' + cents + ' ₽';
};
`,
    correct: [
      { name: 'посимвольная', impl: 'make()' },
      { name: 'через массив групп', impl: 'viaArray' },
    ],
    mutants: [
      { name: 'нет разделителя тысяч', impl: 'make({ group: String })' },
      { name: 'копейки без ведущего нуля', impl: 'make({ pad: false })' },
      { name: 'потерян минус', impl: 'make({ sign: false })' },
      { name: 'разделитель только у первой тысячи', impl: "make({ group: (n) => String(n).replace(/(\\d)(\\d{3})$/, '$1 $2') })" },
      { name: 'рубли округляются вместо отбрасывания', impl: 'make({ round: Math.round })' },
    ],
  }),
  hints: [
    'Пройди по спецификации: обычный случай, меньше рубля, ноль, отрицательное, большое число.',
    'Какой баг даст ответ «2,99 ₽» вместо «1,99 ₽»? Проверь копейки больше 50.',
    'Миллион — это два разделителя. Если проверять только тысячи, баг «разделитель один раз» не заметить.',
  ],
});

export const levelsQuiz = quiz({
  id: 'test-levels',
  question: 'Тест рендерит форму оплаты с настоящими хуками и стором, кликает «Оплатить», сеть замокана через MSW, проверяет текст чека. Какой это уровень?',
  options: [
    { text: 'Интеграционный', correct: true, explain: 'Несколько настоящих частей вместе (компонент, хуки, стор, fetch-код), замокана только внешняя граница — сеть. Именно таких тестов больше всего в «трофее».' },
    { text: 'Unit', explain: 'Unit-тест изолирует одну единицу: здесь вместе работают компонент, хуки и стор.' },
    { text: 'E2E', explain: 'E2E — настоящий браузер и настоящий бэкенд. Здесь сеть подменена, а окружение — эмуляция DOM.' },
  ],
});

export const flakyQuiz = quiz({
  id: 'test-value',
  question: 'Что из этого — НАСТОЯЩАЯ ценность тестов для команды? (несколько ответов)',
  options: [
    { text: 'Можно смело рефакторить: если поведение сломалось, тест покажет где', correct: true, explain: 'Главная ценность — скорость изменений без страха.' },
    { text: 'Исполняемая документация: тест показывает, как пользоваться кодом и какие крайние случаи учтены', correct: true, explain: 'В отличие от вики, тест не устаревает молча — он падает.' },
    { text: 'Сигнал о плохом дизайне: если код трудно протестировать, у него слишком много скрытых зависимостей', correct: true, explain: 'Боль при написании теста — обратная связь о связности кода.' },
    { text: 'Гарантия отсутствия багов', explain: 'Тесты показывают наличие багов, а не их отсутствие (Дейкстра). Они снижают риск, а не обнуляют его.' },
  ],
});
