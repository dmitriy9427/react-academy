import { exercise, quiz } from '../../src/data/types';

export const rateP75 = exercise({
  id: 'perf-rate-p75',
  title: 'p75 и оценка метрики',
  level: 'J',
  starter: `
// percentile75(values) — 75-й перцентиль методом ближайшего ранга:
//   отсортировать по возрастанию (исходный массив не менять!),
//   взять элемент с индексом ceil(0.75 * n) - 1. Пустой массив → null.
//
// rate(value, [good, poor]) — оценка, как в web-vitals:
//   value <= good → 'good', value <= poor → 'needs-improvement', иначе 'poor'.
//
// rateP75(values, thresholds) → { p75, rating } (для пустой выборки rating = null).
//
// Пороги: LCP [2500, 4000] мс, INP [200, 500] мс, CLS [0.1, 0.25].

function percentile75(values) {
  return values[0] ?? null;
}

function rate(value, thresholds) {
  return 'good';
}

function rateP75(values, thresholds) {
  return { p75: null, rating: null };
}
`,
  solution: `
function percentile75(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(0.75 * sorted.length) - 1];
}

function rate(value, [good, poor]) {
  if (value <= good) return 'good';
  if (value <= poor) return 'needs-improvement';
  return 'poor';
}

function rateP75(values, thresholds) {
  const p75 = percentile75(values);
  return { p75, rating: p75 === null ? null : rate(p75, thresholds) };
}
`,
  tests: `
const LCP = [2500, 4000];
const CLS = [0.1, 0.25];

it('p75 по ближайшему рангу', () => {
  expect(percentile75([1, 2, 3, 4])).toBe(3);
  expect(percentile75([10, 20, 30, 40, 50])).toBe(40);
  expect(percentile75([7])).toBe(7);
  expect(percentile75([])).toBe(null);
});

it('сортирует числа как числа и не мутирует вход', () => {
  const v = [900, 100, 3000, 20];
  expect(percentile75(v)).toBe(900);
  expect(v).toEqual([900, 100, 3000, 20]);
});

it('границы порогов включительно', () => {
  expect(rate(2500, LCP)).toBe('good');
  expect(rate(2501, LCP)).toBe('needs-improvement');
  expect(rate(4000, LCP)).toBe('needs-improvement');
  expect(rate(4001, LCP)).toBe('poor');
  expect(rate(0.1, CLS)).toBe('good');
  expect(rate(0.3, CLS)).toBe('poor');
});

it('rateP75: медиана хорошая, а p75 — нет', () => {
  const lcp = [1200, 1500, 1800, 2100, 2600, 3900, 4500, 5200];
  expect(rateP75(lcp, LCP)).toEqual({ p75: 3900, rating: 'needs-improvement' });
});

it('rateP75 на пустой выборке', () => {
  expect(rateP75([], LCP)).toEqual({ p75: null, rating: null });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем p75',
        text: 'Web Vitals оцениваются не по среднему и не по медиане, а по **75-му перцентилю** реальных визитов: страница «хорошая», если хорошо у трёх из четырёх пользователей. Среднее тянут выбросы, медиана прячет медленную четверть.',
      },
      {
        title: 'Копия и числовая сортировка',
        text: '`sort()` мутирует массив и по умолчанию сравнивает строки (`"100" < "20"`). Поэтому копия через spread и компаратор `a - b`.',
        code: `const sorted = [...values].sort((a, b) => a - b);`,
      },
      {
        title: 'Ближайший ранг',
        text: 'Ранг `ceil(0.75 * n)` — это номер с единицы, индекс на 1 меньше. Для 4 значений: ceil(3) − 1 = 2 → третий элемент.',
        code: `return sorted[Math.ceil(0.75 * sorted.length) - 1];`,
      },
      {
        title: 'Пороги включительно',
        text: 'В web-vitals «хорошо» — это `<= good`, «плохо» — строго `> poor`. LCP ровно 2500 мс — ещё good.',
        code: `if (value <= good) return 'good';
if (value <= poor) return 'needs-improvement';
return 'poor';`,
      },
    ],
    mistakes: [
      '`values.sort()` без компаратора: 1000 окажется раньше 200, и перцентиль будет случайным.',
      'Сортировка без копии портит выборку вызывающего кода.',
      'Строгое `<` на границе: метрика ровно на пороге получит худшую оценку, чем в CrUX и Lighthouse.',
    ],
  },
  hints: ['Для [1, 2, 3, 4] ответ 3: ceil(0.75 · 4) = 3, индекс 2.', 'Деструктурируй пороги: `rate(value, [good, poor])`.'],
});

export const cls = exercise({
  id: 'perf-cls-windows',
  title: 'CLS по окнам сессии',
  level: 'S',
  starter: `
// entries — записи layout-shift в порядке startTime:
//   { startTime: мс, value: число, hadRecentInput: boolean }
//
// Сдвиги группируются в «окна сессии»: следующий сдвиг попадает в текущее окно, если
//   - с предыдущего сдвига прошло меньше 1000 мс, И
//   - с первого сдвига окна прошло меньше 5000 мс.
// Иначе начинается новое окно. Сдвиги с hadRecentInput: true (≤ 500 мс после ввода
// пользователя) ожидаемы и не учитываются вовсе — ни в сумме, ни для окон.
//
// CLS = максимальная сумма value по окнам (нет сдвигов → 0).

function computeCLS(entries) {
  return entries.reduce((sum, e) => sum + e.value, 0);
}
`,
  solution: `
function computeCLS(entries) {
  let best = 0;
  let sum = 0;
  let first = -Infinity;
  let prev = -Infinity;
  for (const e of entries) {
    if (e.hadRecentInput) continue;
    if (e.startTime - prev < 1000 && e.startTime - first < 5000) {
      sum += e.value;
    } else {
      sum = e.value;
      first = e.startTime;
    }
    prev = e.startTime;
    best = Math.max(best, sum);
  }
  return best;
}
`,
  tests: `
const s = (startTime, value, hadRecentInput = false) => ({ startTime, value, hadRecentInput });

it('нет сдвигов → 0', () => {
  expect(computeCLS([])).toBe(0);
});

it('близкие сдвиги складываются в одно окно', () => {
  expect(computeCLS([s(100, 0.05), s(600, 0.05), s(1500, 0.02)])).toBeCloseTo(0.12);
});

it('пауза ≥ 1 с начинает новое окно, берётся максимум', () => {
  expect(computeCLS([s(0, 0.1), s(500, 0.05), s(1500, 0.2)])).toBeCloseTo(0.2);
  expect(computeCLS([s(0, 0.1), s(1000, 0.05)])).toBeCloseTo(0.1);
});

it('окно не длиннее 5 с, даже если сдвиги идут часто', () => {
  const entries = [];
  for (let t = 0; t <= 6000; t += 500) entries.push(s(t, 0.01));
  // в окно попадают 0, 500, ..., 4500 (10 штук); 5000 открывает новое
  expect(computeCLS(entries)).toBeCloseTo(0.1);
});

it('сдвиги после ввода не считаются и не продлевают окно', () => {
  expect(computeCLS([s(0, 0.05), s(700, 0.5, true), s(1400, 0.05)])).toBeCloseTo(0.05);
});

it('сценарий из визуализации', () => {
  expect(computeCLS([s(2100, 0.02), s(3400, 0.21), s(4200, 0.12)])).toBeCloseTo(0.33);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему окна',
        text: 'Раньше CLS суммировал все сдвиги за жизнь страницы — долгие SPA получали огромные числа. С 2021 года берут **худшее окно сессии**: всплеск сдвигов, разделённых паузами меньше секунды, длиной до 5 секунд.',
      },
      {
        title: 'Пропускаем ожидаемые сдвиги',
        text: 'Если пользователь только что кликнул (раскрыл аккордеон), сдвиг ожидаем. Браузер ставит `hadRecentInput`, и такие записи выкидываются до любых расчётов — иначе они «склеили» бы соседние окна.',
        code: `if (e.hadRecentInput) continue;`,
      },
      {
        title: 'Продолжить окно или начать новое',
        text: 'Два условия сразу: близко к предыдущему **и** окно ещё короче 5 с. Начальные `-Infinity` гарантируют, что первый сдвиг откроет окно.',
        code: `if (e.startTime - prev < 1000 && e.startTime - first < 5000) {
  sum += e.value;
} else {
  sum = e.value;
  first = e.startTime;
}
prev = e.startTime;`,
      },
      {
        title: 'Максимум по окнам',
        text: 'После каждого сдвига обновляем лучший результат — так не нужен отдельный проход в конце.',
        code: `best = Math.max(best, sum);`,
      },
    ],
    mistakes: [
      'Сумма всех сдвигов — старое определение CLS, штрафует долгоживущие страницы.',
      'Забыть условие на 5 с: при сдвигах каждые полсекунды окно растёт бесконечно.',
      'Обновлять `prev` для сдвигов с `hadRecentInput` — они начинают связывать окна, которые должны быть раздельными.',
    ],
  },
  hints: [
    'Храни три числа: сумму текущего окна, время его первого сдвига и время предыдущего сдвига.',
    'Начальные значения времени — `-Infinity`, тогда первый сдвиг всегда открывает окно.',
  ],
});

