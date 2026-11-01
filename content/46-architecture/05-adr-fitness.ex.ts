import { exercise, quiz } from '../../src/data/types';

export const adrWhenQuiz = quiz({
  id: 'arch-adr-when-quiz',
  level: 'J',
  question: 'Команда решила отказаться от Redux в пользу React Query + контекста. Через год выясняется, что для сложных форм этого мало, и решили вернуть стейт-менеджер. Как правильно поступить с ADR?',
  options: [
    { text: 'Написать новый ADR с решением «вернуть стейт-менеджер», старому поставить статус «superseded by ADR-N», сохранив оба', correct: true, explain: 'ADR — журнал: он показывает, как и почему менялись решения. Старое решение было верным для своего контекста, и это важно помнить.' },
    { text: 'Отредактировать старый ADR: заменить решение на новое', explain: 'История теряется: через полгода никто не поймёт, почему вообще отказывались от Redux и что при этом выяснили.' },
    { text: 'Удалить старый ADR, чтобы не путать читателей', explain: 'Тогда пропадёт контекст и аргументы — именно то, ради чего ADR существуют. Пометьте как superseded, но не удаляйте.' },
    { text: 'Ничего не писать: решение уже принято устно', explain: 'Устное решение забывается вместе с командой. Новому разработчику придётся угадывать, почему код устроен так, а не иначе.' },
  ],
});

export const fitnessQuiz = quiz({
  id: 'arch-fitness-quiz',
  level: 'M',
  question: 'Какие из этих проверок — хорошие fitness functions для архитектуры фронтенда? (несколько ответов)',
  options: [
    { text: 'В CI падает сборка, если в графе импортов появился цикл или слой «features» импортирует «widgets»', correct: true, explain: 'Правило автоматическое, объективное, запускается на каждый PR — это и есть fitness function.' },
    { text: 'Размер gzip-бандла главной страницы не должен превышать бюджет; при превышении PR не сливается', correct: true, explain: 'Измеримая характеристика (производительность) под автоматическим контролем. Бюджет фиксирует решение, а не мнение.' },
    { text: 'На ревью кто-то из команды должен «посмотреть, что код выглядит чисто»', explain: 'Субъективно и зависит от человека. Fitness function — проверка, которую можно запустить и получить да/нет.' },
    { text: 'Раз в год архитектор рисует схему и сверяет с кодом вручную', explain: 'Слишком редко: деградация накапливается ежедневно. Проверка должна работать на каждом коммите.' },
  ],
});

