import { exercise, quiz } from '../../src/data/types';

export const debtQuiz = quiz({
  id: 'career-debt-quiz',
  level: 'M',
  question: 'Как убедить бизнес выделять время на технический долг? (несколько ответов)',
  options: [
    { text: 'Перевести долг в язык последствий: «каждая правка в модуле оплаты занимает 3 дня вместо 1, за квартал это 12 дней; исправление — 5 дней»', correct: true, explain: 'Бизнес принимает решения о деньгах, сроках и рисках. «Стоимость задержки» и «стоимость исправления» сравнимы между собой и с другими задачами в бэклоге.' },
    { text: 'Договориться о постоянном бюджете (например, 15–20% ёмкости спринта) и выбирать пункты по отношению стоимости задержки к усилию', correct: true, explain: 'Постоянная доля снимает необходимость каждый раз торговаться, а приоритизация по «проценту» делает выбор прозрачным: сначала то, что дороже всего «стоит» и дешевле всего исправляется.' },
    { text: 'Сказать, что «код плохой и его нужно переписать», и попросить два месяца без фич', explain: 'Без измеримых последствий это вкусовщина, а большой переписанный кусок без промежуточной ценности — самый рискованный вариант (см. рефакторинг малыми шагами).' },
    { text: 'Тихо чинить долг внутри фичей, не сообщая об этом: так никто не будет против', explain: 'Скрытая работа искажает оценки и не накапливает доверия. Небольшие улучшения «по пути» (правило бойскаута) полезны, но крупный долг должен быть видимым и запланированным.' },
  ],
});

export const reviewQuiz = quiz({
  id: 'career-review-quiz',
  level: 'S',
  question: 'Какой комментарий в код-ревью лучше всего помогает автору и не тормозит процесс?',
  options: [
    { text: '«nit (non-blocking): можно назвать `isReady`, чтобы не путать с `ready` из соседнего модуля. Не обязательно для мёржа»', correct: true, explain: 'Метка показывает серьёзность, причина — зачем менять, явное «не блокирует» снимает тревогу. Автор понимает, что делать сейчас, а что можно отложить.' },
    { text: '«Это очевидно неправильно, переделай»', explain: 'Нет причины и нет предложения, зато есть оценка человека. Такой тон учит бояться ревью, а не писать лучше.' },
    { text: '«Ты всегда забываешь обрабатывать ошибки»', explain: 'Обобщение про человека вместо наблюдения про код. Лучше: «здесь `fetch` без обработки ошибки — при 500 экран зависнет; предлагаю показать состояние ошибки».' },
    { text: 'Молча исправить код самому и запушить в ветку автора', explain: 'Быстро, но автор ничему не учится и не знает, что изменилось. Ревью — это ещё и передача знаний.' },
  ],
});

