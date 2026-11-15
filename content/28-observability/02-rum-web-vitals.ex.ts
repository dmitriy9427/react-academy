import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Определения и пороги Web Vitals — web.dev/articles/vitals (LCP ≤ 2,5 с, INP ≤ 200 мс, CLS ≤ 0,1; оценка по 75-му
// процентилю загрузок страницы, отдельно для мобильных и настольных). Форма метрики {name, value, rating, delta, id}, пороги
// [2500, 4000] / [200, 500] / [0.1, 0.25] и отправка через sendBeacon при visibilitychange — README библиотеки web-vitals.
// Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// Общий код: ближайший ранг и оценка. В задаче 3 он дан готовым.
const BASE_CODE = String.raw`
function percentile(values, p) {
  if (values.length === 0) return null;
  if (p < 0 || p > 100) throw new RangeError('p must be 0..100');
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p * sorted.length) / 100);
  return sorted[Math.max(0, rank - 1)];
}

const THRESHOLDS = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] };

function vitalsRating(name, value) {
  const t = THRESHOLDS[name];
  if (!t) throw new Error('unknown metric: ' + name);
  if (value <= t[0]) return 'good';
  if (value <= t[1]) return 'needs-improvement';
  return 'poor';
}
`;

// ---------------------------------------------------------------------------
// 1. percentile (J)
// ---------------------------------------------------------------------------

export const percentileExercise = exercise({
  id: 'obs-percentile',
  title: 'percentile: значение, которое не превышают p% измерений',
  level: 'J',
  starter: String.raw`
// Среднее по измерениям скорости врёт: один медленный телефон тянет его вверх, десять быстрых тянут вниз.
// Поэтому в Web Vitals смотрят ПРОЦЕНТИЛЬ: 75-й процентиль — значение, которое не превышают 75% измерений
// (а 25% хуже него).
//
// percentile(values, p) -> число или null
//   values — массив чисел (миллисекунды или баллы CLS), порядок любой;
//   p      — от 0 до 100.
//   Метод «ближайшего ранга»:
//     1) отсортировать по возрастанию (исходный массив НЕ менять!);
//     2) ранг = округлить вверх (p * n / 100), где n — число измерений. Считайте именно p * n / 100,
//        а не p / 100 * n (во втором случае 7 / 100 * 100 даёт 7.000000000000001 и ранг уезжает на единицу);
//     3) ответ — элемент с номером (ранг - 1), но не левее самого первого (при p = 0 ранг 0 → берём первый).
//   Пустой массив → null. p меньше 0 или больше 100 → бросить new RangeError('p must be 0..100').
//
// Пример: percentile([10, 20, 30, 40], 75): n = 4, ранг = ceil(75 * 4 / 100) = 3 → третий по порядку = 30.

function percentile(values, p) {
  return null;
}
`,
  solution: BASE_CODE.split('\nconst THRESHOLDS')[0] + '\n',
  tests: String.raw`
it('пример из условия', () => {
  expect(percentile([10, 20, 30, 40], 75)).toBe(30);
});
it('порядок входа не важен, исходный массив не меняется', () => {
  const a = [40, 10, 30, 20];
  expect(percentile(a, 75)).toBe(30);
  expect(a).toEqual([40, 10, 30, 20]);
});
it('ближайший ранг: ранг округляется вверх', () => {
  // n = 5, p = 75: 3.75 → ранг 4
  expect(percentile([1, 2, 3, 4, 5], 75)).toBe(4);
  // n = 3, p = 50: 1.5 → ранг 2
  expect(percentile([5, 1, 9], 50)).toBe(5);
});
it('p = 100 — максимум, p = 0 — минимум', () => {
  expect(percentile([7, 3, 9], 100)).toBe(9);
  expect(percentile([7, 3, 9], 0)).toBe(3);
});
it('ровно делится: p * n / 100 целое — берём именно этот ранг', () => {
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  expect(percentile(ten, 70)).toBe(7);
  expect(percentile(ten, 90)).toBe(9);
  expect(percentile(ten, 10)).toBe(1);
  expect(percentile(ten, 11)).toBe(2);
});
it('ранг считается без ошибки дробей: p * n / 100, а не p / 100 * n', () => {
  const hundred = Array.from({ length: 100 }, (_, i) => i + 1);
  // 7 / 100 * 100 = 7.000000000000001 → ранг 8; 7 * 100 / 100 = 7 → ранг 7
  expect(percentile(hundred, 7)).toBe(7);
  expect(percentile(hundred, 55)).toBe(55);
});
it('один элемент', () => {
  expect(percentile([42], 75)).toBe(42);
  expect(percentile([42], 1)).toBe(42);
});
it('числа сортируются как числа, а не как строки', () => {
  expect(percentile([100, 9, 20], 100)).toBe(100);
  expect(percentile([100, 9, 20], 34)).toBe(20);
});
it('среднее и процентиль различаются', () => {
  const v = [1000, 1000, 4500, 5000];
  expect(percentile(v, 75)).toBe(4500);
});
it('пустой массив → null, плохой p → RangeError', () => {
  expect(percentile([], 75)).toBe(null);
  expect(() => percentile([1], -1)).toThrow(RangeError);
  expect(() => percentile([1], 101)).toThrow(RangeError);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем процентиль', text: 'Среднее скрывает «хвост»: если 3 из 4 пользователей ждали по 1 с, а один 5 с, среднее — 2 с, «хорошо», но каждому четвёртому плохо. 75-й процентиль честно говорит: «у 75% пользователей не хуже, чем X».' },
      { title: 'Сортировка без порчи входа', text: 'Сначала копия: `[...values].sort((a, b) => a - b)`. Без `(a, b) => a - b` числа сортируются как строки (`100` встанет раньше `9`), а сортировка самого `values` испортит чужой массив.', code: 'const sorted = [...values].sort((a, b) => a - b);' },
      { title: 'Ранг', text: 'Ранг — «какой по счёту» элемент брать. Для 4 значений и p = 75: 75 × 4 / 100 = 3, значит третий. Если делится нечётно (3,75), округляем вверх: четвёртый.', code: 'const rank = Math.ceil((p * sorted.length) / 100);' },
      { title: 'Индекс и край', text: 'Индексы в массиве идут с нуля, поэтому берём `rank - 1`. При p = 0 ранг 0 и индекс -1 — этого элемента нет, берём первый: `Math.max(0, rank - 1)`.', code: 'return sorted[Math.max(0, rank - 1)];' },
    ],
    mistakes: [
      'Сортировать `values.sort()` без сравнителя: `[100, 9, 20]` превратится в `[100, 20, 9]`.',
      'Считать `p / 100 * n`: из-за дробей в двоичной записи ранг иногда выходит `7.000000000000001`, а `ceil` даёт 8.',
      'Вернуть среднее двух соседних значений: это другой метод (с интерполяцией); здесь берём реально измеренное значение.',
    ],
  },
  hints: ['Сначала отсортируйте копию массива сравнителем `(a, b) => a - b`.', 'Ранг: `Math.ceil(p * n / 100)`; индекс на единицу меньше.', 'Не забудьте пустой массив и p = 0.'],
});

// ---------------------------------------------------------------------------
// 2. vitalsRating (M)
// ---------------------------------------------------------------------------

export const vitalsRatingExercise = exercise({
  id: 'obs-vitals-rating',
  title: 'vitalsRating: хорошо, надо улучшить или плохо',
  level: 'M',
  starter: String.raw`
// У каждой метрики Web Vitals два порога: до первого — «хорошо» (good), до второго — «надо улучшить»
// (needs-improvement), дальше — «плохо» (poor).
//
//   LCP (время появления главного содержимого, мс):       [2500, 4000]
//   INP (задержка отклика на действия пользователя, мс):  [200, 500]
//   CLS (сдвиг вёрстки, число без единиц):                 [0.1, 0.25]
//
// vitalsRating(name, value) -> 'good' | 'needs-improvement' | 'poor'
//   значение РАВНО порогу относится к лучшей группе: LCP 2500 → good, LCP 4000 → needs-improvement;
//   неизвестное имя метрики → бросить new Error('unknown metric: ИМЯ');
//   отрицательное значение или NaN → бросить new RangeError('bad value').
//
// rateAll(metrics) -> то же, что metrics, но у каждой записи добавлено поле rating
//   metrics — массив { name, value, ... }; другие поля сохранить, входной массив и объекты не менять.
//
// Пример: vitalsRating('LCP', 3100) → 'needs-improvement'.

function vitalsRating(name, value) {
  return 'good';
}

function rateAll(metrics) {
  return metrics;
}
`,
  solution: String.raw`
const THRESHOLDS = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] };

function vitalsRating(name, value) {
  const t = THRESHOLDS[name];
  if (!t) throw new Error('unknown metric: ' + name);
  if (Number.isNaN(value) || value < 0) throw new RangeError('bad value');
  if (value <= t[0]) return 'good';
  if (value <= t[1]) return 'needs-improvement';
  return 'poor';
}

function rateAll(metrics) {
  return metrics.map((m) => ({ ...m, rating: vitalsRating(m.name, m.value) }));
}
`,
  tests: String.raw`
it('LCP: пороги включительно в лучшую группу', () => {
  expect(vitalsRating('LCP', 1200)).toBe('good');
  expect(vitalsRating('LCP', 2500)).toBe('good');
  expect(vitalsRating('LCP', 2501)).toBe('needs-improvement');
  expect(vitalsRating('LCP', 4000)).toBe('needs-improvement');
  expect(vitalsRating('LCP', 4001)).toBe('poor');
});
it('INP: 200 и 500', () => {
  expect(vitalsRating('INP', 200)).toBe('good');
  expect(vitalsRating('INP', 201)).toBe('needs-improvement');
  expect(vitalsRating('INP', 500)).toBe('needs-improvement');
  expect(vitalsRating('INP', 501)).toBe('poor');
});
it('CLS: дробные пороги 0.1 и 0.25', () => {
  expect(vitalsRating('CLS', 0)).toBe('good');
  expect(vitalsRating('CLS', 0.1)).toBe('good');
  expect(vitalsRating('CLS', 0.11)).toBe('needs-improvement');
  expect(vitalsRating('CLS', 0.25)).toBe('needs-improvement');
  expect(vitalsRating('CLS', 0.26)).toBe('poor');
});
it('нуль — допустимое значение', () => {
  expect(vitalsRating('INP', 0)).toBe('good');
});
it('одно и то же число оценивается по-разному для разных метрик', () => {
  expect(vitalsRating('LCP', 300)).toBe('good');
  expect(vitalsRating('INP', 300)).toBe('needs-improvement');
  expect(vitalsRating('CLS', 300)).toBe('poor');
});
it('ошибки: имя и значение', () => {
  expect(() => vitalsRating('FOO', 1)).toThrow('unknown metric: FOO');
  expect(() => vitalsRating('LCP', -1)).toThrow(RangeError);
  expect(() => vitalsRating('LCP', NaN)).toThrow(RangeError);
});
it('rateAll добавляет rating и сохраняет остальные поля', () => {
  const input = [
    { name: 'LCP', value: 3000, id: 'a', device: 'mobile' },
    { name: 'CLS', value: 0.05, id: 'b' },
  ];
  const copy = JSON.parse(JSON.stringify(input));
  const out = rateAll(input);
  expect(out).toEqual([
    { name: 'LCP', value: 3000, id: 'a', device: 'mobile', rating: 'needs-improvement' },
    { name: 'CLS', value: 0.05, id: 'b', rating: 'good' },
  ]);
  expect(input).toEqual(copy);
  expect(out[0]).not.toBe(input[0]);
});
it('rateAll на пустом массиве', () => {
  expect(rateAll([])).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Таблица порогов', text: 'Пороги — данные, а не `if`-ы. Словарь «имя → [хорошо до, плохо после]» делает добавление новой метрики одной строкой.', code: "const THRESHOLDS = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] };" },
      { title: 'Сначала проверки', text: 'Неизвестное имя (`THRESHOLDS[name]` равно `undefined`) и плохое значение отсекаем до сравнений. `Number.isNaN` нужен, потому что любое сравнение с `NaN` ложно, и без проверки `NaN` попало бы в «плохо».' },
      { title: 'Сравнения включительно', text: 'Граница относится к лучшей группе: `<=`. Именно так устроена библиотека `web-vitals`, и так прочитана фраза web.dev «2,5 секунды или меньше — хорошо».', code: "if (value <= t[0]) return 'good';\nif (value <= t[1]) return 'needs-improvement';\nreturn 'poor';" },
      { title: 'rateAll', text: '`map` с новым объектом `{ ...m, rating }` оставляет входные данные нетронутыми.' },
    ],
    mistakes: [
      'Писать `<` вместо `<=`: значение ровно 2500 мс окажется «надо улучшить», хотя по определению оно ещё «хорошо».',
      'Менять объекты входного массива (`m.rating = ...`): вызывающий код не ожидает, что его данные изменятся.',
      'Одинаковые пороги для всех метрик: 300 мс — хороший LCP, но плохой CLS по числу.',
    ],
  },
  hints: ['Вынесите пороги в объект и ищите по имени метрики.', 'Сравнивайте `<=`: граница принадлежит лучшей группе.', 'В rateAll верните новые объекты через spread.'],
});

