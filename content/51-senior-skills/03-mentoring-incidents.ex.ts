import { exercise, quiz } from '../../src/data/types';

export const blamelessQuiz = quiz({
  id: 'career-blameless-quiz',
  level: 'M',
  question: 'Какая формулировка в разборе инцидента соответствует blameless-подходу? (несколько ответов)',
  options: [
    { text: '«Деплой прошёл без прогона миграции на копии данных: в процессе не было такого шага, а чек-лист релиза его не требовал»', correct: true, explain: 'Описано, какое условие системы допустило сбой. Из этого вытекают действия: добавить шаг в процесс, проверку в CI.' },
    { text: '«Алгоритм повторных запросов у клиента не ограничивал число попыток, и при сбое сервера нагрузка выросла втрое — мы не видели этого в нагрузочных тестах»', correct: true, explain: 'Причина — свойство системы и пробел в проверках, а не чьё-то имя. Такой разбор приводит к конкретному исправлению.' },
    { text: '«Вася не проверил миграцию и уронил базу — нужно провести с ним беседу»', explain: 'Здесь виновный назначен, а условия, при которых любой мог ошибиться, остались нетронутыми. В следующий раз ошибку просто спрячут.' },
    { text: '«Причина: человеческий фактор. Действие: быть внимательнее»', explain: '«Внимательность» не проверяется и не масштабируется. Ищите, почему ошибка была возможна и почему её не поймали раньше.' },
  ],
});

export const influenceQuiz = quiz({
  id: 'career-influence-quiz',
  level: 'S',
  question: 'Вы хотите внедрить в команде ещё одной группы единый подход к обработке ошибок, но руководить ими не можете. С чего начать?',
  options: [
    { text: 'Найти общую боль (например, непонятные ошибки у пользователей), показать цифры, предложить небольшой пилот в одном модуле и описать результат в RFC', correct: true, explain: 'Влияние без полномочий строится на пользе для другой стороны, доверии и маленьких шагах. Пилот снижает риск для них и даёт доказательства.' },
    { text: 'Написать в общий чат, что у них «неправильно», и приложить ссылку на статью', explain: 'Критика без понимания их контекста вызывает защиту, а не интерес. Сначала поймите, что для них важно.' },
    { text: 'Пожаловаться руководителю и попросить обязать команду', explain: 'Приказ даёт формальное согласие без вовлечённости, а доверие страдает. Эскалация нужна, когда есть риск для бизнеса, но не как первый шаг.' },
    { text: 'Тихо переписать их код в своём форке и прислать огромный PR', explain: 'Без договорённости такой PR не прочтут и не примут. Изменения без владельцев не приживаются.' },
  ],
});

