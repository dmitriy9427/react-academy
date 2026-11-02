import { exercise, quiz } from '../../src/data/types';

export const starQuiz = quiz({
  id: 'interviews-star-quiz',
  level: 'M',
  question: 'Вас просят: «Расскажите о конфликте в команде». Какой ответ по структуре STAR сильнее? (несколько ответов)',
  options: [
    { text: 'Ситуация и задача — в двух фразах; основное время — на ваши действия («я предложил созвон, подготовил сравнение вариантов, мы договорились о пилоте»); в конце — результат в цифрах и что вы поняли', correct: true, explain: 'Интервьюер оценивает ваши действия и выводы. Контекст нужен ровно настолько, чтобы их понять.' },
    { text: 'Результат назван конкретно: «ревью стало занимать день вместо трёх, спор больше не повторялся», и честно сказано, что получилось не всё', correct: true, explain: 'Измеримый итог и честное «что бы сделал иначе» вызывают доверие. Идеальные истории выглядят выдуманными.' },
    { text: 'Пять минут рассказа о том, какой сложный был проект и какие люди в команде, и «в итоге как-то решили»', explain: 'Слишком много ситуации и ни одного вашего действия. Непонятно, что вы сделали и чему научились.' },
    { text: '«Мы всё обсудили, мы решили, мы выкатили» — без единого «я»', explain: 'Командная работа — хорошо, но оценивают вас. Скажите, что именно сделали вы, а что — коллеги.' },
  ],
});

export const offerQuiz = quiz({
  id: 'interviews-offer-quiz',
  level: 'S',
  question: 'Вам прислали оффер, сумма ниже ожидаемой. Что разумнее всего сделать?',
  options: [
    { text: 'Поблагодарить, попросить время на ответ, уточнить всю структуру (оклад, бонус, опционы, отпуск) и вернуться с аргументированным встречным предложением', correct: true, explain: 'Торг — нормальная часть процесса. Вы сравниваете полную стоимость предложения и опираетесь на рыночные данные и свою ценность, а не на «хочу больше».' },
    { text: 'Сразу согласиться, чтобы не потерять предложение', explain: 'Компания закладывает в оффер запас на торг; согласие в первую минуту оставляет деньги на столе. Просить паузу на обдумывание — стандартная практика.' },
    { text: 'Отказаться молча и больше не отвечать', explain: 'Сжигать контакт незачем: рынок тесный. Вежливый отказ или встречное предложение оставляют двери открытыми.' },
    { text: 'Назвать сумму текущего оффера у конкурента, придумав её', explain: 'Ложь легко проверяется и ломает доверие. Опирайтесь на реальные вилки рынка и свои результаты.' },
  ],
});