export const debtScoreExercise = exercise({
  id: 'career-debt-score',
  title: 'debtScore: приоритет долга',
  level: 'J',
  starter: `
// Приоритет пункта техдолга: сколько он «стоит» за неделю относительно усилий на исправление.
// debtScore(delayCost, effort) -> { score, priority }
//   • delayCost — потери в неделю (условные баллы или человеко-часы), effort — усилия на исправление в днях;
//   • score = delayCost / effort, округлить до двух знаков;
//   • priority: 'now' при score >= 2, 'plan' при score >= 0.5, иначе 'later';
//   • delayCost < 0, effort <= 0 или не число → Error('bad item').
function debtScore(delayCost, effort) {
  return { score: 0, priority: 'later' };
}
`,
  solution: `
function debtScore(delayCost, effort) {
  const ok = typeof delayCost === 'number' && typeof effort === 'number' && Number.isFinite(delayCost) && Number.isFinite(effort);
  if (!ok || delayCost < 0 || effort <= 0) throw new Error('bad item');
  const raw = delayCost / effort;
  const priority = raw >= 2 ? 'now' : raw >= 0.5 ? 'plan' : 'later';
  return { score: Math.round(raw * 100) / 100, priority };
}
`,
  tests: `
it('считает отношение стоимости задержки к усилиям', () => {
  expect(debtScore(4, 2)).toEqual({ score: 2, priority: 'now' });
  expect(debtScore(3, 6)).toEqual({ score: 0.5, priority: 'plan' });
  expect(debtScore(1, 5)).toEqual({ score: 0.2, priority: 'later' });
});

it('округляет до двух знаков', () => {
  expect(debtScore(10, 3).score).toBe(3.33);
});

it('нулевая стоимость задержки — «later»', () => {
  expect(debtScore(0, 1)).toEqual({ score: 0, priority: 'later' });
});

it('граница определяется по неокруглённому значению', () => {
  expect(debtScore(1.999, 1)).toEqual({ score: 2, priority: 'plan' });
});

it('плохие данные отвергаются', () => {
  expect(() => debtScore(1, 0)).toThrow('bad item');
  expect(() => debtScore(-1, 2)).toThrow('bad item');
  expect(() => debtScore('3', 2)).toThrow('bad item');
  expect(() => debtScore(NaN, 2)).toThrow('bad item');
});
`,
  walkthrough: {
    steps: [
      { title: 'Долг как кредит', text: 'У технического долга две характеристики, как у кредита: **«проценты»** — сколько он стоит нам каждую неделю (замедление правок, баги, дежурства) — и **«тело»** — сколько стоит исправить. Пункт, который дорого стоит в неделю и дёшево чинится, выгодно закрыть первым.' },
      { title: 'Отношение, а не сумма', text: 'Простая метрика приоритета — стоимость задержки, делённая на усилия (идея из методов вроде WSJF). Она сравнивает пункты разного размера: небольшая правка с заметным эффектом обгоняет огромную, дающую то же.', code: 'score = delayCost / effort' },
      { title: 'Пороги', text: 'Три корзины — «сейчас», «запланировать», «потом» — удобнее для разговора, чем дробное число. Пороги выбирает команда; важно, чтобы они были явными и применялись одинаково ко всем пунктам.' },
      { title: 'Откуда берутся числа', text: 'Точных цифр не будет: стоимость задержки оценивают по трекеру (сколько задач задержал модуль, сколько багов, сколько часов дежурств). Порядок величины важнее точности; главное — измерять одинаково.' },
    ],
    mistakes: [
      'Сравнивать только усилия или только вред: получается либо «чинить мелочь», либо «замахнуться на всё».',
      'Округлять до сравнения с порогом: граничные значения попадут не в ту корзину.',
      'Делить на нулевое усилие — пункт «бесплатной» работы даёт бесконечность.',
    ],
  },
  hints: [
    'Проверьте типы и границы до деления.',
    '`raw >= 2 ? \'now\' : raw >= 0.5 ? \'plan\' : \'later\'`.',
    'Округляйте только результат `score`, а корзину определяйте по `raw`.',
  ],
});