export const checkBudgetExercise = exercise({
  id: 'arch-check-budget',
  title: 'checkBudget: лимит размера бандла',
  level: 'J',
  starter: `
// Бюджет размера — простейшая fitness function: сборка падает, если бандл разросся.
// checkBudget(files, budget) -> { ok, total, violations }.
//   files: [{ name, size }] — размер каждого чанка в байтах (gzip).
//   budget: { total?, chunk?, chunks? }
//     total  — предел суммы всех размеров;
//     chunk  — предел для любого чанка;
//     chunks — { имяЧанка: предел } — перекрывает chunk для этого чанка.
//   Отсутствующий предел не проверяется. Нарушение — только когда размер БОЛЬШЕ предела (равный допустим).
// violations: сначала нарушения чанков в порядке files, затем (если есть) нарушение total:
//   { type: 'chunk', name, size, limit } и { type: 'total', size, limit }.
// ok === true, когда нарушений нет.
function checkBudget(files, budget) {
  return { ok: false, total: 0, violations: [] };
}
`,
  solution: `
function checkBudget(files, budget) {
  const violations = [];
  let total = 0;
  for (const f of files) {
    total += f.size;
    const limit = budget.chunks?.[f.name] ?? budget.chunk;
    if (limit !== undefined && f.size > limit) {
      violations.push({ type: 'chunk', name: f.name, size: f.size, limit });
    }
  }
  if (budget.total !== undefined && total > budget.total) {
    violations.push({ type: 'total', size: total, limit: budget.total });
  }
  return { ok: violations.length === 0, total, violations };
}
`,
  tests: `
const files = [
  { name: 'main.js', size: 120 },
  { name: 'vendor.js', size: 180 },
  { name: 'chart.js', size: 60 },
];

it('всё в пределах бюджета', () => {
  expect(checkBudget(files, { total: 400, chunk: 200 })).toEqual({ ok: true, total: 360, violations: [] });
});

it('нарушения чанков в порядке файлов, затем total', () => {
  const res = checkBudget(files, { total: 350, chunk: 150 });
  expect(res.ok).toBe(false);
  expect(res.total).toBe(360);
  expect(res.violations).toEqual([
    { type: 'chunk', name: 'vendor.js', size: 180, limit: 150 },
    { type: 'total', size: 360, limit: 350 },
  ]);
});

it('равный размер допустим', () => {
  expect(checkBudget(files, { total: 360, chunk: 180 }).ok).toBe(true);
});

it('chunks перекрывает chunk для конкретного файла', () => {
  const res = checkBudget(files, { chunk: 150, chunks: { 'vendor.js': 200 } });
  expect(res.ok).toBe(true);
  const strict = checkBudget(files, { chunk: 150, chunks: { 'main.js': 100 } });
  expect(strict.violations.map((v) => v.name)).toEqual(['main.js', 'vendor.js']);
});

it('пустой бюджет ничего не проверяет; пустой список файлов', () => {
  expect(checkBudget(files, {}).ok).toBe(true);
  expect(checkBudget([], { total: 0 })).toEqual({ ok: true, total: 0, violations: [] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем бюджет', text: 'Бандл растёт незаметно: по килобайту на PR. Каждый PR по отдельности «безобиден», а через год страница грузится вдвое дольше. Бюджет превращает «следите за размером» в автоматическое правило: превысили — сборка красная, и решать надо сразу, а не «когда-нибудь».' },
      { title: 'Предел чанка', text: 'Для каждого файла берём персональный предел из `chunks`, иначе общий `chunk`. Оператор `??` важен: предел `0` — корректное значение, а `||` его бы проигнорировал. Нарушение — строго «больше».', code: `const limit = budget.chunks?.[f.name] ?? budget.chunk;\nif (limit !== undefined && f.size > limit) violations.push(...)` },
      { title: 'Сумма и итог', text: 'Сумму считаем в том же проходе, сравниваем в конце и добавляем последним. `ok` выводится из списка нарушений — отдельного флага вести не нужно.' },
    ],
    mistakes: [
      'Использовать `||` вместо `??`: предел 0 или пустая строка трактуются как «нет предела».',
      'Считать нарушением равный размер: бюджет — допустимый максимум.',
      'Мерить размер без сжатия: пользователь скачивает gzip/brotli, бюджет должен быть в этих же единицах.',
    ],
  },
  hints: [
    'Пройдите по файлам один раз: накапливайте сумму и проверяйте предел чанка.',
    'Предел чанка: `budget.chunks?.[name] ?? budget.chunk`.',
    'Нарушение `total` добавляйте после цикла, `ok` — это `violations.length === 0`.',
  ],
});

export const adrExercise = exercise({
  id: 'arch-adr-parse',
  title: 'parseAdr и validateAdr: журнал решений',
  level: 'M',
  starter: `
// ADR — короткий файл о решении. Формат:
//   # ADR-007: Использовать Feature-Sliced Design
//   Статус: accepted            (или: superseded by ADR-012)
//   Дата: 2026-03-14
//   ## Контекст
//   ...текст...
//   ## Решение
//   ...текст...
//   ## Последствия
//   ...текст...
//
// parseAdr(text) -> { id, title, status, supersededBy, date, context, decision, consequences }
//   id — число из 'ADR-007' (7) или null, если заголовка нет; title — текст после двоеточия ('' если нет);
//   status — первое слово после 'Статус:' в нижнем регистре ('' если строки нет);
//   supersededBy — число из 'ADR-012' в строке статуса или null;
//   date — строка после 'Дата:' ('' если нет);
//   context / decision / consequences — тело раздела '## Контекст' / '## Решение' / '## Последствия' (обрезанное; '' если раздела нет).
//
// validateAdr(adr) -> массив кодов проблем (в этом порядке, без повторов):
//   'no-id' — id равен null;  'no-title' — пустой заголовок;
//   'bad-status' — статус не из: proposed, accepted, deprecated, superseded;
//   'no-superseded-by' — статус superseded, но supersededBy нет;
//   'bad-date' — дата не в формате ГГГГ-ММ-ДД;
//   'empty-context', 'empty-decision', 'empty-consequences' — пустой раздел.
function parseAdr(text) {
  return {};
}

function validateAdr(adr) {
  return [];
}
`,
  solution: `
function parseAdr(text) {
  const head = /^#[ \\t]+ADR-(\\d+):[ \\t]*(.*)$/m.exec(text);
  const statusRaw = (/^Статус:[ \\t]*(.*)$/m.exec(text)?.[1] ?? '').trim();
  const sup = /ADR-(\\d+)/.exec(statusRaw);
  const date = (/^Дата:[ \\t]*(.*)$/m.exec(text)?.[1] ?? '').trim();
  const names = { 'Контекст': 'context', 'Решение': 'decision', 'Последствия': 'consequences' };
  const bodies = { context: [], decision: [], consequences: [] };
  let current = null;
  for (const line of text.split('\\n')) {
    const m = /^##[ \\t]+(.+?)[ \\t]*$/.exec(line);
    if (m) {
      current = names[m[1]] ?? null;
    } else if (current) {
      bodies[current].push(line);
    }
  }
  return {
    id: head ? Number(head[1]) : null,
    title: head ? head[2].trim() : '',
    status: statusRaw.split(/\\s+/)[0].toLowerCase(),
    supersededBy: sup ? Number(sup[1]) : null,
    date,
    context: bodies.context.join('\\n').trim(),
    decision: bodies.decision.join('\\n').trim(),
    consequences: bodies.consequences.join('\\n').trim(),
  };
}

function validateAdr(adr) {
  const problems = [];
  if (adr.id === null) problems.push('no-id');
  if (!adr.title) problems.push('no-title');
  if (!['proposed', 'accepted', 'deprecated', 'superseded'].includes(adr.status)) problems.push('bad-status');
  if (adr.status === 'superseded' && adr.supersededBy === null) problems.push('no-superseded-by');
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(adr.date)) problems.push('bad-date');
  if (!adr.context) problems.push('empty-context');
  if (!adr.decision) problems.push('empty-decision');
  if (!adr.consequences) problems.push('empty-consequences');
  return problems;
}
`,
  tests: `
const good = [
  '# ADR-007: Использовать Feature-Sliced Design',
  'Статус: accepted',
  'Дата: 2026-03-14',
  '',
  '## Контекст',
  'Шесть команд, проект растёт, импорты хаотичны.',
  'Новички не находят код.',
  '',
  '## Решение',
  'Переходим на FSD, границы проверяет линтер.',
  '',
  '## Последствия',
  '+ понятные границы',
  '− миграция займёт два спринта',
].join('\\n');

it('parseAdr: все поля', () => {
  expect(parseAdr(good)).toEqual({
    id: 7,
    title: 'Использовать Feature-Sliced Design',
    status: 'accepted',
    supersededBy: null,
    date: '2026-03-14',
    context: 'Шесть команд, проект растёт, импорты хаотичны.\\nНовички не находят код.',
    decision: 'Переходим на FSD, границы проверяет линтер.',
    consequences: '+ понятные границы\\n− миграция займёт два спринта',
  });
});

it('parseAdr: superseded by и регистр статуса', () => {
  const adr = parseAdr('# ADR-3: Redux\\nСтатус: Superseded by ADR-012\\nДата: 2025-01-01');
  expect(adr.status).toBe('superseded');
  expect(adr.supersededBy).toBe(12);
  expect(adr.id).toBe(3);
});

it('parseAdr: пустой документ и неизвестные разделы', () => {
  const adr = parseAdr('просто текст\\n## Что-то ещё\\nтекст');
  expect(adr).toEqual({
    id: null, title: '', status: '', supersededBy: null, date: '',
    context: '', decision: '', consequences: '',
  });
});

it('validateAdr: корректный ADR без проблем', () => {
  expect(validateAdr(parseAdr(good))).toEqual([]);
});

it('validateAdr: пустой документ — все проблемы по порядку', () => {
  expect(validateAdr(parseAdr('нет ничего'))).toEqual([
    'no-id', 'no-title', 'bad-status', 'bad-date', 'empty-context', 'empty-decision', 'empty-consequences',
  ]);
});

it('validateAdr: неизвестный статус и кривая дата', () => {
  const text = good.replace('accepted', 'maybe').replace('2026-03-14', '14.03.2026');
  expect(validateAdr(parseAdr(text))).toEqual(['bad-status', 'bad-date']);
});

it('validateAdr: superseded требует ссылку на заменяющий ADR', () => {
  const noRef = good.replace('accepted', 'superseded');
  expect(validateAdr(parseAdr(noRef))).toEqual(['no-superseded-by']);
  const withRef = good.replace('accepted', 'superseded by ADR-9');
  expect(validateAdr(parseAdr(withRef))).toEqual([]);
});

it('validateAdr: пустой раздел «Последствия»', () => {
  const text = good.split('## Последствия')[0] + '## Последствия\\n\\n';
  expect(validateAdr(parseAdr(text))).toEqual(['empty-consequences']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем структура', text: 'ADR (Architecture Decision Record) — короткая запись «что решили и почему». Он полезен, только если его можно прочитать механически: тогда CI проверяет, что у каждого решения есть контекст и последствия, а статус не выдуман. Поэтому формат фиксированный, а парсер простой.' },
      { title: 'Поля по регулярным выражениям', text: 'Заголовок, статус и дату берём построчными регулярками с флагом `m`. Внимание: в пробелах используем `[ \\t]*`, а не `\\s*` — `\\s` захватит перевод строки и «съест» следующую строку, если значение пустое.', code: `const head = /^#[ \\t]+ADR-(\\d+):[ \\t]*(.*)$/m.exec(text);` },
      { title: 'Разделы — конечный автомат', text: 'Идём по строкам и помним текущий раздел. Встретили `## Контекст` — переключились; обычная строка — добавили в текущий; неизвестный раздел переводит в «никуда», чтобы чужой текст не попал в тело.' },
      { title: 'Валидатор', text: 'Валидатор возвращает **коды**, а не тексты: коды удобно тестировать и показывать в CI по-разному. Порядок проверок фиксирован — результат детерминирован.' },
    ],
    mistakes: [
      'Использовать `\\s*` вместо `[ \\t]*` в построчных регулярках: захватывается перевод строки.',
      'Забыть флаг `m`: `^` и `$` тогда относятся ко всему тексту, а не к строке.',
      'Не сбрасывать текущий раздел на неизвестном заголовке: чужой текст попадает в «Последствия».',
      'Возвращать из валидатора строки сообщений: их сложно сравнивать и переводить.',
    ],
  },
  hints: [
    'Заголовок: `/^#[ \\t]+ADR-(\\d+):[ \\t]*(.*)$/m`. Статус и дату ищите похожими регулярками.',
    'Для разделов храните «текущее имя раздела» и копите строки в массивах; на `## ...` переключайте.',
    'Валидатор — последовательность `if (...) problems.push(код)` в порядке из условия.',
  ],
});