export const rubricScoreExercise = exercise({
  id: 'interviews-rubric-score',
  title: 'rubricScore: итог по рубрике',
  level: 'J',
  starter: `
// Взвешенный балл ответа по рубрике интервью.
// rubricScore(rubric, marks) -> число от 0 до 100, округлённое до целого
//   • rubric: [{ id, weight }], weight — положительное число; marks: { [id]: оценка 0..4 };
//   • итог = сумма(weight * mark) / (4 * сумма(weight)) * 100;
//   • для каждого критерия рубрики оценка обязательна и должна быть целым 0..4, иначе Error('bad marks');
//   • пустая рубрика или вес не положительное конечное число → Error('bad rubric').
function rubricScore(rubric, marks) {
  return 0;
}
`,
  solution: `
function rubricScore(rubric, marks) {
  if (!Array.isArray(rubric) || rubric.length === 0) throw new Error('bad rubric');
  let total = 0;
  let max = 0;
  for (const c of rubric) {
    if (!c || typeof c.weight !== 'number' || !Number.isFinite(c.weight) || c.weight <= 0) throw new Error('bad rubric');
    const m = marks ? marks[c.id] : undefined;
    if (!Number.isInteger(m) || m < 0 || m > 4) throw new Error('bad marks');
    total += c.weight * m;
    max += c.weight * 4;
  }
  return Math.round((total / max) * 100);
}
`,
  tests: `
const rubric = [
  { id: 'correct', weight: 3 },
  { id: 'communication', weight: 2 },
  { id: 'tests', weight: 1 },
];

it('считает взвешенный балл', () => {
  expect(rubricScore(rubric, { correct: 4, communication: 4, tests: 4 })).toBe(100);
  expect(rubricScore(rubric, { correct: 0, communication: 0, tests: 0 })).toBe(0);
  expect(rubricScore(rubric, { correct: 4, communication: 2, tests: 0 })).toBe(67);
});

it('вес важен: корректность весит больше тестов', () => {
  const a = rubricScore(rubric, { correct: 4, communication: 0, tests: 0 });
  const b = rubricScore(rubric, { correct: 0, communication: 0, tests: 4 });
  expect(a).toBeGreaterThan(b);
});

it('нет оценки или она вне диапазона — ошибка', () => {
  expect(() => rubricScore(rubric, { correct: 4, communication: 4 })).toThrow('bad marks');
  expect(() => rubricScore(rubric, { correct: 5, communication: 4, tests: 4 })).toThrow('bad marks');
  expect(() => rubricScore(rubric, { correct: 2.5, communication: 4, tests: 4 })).toThrow('bad marks');
  expect(() => rubricScore(rubric, null)).toThrow('bad marks');
});

it('плохая рубрика — ошибка', () => {
  expect(() => rubricScore([], {})).toThrow('bad rubric');
  expect(() => rubricScore([{ id: 'a', weight: 0 }], { a: 1 })).toThrow('bad rubric');
  expect(() => rubricScore('x', {})).toThrow('bad rubric');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем рубрика', text: 'Без рубрики интервьюер ставит оценку «по ощущению», и на неё влияет, насколько кандидат похож на него самого. Рубрика заранее фиксирует, **что именно оцениваем** и насколько это важно, поэтому два интервьюера дают близкие баллы. Вам рубрика полезна и как чек-лист подготовки.' },
      { title: 'Взвешенная сумма', text: 'Каждый критерий имеет вес. Итог — доля набранных баллов от максимально возможных, умноженная на 100.', code: 'total += c.weight * m;\nmax += c.weight * 4;\n// ...\nreturn Math.round((total / max) * 100);' },
      { title: 'Валидация', text: 'Оценка обязательна по каждому критерию: пропуск не равен нулю, это ошибка заполнения. Проверяем `Number.isInteger` и диапазон.' },
      { title: 'Как читать результат', text: 'Балл — повод для разговора, а не приговор. Главное — расхождения между интервьюерами и критерии, по которым кандидат просел: по ним принимают решение и дают обратную связь.' },
    ],
    mistakes: [
      'Делить на количество критериев вместо суммы весов: веса перестают работать.',
      'Считать отсутствующую оценку нулём: ошибка заполнения превращается в «плохой ответ».',
      'Забыть проверить диапазон и целочисленность оценки.',
    ],
  },
  hints: [
    'Максимум для каждого критерия — `weight * 4`.',
    'Проверку рубрики делайте до чтения оценок.',
    '`Number.isInteger(undefined)` — `false`, пропуск отсеется сам.',
  ],
});

export const searchQuestionsExercise = exercise({
  id: 'interviews-search-questions',
  title: 'searchQuestions: поиск по банку вопросов',
  level: 'M',
  starter: `
// Поиск по личному банку вопросов для подготовки.
// searchQuestions(bank, query) -> массив id
//   • bank: [{ id, title, tags: string[], level }]; level — число 1 (junior) .. 4 (staff);
//   • query: { tags?, maxLevel?, text? }; все поля необязательны, пустой query возвращает весь банк;
//   • tags — вопрос должен содержать ВСЕ перечисленные теги (регистр не важен);
//   • maxLevel — вопросы с level <= maxLevel;
//   • text — подстрока заголовка без учёта регистра и пробелов по краям (пустая строка не фильтрует);
//   • порядок: по возрастанию level, при равенстве — по порядку в банке;
//   • bank не массив → Error('bad bank').
function searchQuestions(bank, query) {
  return [];
}
`,
  solution: `
function searchQuestions(bank, query = {}) {
  if (!Array.isArray(bank)) throw new Error('bad bank');
  const q = query || {};
  const tags = (q.tags || []).map((t) => String(t).toLowerCase());
  const text = typeof q.text === 'string' ? q.text.trim().toLowerCase() : '';
  return bank
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => {
      const own = (item.tags || []).map((t) => String(t).toLowerCase());
      if (!tags.every((t) => own.includes(t))) return false;
      if (typeof q.maxLevel === 'number' && item.level > q.maxLevel) return false;
      if (text && !String(item.title).toLowerCase().includes(text)) return false;
      return true;
    })
    .sort((a, b) => a.item.level - b.item.level || a.i - b.i)
    .map(({ item }) => item.id);
}
`,
  tests: `
const bank = [
  { id: 'closure', title: 'Что такое замыкание?', tags: ['js', 'basics'], level: 1 },
  { id: 'loop', title: 'Как работает Event Loop', tags: ['js', 'runtime'], level: 2 },
  { id: 'memo', title: 'Когда useMemo вредит', tags: ['react', 'perf'], level: 3 },
  { id: 'keys', title: 'Зачем нужны key в списках', tags: ['react', 'basics'], level: 1 },
  { id: 'feed', title: 'Спроектируйте ленту', tags: ['design', 'react'], level: 4 },
];

it('пустой запрос возвращает всё, отсортированное по уровню', () => {
  expect(searchQuestions(bank, {})).toEqual(['closure', 'keys', 'loop', 'memo', 'feed']);
});

it('теги — это И, регистр не важен', () => {
  expect(searchQuestions(bank, { tags: ['React', 'BASICS'] })).toEqual(['keys']);
  expect(searchQuestions(bank, { tags: ['react'] })).toEqual(['keys', 'memo', 'feed']);
  expect(searchQuestions(bank, { tags: ['js', 'react'] })).toEqual([]);
});

it('maxLevel включительно', () => {
  expect(searchQuestions(bank, { maxLevel: 2 })).toEqual(['closure', 'keys', 'loop']);
  expect(searchQuestions(bank, { maxLevel: 0 })).toEqual([]);
});

it('поиск по тексту без учёта регистра и пробелов', () => {
  expect(searchQuestions(bank, { text: '  event ' })).toEqual(['loop']);
  expect(searchQuestions(bank, { text: '' })).toHaveLength(5);
});

it('условия комбинируются', () => {
  expect(searchQuestions(bank, { tags: ['react'], maxLevel: 3, text: 'use' })).toEqual(['memo']);
});

it('неверный банк — ошибка, банк не меняется', () => {
  expect(() => searchQuestions(null, {})).toThrow('bad bank');
  const copy = JSON.stringify(bank);
  searchQuestions(bank, { tags: ['react'] });
  expect(JSON.stringify(bank)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем свой банк вопросов', text: 'Готовиться «ко всему» невозможно. Личный банк — это вопросы, которые вам реально задавали или могут задать, с тегами и уровнем. Поиск по нему помогает собрать подборку на конкретное собеседование: «React, не выше мидла».' },
      { title: 'Фильтры по очереди', text: 'Тег — это **И**: вопрос должен подходить под все выбранные теги. Остальные условия тоже сужают выбор. Каждое необязательное условие просто пропускаем, если оно не задано.', code: 'if (!tags.every((t) => own.includes(t))) return false;\nif (typeof q.maxLevel === \'number\' && item.level > q.maxLevel) return false;' },
      { title: 'Устойчивая сортировка', text: 'Порядок по уровню, а при равенстве — как в банке. Сохраняем исходный индекс и сравниваем его вторым ключом: так не зависим от того, устойчива ли сортировка в движке.' },
      { title: 'Не мутировать вход', text: 'Банк — ваши данные. Работаем с копией (`map` создаёт новый массив) и возвращаем только id.' },
    ],
    mistakes: [
      'Искать теги через ИЛИ: подборка «react и basics» получает всё подряд.',
      'Сравнивать теги с учётом регистра: «React» и «react» считаются разными.',
      'Сортировать сам банк (`bank.sort`) и менять порядок у вызывающего.',
      'Забыть обрезать пробелы у текста запроса.',
    ],
  },
  hints: [
    'Приведите теги запроса и вопроса к нижнему регистру.',
    'Условия, которых нет в запросе, не должны ничего отсеивать.',
    'Чтобы порядок был стабильным, сохраните индекс до сортировки.',
  ],
});