export const incidentTimesExercise = exercise({
  id: 'career-incident-times',
  title: 'incidentTimes: метрики инцидента',
  level: 'J',
  starter: `
// Три ключевые метрики инцидента из четырёх отметок времени (минуты).
// incidentTimes({ start, detected, mitigated, resolved }) -> { ttd, ttm, ttr }
//   • start — когда начался сбой, detected — когда его заметили (алерт или пользователь),
//     mitigated — когда пользователям стало лучше (откат, отключение функции), resolved — когда устранена причина;
//   • ttd = detected - start (время до обнаружения), ttm = mitigated - start (до смягчения), ttr = resolved - start (до устранения);
//   • отметки должны идти по неубыванию, все — конечные числа; иначе Error('bad times').
function incidentTimes(t) {
  return { ttd: 0, ttm: 0, ttr: 0 };
}
`,
  solution: `
function incidentTimes(t) {
  const keys = ['start', 'detected', 'mitigated', 'resolved'];
  if (!t || typeof t !== 'object') throw new Error('bad times');
  const v = keys.map((k) => t[k]);
  if (!v.every((x) => typeof x === 'number' && Number.isFinite(x))) throw new Error('bad times');
  for (let i = 1; i < v.length; i++) {
    if (v[i] < v[i - 1]) throw new Error('bad times');
  }
  return { ttd: v[1] - v[0], ttm: v[2] - v[0], ttr: v[3] - v[0] };
}
`,
  tests: `
it('считает метрики от начала сбоя', () => {
  expect(incidentTimes({ start: 100, detected: 145, mitigated: 160, resolved: 230 })).toEqual({ ttd: 45, ttm: 60, ttr: 130 });
});

it('допускает совпадающие отметки', () => {
  expect(incidentTimes({ start: 10, detected: 10, mitigated: 10, resolved: 10 })).toEqual({ ttd: 0, ttm: 0, ttr: 0 });
  expect(incidentTimes({ start: 0, detected: 5, mitigated: 5, resolved: 20 })).toEqual({ ttd: 5, ttm: 5, ttr: 20 });
});

it('отметки в неправильном порядке отвергаются', () => {
  expect(() => incidentTimes({ start: 10, detected: 5, mitigated: 20, resolved: 30 })).toThrow('bad times');
  expect(() => incidentTimes({ start: 0, detected: 10, mitigated: 30, resolved: 20 })).toThrow('bad times');
});

it('плохие данные отвергаются', () => {
  expect(() => incidentTimes({ start: 0, detected: 1, mitigated: 2 })).toThrow('bad times');
  expect(() => incidentTimes({ start: 0, detected: '1', mitigated: 2, resolved: 3 })).toThrow('bad times');
  expect(() => incidentTimes({ start: 0, detected: NaN, mitigated: 2, resolved: 3 })).toThrow('bad times');
  expect(() => incidentTimes(null)).toThrow('bad times');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не одна цифра', text: '«Инцидент длился два часа» ничего не говорит о том, где потеряно время. Четыре отметки превращают его в три интервала, и у каждого своя причина: **TTD** (до обнаружения) — про мониторинг, **TTM** (до смягчения) — про готовность откатываться, **TTR** (до устранения) — про диагностику и исправление.' },
      { title: 'Все интервалы от начала', text: 'Считаем всё от `start`, чтобы метрики были сравнимы между инцидентами: «TTD 45 минут» и «TTM 60» читаются одинаково везде.', code: 'return { ttd: v[1] - v[0], ttm: v[2] - v[0], ttr: v[3] - v[0] };' },
      { title: 'Проверка порядка', text: 'Если «устранено» раньше «замечено», в журнале ошибка (часто — часовые пояса или ручная запись по памяти). Лучше сразу отвергнуть данные, чем получить отрицательное время.' },
      { title: 'Что делать с цифрами', text: 'Метрики не оценка людей, а сигнал для системы: длинный TTD — добавляем алерты, длинный TTM — тренируем откаты и feature flags. Сравнивайте медианы по кварталам, а не отдельные случаи.' },
    ],
    mistakes: [
      'Считать TTM и TTR от момента обнаружения: тогда незамеченное начало сбоя выпадает из картины.',
      'Не проверять порядок отметок: получаем отрицательные длительности и неверные выводы.',
      'Использовать среднее на нескольких инцидентах: один редкий сбой искажает цифру, надёжнее медиана.',
    ],
  },
  hints: [
    'Проверьте, что все четыре значения — конечные числа.',
    'Порядок проверяйте попарно: `v[i] < v[i - 1]`.',
    'Все три метрики — разница с `start`.',
  ],
});

export const buildTimelineExercise = exercise({
  id: 'career-build-timeline',
  title: 'buildTimeline: таймлайн инцидента',
  level: 'M',
  starter: `
// Таймлайн для разбора инцидента из разрозненных записей чата и графиков.
// buildTimeline(events) -> { timeline, metrics, gaps }
//   • event: { at, type, text }; at — минуты (конечное число), type: 'start' | 'detected' | 'mitigated' | 'resolved' | 'note';
//   • пустой или неверный список (не массив, нет числа в at) → Error('bad events'); нет события 'start' → Error('no start');
//   • timeline — события в порядке времени (при равных at — в порядке ввода) в виде { offset, type, text },
//     offset = at - at первого события 'start' (до начала может быть отрицательным);
//   • metrics: { ttd, ttm, ttr } — offset первого события 'detected' | 'mitigated' | 'resolved', а если такого нет — null;
//   • gaps — паузы между соседними событиями timeline БОЛЬШЕ 30 минут (ровно 30 — не пауза):
//     { from, to, minutes } — offset левого и правого событий и разность между ними.
function buildTimeline(events) {
  return { timeline: [], metrics: { ttd: null, ttm: null, ttr: null }, gaps: [] };
}
`,
  solution: `
function buildTimeline(events) {
  if (!Array.isArray(events) || events.length === 0 || !events.every((e) => e && typeof e.at === 'number' && Number.isFinite(e.at))) {
    throw new Error('bad events');
  }
  const sorted = events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.at - b.e.at || a.i - b.i)
    .map((x) => x.e);
  const start = sorted.find((e) => e.type === 'start');
  if (!start) throw new Error('no start');
  const timeline = sorted.map((e) => ({ offset: e.at - start.at, type: e.type, text: e.text }));
  const metric = (type) => {
    const e = sorted.find((x) => x.type === type);
    return e ? e.at - start.at : null;
  };
  const gaps = [];
  for (let i = 1; i < timeline.length; i++) {
    const minutes = timeline[i].offset - timeline[i - 1].offset;
    if (minutes > 30) gaps.push({ from: timeline[i - 1].offset, to: timeline[i].offset, minutes });
  }
  return { timeline, metrics: { ttd: metric('detected'), ttm: metric('mitigated'), ttr: metric('resolved') }, gaps };
}
`,
  tests: `
const events = () => [
  { at: 230, type: 'resolved', text: 'исправление выкачено' },
  { at: 100, type: 'start', text: 'выкатили релиз' },
  { at: 160, type: 'mitigated', text: 'откат релиза' },
  { at: 145, type: 'detected', text: 'сработал алерт' },
  { at: 110, type: 'note', text: 'растёт число ошибок 5xx' },
];

it('сортирует события и считает смещения от начала', () => {
  const { timeline } = buildTimeline(events());
  expect(timeline.map((x) => x.offset)).toEqual([0, 10, 45, 60, 130]);
  expect(timeline.map((x) => x.type)).toEqual(['start', 'note', 'detected', 'mitigated', 'resolved']);
  expect(timeline[1].text).toBe('растёт число ошибок 5xx');
});

it('метрики берутся по типам событий', () => {
  expect(buildTimeline(events()).metrics).toEqual({ ttd: 45, ttm: 60, ttr: 130 });
});

it('нет события — метрика null', () => {
  const e = events().filter((x) => x.type !== 'mitigated' && x.type !== 'resolved');
  expect(buildTimeline(e).metrics).toEqual({ ttd: 45, ttm: null, ttr: null });
});

it('паузы длиннее 30 минут', () => {
  expect(buildTimeline(events()).gaps).toEqual([
    { from: 10, to: 45, minutes: 35 },
    { from: 60, to: 130, minutes: 70 },
  ]);
});

it('ровно 30 минут — не пауза', () => {
  const e = [
    { at: 0, type: 'start', text: 'a' },
    { at: 30, type: 'detected', text: 'b' },
    { at: 61, type: 'resolved', text: 'c' },
  ];
  expect(buildTimeline(e).gaps).toEqual([{ from: 30, to: 61, minutes: 31 }]);
});

it('при равных at порядок ввода сохраняется', () => {
  const e = [
    { at: 5, type: 'note', text: 'первая' },
    { at: 0, type: 'start', text: 's' },
    { at: 5, type: 'note', text: 'вторая' },
  ];
  expect(buildTimeline(e).timeline.map((x) => x.text)).toEqual(['s', 'первая', 'вторая']);
});

it('события до начала получают отрицательное смещение', () => {
  const e = [
    { at: 90, type: 'note', text: 'первый признак' },
    { at: 100, type: 'start', text: 's' },
  ];
  const { timeline } = buildTimeline(e);
  expect(timeline[0]).toEqual({ offset: -10, type: 'note', text: 'первый признак' });
});

it('плохие данные', () => {
  expect(() => buildTimeline([])).toThrow('bad events');
  expect(() => buildTimeline('x')).toThrow('bad events');
  expect(() => buildTimeline([{ at: 'a', type: 'start', text: '' }])).toThrow('bad events');
  expect(() => buildTimeline([{ at: 1, type: 'detected', text: '' }])).toThrow('no start');
});

it('не меняет входной массив', () => {
  const e = events();
  buildTimeline(e);
  expect(e[0].type).toBe('resolved');
});
`,
  walkthrough: {
    steps: [
      { title: 'Таймлайн — основа разбора', text: 'Разбор начинается с фактов: что произошло и когда. Записи берут из чата, алертов, истории деплоев, графиков. Они приходят в произвольном порядке, поэтому сначала **сортируем** по времени. Сортировка должна быть устойчивой: при равных отметках порядок ввода важен.' },
      { title: 'Смещения от начала', text: 'Абсолютное время неудобно читать («14:37, 14:52»). Относительное «+0, +15, +45 минут» сразу показывает масштаб. За ноль берём событие `start`; события раньше него (предвестники) получают отрицательное смещение — они тоже ценны.', code: 'offset: e.at - start.at' },
      { title: 'Метрики из событий', text: 'Обнаружение, смягчение и устранение — это события с типом. Если события нет (например, ещё не устранено), метрика `null`, а не ноль: «не было» и «мгновенно» — разные вещи.' },
      { title: 'Паузы', text: 'Длинная тишина между событиями — самое интересное место разбора: что делали эти 70 минут? Искали причину? Ждали ответа? Так вопросы в разбор попадают из данных, а не из догадок.' },
    ],
    mistakes: [
      'Сортировать с `sort` без учёта индекса: при равных отметках порядок записей меняется между движками и версиями.',
      'Заменять отсутствующую метрику нулём: «не обнаружили» превращается в «обнаружили мгновенно».',
      'Мутировать входной массив: исходные записи нужны для других отчётов.',
      'Считать паузой ровно 30 минут: граница в условии — строго «больше».',
    ],
  },
  hints: [
    'Сортируйте копию: `events.map((e, i) => ({ e, i }))`, затем сравнение по `at` и по `i`.',
    'Начало находится через `find(e => e.type === \'start\')`; метрики — отдельной функцией по типу.',
    'Паузы считайте по уже готовому `timeline`, сравнивая соседние смещения.',
  ],
});