export const classifyCommentExercise = exercise({
  id: 'career-classify-comment',
  title: 'classifyComment: разбор комментария ревью',
  level: 'M',
  starter: `
// Разбор комментария в ревью по соглашению «conventional comments».
// classifyComment(text) -> { label, blocking, issues }
//   • метка в начале: blocker | issue | suggestion | question | nit | praise | thought (регистр не важен),
//     по желанию с уточнением: "nit (non-blocking): ..." или "suggestion (blocking): ...";
//     без метки label = 'unlabeled';
//   • blocking: по умолчанию true для blocker и issue, false для остальных и для unlabeled;
//     уточнение (blocking)/(non-blocking) перекрывает умолчание;
//   • issues — массив замечаний к самому комментарию, в таком порядке:
//       'unlabeled' — нет метки;
//       'harsh' — в тексте (после метки) есть слово obviously | clearly | stupid | terrible | lazy
//         или оборот "you always" / "you never" (регистр не важен);
//       'no-reason' — комментарий блокирующий, а текст после метки короче 15 символов (после trim);
//   • пустая строка или не строка → Error('bad comment').
function classifyComment(text) {
  return { label: 'unlabeled', blocking: false, issues: [] };
}
`,
  solution: `
function classifyComment(text) {
  if (typeof text !== 'string' || text.trim() === '') throw new Error('bad comment');
  const m = /^\\s*(blocker|issue|suggestion|question|nit|praise|thought)\\s*(?:\\((blocking|non-blocking)\\))?\\s*:\\s*/i.exec(text);
  const label = m ? m[1].toLowerCase() : 'unlabeled';
  const body = (m ? text.slice(m[0].length) : text).trim();
  let blocking = label === 'blocker' || label === 'issue';
  if (m && m[2]) blocking = m[2].toLowerCase() === 'blocking';
  const issues = [];
  if (label === 'unlabeled') issues.push('unlabeled');
  if (/\\b(obviously|clearly|stupid|terrible|lazy)\\b|\\byou (always|never)\\b/i.test(body)) issues.push('harsh');
  if (blocking && body.length < 15) issues.push('no-reason');
  return { label, blocking, issues };
}
`,
  tests: `
it('разбирает метку и серьёзность по умолчанию', () => {
  expect(classifyComment('nit: переименуй переменную')).toEqual({ label: 'nit', blocking: false, issues: [] });
  expect(classifyComment('issue: при пустом списке падает reduce без начального значения')).toEqual({ label: 'issue', blocking: true, issues: [] });
  expect(classifyComment('praise: отличный тест на граничный случай')).toEqual({ label: 'praise', blocking: false, issues: [] });
});

it('уточнение в скобках перекрывает умолчание, регистр не важен', () => {
  expect(classifyComment('Suggestion (blocking): вынести парсинг в функцию, иначе не покрыть тестом').blocking).toBe(true);
  expect(classifyComment('ISSUE (non-blocking): позже вынесем эту константу в конфиг').blocking).toBe(false);
  expect(classifyComment('ISSUE (non-blocking): позже вынесем эту константу в конфиг').label).toBe('issue');
});

it('комментарий без метки помечается', () => {
  expect(classifyComment('Почему здесь any?')).toEqual({ label: 'unlabeled', blocking: false, issues: ['unlabeled'] });
});

it('резкий тон ловится только по тексту после метки', () => {
  expect(classifyComment('nit: это obviously лишнее').issues).toEqual(['harsh']);
  expect(classifyComment('Ты ничего не понимаешь, you never пишешь тесты').issues).toEqual(['unlabeled', 'harsh']);
  expect(classifyComment('question: clearly ли это нужно в этом модуле?').issues).toEqual(['harsh']);
});

it('блокирующий комментарий без причины', () => {
  expect(classifyComment('blocker: переделай').issues).toEqual(['no-reason']);
  expect(classifyComment('nit: ок').issues).toEqual([]);
});

it('несколько замечаний подряд в нужном порядке', () => {
  expect(classifyComment('This is stupid').issues).toEqual(['unlabeled', 'harsh']);
  expect(classifyComment('blocker: stupid').issues).toEqual(['harsh', 'no-reason']);
});

it('плохой ввод', () => {
  expect(() => classifyComment('')).toThrow('bad comment');
  expect(() => classifyComment('   ')).toThrow('bad comment');
  expect(() => classifyComment(42)).toThrow('bad comment');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему метки', text: 'В ревью один и тот же текст может означать «без этого мёрж нельзя» и «мелочь, на ваш вкус». Автор тратит силы на догадки или, хуже, исправляет всё подряд. **Conventional comments** добавляют короткую метку — серьёзность и намерение видны сразу.' },
      { title: 'Разбор метки', text: 'Одним регулярным выражением достаём метку и необязательное уточнение. Остаток — тело комментария. Умолчания: `blocker` и `issue` блокируют, остальные нет; явное уточнение сильнее умолчания.', code: `/^\\s*(blocker|issue|...)\\s*(?:\\((blocking|non-blocking)\\))?\\s*:\\s*/i` },
      { title: 'Что считать плохим комментарием', text: '(1) Без метки — непонятна серьёзность. (2) Резкая оценка вместо наблюдения («очевидно», «ты всегда»): она про человека, а не про код. (3) Блокирующий без причины: «переделай» не объясняет, что не так.' },
      { title: 'Ограничения', text: 'Список слов — крайне грубая эвристика: тон не сводится к словарю. Реальная польза инструмента — напоминание команде о договорённости. Но сама договорённость и привычка объяснять причину работают лучше любых проверок.' },
    ],
    mistakes: [
      'Искать «резкие» слова во всём тексте, включая метку: ложные срабатывания.',
      'Не учитывать регистр метки (`Nit:` против `nit:`).',
      'Считать любую метку блокирующей или, наоборот, ни одну.',
    ],
  },
  hints: [
    'Одно регулярное выражение с флагом `i` и группой для уточнения.',
    'Тело — `text.slice(m[0].length).trim()`, если метка найдена.',
    'Порядок `issues`: unlabeled → harsh → no-reason.',
  ],
});

export const debtLedgerExercise = exercise({
  id: 'career-debt-ledger',
  title: '🔧 createDebtLedger: реестр долга с процентами и бюджетом',
  level: 'S',
  starter: `
// Реестр технического долга: пункты «растут в цене» со временем, на долг выделен бюджет спринта.
// createDebtLedger() -> { add, tick, resolve, score, plan, report }
//   • add({ id, title, type, delayCost, effort, growth = 0 }):
//       delayCost — потери в неделю (>= 0), effort — усилия в днях (> 0), growth — рост delayCost в неделю (доля, >= 0);
//       повторный id → Error('duplicate'); плохие числа → Error('bad item');
//   • tick(weeks = 1) — проходит время: у каждого ОТКРЫТОГО пункта delayCost *= (1 + growth) ** weeks (сложные проценты);
//   • resolve(id) — пункт закрыт (выбывает из score/plan/report); неизвестный id → Error('unknown');
//   • score(id) — delayCost / effort, округлить до двух знаков; неизвестный id → Error('unknown');
//   • plan({ capacityDays, budgetShare }) -> { picked, used, left }:
//       бюджет = capacityDays * budgetShare (budgetShare в (0, 1], capacityDays > 0, иначе Error('bad budget'));
//       открытые пункты в порядке убывания score (при равенстве — в порядке добавления), жадно берём те, что помещаются
//       в остаток бюджета (не помещающийся пропускаем и идём дальше); picked — массив id;
//       used — сумма усилий взятых, left — остаток; оба округлить до двух знаков;
//   • report() -> { open, totalCost, byType }: число открытых, сумма delayCost (2 знака), сумма delayCost по type (2 знака).
// Внутри хранить delayCost без округления.
function createDebtLedger() {
  return {
    add() {},
    tick() {},
    resolve() {},
    score() { return 0; },
    plan() { return { picked: [], used: 0, left: 0 }; },
    report() { return { open: 0, totalCost: 0, byType: {} }; },
  };
}
`,
  solution: `
function createDebtLedger() {
  const items = new Map();
  const r = (x) => Math.round(x * 100) / 100;
  const num = (x) => typeof x === 'number' && Number.isFinite(x);

  function get(id) {
    const it = items.get(id);
    if (!it) throw new Error('unknown');
    return it;
  }

  return {
    add({ id, title, type, delayCost, effort, growth = 0 }) {
      if (items.has(id)) throw new Error('duplicate');
      if (!num(delayCost) || !num(effort) || !num(growth) || delayCost < 0 || effort <= 0 || growth < 0) {
        throw new Error('bad item');
      }
      items.set(id, { id, title, type, delayCost, effort, growth, open: true });
    },
    tick(weeks = 1) {
      for (const it of items.values()) {
        if (it.open) it.delayCost *= (1 + it.growth) ** weeks;
      }
    },
    resolve(id) {
      get(id).open = false;
    },
    score(id) {
      const it = get(id);
      return r(it.delayCost / it.effort);
    },
    plan({ capacityDays, budgetShare }) {
      if (!num(capacityDays) || !num(budgetShare) || capacityDays <= 0 || budgetShare <= 0 || budgetShare > 1) {
        throw new Error('bad budget');
      }
      const budget = capacityDays * budgetShare;
      const open = [...items.values()]
        .filter((it) => it.open)
        .map((it, i) => ({ it, i, s: it.delayCost / it.effort }))
        .sort((a, b) => b.s - a.s || a.i - b.i);
      let left = budget;
      let used = 0;
      const picked = [];
      for (const { it } of open) {
        if (it.effort <= left) {
          picked.push(it.id);
          left -= it.effort;
          used += it.effort;
        }
      }
      return { picked, used: r(used), left: r(left) };
    },
    report() {
      const open = [...items.values()].filter((it) => it.open);
      const byType = {};
      let total = 0;
      for (const it of open) {
        total += it.delayCost;
        byType[it.type] = (byType[it.type] ?? 0) + it.delayCost;
      }
      for (const k of Object.keys(byType)) byType[k] = r(byType[k]);
      return { open: open.length, totalCost: r(total), byType };
    },
  };
}
`,
  tests: `
function fill() {
  const l = createDebtLedger();
  l.add({ id: 'a', title: 'нет тестов оплаты', type: 'tests', delayCost: 4, effort: 2 });
  l.add({ id: 'b', title: 'старые зависимости', type: 'deps', delayCost: 3, effort: 6 });
  l.add({ id: 'c', title: 'god-компонент', type: 'design', delayCost: 6, effort: 3 });
  l.add({ id: 'd', title: 'дубли утилит', type: 'design', delayCost: 1, effort: 1 });
  return l;
}

it('score = delayCost / effort', () => {
  const l = fill();
  expect(l.score('a')).toBe(2);
  expect(l.score('b')).toBe(0.5);
  expect(() => l.score('zzz')).toThrow('unknown');
});

it('plan берёт пункты по убыванию score, пропуская не помещающиеся', () => {
  const l = fill();
  // бюджет 20 * 0.2 = 4 дня; порядок: a (2), c (2), d (1), b (0.5); a помещается, c нет (3 > 2), d помещается
  expect(l.plan({ capacityDays: 20, budgetShare: 0.2 })).toEqual({ picked: ['a', 'd'], used: 3, left: 1 });
});

it('при равенстве score побеждает добавленный раньше', () => {
  const l = fill();
  expect(l.plan({ capacityDays: 10, budgetShare: 0.5 }).picked).toEqual(['a', 'c']);
});

it('проценты: долг растёт, пока его не трогают', () => {
  const l = createDebtLedger();
  l.add({ id: 'x', title: 'x', type: 'deps', delayCost: 10, effort: 1, growth: 0.1 });
  l.add({ id: 'y', title: 'y', type: 'deps', delayCost: 10, effort: 1 });
  l.tick();
  expect(l.score('x')).toBe(11);
  l.tick(1);
  expect(l.score('x')).toBe(12.1);
  expect(l.score('y')).toBe(10);
});

it('tick(2) совпадает с двумя tick(1)', () => {
  const a = createDebtLedger();
  const b = createDebtLedger();
  for (const l of [a, b]) l.add({ id: 'x', title: 'x', type: 't', delayCost: 8, effort: 1, growth: 0.25 });
  a.tick(2);
  b.tick();
  b.tick();
  expect(a.score('x')).toBe(b.score('x'));
  expect(a.score('x')).toBe(12.5);
});

it('закрытый пункт не растёт, не планируется и не попадает в отчёт', () => {
  const l = fill();
  l.resolve('c');
  expect(l.plan({ capacityDays: 20, budgetShare: 0.2 }).picked).toEqual(['a', 'd']);
  expect(l.report()).toEqual({ open: 3, totalCost: 8, byType: { tests: 4, deps: 3, design: 1 } });
  expect(() => l.resolve('nope')).toThrow('unknown');
});

it('отчёт по типам', () => {
  expect(fill().report()).toEqual({ open: 4, totalCost: 14, byType: { tests: 4, deps: 3, design: 7 } });
});

it('валидация', () => {
  const l = fill();
  expect(() => l.add({ id: 'a', title: 'x', type: 't', delayCost: 1, effort: 1 })).toThrow('duplicate');
  expect(() => l.add({ id: 'n', title: 'x', type: 't', delayCost: 1, effort: 0 })).toThrow('bad item');
  expect(() => l.add({ id: 'n', title: 'x', type: 't', delayCost: -1, effort: 1 })).toThrow('bad item');
  expect(() => l.add({ id: 'n', title: 'x', type: 't', delayCost: 1, effort: 1, growth: -0.1 })).toThrow('bad item');
  expect(() => l.plan({ capacityDays: 0, budgetShare: 0.2 })).toThrow('bad budget');
  expect(() => l.plan({ capacityDays: 10, budgetShare: 0 })).toThrow('bad budget');
  expect(() => l.plan({ capacityDays: 10, budgetShare: 1.5 })).toThrow('bad budget');
});

it('plan сортирует: добавленный позже, но с большим score идёт первым', () => {
  const l = createDebtLedger();
  l.add({ id: 'lo', title: 'lo', type: 't', delayCost: 1, effort: 1 });
  l.add({ id: 'hi', title: 'hi', type: 't', delayCost: 5, effort: 1 });
  expect(l.plan({ capacityDays: 10, budgetShare: 0.1 })).toEqual({ picked: ['hi'], used: 1, left: 0 });
});

it('валидация: не числа, а budgetShare = 1 допустим', () => {
  const l = createDebtLedger();
  expect(() => l.add({ id: 'n', title: 'x', type: 't', delayCost: NaN, effort: 1 })).toThrow('bad item');
  expect(() => l.add({ id: 'n', title: 'x', type: 't', delayCost: '5', effort: 1 })).toThrow('bad item');
  expect(() => l.add({ id: 'n', title: 'x', type: 't', delayCost: 1, effort: Infinity })).toThrow('bad item');
  expect(() => l.add({ id: 'n', title: 'x', type: 't', delayCost: 1, effort: 1, growth: 'x' })).toThrow('bad item');
  expect(() => l.plan({ capacityDays: NaN, budgetShare: 0.5 })).toThrow('bad budget');
  expect(l.plan({ capacityDays: 10, budgetShare: 1 }).left).toBe(10);
});

it('пустой реестр', () => {
  const l = createDebtLedger();
  expect(l.report()).toEqual({ open: 0, totalCost: 0, byType: {} });
  expect(l.plan({ capacityDays: 10, budgetShare: 0.2 })).toEqual({ picked: [], used: 0, left: 2 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Реестр вместо разговоров', text: 'Долг, который живёт в головах и в комментариях «TODO», невозможно ни приоритизировать, ни показать бизнесу. **Реестр** (в трекере или файле) делает его видимым: что за пункт, чего стоит каждую неделю, во сколько обойдётся исправить, к какому виду относится.' },
      { title: 'Проценты', text: 'Неисправленный долг обычно дорожает: устаревшая зависимость тянет за собой другие, плохая абстракция обрастает копиями. Моделируем это ростом `delayCost` на долю в неделю — **сложные проценты**. Идея для разговора: «этот пункт сегодня стоит 10, через квартал — 40».', code: 'it.delayCost *= (1 + it.growth) ** weeks' },
      { title: 'Бюджет и жадный выбор', text: 'Команда заранее выделяет долю ёмкости спринта. Из открытых пунктов берём в порядке убывания `score`, пропуская не помещающиеся: небольшой выгодный пункт может занять остаток, который не вместит крупный. Это жадный алгоритм для задачи о рюкзаке: простой и объяснимый, хотя не всегда оптимальный.' },
      { title: 'Отчёт для бизнеса', text: '`report` даёт то, что нужно на встрече: сколько открыто, сколько «платим» в неделю суммарно и по видам. Именно такая сводка превращает «мы страдаем» в «модуль оплаты стоит нам 7 пунктов в неделю».' },
    ],
    mistakes: [
      'Округлять `delayCost` на каждом шаге: накапливается погрешность, `tick(2)` перестаёт совпадать с двумя `tick(1)`.',
      'Прерывать выбор при первом не поместившемся пункте, не пробуя меньшие.',
      'Не исключать закрытые пункты из отчёта и плана.',
      'Сортировать неустойчиво: при равенстве порядок «прыгает» между запусками.',
    ],
  },
  hints: [
    'Храните пункты в `Map` по `id`; общий хелпер `get(id)` бросает `unknown`.',
    'В `tick` умножайте только открытые пункты: `it.delayCost *= (1 + it.growth) ** weeks`.',
    'Для `plan`: `filter` открытых → `sort` по `s` убыв., затем по индексу → проход с остатком.',
    '`report`: накапливайте суммы без округления и округляйте только при выдаче.',
  ],
});