// ---------------------------------------------------------------------------
// 3. aggregateVitals (M)
// ---------------------------------------------------------------------------

export const aggregateVitalsExercise = exercise({
  id: 'obs-aggregate-vitals',
  title: 'aggregateVitals: p75 и оценка по сегментам',
  level: 'M',
  starter:
    String.raw`
// Сервер получил поток измерений от пользователей. Каждое — { id, name, value, ...поля сегмента }, например
//   { id: 'v1-1', name: 'LCP', value: 2100, device: 'mobile', connection: '4g' }.
// Нужно свести их в таблицу: «для мобильных LCP на 75-м процентиле — 4500 мс, это плохо».
//
// aggregateVitals(events, segmentBy) -> { [сегмент]: { [метрика]: { count, p75, rating } } }
//   segmentBy — имя поля, по которому делим ('device', 'connection', ...);
//   сегмент — значение этого поля как строка; нет поля (undefined) → сегмент 'unknown';
//   ПОВТОРЫ: библиотека web-vitals может прислать одну метрику несколько раз (CLS растёт, пока человек листает).
//     Записи с одинаковым id — это одно измерение: берём ПОСЛЕДНЮЮ из них (в порядке массива);
//   count — сколько измерений (после схлопывания повторов), p75 — 75-й процентиль их value, rating — оценка p75.
//   Входные данные не менять. Пустой массив → {}.
//
// Функции percentile (ближайший ранг) и vitalsRating из прошлых задач ДАНЫ ниже. Допишите aggregateVitals.
` +
    BASE_CODE +
    String.raw`
function aggregateVitals(events, segmentBy) {
  return {};
}
`,
  solution:
    BASE_CODE +
    String.raw`
function aggregateVitals(events, segmentBy) {
  const lastById = new Map();
  for (const e of events) lastById.set(e.id, e);
  const groups = {};
  for (const e of lastById.values()) {
    const seg = e[segmentBy] === undefined ? 'unknown' : String(e[segmentBy]);
    groups[seg] = groups[seg] || {};
    groups[seg][e.name] = groups[seg][e.name] || [];
    groups[seg][e.name].push(e.value);
  }
  const out = {};
  for (const seg of Object.keys(groups)) {
    out[seg] = {};
    for (const name of Object.keys(groups[seg])) {
      const values = groups[seg][name];
      const p75 = percentile(values, 75);
      out[seg][name] = { count: values.length, p75, rating: vitalsRating(name, p75) };
    }
  }
  return out;
}
`,
  tests: String.raw`
let n = 0;
const ev = (name, value, extra) => ({ id: 'e' + ++n, name, value, ...extra });

it('p75, а не среднее: среднее выглядело бы лучше', () => {
  const events = [1000, 1000, 4500, 5000].map((v) => ev('LCP', v, { device: 'mobile' }));
  // среднее 2875 (needs-improvement), p75 = 4500 (poor)
  expect(aggregateVitals(events, 'device')).toEqual({
    mobile: { LCP: { count: 4, p75: 4500, rating: 'poor' } },
  });
});
it('сегменты и метрики считаются отдельно', () => {
  const events = [
    ev('LCP', 800, { device: 'desktop' }),
    ev('LCP', 900, { device: 'desktop' }),
    ev('INP', 150, { device: 'desktop' }),
    ev('LCP', 3000, { device: 'mobile' }),
    ev('CLS', 0.3, { device: 'mobile' }),
  ];
  expect(aggregateVitals(events, 'device')).toEqual({
    desktop: {
      LCP: { count: 2, p75: 900, rating: 'good' },
      INP: { count: 1, p75: 150, rating: 'good' },
    },
    mobile: {
      LCP: { count: 1, p75: 3000, rating: 'needs-improvement' },
      CLS: { count: 1, p75: 0.3, rating: 'poor' },
    },
  });
});
it('делить можно по любому полю', () => {
  const events = [ev('INP', 100, { connection: '4g' }), ev('INP', 600, { connection: '3g' })];
  expect(aggregateVitals(events, 'connection')).toEqual({
    '4g': { INP: { count: 1, p75: 100, rating: 'good' } },
    '3g': { INP: { count: 1, p75: 600, rating: 'poor' } },
  });
});
it('нет поля сегмента → unknown; значение приводится к строке', () => {
  const events = [ev('LCP', 1000, {}), ev('LCP', 2000, { dpr: 2 })];
  expect(aggregateVitals(events, 'dpr')).toEqual({
    unknown: { LCP: { count: 1, p75: 1000, rating: 'good' } },
    '2': { LCP: { count: 1, p75: 2000, rating: 'good' } },
  });
});
it('повторы с одним id схлопываются: берётся последний', () => {
  const events = [
    { id: 'p1', name: 'CLS', value: 0.02, device: 'mobile' },
    { id: 'p1', name: 'CLS', value: 0.08, device: 'mobile' },
    { id: 'p1', name: 'CLS', value: 0.4, device: 'mobile' },
    { id: 'p2', name: 'CLS', value: 0.05, device: 'mobile' },
  ];
  // после схлопывания: [0.4, 0.05]; n = 2, ранг ceil(1.5) = 2 → 0.4
  expect(aggregateVitals(events, 'device')).toEqual({
    mobile: { CLS: { count: 2, p75: 0.4, rating: 'poor' } },
  });
});
it('последний — по порядку в массиве, а не по значению', () => {
  const events = [
    { id: 'p1', name: 'CLS', value: 0.4, device: 'a' },
    { id: 'p1', name: 'CLS', value: 0.01, device: 'a' },
  ];
  expect(aggregateVitals(events, 'device').a.CLS).toEqual({ count: 1, p75: 0.01, rating: 'good' });
});
it('вход не меняется, пустой вход → {}', () => {
  const events = [ev('LCP', 5000, { device: 'm' }), ev('LCP', 100, { device: 'm' })];
  const copy = JSON.parse(JSON.stringify(events));
  aggregateVitals(events, 'device');
  expect(events).toEqual(copy);
  expect(aggregateVitals([], 'device')).toEqual({});
});
it('граница оценки: p75 ровно 2500 — good', () => {
  const events = [ev('LCP', 2500, { device: 'x' })];
  expect(aggregateVitals(events, 'device').x.LCP.rating).toBe('good');
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала повторы', text: 'Пройдите по массиву и запишите в `Map` по ключу `id`: поздняя запись затирает раннюю. После цикла в `Map` ровно по одному (последнему) измерению на `id`. Порядок вставки `Map` не важен: дальше значения сортируются.', code: 'const lastById = new Map();\nfor (const e of events) lastById.set(e.id, e);' },
      { title: 'Группы', text: 'Для каждого измерения вычислите сегмент (`unknown`, если поля нет) и положите `value` в массив `groups[сегмент][метрика]`.' },
      { title: 'Сводка', text: 'По каждой группе: `count` — длина массива, `p75` — `percentile(values, 75)`, `rating` — `vitalsRating(name, p75)`. Оценку выставляют по p75, а не по каждому измерению.' },
      { title: 'Почему так', text: 'Решение «оценить каждое измерение и посчитать долю плохих» — тоже бывает (CrUX показывает доли), но Google для итоговой оценки сайта берёт именно 75-й процентиль: он не ломается от единичных выбросов.' },
    ],
    mistakes: [
      'Считать среднее вместо p75: в тесте среднее LCP 2875 мс «лучше», чем реальные 4500 мс у четверти людей.',
      'Не схлопывать повторы: CLS, присланный пять раз за сеанс, превратит одного пользователя в пятерых.',
      'Смешивать метрики в одной выборке: p75 из LCP в миллисекундах и CLS в долях бессмыслен.',
    ],
  },
  hints: ['Сначала `Map`: `id` → последнее событие. Потом группируйте уже его значения.', 'Сегмент — `String(e[segmentBy])`, если поле есть; иначе `unknown`.', 'Готовые `percentile` и `vitalsRating` вызывайте как есть.'],
});

// ---------------------------------------------------------------------------
// 4. createVitalsCollector (S) — мини-клиент отправки
// ---------------------------------------------------------------------------

export const createVitalsCollectorExercise = exercise({
  id: 'obs-vitals-collector',
  title: '🔧 createVitalsCollector: очередь, повторы и отправка при уходе со страницы',
  level: 'S',
  starter: String.raw`
// Пишем мини-версию «клиента RUM» (RUM — real user monitoring, наблюдение за настоящими пользователями).
// Библиотека web-vitals вызывает ваш обработчик, когда метрика готова или изменилась. Отправлять каждое изменение отдельным
// запросом расточительно, поэтому метрики копят в очереди и отправляют ОДНОЙ пачкой, когда страница скрывается
// (человек закрыл вкладку или ушёл на другую — событие visibilitychange, состояние 'hidden'): тогда запрос шлют
// через navigator.sendBeacon, потому что обычный fetch при закрытии страницы могут оборвать.
//
// createVitalsCollector({ send, sampleRate, random, context, maxBatch }) -> { report, flush, onVisibilityChange, pending }
//   send(payload) — функция отправки (в браузере: payload => navigator.sendBeacon('/vitals', payload));
//                    возвращает false, если отправка не принята (sendBeacon так делает при переполнении очереди браузера);
//                    всё остальное (true, undefined) — успех;
//   sampleRate    — доля сеансов, которые отправляют данные, по умолчанию 1. Решение принимается ОДИН РАЗ при создании:
//                    sampled = random() < sampleRate. Не выбранный сеанс молчит целиком: report ничего не запоминает
//                    и возвращает false, flush не вызывает send. (Решать по каждому измерению нельзя: у выбранных сеансов
//                    остались бы только обрывки.) random по умолчанию — Math.random;
//   context       — объект с общими полями для каждой записи ({ page: '/cart', device: 'mobile' }), по умолчанию {};
//   maxBatch      — если в очереди накопилось столько записей, отправить сразу (как flush), по умолчанию Infinity.
//
//   report(metric) — metric { name, value, id, ... }. Запись с тем же id ЗАМЕНЯЕТ прежнюю (на её месте в очереди):
//                    CLS растёт, и отправить нужно последнее значение. Возвращает true, если запись принята.
//                    После добавления, если записей стало maxBatch или больше, вызывается flush().
//   flush()        — если очередь пуста: вернуть false и send не звать. Иначе payload — строка JSON.stringify(массив),
//                    где каждая запись = { ...context, ...metric } (поля метрики важнее контекста), порядок как в очереди.
//                    Вызвать send(payload). Если send вернул false — очередь СОХРАНИТЬ (повторим при следующем flush)
//                    и вернуть false; иначе очистить очередь и вернуть true.
//   onVisibilityChange(state) — если state === 'hidden', вызвать flush(); для 'visible' ничего не делать.
//   pending()      — сколько записей в очереди.

function createVitalsCollector(options) {
  return {
    report() { return false; },
    flush() { return false; },
    onVisibilityChange() {},
    pending() { return 0; },
  };
}
`,
  solution: String.raw`
function createVitalsCollector(options) {
  const { send, sampleRate = 1, random = Math.random, context = {}, maxBatch = Infinity } = options;
  const sampled = random() < sampleRate;
  let queue = [];

  function flush() {
    if (queue.length === 0) return false;
    const payload = JSON.stringify(queue.map((m) => ({ ...context, ...m })));
    const ok = send(payload) !== false;
    if (ok) queue = [];
    return ok;
  }

  function report(metric) {
    if (!sampled) return false;
    const i = queue.findIndex((m) => m.id === metric.id);
    if (i >= 0) queue[i] = { ...metric };
    else queue.push({ ...metric });
    if (queue.length >= maxBatch) flush();
    return true;
  }

  return {
    report,
    flush,
    onVisibilityChange(state) {
      if (state === 'hidden') flush();
    },
    pending() {
      return queue.length;
    },
  };
}
`,
  tests: String.raw`
function make(opts) {
  const sent = [];
  const send = (p) => { sent.push(JSON.parse(p)); return true; };
  const collector = createVitalsCollector({ send, ...opts });
  return { c: collector, sent };
}
const lcp = { name: 'LCP', value: 2100, id: 'v1-1' };
const cls = { name: 'CLS', value: 0.05, id: 'v1-2' };

it('до скрытия страницы ничего не отправляется', () => {
  const { c, sent } = make();
  c.report(lcp);
  c.report(cls);
  expect(sent).toEqual([]);
  expect(c.pending()).toBe(2);
});
it('visible не отправляет, hidden отправляет одной пачкой по порядку', () => {
  const { c, sent } = make();
  c.report(lcp);
  c.report(cls);
  c.onVisibilityChange('visible');
  expect(sent).toEqual([]);
  c.onVisibilityChange('hidden');
  expect(sent).toEqual([[lcp, cls]]);
  expect(c.pending()).toBe(0);
});
it('payload — строка JSON с массивом', () => {
  let raw;
  const c = createVitalsCollector({ send: (p) => { raw = p; } });
  c.report(lcp);
  c.flush();
  expect(typeof raw).toBe('string');
  expect(JSON.parse(raw)).toEqual([lcp]);
});
it('после отправки очередь пуста, повторный hidden ничего не шлёт', () => {
  const { c, sent } = make();
  c.report(lcp);
  c.onVisibilityChange('hidden');
  c.onVisibilityChange('hidden');
  expect(sent.length).toBe(1);
  expect(c.flush()).toBe(false);
});
it('пустая очередь: flush возвращает false и send не вызывается', () => {
  let calls = 0;
  const c = createVitalsCollector({ send: () => { calls++; return true; } });
  expect(c.flush()).toBe(false);
  expect(calls).toBe(0);
});
it('повтор с тем же id заменяет запись на её месте', () => {
  const { c, sent } = make();
  c.report({ name: 'CLS', value: 0.01, id: 'a' });
  c.report({ name: 'LCP', value: 1000, id: 'b' });
  c.report({ name: 'CLS', value: 0.2, id: 'a' });
  expect(c.pending()).toBe(2);
  c.flush();
  expect(sent[0]).toEqual([
    { name: 'CLS', value: 0.2, id: 'a' },
    { name: 'LCP', value: 1000, id: 'b' },
  ]);
});
it('после отправки тот же id начинает новую запись', () => {
  const { c, sent } = make();
  c.report({ name: 'CLS', value: 0.1, id: 'a' });
  c.flush();
  c.report({ name: 'CLS', value: 0.3, id: 'a' });
  c.flush();
  expect(sent).toEqual([[{ name: 'CLS', value: 0.1, id: 'a' }], [{ name: 'CLS', value: 0.3, id: 'a' }]]);
});
it('context добавляется к каждой записи; поля метрики важнее', () => {
  const { c, sent } = make({ context: { page: '/cart', device: 'mobile' } });
  c.report(lcp);
  c.report({ name: 'CLS', value: 0, id: 'z', device: 'desktop' });
  c.flush();
  expect(sent[0]).toEqual([
    { page: '/cart', device: 'mobile', ...lcp },
    { page: '/cart', device: 'desktop', name: 'CLS', value: 0, id: 'z' },
  ]);
});
it('отказ send: очередь остаётся, следующий flush повторяет', () => {
  let accept = false;
  const got = [];
  const c = createVitalsCollector({ send: (p) => { got.push(JSON.parse(p)); return accept ? true : false; } });
  c.report(lcp);
  expect(c.flush()).toBe(false);
  expect(c.pending()).toBe(1);
  c.report(cls);
  accept = true;
  expect(c.flush()).toBe(true);
  expect(got.length).toBe(2);
  expect(got[1]).toEqual([lcp, cls]);
  expect(c.pending()).toBe(0);
});
it('undefined из send — тоже успех', () => {
  const c = createVitalsCollector({ send: () => undefined });
  c.report(lcp);
  expect(c.flush()).toBe(true);
  expect(c.pending()).toBe(0);
});
it('maxBatch: отправка сразу, когда набралось нужное число', () => {
  const { c, sent } = make({ maxBatch: 2 });
  c.report(lcp);
  expect(sent.length).toBe(0);
  c.report(cls);
  expect(sent).toEqual([[lcp, cls]]);
  expect(c.pending()).toBe(0);
});
it('maxBatch: замена по id не увеличивает очередь', () => {
  const { c, sent } = make({ maxBatch: 2 });
  c.report({ name: 'CLS', value: 0.01, id: 'a' });
  c.report({ name: 'CLS', value: 0.02, id: 'a' });
  c.report({ name: 'CLS', value: 0.03, id: 'a' });
  expect(sent.length).toBe(0);
  expect(c.pending()).toBe(1);
});
it('sampleRate: решение один раз при создании, random зовётся один раз', () => {
  let calls = 0;
  const sent = [];
  const c = createVitalsCollector({ send: (p) => sent.push(p), sampleRate: 0.5, random: () => { calls++; return 0.49; } });
  c.report(lcp);
  c.report(cls);
  c.flush();
  expect(calls).toBe(1);
  expect(sent.length).toBe(1);
});
it('не выбранный сеанс молчит целиком', () => {
  const sent = [];
  const c = createVitalsCollector({ send: (p) => sent.push(p), sampleRate: 0.5, random: () => 0.5 });
  expect(c.report(lcp)).toBe(false);
  expect(c.pending()).toBe(0);
  c.onVisibilityChange('hidden');
  expect(c.flush()).toBe(false);
  expect(sent).toEqual([]);
});
it('sampleRate: random строго меньше доли; 1 — всегда, 0 — никогда', () => {
  const mk = (rate, r) => {
    const c = createVitalsCollector({ send: () => true, sampleRate: rate, random: () => r });
    return c.report(lcp);
  };
  expect(mk(1, 0.999999)).toBe(true);
  expect(mk(0, 0)).toBe(false);
  expect(mk(0.3, 0.3)).toBe(false);
  expect(mk(0.3, 0.29)).toBe(true);
});
it('report возвращает true, и запись копируется: правка исходного объекта не влияет', () => {
  const { c, sent } = make();
  const m = { name: 'CLS', value: 0.1, id: 'a' };
  expect(c.report(m)).toBe(true);
  m.value = 9;
  c.flush();
  expect(sent[0][0].value).toBe(0.1);
});
it('два коллектора не мешают друг другу', () => {
  const a = make();
  const b = make();
  a.c.report(lcp);
  expect(b.c.pending()).toBe(0);
  b.c.flush();
  expect(b.sent).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранит коллектор', text: 'Очередь записей `queue`, решение `sampled` (принятое один раз) и настройки. Всё внутри `createVitalsCollector`, поэтому два коллектора независимы.' },
      { title: 'Выбор сеанса один раз', text: '`sampled = random() < sampleRate` считаем при создании. Тогда у выбранного сеанса данные целые, а у остальных нет ничего. Строгое `<` нужно, чтобы при `sampleRate = 0` не прошёл даже `random() = 0`.' },
      { title: 'report и замена по id', text: 'Ищем запись с тем же `id`: нашли — заменяем на месте (последнее значение CLS важнее), не нашли — добавляем. Клонируем запись `{ ...metric }`: вызывающий код может поменять свой объект позже.', code: 'const i = queue.findIndex((m) => m.id === metric.id);\nif (i >= 0) queue[i] = { ...metric };\nelse queue.push({ ...metric });' },
      { title: 'flush', text: 'Пусто — выходим, не вызывая `send`. Иначе строим строку JSON, где каждая запись — `{ ...context, ...m }` (поля метрики побеждают). Очередь очищаем только если `send` не вернул `false`: при отказе данные остаются до следующей попытки.', code: 'const ok = send(payload) !== false;\nif (ok) queue = [];' },
      { title: 'visibilitychange и maxBatch', text: '`onVisibilityChange` вызывает `flush` только для `hidden`. `maxBatch` проверяем после добавления: замена по `id` длину очереди не меняет, значит, отправку не вызывает.' },
    ],
    mistakes: [
      'Решать про выборку при каждом `report`: из выбранных сеансов часть измерений потеряется.',
      'Очищать очередь до отправки или при отказе `send`: данные пропадут.',
      'Добавлять повтор с тем же `id` новой записью: CLS придёт пять раз, и сервер посчитает его как пять пользователей.',
      'Отправлять в `beforeunload`/`unload`: на мобильных эти события часто не приходят вовсе. Надёжнее `visibilitychange` со статусом `hidden`.',
    ],
  },
  hints: ['Состояние (`queue`, `sampled`) заведите внутри функции; методы верните объектом.', 'В `report` сначала проверьте `sampled`, затем найдите запись по `id`.', 'В `flush` очищайте очередь только после успешного `send` (`!== false`).'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const p75Quiz = quiz({
  id: 'obs-p75-quiz',
  level: 'M',
  question:
    'На странице LCP по 100 загрузкам: 80 загрузок по 1,5 с и 20 загрузок по 8 с. Среднее — 2,8 с. Команда говорит: «p75 хороший, среднее около порога — всё в порядке». Что верно?',
  options: [
    {
      text: 'Здесь p75 = 1,5 с (75-я из 100 отсортированных загрузок ещё в быстрой группе), оценка «хорошо», но у каждого пятого пользователя 8 секунд. Один p75 такой хвост не покажет, поэтому смотрят и p95, и долю плохих загрузок; а среднее (2,8 с) здесь вообще ничего не значит: такого времени нет ни у одного человека.',
      correct: true,
      explain: 'Проценты считаются по загрузкам: 75% быстрее порога — формально «хорошо». Но 20% пользователей ждут по 8 с. p75 выбран как компромисс, нечувствительный к единичным выбросам; для хвоста нужны p95/p99 и доля «плохих».',
    },
    { text: 'Среднее лучше p75: оно учитывает все измерения.', explain: 'Именно поэтому оно и плохо: два совершенно разных мира (1,5 с и 8 с) склеиваются в 2,8 с, которого никто не видел.' },
    { text: 'p75 здесь 8 с, потому что максимум самый важный.', explain: 'p75 — значение на трёхчетвертном месте отсортированного ряда, а не максимум. Максимум — это p100.' },
    { text: 'Считать надо только по быстрым загрузкам: медленные — это ошибки измерения.', explain: 'Медленные загрузки — это реальные люди (слабый телефон, плохая сеть). Их выбрасывать нельзя.' },
  ],
});

export const beaconQuiz = quiz({
  id: 'obs-beacon-quiz',
  level: 'M',
  question: 'Как надёжнее всего отправить накопленные метрики, когда пользователь закрывает вкладку?',
  options: [
    {
      text: 'Слушать `visibilitychange`, и при `document.visibilityState === \'hidden\'` отправить пачку через `navigator.sendBeacon(url, данные)`.',
      correct: true,
      explain: '`sendBeacon` ставит отправку в очередь браузера, и она переживает закрытие страницы. `visibilitychange` приходит и на мобильных, где `unload` и `beforeunload` часто не срабатывают (так советует README библиотеки web-vitals).',
    },
    { text: 'Слушать `unload` и вызывать там синхронный `XMLHttpRequest`.', explain: 'Синхронный запрос блокирует закрытие, а `unload` на мобильных браузерах ненадёжен; такой способ ещё и ломает быстрый возврат на страницу (bfcache).' },
    { text: 'Отправлять `fetch` на каждое изменение метрики.', explain: 'Много лишних запросов (CLS меняется десятки раз), а последний запрос при закрытии вкладки всё равно может оборваться.' },
    { text: 'Отправлять раз в минуту по таймеру.', explain: 'Пользователь, который закрыл вкладку через 20 секунд, не пришлёт ничего; LCP и CLS как раз финальны к моменту ухода.' },
  ],
});

export const labFieldQuiz = quiz({
  id: 'obs-lab-field-quiz',
  level: 'S',
  question:
    'Lighthouse в CI показывает 98 баллов производительности, а в полевых данных (Search Console) страница «плохая» по INP. Как это возможно и что делать?',
  options: [
    {
      text: 'Lighthouse запускает один искусственный загруз на заданном «среднем» устройстве и без действий пользователя, поэтому INP он не измеряет (вместо него смотрит TBT — Total Blocking Time, время блокировки главного потока при загрузке). В поле INP считается по реальным кликам, на разных телефонах и сетях. Нужны оба: лабораторный замер — быстрая проверка в CI, полевой (RUM) — правда о пользователях; INP надо искать в поле и воспроизводить в DevTools.',
      correct: true,
      explain: 'Так сказано в статье web.dev о Web Vitals: лабораторные инструменты не измеряют INP, нет ввода пользователя; поле и лаборатория дополняют друг друга. TBT — лишь приближение.',
    },
    { text: 'Search Console врёт: Lighthouse точнее, он же свежее.', explain: 'Lighthouse — одна синтетическая загрузка. Поле — тысячи реальных. На вопрос «как у людей» отвечает поле.' },
    { text: 'Нужно просто запускать Lighthouse чаще.', explain: 'Много одинаковых синтетических загрузок не добавят того, чего в них нет: действий пользователя и разнообразия устройств.' },
    { text: 'INP важен только на мобильных, а Lighthouse запускают на десктопе.', explain: 'Lighthouse по умолчанию эмулирует мобильный телефон; дело не в устройстве, а в том, что нет реального ввода. Оценка INP по web.dev идёт отдельно для мобильных и настольных.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const vitalsLab = lab({
  id: 'obs-vitals-lab',
  title: 'Свой приёмник Web Vitals: пачка из браузера и p75 против среднего',
  level: 'M',
  goal: 'Поднять маленький сервер на Node.js, который принимает пачки метрик (как это делает RUM-сервис), отправить ему измерения командой curl, как это сделал бы sendBeacon, и сравнить p75 со средним. Затем (по желанию) увидеть настоящие LCP и CLS своей страницы в консоли браузера.',
  requires: ['Node.js 22+', 'curl (есть в macOS, Linux и Windows 10+)'],
  steps: [
    {
      title: 'Сервер-приёмник',
      text: 'Файл `vitals-server.mjs`: принимает `POST /vitals` с массивом метрик и складывает в память; `GET /report` считает по каждой метрике среднее и p75 (метод ближайшего ранга, как в задаче `percentile`). Запусти его в отдельном окне терминала и оставь работать.',
      file: {
        path: 'vitals-server.mjs',
        code: `import http from 'node:http';

const store = new Map(); // id -> последнее измерение

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p * sorted.length) / 100);
  return sorted[Math.max(0, rank - 1)];
}

http
  .createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/vitals') {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        for (const m of JSON.parse(body)) store.set(m.id, m);
        res.writeHead(204).end();
      });
      return;
    }
    if (req.url === '/report') {
      const byName = {};
      for (const m of store.values()) (byName[m.name] ||= []).push(m.value);
      const lines = Object.entries(byName).map(([name, values]) => {
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        return name + ' n=' + values.length + ' mean=' + mean + ' p75=' + percentile(values, 75);
      });
      res.end(lines.join('\\n') + '\\n');
      return;
    }
    res.writeHead(404).end();
  })
  .listen(4318, () => console.log('listening on http://localhost:4318'));`,
      },
      commands: `
node vitals-server.mjs
`,
      expected: 'В окне терминала напечатано `listening on http://localhost:4318`, команда не завершается. Остальные команды выполняй в другом окне терминала, в той же папке.',
      hints: ['Если порт 4318 занят, поменяй число в файле и в командах curl.'],
    },
    {
      title: 'Отправим пачку, как sendBeacon',
      text: 'Четыре пользователя прислали LCP: три быстрых и один очень медленный. Пятый прислал одну и ту же запись дважды (повтор с тем же `id`, как у CLS): сервер хранит по `id` последнее значение, поэтому повтор не размножит измерение.',
      commands: `
curl -s -X POST localhost:4318/vitals -d '[{"id":"a","name":"LCP","value":1000},{"id":"b","name":"LCP","value":1000},{"id":"c","name":"LCP","value":4500},{"id":"d","name":"LCP","value":5000}]'
curl -s -X POST localhost:4318/vitals -d '[{"id":"e","name":"CLS","value":0.02},{"id":"e","name":"CLS","value":0.3}]'
curl -s localhost:4318/report
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды (отчёт):',
        rules: [
          { re: '^LCP n=4 mean=2875 p75=4500$', fail: 'Для LCP ожидается `n=4 mean=2875 p75=4500`: четыре значения 1000, 1000, 4500, 5000. Если n другое, возможно, команда отправки выполнилась дважды (в этом случае `id` заменяют, n не растёт); проверь сами числа.' },
          { re: '^CLS n=1 mean=0\\.3 p75=0\\.3$', fail: 'Для CLS ожидается `n=1 mean=0.3 p75=0.3`: две записи с `id` e схлопнулись, осталась последняя (0.3).' },
        ],
        reject: [{ re: 'Failed to connect|Connection refused|Could not resolve', fail: 'Сервер не запущен: в другом окне выполни `node vitals-server.mjs`.' }],
        sample: `LCP n=4 mean=2875 p75=4500
CLS n=1 mean=0.3 p75=0.3`,
      },
      hints: ['Средняя 2875 — это (1000 + 1000 + 4500 + 5000) / 4. Ни у кого нет такого LCP: поэтому оценивают по p75.'],
    },
    {
      title: 'Вывод: среднее и p75',
      text: 'Сравни числа из отчёта с порогами web.dev: LCP хороший до 2500 мс, плохой выше 4000 мс.',
      check: {
        type: 'question',
        question: 'Среднее LCP в отчёте — 2875 мс, p75 — 4500 мс. Что показывает p75, чего не видно по среднему?',
        options: [
          { text: 'По среднему LCP «надо улучшить» (между 2500 и 4000), а p75 = 4500 мс — «плохо»: четверть пользователей ждёт около 4,5 с и дольше. Среднее смазало хвост.', correct: true, explain: 'Именно поэтому Web Vitals оценивают по 75-му процентилю загрузок: он ближе к опыту тех, кому хуже всех, и не ломается от единичных выбросов.' },
          { text: 'p75 всегда ближе к среднему, чем максимум.', explain: 'Дело не в близости к среднему: p75 и среднее отвечают на разные вопросы. p75 — «насколько плохо у четверти пользователей».' },
          { text: 'p75 показывает самое быстрое измерение.', explain: 'Самое быстрое — минимум (p0). p75 — значение на трёхчетвертном месте отсортированного ряда.' },
        ],
      },
    },
    {
      title: 'По желанию: настоящие метрики страницы в браузере',
      text: 'Открой любую свою страницу в Chrome, F12 → Console. Вставь код ниже: `PerformanceObserver` подписывается на записи браузера о самой большой отрисованной картинке или тексте (LCP) и о сдвигах вёрстки (CLS). Это то, на чём построена библиотека `web-vitals`; она ещё умеет учитывать окна сдвигов, скрытые вкладки и INP. Шаг не проверяется автоматически: значения зависят от страницы и устройства. Код запущен в Chrome 152 на example.com: LCP около 200–300 мс (элемент `P`), CLS 0,007 без действий и 0,056 после вставки сверху блока высотой 300 px.',
      commands: `
// вставь целиком в консоль браузера, потом пролистай страницу
new PerformanceObserver((list) => {
  const last = list.getEntries().at(-1);
  console.log('LCP кандидат, мс:', Math.round(last.startTime), last.element);
}).observe({ type: 'largest-contentful-paint', buffered: true });

let cls = 0;
new PerformanceObserver((list) => {
  for (const e of list.getEntries()) if (!e.hadRecentInput) cls += e.value;
  console.log('CLS (простая сумма, без окон):', cls.toFixed(3));
}).observe({ type: 'layout-shift', buffered: true });
`,
      expected: 'Сразу появится одна строка «LCP кандидат»: благодаря `buffered: true` все записи, накопленные до вставки кода, приходят одной пачкой, а код печатает последнюю из них — текущий LCP. Новая строка придёт, только если позже отрисуется элемент крупнее (например, догрузится картинка); после первого клика или нажатия клавиши кандидатов больше не будет. Строка CLS появится, если вёрстка уже сдвигалась (даже от подмены шрифта — тогда число маленькое, около 0,01), и будет добавляться при новых сдвигах во время прокрутки. Если строки CLS нет, сдвигов не было — для CLS это хорошо.',
      hints: ['`buffered: true` отдаёт записи, которые произошли до вставки кода: иначе пришлось бы перезагружать страницу с уже вставленным кодом.'],
    },
  ],
  cleanup: `# останови сервер (Ctrl+C в его окне) и удали файл
rm vitals-server.mjs`,
});