export const prepTrackerExercise = exercise({
  id: 'interviews-prep-tracker',
  title: '🔧 createPrepTracker: повторение вопросов по Лейтнеру',
  level: 'S',
  starter: `
// Трекер подготовки: вопросы повторяются тем реже, чем увереннее вы их знаете (система Лейтнера).
// createPrepTracker(now) -> { add, answer, due, stats }; now() возвращает текущий день (целое число).
//   • add(id, tag): вопрос попадает в коробку 1 и должен быть повторён сегодня (dueAt = now());
//       повторный id → Error('duplicate'); пустой id или tag (не непустая строка) → Error('bad question');
//   • answer(id, ok): ok === true — коробка +1 (максимум 4), иначе возврат в коробку 1;
//       следующее повторение через INTERVALS[коробка] дней от now(), где INTERVALS = { 1: 1, 2: 3, 3: 7, 4: 21 };
//       неизвестный id → Error('unknown');
//   • due(tag?) — id вопросов, у которых dueAt <= now(), по возрастанию dueAt, при равенстве — в порядке добавления;
//       если передан tag — только с этим тегом;
//   • stats() -> { total, mastered, boxes, byTag }: mastered — вопросов в коробке 4;
//       boxes — { 1, 2, 3, 4 } количество вопросов в каждой (нули есть); byTag — { [tag]: количество }.
function createPrepTracker(now) {
  return {
    add() {},
    answer() {},
    due() { return []; },
    stats() { return { total: 0, mastered: 0, boxes: { 1: 0, 2: 0, 3: 0, 4: 0 }, byTag: {} }; },
  };
}
`,
  solution: `
function createPrepTracker(now) {
  const INTERVALS = { 1: 1, 2: 3, 3: 7, 4: 21 };
  const items = new Map();
  let seq = 0;
  const get = (id) => {
    const it = items.get(id);
    if (!it) throw new Error('unknown');
    return it;
  };
  return {
    add(id, tag) {
      if (items.has(id)) throw new Error('duplicate');
      if (typeof id !== 'string' || !id.trim() || typeof tag !== 'string' || !tag.trim()) throw new Error('bad question');
      items.set(id, { id, tag, box: 1, dueAt: now(), seq: seq++ });
    },
    answer(id, ok) {
      const it = get(id);
      it.box = ok === true ? Math.min(it.box + 1, 4) : 1;
      it.dueAt = now() + INTERVALS[it.box];
    },
    due(tag) {
      const t = now();
      return [...items.values()]
        .filter((it) => it.dueAt <= t && (tag === undefined || it.tag === tag))
        .sort((a, b) => a.dueAt - b.dueAt || a.seq - b.seq)
        .map((it) => it.id);
    },
    stats() {
      const boxes = { 1: 0, 2: 0, 3: 0, 4: 0 };
      const byTag = {};
      for (const it of items.values()) {
        boxes[it.box]++;
        byTag[it.tag] = (byTag[it.tag] || 0) + 1;
      }
      return { total: items.size, mastered: boxes[4], boxes, byTag };
    },
  };
}
`,
  tests: `
let day = 0;
const now = () => day;

function fill() {
  day = 0;
  const tr = createPrepTracker(now);
  tr.add('closure', 'js');
  tr.add('loop', 'js');
  tr.add('keys', 'react');
  return tr;
}

it('новые вопросы нужно повторить сегодня, в порядке добавления', () => {
  const tr = fill();
  expect(tr.due()).toEqual(['closure', 'loop', 'keys']);
  expect(tr.due('react')).toEqual(['keys']);
});

it('верный ответ откладывает вопрос, неверный — возвращает в коробку 1', () => {
  const tr = fill();
  tr.answer('closure', true);
  expect(tr.due()).toEqual(['loop', 'keys']);
  day = 3;
  expect(tr.due()).toEqual(['loop', 'keys', 'closure']);
  tr.answer('closure', true);
  expect(tr.stats().boxes).toEqual({ 1: 2, 2: 0, 3: 1, 4: 0 });
  tr.answer('closure', false);
  expect(tr.stats().boxes[1]).toBe(3);
  day = 4;
  expect(tr.due()).toContain('closure');
});

it('интервалы растут: 1, 3, 7, 21 дней', () => {
  day = 0;
  const tr = createPrepTracker(now);
  tr.add('q', 'js');
  const gaps = [];
  for (let i = 0; i < 4; i++) {
    tr.answer('q', true);
    const d = day;
    let n = 0;
    while (tr.due().length === 0 && n < 100) { day++; n++; }
    gaps.push(day - d);
  }
  expect(gaps).toEqual([3, 7, 21, 21]);
});

it('коробка не выше 4', () => {
  const tr = fill();
  for (let i = 0; i < 6; i++) { tr.answer('loop', true); day += 30; }
  expect(tr.stats().boxes[4]).toBe(1);
  expect(tr.stats().mastered).toBe(1);
});

it('сортировка due: сначала самые давние', () => {
  const tr = fill();
  tr.answer('closure', false);
  tr.answer('loop', false);
  day = 5;
  tr.answer('keys', false);
  day = 6;
  expect(tr.due()).toEqual(['closure', 'loop', 'keys']);
});

it('stats: сводка по тегам', () => {
  const tr = fill();
  expect(tr.stats()).toEqual({ total: 3, mastered: 0, boxes: { 1: 3, 2: 0, 3: 0, 4: 0 }, byTag: { js: 2, react: 1 } });
});

it('ошибки', () => {
  const tr = fill();
  expect(() => tr.add('keys', 'react')).toThrow('duplicate');
  expect(() => tr.add('', 'js')).toThrow('bad question');
  expect(() => tr.add('x', '')).toThrow('bad question');
  expect(() => tr.answer('zzz', true)).toThrow('unknown');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему повторение с интервалами', text: 'Зубрить всё подряд неэффективно: лёгкое вы повторяете зря, трудное — слишком редко. **Система Лейтнера** раскладывает вопросы по коробкам: верный ответ переносит вопрос в следующую коробку (повторять реже), неверный — возвращает в первую.' },
      { title: 'Время приходит снаружи', text: 'Как и в трекере действий, `now()` передаётся параметром: тест двигает «часы» вручную, и результат не зависит от реальной даты.', code: 'items.set(id, { id, tag, box: 1, dueAt: now(), seq: seq++ });' },
      { title: 'Ответ меняет коробку и срок', text: 'После `answer` пересчитываем коробку и сразу следующий срок: `dueAt = now() + INTERVALS[box]`. Коробка 4 — потолок: «усвоено» не значит «забыть навсегда», вопрос вернётся через 21 день.', code: 'it.box = ok === true ? Math.min(it.box + 1, 4) : 1;\nit.dueAt = now() + INTERVALS[it.box];' },
      { title: 'Что показывает статистика', text: 'Распределение по коробкам и тегам показывает, где пробелы: если по тегу `design` почти всё в первой коробке, а до собеседования неделя — пора переключиться на него. Это лучше ощущения «вроде всё знаю».' },
    ],
    mistakes: [
      'Использовать `Date.now()` внутри трекера: тесты зависят от часов.',
      'Не ограничить коробку сверху: интервал `undefined`, срок становится `NaN`.',
      'Сортировать due только по сроку: при равенстве порядок вопросов «прыгает».',
      'Считать неверный ответ «шагом назад на одну коробку»: по правилу Лейтнера — полный возврат в первую.',
    ],
  },
  hints: [
    'Храните вопросы в `Map`; общий `get(id)` бросает `unknown`.',
    'Проверка `duplicate` идёт раньше `bad question`.',
    'В `answer` проверяйте `ok === true`, а не правдивость значения.',
    'Для устойчивой сортировки храните порядковый номер добавления.',
  ],
});