export const cyclesExercise = exercise({
  id: 'arch-find-cycles',
  title: '🔧 findCycles и checkBans: правила зависимостей',
  level: 'S',
  starter: `
// Fitness function «в графе импортов нет циклов» + запрещающие правила в стиле dependency-cruiser.
// graph: { модуль: [модули, которые он импортирует] }. Модуль может встречаться только в списках (без своего ключа).
//
// findCycles(graph) -> массив циклических групп. Группа — множество модулей, каждый из которых достижим из каждого
//   (сильно связная компонента) размером больше 1, либо модуль, импортирующий сам себя.
//   Внутри группы имена по алфавиту; группы упорядочены по первому имени.
//   Пример: { a:['b'], b:['c'], c:['a','d'], d:[] } -> [['a','b','c']].
//
// checkBans(graph, bans) -> массив нарушений вида 'from -> to' (в порядке обхода: ключи graph в порядке объявления,
//   затем импорты в порядке массива). bans: [{ from, to }] — префиксы путей. Ребро нарушает правило,
//   если from-модуль начинается с ban.from, а to-модуль — с ban.to. Одно ребро — одно нарушение, даже если подходит несколько правил.
function findCycles(graph) {
  return [];
}

function checkBans(graph, bans) {
  return [];
}
`,
  solution: `
function findCycles(graph) {
  const nodes = new Set(Object.keys(graph));
  for (const deps of Object.values(graph)) for (const d of deps) nodes.add(d);
  const index = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const groups = [];
  let counter = 0;

  function visit(v) {
    index.set(v, counter);
    low.set(v, counter);
    counter++;
    stack.push(v);
    onStack.add(v);
    for (const w of graph[v] ?? []) {
      if (!index.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v), low.get(w)));
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v), index.get(w)));
      }
    }
    if (low.get(v) === index.get(v)) {
      const group = [];
      let w;
      do {
        w = stack.pop();
        onStack.delete(w);
        group.push(w);
      } while (w !== v);
      if (group.length > 1 || (graph[v] ?? []).includes(v)) groups.push(group.sort());
    }
  }

  for (const v of [...nodes].sort()) if (!index.has(v)) visit(v);
  return groups.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function checkBans(graph, bans) {
  const violations = [];
  for (const [from, deps] of Object.entries(graph)) {
    for (const to of deps) {
      if (bans.some((b) => from.startsWith(b.from) && to.startsWith(b.to))) {
        violations.push(from + ' -> ' + to);
      }
    }
  }
  return violations;
}
`,
  tests: `
it('findCycles: нет циклов', () => {
  expect(findCycles({ a: ['b'], b: ['c'], c: [] })).toEqual([]);
  expect(findCycles({})).toEqual([]);
});

it('findCycles: простой цикл и хвост', () => {
  expect(findCycles({ a: ['b'], b: ['c'], c: ['a', 'd'], d: [] })).toEqual([['a', 'b', 'c']]);
});

it('findCycles: самоимпорт — тоже цикл', () => {
  expect(findCycles({ a: ['a'], b: ['a'] })).toEqual([['a']]);
});

it('findCycles: две независимые группы, порядок по алфавиту', () => {
  const g = { x: ['y'], y: ['x'], m: ['n'], n: ['o'], o: ['m'], z: ['x'] };
  expect(findCycles(g)).toEqual([['m', 'n', 'o'], ['x', 'y']]);
});

it('findCycles: связанные циклы с общим узлом — одна группа', () => {
  const g = { a: ['b'], b: ['a', 'c'], c: ['b'] };
  expect(findCycles(g)).toEqual([['a', 'b', 'c']]);
});

it('findCycles: узлы без собственных ключей', () => {
  expect(findCycles({ a: ['ext'], b: ['ext'] })).toEqual([]);
});

it('findCycles: длинная цепочка не ломает стек', () => {
  const g = {};
  for (let i = 0; i < 500; i++) g['n' + String(i).padStart(3, '0')] = ['n' + String(i + 1).padStart(3, '0')];
  g.n500 = ['n000'];
  expect(findCycles(g)[0].length).toBe(501);
});

const g = {
  'features/cart': ['entities/product', 'widgets/header', 'shared/ui'],
  'entities/product': ['features/cart', 'shared/ui'],
  'shared/ui': [],
};

it('checkBans: запрещённые направления импорта', () => {
  const bans = [{ from: 'features/', to: 'widgets/' }, { from: 'entities/', to: 'features/' }];
  expect(checkBans(g, bans)).toEqual(['features/cart -> widgets/header', 'entities/product -> features/cart']);
});

it('checkBans: без правил и без нарушений', () => {
  expect(checkBans(g, [])).toEqual([]);
  expect(checkBans(g, [{ from: 'shared/', to: 'features/' }])).toEqual([]);
});

it('checkBans: ребро считается один раз', () => {
  const bans = [{ from: 'features/', to: 'widgets/' }, { from: 'features/cart', to: 'widgets/header' }];
  expect(checkBans(g, bans)).toEqual(['features/cart -> widgets/header']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считается циклом', text: 'Если `a` импортирует `b`, а `b` — `a`, при загрузке один из них увидит другой наполовину инициализированным: получится `undefined` в самый неожиданный момент, а тестировать модули по отдельности нельзя. Цикл может быть длинным (`a → b → c → a`), поэтому ищем не пары, а **сильно связные компоненты**: группы, где из каждого узла можно дойти до каждого.' },
      { title: 'Алгоритм Тарьяна', text: 'Обход в глубину: каждому узлу даём номер `index` и `low` — наименьший номер, достижимый из него. Если после обхода потомков `low === index`, узел — «корень» группы: всё, что лежит в стеке выше него, образует компоненту. Группа размера 1 — не цикл, если только узел не импортирует сам себя.', code: `if (low.get(v) === index.get(v)) { /* снимаем со стека до v */ }` },
      { title: 'Детерминированный результат', text: 'Узлы обходим в алфавитном порядке, внутри групп сортируем имена, группы — по первому имени. Это нужно не для красоты: вывод CI должен быть одинаковым при каждом запуске, иначе сравнивать его с эталоном и читать диффы невозможно.' },
      { title: 'Запрещающие правила', text: '`checkBans` проходит по рёбрам и проверяет префиксы путей. Правила «слой A не должен знать о слое B» вы уже писали в уроке про FSD; здесь они вынесены в данные, как в `dependency-cruiser` или ESLint `boundaries`: команда меняет конфиг, а не код проверки.' },
    ],
    mistakes: [
      'Искать только прямые циклы `a ↔ b`: длинные циклы через три-четыре модуля — самые коварные.',
      'Считать группу из одного узла циклом: нужен самоимпорт, иначе любой модуль будет «циклом».',
      'Не учитывать узлы, которые есть только в списках импортов (внешние пакеты): `graph[v]` будет `undefined`.',
      'Не сортировать вывод: красный CI при каждом запуске с разным текстом ошибки.',
    ],
  },
  hints: [
    'Соберите множество всех узлов — и ключей, и тех, что встречаются только в списках импортов.',
    'Алгоритм Тарьяна: `index`, `low`, стек и множество «в стеке»; группа закрывается, когда `low[v] === index[v]`.',
    'Для `checkBans` пройдите рёбра в порядке объявления и проверьте `bans.some(...)` с `startsWith`.',
  ],
});