export const inp = exercise({
  id: 'perf-inp',
  title: 'INP по событиям взаимодействий',
  level: 'S',
  starter: `
// entries — записи Event Timing: { interactionId, name, duration } (мс).
// Одно взаимодействие (тап, клик, нажатие клавиши) порождает несколько событий
// (pointerdown, pointerup, click) с одинаковым interactionId.
// interactionId === 0 — событие не является взаимодействием (scroll, mousemove), пропускаем.
//
// INP:
//   1. длительность взаимодействия = максимум duration среди его событий;
//   2. отсортировать взаимодействия по убыванию;
//   3. на каждые 50 взаимодействий отбросить одно худшее:
//      индекс = min(floor(count / 50), count - 1);
//   4. нет взаимодействий → null.

function computeINP(entries) {
  return Math.max(...entries.map((e) => e.duration));
}
`,
  solution: `
function computeINP(entries) {
  const byId = new Map();
  for (const e of entries) {
    if (!e.interactionId) continue;
    byId.set(e.interactionId, Math.max(byId.get(e.interactionId) ?? 0, e.duration));
  }
  const durations = [...byId.values()].sort((a, b) => b - a);
  if (durations.length === 0) return null;
  const i = Math.min(Math.floor(durations.length / 50), durations.length - 1);
  return durations[i];
}
`,
  tests: `
const ev = (interactionId, duration, name = 'click') => ({ interactionId, name, duration });

it('нет взаимодействий → null', () => {
  expect(computeINP([])).toBe(null);
  expect(computeINP([ev(0, 300, 'scroll')])).toBe(null);
});

it('события одного взаимодействия — берётся максимум, а не сумма', () => {
  const e = [ev(1, 40, 'pointerdown'), ev(1, 120, 'pointerup'), ev(1, 120, 'click')];
  expect(computeINP(e)).toBe(120);
});

it('меньше 50 взаимодействий — худшее', () => {
  expect(computeINP([ev(1, 80), ev(2, 350), ev(3, 120), ev(0, 900, 'scroll')])).toBe(350);
});

it('на каждые 50 взаимодействий один выброс отбрасывается', () => {
  const e = [];
  for (let i = 1; i <= 120; i++) e.push(ev(i, 50));
  e.push(ev(200, 900), ev(201, 700), ev(202, 400));
  // 123 взаимодействия → floor(123 / 50) = 2 → третье по величине
  expect(computeINP(e)).toBe(400);
});

it('ровно 50 взаимодействий — второе по величине', () => {
  const e = [];
  for (let i = 1; i <= 48; i++) e.push(ev(i, 30));
  e.push(ev(100, 600), ev(101, 250));
  expect(computeINP(e)).toBe(250);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что меряет INP',
        text: 'INP заменил FID в 2024 году. FID мерил только задержку **первого** ввода, INP — полное время от ввода до следующего кадра (задержка + обработчики + отрисовка) **почти худшего** взаимодействия за визит.',
      },
      {
        title: 'Группировка по interactionId',
        text: 'Клик — это pointerdown, pointerup и click с общим `interactionId`. Их длительности перекрываются (каждая — до одного и того же кадра), поэтому берём максимум, а не сумму. Нулевой id — не взаимодействие.',
        code: `if (!e.interactionId) continue;
byId.set(e.interactionId, Math.max(byId.get(e.interactionId) ?? 0, e.duration));`,
      },
      {
        title: 'Сортировка по убыванию',
        text: 'Нужен «почти максимум», поэтому сортируем от худшего к лучшему.',
        code: `const durations = [...byId.values()].sort((a, b) => b - a);`,
      },
      {
        title: 'Отбросить выбросы',
        text: 'На длинной сессии один случайный фриз (сборка мусора, вкладка в фоне) не должен определять метрику: на каждые 50 взаимодействий пропускается одно худшее. `min` защищает от выхода за массив.',
        code: `const i = Math.min(Math.floor(durations.length / 50), durations.length - 1);
return durations[i];`,
      },
    ],
    mistakes: [
      'Суммировать события одного клика — INP завысится в 2–3 раза.',
      'Учитывать события с `interactionId: 0`: прокрутка и движения мыши не взаимодействия.',
      'Всегда брать максимум: на долгой сессии метрика станет заложником единичного выброса.',
    ],
  },
  hints: ['`Map` от interactionId к максимальной длительности.', 'Для 123 взаимодействий индекс floor(123 / 50) = 2.'],
});

export const lcpQuiz = quiz({
  id: 'perf-lcp-quiz',
  level: 'M',
  question: 'LCP-элемент страницы — большая картинка героя. Что реально ускорит LCP?',
  code: `<link rel="stylesheet" href="/app.css">
<!-- в app.css: .hero { background-image: url(/hero.jpg) } -->
<div class="hero"></div>
<img src="/hero-photo.jpg" loading="lazy" alt="…">`,
  options: [
    {
      text: 'Заменить фоновую картинку на `<img>` в HTML (или добавить `<link rel="preload" as="image">`)',
      correct: true,
      explain: 'Фон из CSS браузер находит только после загрузки и разбора стилей. `<img>` в разметке видит сканер предзагрузки сразу.',
    },
    {
      text: 'Убрать `loading="lazy"` у картинки над сгибом',
      correct: true,
      explain: 'Ленивая загрузка ждёт раскладки, чтобы понять, видна ли картинка, — для героя это чистая задержка.',
    },
    {
      text: 'Добавить `fetchpriority="high"` картинке героя',
      correct: true,
      explain: 'По умолчанию картинки стартуют с низким приоритетом и повышаются только после раскладки. Подсказка сразу ставит её в очередь первой.',
    },
    {
      text: 'Отдать AVIF/WebP с `srcset` и `sizes` под ширину экрана',
      correct: true,
      explain: 'Меньше байт — короче загрузка. На телефоне не нужна картинка шириной 2400 px.',
    },
    {
      text: 'Указать `width` и `height` у картинки',
      explain: 'Это лечит CLS: место резервируется заранее. На время загрузки размеры не влияют.',
    },
    {
      text: 'Рендерить картинку на клиенте через `React.lazy`, чтобы не блокировать первый экран',
      explain: 'Наоборот: картинка появится только после загрузки JS и чанка — LCP станет хуже.',
    },
  ],
});
