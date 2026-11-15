import { exercise, quiz } from '../../src/data/types';

export const currentStage = exercise({
  id: 'sdi-current-stage',
  title: 'На каком этапе вы должны быть сейчас',
  level: 'J',
  starter: `
// plan — этапы ответа по порядку: [{ stage: 'requirements', minutes: 5 }, { stage: 'architecture', minutes: 8 }, ...].
// currentStage(minute, plan) возвращает имя этапа, на который выпадает минута minute (целое число от начала интервью).
// Этап занимает отрезок [начало, начало + minutes): начало включается, конец — нет.
//   plan 5 + 8 + 7: минуты 0–4 — первый этап, 5–12 — второй, 13–19 — третий.
// Минута до начала (меньше 0) — null. Минута на конце плана и дальше — строка 'time-up'.
function currentStage(minute, plan) {
  return null;
}
`,
  solution: `
function currentStage(minute, plan) {
  if (minute < 0) return null;
  let start = 0;
  for (const item of plan) {
    if (minute < start + item.minutes) return item.stage;
    start += item.minutes;
  }
  return 'time-up';
}
`,
  tests: `
const plan = [
  { stage: 'requirements', minutes: 5 },
  { stage: 'architecture', minutes: 8 },
  { stage: 'data', minutes: 7 },
  { stage: 'interface', minutes: 10 },
  { stage: 'optimizations', minutes: 15 },
];

it('начало интервью — требования', () => {
  expect(currentStage(0, plan)).toBe('requirements');
  expect(currentStage(4, plan)).toBe('requirements');
});

it('граница этапа: конец отрезка уже следующий этап', () => {
  expect(currentStage(5, plan)).toBe('architecture');
  expect(currentStage(12, plan)).toBe('architecture');
  expect(currentStage(13, plan)).toBe('data');
  expect(currentStage(20, plan)).toBe('interface');
  expect(currentStage(30, plan)).toBe('optimizations');
});

it('последняя минута плана и время вышло', () => {
  expect(currentStage(44, plan)).toBe('optimizations');
  expect(currentStage(45, plan)).toBe('time-up');
  expect(currentStage(100, plan)).toBe('time-up');
});

it('до начала — null', () => {
  expect(currentStage(-1, plan)).toBeNull();
});

it('работает с другим планом', () => {
  expect(currentStage(2, [{ stage: 'a', minutes: 2 }, { stage: 'b', minutes: 2 }])).toBe('b');
  expect(currentStage(0, [])).toBe('time-up');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Надо знать не только общий план на 45 минут, но и «где я должен быть на минуте 27». Это самый простой инструмент самоконтроля: посмотрел на часы — понял, не опаздываешь ли.' },
      { title: 'Идея', text: 'Храним, где **начинается** текущий этап (`start`). Минута попадает в этап, если она **меньше** конца этапа (`start + minutes`). Если не попала — сдвигаем `start` на длину этапа и смотрим следующий.' },
      { title: 'Код', text: 'Цикл по этапам, в конце — `time-up`.', code: `let start = 0;\nfor (const item of plan) {\n  if (minute < start + item.minutes) return item.stage;\n  start += item.minutes;\n}\nreturn 'time-up';` },
      { title: 'Границы', text: 'Минута 5 — уже второй этап: первый этап — это минуты 0, 1, 2, 3, 4 (пять штук). Поэтому сравнение строгое `<`, а не `<=`. Отрицательную минуту проверяем отдельно, до цикла.' },
    ],
    mistakes: ['Сравнение `<=` вместо `<`: минута 5 попадёт в первый этап, и все границы сдвинутся на одну минуту.', 'Забыть `time-up` в конце: после цикла функция вернёт `undefined`.', 'Проверять минуту относительно длины этапа, а не накопленного начала: второй этап начинается не с нуля.'],
  },
  hints: ['Заведи переменную `start` — минута, с которой начинается текущий этап. Сначала она 0.', 'Минута попадает в этап, когда `minute < start + item.minutes`.', 'Если ни один этап не подошёл — вернуть `time-up`.'],
});

export const allocateMinutes = exercise({
  id: 'sdi-allocate-minutes',
  title: 'Раздать минуты по весам',
  level: 'M',
  starter: `
// Интервью могут назначить на 30, 45 или 60 минут. Хочется держать те же пропорции между этапами.
// allocateMinutes(total, stages): stages — [{ stage, weight }], weight — доля этапа (число > 0).
// Вернуть [{ stage, minutes }] в том же порядке: minutes — ЦЕЛЫЕ, сумма всех minutes ровно total.
//
// Как делить (метод наибольших остатков):
//   1. точная доля этапа = weight * total / (сумма всех weight);
//   2. каждому этапу — целая часть доли (вниз);
//   3. нераспределённые минуты (total минус сумма целых частей) — по одной тем, у кого остаток доли
//      (дробная часть) больше; при равных остатках — тому, кто раньше в списке.
function allocateMinutes(total, stages) {
  return stages.map((s) => ({ stage: s.stage, minutes: 0 }));
}
`,
  solution: `
function allocateMinutes(total, stages) {
  const sum = stages.reduce((acc, s) => acc + s.weight, 0);
  const rows = stages.map((s, index) => {
    const exact = s.weight * total;
    return { stage: s.stage, index, minutes: Math.floor(exact / sum), rest: exact % sum };
  });
  let left = total - rows.reduce((acc, r) => acc + r.minutes, 0);
  const byRest = [...rows].sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const r of byRest) {
    if (left === 0) break;
    r.minutes += 1;
    left -= 1;
  }
  return rows.map((r) => ({ stage: r.stage, minutes: r.minutes }));
}
`,
  tests: `
const radio = [
  { stage: 'requirements', weight: 5 },
  { stage: 'architecture', weight: 8 },
  { stage: 'data', weight: 7 },
  { stage: 'interface', weight: 10 },
  { stage: 'optimizations', weight: 15 },
];
const minutes = (r) => r.map((x) => x.minutes);

it('когда веса равны минутам — без изменений', () => {
  expect(minutes(allocateMinutes(45, radio))).toEqual([5, 8, 7, 10, 15]);
});

it('30 минут: остатки получают этапы с большей дробной частью', () => {
  expect(minutes(allocateMinutes(30, radio))).toEqual([3, 5, 5, 7, 10]);
});

it('при равных остатках лишняя минута — тому, кто раньше', () => {
  const eq = [{ stage: 'a', weight: 1 }, { stage: 'b', weight: 1 }, { stage: 'c', weight: 1 }];
  expect(minutes(allocateMinutes(10, eq))).toEqual([4, 3, 3]);
  expect(minutes(allocateMinutes(11, eq))).toEqual([4, 4, 3]);
  const four = [1, 2, 3, 4].map((n) => ({ stage: 's' + n, weight: 1 }));
  expect(minutes(allocateMinutes(6, four))).toEqual([2, 2, 1, 1]);
  const five = [1, 2, 3, 4, 5].map((n) => ({ stage: 's' + n, weight: 1 }));
  expect(minutes(allocateMinutes(7, five))).toEqual([2, 2, 1, 1, 1]);
});

it('сохраняет имена и порядок', () => {
  expect(allocateMinutes(45, radio).map((x) => x.stage)).toEqual(radio.map((x) => x.stage));
});

it('сумма всегда равна total, минуты целые', () => {
  for (let total = 0; total <= 70; total++) {
    const res = allocateMinutes(total, radio);
    expect(res.reduce((a, x) => a + x.minutes, 0)).toBe(total);
    expect(res.every((x) => Number.isInteger(x.minutes) && x.minutes >= 0)).toBe(true);
  }
});

it('0 минут — нули', () => {
  expect(minutes(allocateMinutes(0, radio))).toEqual([0, 0, 0, 0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема', text: 'Если просто округлить доли, сумма может не сойтись: для 30 минут получится `3, 5, 5, 7, 10` — тут сошлось, а для другого числа дало бы 29 или 31. Нужен способ раздать остаток честно.' },
      { title: 'Целые части и остатки', text: 'Для каждого этапа считаем `weight * total` и делим на сумму весов. Целая часть — гарантированные минуты, остаток от деления — «насколько этапу не хватило до следующей минуты». Остаток считаем в **целых числах** (`%`), без дробных, чтобы не мешала погрешность `0.1 + 0.2`.', code: `const exact = s.weight * total;\nminutes: Math.floor(exact / sum),\nrest: exact % sum` },
      { title: 'Раздать остаток', text: 'Сколько минут осталось раздать: `total` минус сумма целых частей. Это число всегда меньше количества этапов. Сортируем этапы по остатку (больше — раньше; при равенстве — по номеру в списке) и даём по одной минуте.' },
      { title: 'Вернуть в исходном порядке', text: 'Сортировали копию `byRest`, а объекты в ней те же, что в `rows`, поэтому `rows` уже обновлён и порядок исходный.' },
    ],
    mistakes: ['`Math.round` для каждой доли: сумма не равна `total`.', 'Сортировать сам массив `rows`: порядок этапов в ответе собьётся.', 'Дробные остатки: из-за погрешности «равные» остатки окажутся чуть разными, и тест на равенство упадёт.'],
  },
  hints: ['Сначала раздай каждому `Math.floor(weight * total / sum)` и посчитай, сколько минут осталось.', 'Остаток этапа — `(weight * total) % sum`.', 'Отсортируй копию массива по остатку (по убыванию), при равенстве по исходному номеру, и добавь по минуте первым `left` этапам.'],
});

export const feedEstimate = exercise({
  id: 'sdi-feed-estimate',
  title: '🐞 Грубая оценка веса ленты',
  level: 'M',
  kind: 'bug',
  starter: `
// В начале ответа на system design считают грубые цифры, чтобы выбор был обоснованным.
// feedEstimate({ jsonKbPerPost, imageKbPerPost, postsPerPage, pagesViewed }) возвращает:
//   jsonMb  — сколько МБ JSON скачает пользователь за сессию,
//   imageMb — сколько МБ картинок,
//   bottleneck — 'images' или 'json' (чего больше; при равенстве — 'images'),
//   needsLazyImages — true, если картинок больше 10 МБ (условный бюджет), тогда нужна ленивая загрузка.
// В МБ: 1 МБ = 1000 КБ. За сессию пользователь просмотрел pagesViewed страниц по postsPerPage постов.
// БАГ: ответ для «открыл ленту и пролистал десять страниц» почему-то выходит как для одной страницы.
function feedEstimate({ jsonKbPerPost, imageKbPerPost, postsPerPage, pagesViewed }) {
  const jsonMb = (jsonKbPerPost * postsPerPage) / 1000;
  const imageMb = (imageKbPerPost * postsPerPage) / 1000;
  return {
    jsonMb,
    imageMb,
    bottleneck: imageMb >= jsonMb ? 'images' : 'json',
    needsLazyImages: imageMb > 10,
  };
}
`,
  solution: `
function feedEstimate({ jsonKbPerPost, imageKbPerPost, postsPerPage, pagesViewed }) {
  const posts = postsPerPage * pagesViewed;
  const jsonMb = (jsonKbPerPost * posts) / 1000;
  const imageMb = (imageKbPerPost * posts) / 1000;
  return {
    jsonMb,
    imageMb,
    bottleneck: imageMb >= jsonMb ? 'images' : 'json',
    needsLazyImages: imageMb > 10,
  };
}
`,
  tests: `
it('10 страниц по 20 постов: 200 постов, 0.6 МБ JSON и 30 МБ картинок', () => {
  const r = feedEstimate({ jsonKbPerPost: 3, imageKbPerPost: 150, postsPerPage: 20, pagesViewed: 10 });
  expect(r.jsonMb).toBeCloseTo(0.6);
  expect(r.imageMb).toBeCloseTo(30);
  expect(r.bottleneck).toBe('images');
  expect(r.needsLazyImages).toBe(true);
});

it('одна страница — картинок мало, ленивая загрузка не нужна', () => {
  const r = feedEstimate({ jsonKbPerPost: 3, imageKbPerPost: 150, postsPerPage: 20, pagesViewed: 1 });
  expect(r.imageMb).toBeCloseTo(3);
  expect(r.needsLazyImages).toBe(false);
});

it('бюджет 10 МБ: ровно 10 — ещё не нужна, больше — нужна', () => {
  const base = { jsonKbPerPost: 1, imageKbPerPost: 100, postsPerPage: 10 };
  expect(feedEstimate({ ...base, pagesViewed: 10 }).needsLazyImages).toBe(false);
  expect(feedEstimate({ ...base, pagesViewed: 11 }).needsLazyImages).toBe(true);
});

it('лёгкие картинки и тяжёлый JSON: узкое место — JSON', () => {
  const r = feedEstimate({ jsonKbPerPost: 200, imageKbPerPost: 20, postsPerPage: 10, pagesViewed: 5 });
  expect(r.jsonMb).toBeCloseTo(10);
  expect(r.imageMb).toBeCloseTo(1);
  expect(r.bottleneck).toBe('json');
});

it('при равенстве — картинки', () => {
  const r = feedEstimate({ jsonKbPerPost: 50, imageKbPerPost: 50, postsPerPage: 10, pagesViewed: 2 });
  expect(r.bottleneck).toBe('images');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что должно получиться', text: 'Пример из урока: 20 постов на странице, 10 страниц — это 200 постов. JSON: `3 КБ * 200 = 600 КБ = 0.6 МБ`. Картинки: `150 КБ * 200 = 30 000 КБ = 30 МБ`. Вывод: узкое место — картинки.' },
      { title: 'Найди расхождение', text: 'Запусти заготовку на этом примере. Картинок выходит 3 МБ, а не 30: функция считает только `postsPerPage` постов, то есть одну страницу. Параметр `pagesViewed` в расчёте вообще не участвует.' },
      { title: 'Исправление', text: 'Сначала посчитай, сколько постов просмотрено за сессию, и считай от этого числа.', code: `const posts = postsPerPage * pagesViewed;` },
      { title: 'Почему это важно на интервью', text: 'С ошибкой в 10 раз вывод «ленивая загрузка не нужна» был бы неверным, а весь дальнейший ответ строится на цифрах. Всегда проговаривайте единицы и откуда число: «20 постов на странице, 10 страниц, значит 200».' },
    ],
    mistakes: ['Считать вес одной страницы и называть его весом сессии.', 'Путать КБ и МБ (делить на 1024 в одном месте и на 1000 в другом): цифры нужны грубые, но единые.', 'Сравнивать `>=` с бюджетом: граница «ровно 10 МБ» относится к «ещё не нужна».'],
  },
  hints: ['Запусти пример из условия руками: сколько постов за сессию? Сколько получилось в функции?', 'Параметр `pagesViewed` объявлен, но нигде не используется.', 'Посчитай `posts = postsPerPage * pagesViewed` и подставь вместо `postsPerPage` в обе формулы.'],
});

export const reviewAnswer = exercise({
  id: 'sdi-review-answer',
  title: '🔧 Разбор хода ответа',
  level: 'S',
  starter: `
// Мини-версия «записи интервью»: по журналу, что кандидат делал в какие минуты, найти типичные провалы.
//
// plan  — [{ stage, minutes }]: этапы по порядку и сколько минут отведено каждому.
// log   — [{ stage, minute }]: кандидат НАЧАЛ этап stage на минуте minute. Записи идут по времени.
//         Этап длится до начала следующей записи, последний — до total (конец интервью).
//         К этапу можно вернуться: тогда в журнале будет вторая запись о нём, а время суммируется.
// total — длина интервью в минутах.
//
// reviewAnswer(log, plan, total) возвращает объект:
//   skipped     — этапы плана, которых в журнале нет совсем (в порядке плана);
//   jumpedAhead — этапы, которые начали, когда какой-то ЕЩЁ БОЛЕЕ РАННИЙ этап плана ни разу не начинали
//                 (например, оптимизации до модели данных). Каждый этап — один раз, в порядке появления в журнале;
//   overtime    — [{ stage, spent, limit }] для этапов, где потрачено больше, чем отведено (в порядке плана);
//   ok          — true, если skipped, jumpedAhead и overtime пустые.
//
// План решения:
//   1. пройди по журналу и для каждой записи вычисли длительность (до следующей записи или до total);
//      сложи длительности по этапам в объект spent;
//   2. skipped — этапы плана, которых нет в spent;
//   3. jumpedAhead — идёшь по журналу и ведёшь множество уже начатых этапов; у записи смотришь все этапы плана
//      ДО неё по порядку — все ли они в множестве;
//   4. overtime — сравни spent и minutes из плана.
function reviewAnswer(log, plan, total) {
  return { skipped: [], jumpedAhead: [], overtime: [], ok: false };
}
`,
  solution: `
function reviewAnswer(log, plan, total) {
  const order = plan.map((p) => p.stage);
  const spent = {};
  log.forEach((entry, i) => {
    const end = i + 1 < log.length ? log[i + 1].minute : total;
    spent[entry.stage] = (spent[entry.stage] || 0) + (end - entry.minute);
  });
  const skipped = order.filter((stage) => !(stage in spent));

  const seen = new Set();
  const jumpedAhead = [];
  for (const entry of log) {
    const idx = order.indexOf(entry.stage);
    const earlierMissing = order.slice(0, idx).some((stage) => !seen.has(stage));
    if (earlierMissing && !jumpedAhead.includes(entry.stage)) jumpedAhead.push(entry.stage);
    seen.add(entry.stage);
  }

  const overtime = plan
    .filter((p) => (spent[p.stage] || 0) > p.minutes)
    .map((p) => ({ stage: p.stage, spent: spent[p.stage], limit: p.minutes }));

  return { skipped, jumpedAhead, overtime, ok: !skipped.length && !jumpedAhead.length && !overtime.length };
}
`,
  tests: `
const plan = [
  { stage: 'requirements', minutes: 5 },
  { stage: 'architecture', minutes: 8 },
  { stage: 'data', minutes: 7 },
  { stage: 'interface', minutes: 10 },
  { stage: 'optimizations', minutes: 15 },
];

it('идеальный ход по плану', () => {
  const log = [
    { stage: 'requirements', minute: 0 },
    { stage: 'architecture', minute: 5 },
    { stage: 'data', minute: 13 },
    { stage: 'interface', minute: 20 },
    { stage: 'optimizations', minute: 30 },
  ];
  expect(reviewAnswer(log, plan, 45)).toEqual({ skipped: [], jumpedAhead: [], overtime: [], ok: true });
});

it('затянули требования: перерасход считается по этапу', () => {
  const log = [
    { stage: 'requirements', minute: 0 },
    { stage: 'architecture', minute: 12 },
    { stage: 'data', minute: 20 },
    { stage: 'interface', minute: 27 },
    { stage: 'optimizations', minute: 37 },
  ];
  const r = reviewAnswer(log, plan, 45);
  expect(r.overtime).toEqual([{ stage: 'requirements', spent: 12, limit: 5 }]);
  expect(r.skipped).toEqual([]);
  expect(r.jumpedAhead).toEqual([]);
  expect(r.ok).toBe(false);
});

it('пропустили модель данных: интерфейс и оптимизации «забежали вперёд»', () => {
  const log = [
    { stage: 'requirements', minute: 0 },
    { stage: 'architecture', minute: 5 },
    { stage: 'interface', minute: 13 },
    { stage: 'optimizations', minute: 23 },
  ];
  const r = reviewAnswer(log, plan, 45);
  expect(r.skipped).toEqual(['data']);
  expect(r.jumpedAhead).toEqual(['interface', 'optimizations']);
  expect(r.overtime).toEqual([{ stage: 'optimizations', spent: 22, limit: 15 }]);
  expect(r.ok).toBe(false);
});

it('оптимизации с самого начала', () => {
  const log = [{ stage: 'optimizations', minute: 0 }, { stage: 'requirements', minute: 20 }];
  const r = reviewAnswer(log, plan, 45);
  expect(r.jumpedAhead).toEqual(['optimizations']);
  expect(r.skipped).toEqual(['architecture', 'data', 'interface']);
});

it('возврат к этапу суммирует время и не считается прыжком вперёд', () => {
  const log = [
    { stage: 'requirements', minute: 0 },
    { stage: 'architecture', minute: 3 },
    { stage: 'requirements', minute: 9 },
    { stage: 'architecture', minute: 11 },
    { stage: 'data', minute: 16 },
    { stage: 'interface', minute: 23 },
    { stage: 'optimizations', minute: 33 },
  ];
  const r = reviewAnswer(log, plan, 45);
  expect(r.jumpedAhead).toEqual([]);
  expect(r.overtime).toEqual([{ stage: 'architecture', spent: 11, limit: 8 }]);
});

it('ровно впритык к лимиту — не перерасход; результаты в порядке плана', () => {
  const log = [
    { stage: 'requirements', minute: 0 },
    { stage: 'architecture', minute: 5 },
    { stage: 'data', minute: 13 },
    { stage: 'interface', minute: 20 },
    { stage: 'optimizations', minute: 30 },
  ];
  expect(reviewAnswer(log, plan, 45).overtime).toEqual([]);
  const r = reviewAnswer(log, plan, 60);
  expect(r.overtime).toEqual([{ stage: 'optimizations', spent: 30, limit: 15 }]);
});

it('пустой журнал: все этапы пропущены', () => {
  const r = reviewAnswer([], plan, 45);
  expect(r.skipped).toEqual(plan.map((p) => p.stage));
  expect(r.ok).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Мини-версия того, что делает про себя хороший интервьюер: смотрит, в каком порядке и за сколько вы прошли этапы. Написав функцию, вы заодно запоминаете, какие три провала встречаются чаще всего: пропуск этапа, прыжок вперёд и перерасход времени.' },
      { title: 'Сколько потрачено', text: 'Запись журнала означает «начал этап на минуте N». Длительность — разница с началом следующей записи, а у последней — с `total`. Складываем в объект `spent`, потому что к этапу можно вернуться.', code: `const end = i + 1 < log.length ? log[i + 1].minute : total;\nspent[entry.stage] = (spent[entry.stage] || 0) + (end - entry.minute);` },
      { title: 'Пропущено и «прыжок вперёд»', text: 'Пропущенный этап — тот, которого нет в `spent`. Прыжок вперёд — запись, перед которой не все более ранние этапы плана уже начинались. Хранить нужно множество `seen`: после проверки записи этап в него добавляется.' },
      { title: 'Перерасход и ok', text: 'Перерасход — `spent` строго больше `minutes`. Идём по `plan`, а не по журналу: так результат в порядке плана. Итоговый `ok` — всё три списка пусты.' },
    ],
    mistakes: ['Считать «прыжком вперёд» любой переход не на соседний этап: возврат назад и повтор этапа — нормальная работа.', 'Не добавлять этап в `seen` после проверки: возврат к нему потом покажется прыжком.', 'Идти по журналу вместо плана при подсчёте перерасхода: порядок в ответе собьётся, а повторные записи дадут дубли.'],
  },
  hints: ['Сначала `spent`: для каждой записи конец — начало следующей, у последней — `total`.', 'Для прыжка: `order.slice(0, idx).some((s) => !seen.has(s))`, где `idx` — номер этапа записи в плане.', 'Не забудь добавить этап в `seen` после проверки и не дублировать этап в `jumpedAhead`.'],
});

export const firstMinutesQuiz = quiz({
  id: 'sdi-first-minutes-quiz',
  level: 'J',
  question: 'Интервьюер говорит: «Спроектируйте фронтенд ленты новостей». Что лучше всего сделать в первые минуты?',
  options: [
    { text: 'Задать несколько вопросов о требованиях и вслух записать ответы, а также то, что не делаем', correct: true, explain: 'Так вы фиксируете «контракт» на оставшиеся 40 минут и показываете, что не стартуете наугад. Интервьюер часто специально формулирует задачу размыто.' },
    { text: 'Сразу нарисовать архитектуру: клиент, API, кэш, CDN', explain: 'Без требований непонятно, нужен ли вообще кэш и какой. Рисунок получится «по шаблону», и интервьюер увидит, что вы не слушаете задачу.' },
    { text: 'Начать с оптимизаций: виртуализация, предзагрузка, сервис-воркер', explain: 'Оптимизации идут последними: они стоят сложности, а без требований и модели данных оптимизировать нечего.' },
    { text: 'Спросить, какой фреймворк использовать, и ждать ответа', explain: 'Вопрос про инструмент — не про требования. Выбор технологии вы обосновываете сами позже, и ждать разрешения не нужно.' },
  ],
});

export const timeTroubleQuiz = quiz({
  id: 'sdi-time-trouble-quiz',
  level: 'M',
  question: 'Прошло 30 из 45 минут, а вы только заканчиваете модель данных: интерфейс и оптимизации не начинали. Что делать?',
  options: [
    { text: 'Сказать вслух, что времени осталось мало, и быстро пройти интерфейс; из оптимизаций назвать две-три самые важные и сказать, что остальное обсудили бы дальше', correct: true, explain: 'Вы показываете самоконтроль и приоритеты. Интервьюеру важно увидеть, что вы знаете про оптимизации и умеете выбирать главное, а не что вы успели всё.' },
    { text: 'Молча ускориться и надеяться, что получится успеть всё', explain: 'Интервьюер не видит ваших мыслей. Молчаливая спешка выглядит как потеря контроля, а торопливый текст обычно содержит ошибки.' },
    { text: 'Вернуться к архитектуре и улучшить её, пока модель данных не идеальна', explain: 'Перфекционизм на раннем этапе — главная причина, почему не хватает времени. Незавершённый ответ оценивается ниже, чем цельный и чуть менее проработанный.' },
    { text: 'Пропустить интерфейс и сразу перейти к оптимизациям, они интереснее', explain: 'Интерфейс — контракт между клиентом и сервером, без него остальное висит в воздухе. Пропускают обычно то, что интересно меньше, но это и есть основа.' },
  ],
});

export const tradeoffQuiz = quiz({
  id: 'sdi-tradeoff-quiz',
  level: 'M',
  question: 'Вы предложили для ленты новостей обычные запросы с курсором. Интервьюер: «А почему не WebSocket?». Какой ответ сильнее?',
  options: [
    { text: 'Для ленты запись «сервер → клиент» нужна редко, а читаем мы страницами. Обычные запросы проще масштабировать и кэшировать. Для новых постов достаточно опроса раз в минуту; WebSocket добавил бы, если бы требовались мгновенные обновления', correct: true, explain: 'Назван выбор, причина, цена альтернативы и условие, при котором решение изменилось бы. Это формула сильного ответа на «почему так».' },
    { text: 'WebSocket сложный, я его плохо знаю', explain: 'Честность хороша, но ответ ничего не говорит про задачу. Интервьюер хочет услышать рассуждение о требованиях, а не о ваших навыках.' },
    { text: 'WebSocket вообще устарел, сейчас так не делают', explain: 'Это неверно: WebSocket используют в чатах, редакторах, биржах. Ответ без аргументов и с категоричным ложным утверждением — худший вариант.' },
    { text: 'Хорошо, давайте заменю на WebSocket', explain: 'Менять решение при первом вопросе — значит показать, что вы его не обдумывали. Вопрос «почему» — просьба обосновать, а не требование изменить.' },
  ],
});