export const actionTrackerExercise = exercise({
  id: 'career-action-tracker',
  title: '🔧 createActionTracker: действия по итогам разбора',
  level: 'S',
  starter: `
// Трекер действий по итогам blameless-разбора. Разбор без выполненных действий — просто чтение истории.
// createActionTracker(now) -> { add, start, done, overdue, review }; now() возвращает текущее время (число).
//   • add({ id, title, owner, due, kind }):
//       kind — 'prevent' | 'detect' | 'mitigate'; due — срок (конечное число, в тех же единицах, что now());
//       повторный id → Error('duplicate'); владелец — непустая строка (без пробелов по краям сохраняется), иначе Error('no owner');
//       плохой due или kind → Error('bad action'). Порядок проверок: duplicate, no owner, bad action.
//       Новое действие в статусе 'open';
//   • start(id) — статус 'in-progress'; завершённое действие → Error('already done'); неизвестный id → Error('unknown');
//   • done(id) — статус 'done' (из open или in-progress); неизвестный id → Error('unknown');
//   • overdue() — id незавершённых (open и in-progress) действий, у которых due < now(), по возрастанию due
//       (при равенстве — в порядке добавления);
//   • review() -> { total, done, open, doneRate, byKind, warnings }:
//       open — всё, что не done; doneRate = done / total, округлить до двух знаков (при total = 0 — 0);
//       byKind — число действий каждого вида: { prevent, detect, mitigate } (нули тоже есть);
//       warnings — по порядку: 'no-prevent' (нет ни одного действия вида prevent), 'no-detect' (нет вида detect),
//       'overdue' (есть просроченные).
function createActionTracker(now) {
  return {
    add() {},
    start() {},
    done() {},
    overdue() { return []; },
    review() { return { total: 0, done: 0, open: 0, doneRate: 0, byKind: { prevent: 0, detect: 0, mitigate: 0 }, warnings: [] }; },
  };
}
`,
  solution: `
function createActionTracker(now) {
  const items = new Map();
  const kinds = ['prevent', 'detect', 'mitigate'];
  const r = (x) => Math.round(x * 100) / 100;

  function get(id) {
    const it = items.get(id);
    if (!it) throw new Error('unknown');
    return it;
  }

  function overdue() {
    const t = now();
    return [...items.values()]
      .filter((it) => it.status !== 'done' && it.due < t)
      .map((it, i) => ({ it, i }))
      .sort((a, b) => a.it.due - b.it.due || a.i - b.i)
      .map((x) => x.it.id);
  }

  return {
    add({ id, title, owner, due, kind }) {
      if (items.has(id)) throw new Error('duplicate');
      if (typeof owner !== 'string' || owner.trim() === '') throw new Error('no owner');
      if (typeof due !== 'number' || !Number.isFinite(due) || !kinds.includes(kind)) throw new Error('bad action');
      items.set(id, { id, title, owner: owner.trim(), due, kind, status: 'open' });
    },
    start(id) {
      const it = get(id);
      if (it.status === 'done') throw new Error('already done');
      it.status = 'in-progress';
    },
    done(id) {
      get(id).status = 'done';
    },
    overdue,
    review() {
      const all = [...items.values()];
      const done = all.filter((it) => it.status === 'done').length;
      const byKind = {};
      for (const k of kinds) byKind[k] = all.filter((it) => it.kind === k).length;
      const warnings = [];
      if (byKind.prevent === 0) warnings.push('no-prevent');
      if (byKind.detect === 0) warnings.push('no-detect');
      if (overdue().length > 0) warnings.push('overdue');
      return { total: all.length, done, open: all.length - done, doneRate: all.length ? r(done / all.length) : 0, byKind, warnings };
    },
  };
}
`,
  tests: `
let t = 100;
const now = () => t;

function fill() {
  t = 100;
  const tr = createActionTracker(now);
  tr.add({ id: 'a', title: 'шаг миграции на копии данных в чек-лист релиза', owner: 'Аня', due: 120, kind: 'prevent' });
  tr.add({ id: 'b', title: 'алерт на рост 5xx', owner: 'Борис', due: 110, kind: 'detect' });
  tr.add({ id: 'c', title: 'кнопка отката в панели', owner: 'Вера', due: 110, kind: 'mitigate' });
  return tr;
}

it('add валидирует вход в нужном порядке', () => {
  const tr = fill();
  expect(() => tr.add({ id: 'a', title: 'x', owner: '', due: 1, kind: 'prevent' })).toThrow('duplicate');
  expect(() => tr.add({ id: 'n', title: 'x', owner: '  ', due: 1, kind: 'prevent' })).toThrow('no owner');
  expect(() => tr.add({ id: 'n', title: 'x', due: 1, kind: 'prevent' })).toThrow('no owner');
  expect(() => tr.add({ id: 'n', title: 'x', owner: 'Я', due: 'скоро', kind: 'prevent' })).toThrow('bad action');
  expect(() => tr.add({ id: 'n', title: 'x', owner: 'Я', due: NaN, kind: 'prevent' })).toThrow('bad action');
  expect(() => tr.add({ id: 'n', title: 'x', owner: 'Я', due: 1, kind: 'other' })).toThrow('bad action');
});

it('просроченные: только незавершённые, по сроку, при равенстве — по порядку добавления', () => {
  const tr = fill();
  expect(tr.overdue()).toEqual([]);
  t = 115;
  expect(tr.overdue()).toEqual(['b', 'c']);
  tr.done('b');
  expect(tr.overdue()).toEqual(['c']);
  t = 130;
  expect(tr.overdue()).toEqual(['c', 'a']);
});

it('при равном сроке порядок добавления сохраняется, сколько бы действий ни было', () => {
  t = 100;
  const tr = createActionTracker(now);
  for (const id of ['z', 'a', 'm', 'k', 'b', 'y']) tr.add({ id, title: id, owner: 'Я', due: 50, kind: 'prevent' });
  tr.add({ id: 'early', title: 'e', owner: 'Я', due: 10, kind: 'detect' });
  tr.add({ id: 'late', title: 'l', owner: 'Я', due: 90, kind: 'mitigate' });
  expect(tr.overdue()).toEqual(['early', 'z', 'a', 'm', 'k', 'b', 'y', 'late']);
});

it('срок, равный текущему времени, ещё не просрочен', () => {
  const tr = fill();
  t = 110;
  expect(tr.overdue()).toEqual([]);
});

it('просроченное действие в работе остаётся просроченным', () => {
  const tr = fill();
  tr.start('a');
  t = 121;
  expect(tr.overdue()).toContain('a');
});

it('start и done: переходы и ошибки', () => {
  const tr = fill();
  tr.start('a');
  tr.done('a');
  expect(() => tr.start('a')).toThrow('already done');
  expect(() => tr.start('zzz')).toThrow('unknown');
  expect(() => tr.done('zzz')).toThrow('unknown');
  tr.done('b');
  expect(tr.review().done).toBe(2);
});

it('review: сводка и доля выполнения', () => {
  const tr = fill();
  tr.done('a');
  expect(tr.review()).toEqual({
    total: 3, done: 1, open: 2, doneRate: 0.33,
    byKind: { prevent: 1, detect: 1, mitigate: 1 },
    warnings: [],
  });
});

it('предупреждения о пробелах и просрочке — в заданном порядке', () => {
  const tr = createActionTracker(now);
  t = 100;
  expect(tr.review().warnings).toEqual(['no-prevent', 'no-detect']);
  expect(tr.review().doneRate).toBe(0);
  tr.add({ id: 'm', title: 'откат', owner: 'Я', due: 50, kind: 'mitigate' });
  expect(tr.review().warnings).toEqual(['no-prevent', 'no-detect', 'overdue']);
  tr.done('m');
  expect(tr.review().warnings).toEqual(['no-prevent', 'no-detect']);
  expect(tr.review().byKind).toEqual({ prevent: 0, detect: 0, mitigate: 1 });
});

it('start переводит действие в работу: оно не «выполнено», остаётся открытым и просроченным, повторный start не ошибка', () => {
  const tr = fill();
  tr.start('b');
  tr.start('b');
  expect(tr.review()).toMatchObject({ total: 3, done: 0, open: 3, doneRate: 0 });
  t = 115;
  expect(tr.overdue()).toEqual(['b', 'c']);
  expect(tr.review().warnings).toEqual(['overdue']);
  tr.done('b');   // из «в работе» можно сразу в «выполнено»
  expect(tr.review()).toMatchObject({ done: 1, open: 2, doneRate: 0.33 });
  expect(tr.overdue()).toEqual(['c']);
  expect(() => tr.start('b')).toThrow('already done');
  expect(tr.review().done).toBe(1);
});

it('done из open (без start) тоже работает, а повторный done ничего не ломает', () => {
  const tr = fill();
  tr.done('c');
  tr.done('c');
  expect(tr.review()).toMatchObject({ total: 3, done: 1, open: 2 });
});

it('владелец обрезается по краям', () => {
  const tr = createActionTracker(now);
  expect(() => tr.add({ id: 'x', title: 't', owner: ' Аня ', due: 1, kind: 'detect' })).not.toThrow();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем трекер', text: 'Типичная судьба разбора: хороший документ, десять пунктов «нужно сделать», через месяц никто не помнит. Ценность blameless-разбора в **действиях**, и у каждого должны быть владелец, срок и вид. Без владельца действие принадлежит «всем», то есть никому.' },
      { title: 'Три вида действий', text: '**prevent** — чтобы сбой не повторился, **detect** — чтобы заметить быстрее (сократить TTD), **mitigate** — чтобы быстрее смягчить (сократить TTM). Разбор, где есть только «предотвратить», — самообман: все сбои не предотвратить, нужны ещё обнаружение и смягчение.' },
      { title: 'Просрочка по текущему времени', text: 'Время приходит снаружи через `now()`: так код легко проверить, а в тесте «часы» двигаются вручную. Срок, равный текущему моменту, ещё не просрочен; просроченным остаётся и действие «в работе».', code: 'it.status !== \'done\' && it.due < now()' },
      { title: 'Предупреждения вместо оценки', text: '`review` не ругает людей, а показывает пробелы процесса: нет ни одного действия на обнаружение, есть просроченные. Это повод обсудить на ретро, а не выставлять оценки. Метрики, которые превращаются в рейтинг людей, быстро перестают быть честными.' },
    ],
    mistakes: [
      'Читать время внутри трекера через `Date.now()`: тесты зависят от часов и нестабильны.',
      'Считать «просрочено» и для завершённых действий.',
      'Не обрезать пробелы у владельца: «  » проходит как непустое имя.',
      'Сравнивать срок нестрого (`<=`): действие, срок которого сегодня, объявляется просроченным.',
    ],
  },
  hints: [
    'Храните действия в `Map`; общий `get(id)` бросает `unknown`.',
    'Проверки в `add` идут строго в заданном порядке: duplicate → no owner → bad action.',
    'Просроченные считайте отдельной функцией и используйте её и в `overdue`, и в `review`.',
    'Устойчивая сортировка: добавьте индекс и сравнивайте `due`, затем индекс.',
  ],
});
