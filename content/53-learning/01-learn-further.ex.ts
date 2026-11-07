import { exercise, quiz } from '../../src/data/types';

export const readingQuiz = quiz({
  id: 'learn-further-reading-quiz',
  level: 'M',
  question: 'Вам нужно понять, как устроена незнакомая функция в большой библиотеке. С чего начать? (несколько ответов)',
  options: [
    { text: 'Найти тест, который вызывает эту функцию, запустить его под отладчиком и пройти шаг за шагом', correct: true, explain: 'Тест — это живой пример вызова с конкретными данными. Отладчик показывает реальный путь исполнения, а не то, каким он «должен» быть по названиям.' },
    { text: 'Найти точку входа (публичный экспорт) и идти вниз по вызовам, пока не дойдёте до нужного места, записывая путь', correct: true, explain: 'Чтение сверху вниз от публичного API даёт контекст: вы знаете, зачем функция вызывается, а не только что она делает.' },
    { text: 'Прочитать весь репозиторий подряд, начиная с первого файла по алфавиту', explain: 'Порядок файлов не связан с порядком исполнения. Вы утонете в деталях, не поняв ни одного сценария.' },
    { text: 'Сразу переписать функцию «как надо» и посмотреть, сломается ли что-нибудь', explain: 'Без понимания контракта вы не знаете, что считать поломкой. Сначала читаем и наблюдаем, потом меняем.' },
  ],
});

export const firstPrQuiz = quiz({
  id: 'learn-further-first-pr-quiz',
  level: 'S',
  question: 'Вы хотите сделать первый вклад в открытый проект. Какой план разумнее всего?',
  options: [
    { text: 'Прочитать CONTRIBUTING, запустить проект и тесты локально, взять задачу с меткой good first issue, написать в ней, что беретесь, и открыть небольшой PR с тестом', correct: true, explain: 'Так вы не тратите время мейнтейнеров на сюрпризы: правила известны, задача согласована, изменение маленькое и проверяемое.' },
    { text: 'Открыть PR с переписыванием модуля на «более чистую» архитектуру — проекту это пойдёт на пользу', explain: 'Крупные непрошеные изменения почти никогда не принимают: их дорого ревьюить, и они не согласованы с планами проекта. Сначала обсуждение в issue.' },
    { text: 'Отправить PR без запуска тестов — CI всё проверит', explain: 'CI — не замена локальной проверке. Падающий PR раздражает мейнтейнеров и тратит их время.' },
    { text: 'Взять самый популярный проект и самую сложную задачу: так вас заметят', explain: 'В больших проектах сложные задачи требуют контекста, которого у новичка нет. Начните с небольшой задачи или с проекта, которым вы пользуетесь сами.' },
  ],
});

export const parseGithubUrlExercise = exercise({
  id: 'learn-further-parse-github-url',
  title: 'parseGithubUrl: разобрать ссылку на репозиторий, issue или PR',
  level: 'J',
  starter: `
// Разбор ссылки на GitHub — первый шаг любого вклада: понять, на что именно вам дали ссылку.
// parseGithubUrl(url) -> { owner, repo, kind, number }
//   • 'https://github.com/facebook/react'            -> { owner: 'facebook', repo: 'react', kind: 'repo',  number: null }
//   • 'https://github.com/facebook/react/issues/12'  -> kind: 'issue', number: 12
//   • 'https://github.com/facebook/react/pull/45'    -> kind: 'pull',  number: 45
//   • допускаются http, www., завершающий слэш, суффикс '.git' у репозитория, '?query' и '#hash' в конце (их игнорируем);
//   • не строка или хост не github.com / www.github.com → Error('not github');
//   • хост верный, но путь другой (нет owner/repo, номер не число, лишние сегменты) → Error('bad ref').
function parseGithubUrl(url) {
  return null;
}
`,
  solution: `
function parseGithubUrl(url) {
  if (typeof url !== 'string' || !/^https?:\\/\\/(?:www\\.)?github\\.com\\//.test(url)) throw new Error('not github');
  const m = url.match(/^https?:\\/\\/(?:www\\.)?github\\.com\\/([\\w.-]+)\\/([\\w.-]+?)(?:\\.git)?(?:\\/(issues|pull)\\/(\\d+))?\\/?(?:[?#].*)?$/);
  if (!m) throw new Error('bad ref');
  const [, owner, repo, seg, num] = m;
  return {
    owner,
    repo,
    kind: seg === 'issues' ? 'issue' : seg === 'pull' ? 'pull' : 'repo',
    number: num === undefined ? null : Number(num),
  };
}
`,
  tests: `
it('репозиторий', () => {
  expect(parseGithubUrl('https://github.com/facebook/react')).toEqual({ owner: 'facebook', repo: 'react', kind: 'repo', number: null });
  expect(parseGithubUrl('https://github.com/vercel/next.js/')).toEqual({ owner: 'vercel', repo: 'next.js', kind: 'repo', number: null });
  expect(parseGithubUrl('https://github.com/vitejs/vite.git')).toEqual({ owner: 'vitejs', repo: 'vite', kind: 'repo', number: null });
});

it('issue и pull request', () => {
  expect(parseGithubUrl('https://github.com/facebook/react/issues/12')).toEqual({ owner: 'facebook', repo: 'react', kind: 'issue', number: 12 });
  expect(parseGithubUrl('http://www.github.com/facebook/react/pull/45/')).toEqual({ owner: 'facebook', repo: 'react', kind: 'pull', number: 45 });
});

it('query и hash игнорируются', () => {
  expect(parseGithubUrl('https://github.com/a/b/pull/7?diff=split#files')).toEqual({ owner: 'a', repo: 'b', kind: 'pull', number: 7 });
  expect(parseGithubUrl('https://github.com/a/b#readme').kind).toBe('repo');
});

it('чужой хост или не строка — not github', () => {
  expect(() => parseGithubUrl('https://gitlab.com/a/b')).toThrow('not github');
  expect(() => parseGithubUrl('https://notgithub.com/a/b')).toThrow('not github');
  expect(() => parseGithubUrl(42)).toThrow('not github');
});

it('странный путь — bad ref', () => {
  expect(() => parseGithubUrl('https://github.com/a')).toThrow('bad ref');
  expect(() => parseGithubUrl('https://github.com/a/b/issues/abc')).toThrow('bad ref');
  expect(() => parseGithubUrl('https://github.com/a/b/issues')).toThrow('bad ref');
  expect(() => parseGithubUrl('https://github.com/a/b/tree/main')).toThrow('bad ref');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем разбирать ссылки', text: 'Когда вы работаете с open source, вы постоянно общаетесь ссылками: на issue, на PR, на репозиторий. Скрипты, боты и ваши заметки начинаются с одного вопроса: **что это за ссылка и какие у неё части?**' },
      { title: 'Две проверки — две ошибки', text: 'Сначала проверяем хост: чужой хост — это `not github`. Потом разбираем путь: если хост верный, а путь странный, это `bad ref`. Разные ошибки помогают вызывающему понять, что чинить.', code: "if (typeof url !== 'string' || !/^https?:\\/\\/(?:www\\.)?github\\.com\\//.test(url)) throw new Error('not github');" },
      { title: 'Регулярное выражение по частям', text: '`owner` и `repo` — группы из букв, цифр, точки, дефиса и подчёркивания. Репозиторий берём **лениво** (`+?`), чтобы необязательный суффикс `.git` не попал в имя, но `next.js` при этом остался целым. Затем необязательная пара `issues|pull` + число, слэш и хвост `?…`/`#…`.' },
      { title: 'Тип и номер', text: 'Если сегмента нет — это репозиторий, номер `null`. Иначе переводим сегмент в `kind` (`issues` → `issue`) и строку цифр — в число.' },
    ],
    mistakes: [
      'Жадный `[\\w.-]+` для repo: суффикс `.git` попадает в имя.',
      'Забыть про необязательный завершающий слэш и про `?query`.',
      'Принять `github.com.evil.com` из-за проверки через `includes`: нужна проверка начала строки.',
      'Оставить `number` строкой: потом `12 === "12"` не сработает.',
    ],
  },
  hints: [
    'Хост проверяйте отдельным регулярным выражением до разбора пути.',
    'Для repo используйте ленивый квантификатор `+?`.',
    'Необязательная часть `(?:\\/(issues|pull)\\/(\\d+))?` даёт `undefined`, если её нет.',
  ],
});

export const pickIssuesExercise = exercise({
  id: 'learn-further-pick-issues',
  title: 'pickIssues: выбрать «good first issue»',
  level: 'M',
  starter: `
// Подбор задач для первого вклада.
// pickIssues(issues, profile, now) -> массив id
//   • issues: [{ id, labels: string[], comments, updatedAt, assignee, state }];
//       updatedAt и now — номера дней, state — 'open' | 'closed', assignee — строка или null;
//   • profile: { skills?: string[], limit?: number } (может быть не передан); limit по умолчанию 5;
//   • подходит задача, если: state === 'open', assignee нет (null/undefined), есть метка 'good first issue',
//       нет метки 'wontfix', и now - updatedAt <= 180 (старше — скорее всего заброшена); метки — без учёта регистра;
//   • очки: +3 за каждый навык профиля, совпавший с меткой; +2 за метку 'help wanted';
//       +2, если now - updatedAt <= 30; -2, если comments > 10 (спорная задача);
//   • порядок: очки по убыванию, затем updatedAt по убыванию, затем порядок в списке;
//   • вернуть не больше limit id; issues не массив → Error('bad issues'); входные данные не менять.
function pickIssues(issues, profile, now) {
  return [];
}
`,
  solution: `
function pickIssues(issues, profile, now) {
  if (!Array.isArray(issues)) throw new Error('bad issues');
  const p = profile || {};
  const skills = (p.skills || []).map((s) => String(s).toLowerCase());
  const limit = typeof p.limit === 'number' ? p.limit : 5;
  return issues
    .map((it, i) => ({ it, i, labels: (it.labels || []).map((l) => String(l).toLowerCase()) }))
    .filter(({ it, labels }) =>
      it.state === 'open' &&
      (it.assignee === null || it.assignee === undefined) &&
      labels.includes('good first issue') &&
      !labels.includes('wontfix') &&
      now - it.updatedAt <= 180)
    .map((x) => {
      let score = 0;
      for (const s of skills) if (x.labels.includes(s)) score += 3;
      if (x.labels.includes('help wanted')) score += 2;
      if (now - x.it.updatedAt <= 30) score += 2;
      if (x.it.comments > 10) score -= 2;
      return { ...x, score };
    })
    .sort((a, b) => b.score - a.score || b.it.updatedAt - a.it.updatedAt || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.it.id);
}
`,
  tests: `
const now = 1000;
const issues = [
  { id: 'a', labels: ['good first issue', 'react'], comments: 2, updatedAt: 990, assignee: null, state: 'open' },
  { id: 'b', labels: ['Good First Issue', 'help wanted', 'typescript'], comments: 12, updatedAt: 900, assignee: null, state: 'open' },
  { id: 'c', labels: ['good first issue', 'react', 'help wanted'], comments: 0, updatedAt: 970, assignee: 'bob', state: 'open' },
  { id: 'd', labels: ['good first issue', 'docs'], comments: 1, updatedAt: 700, assignee: null, state: 'open' },
  { id: 'e', labels: ['bug', 'react'], comments: 0, updatedAt: 995, assignee: null, state: 'open' },
  { id: 'f', labels: ['good first issue', 'wontfix'], comments: 0, updatedAt: 995, assignee: null, state: 'open' },
  { id: 'g', labels: ['good first issue', 'react', 'typescript'], comments: 3, updatedAt: 995, assignee: null, state: 'open' },
  { id: 'h', labels: ['good first issue', 'help wanted'], comments: 0, updatedAt: 980, assignee: null, state: 'closed' },
  { id: 'i', labels: ['good first issue', 'react'], comments: 0, updatedAt: 985, assignee: null, state: 'open' },
];

it('отсеивает занятые, закрытые, устаревшие и без нужной метки', () => {
  const ids = pickIssues(issues, { skills: ['react', 'typescript'] }, now);
  expect(ids).toEqual(['g', 'a', 'i', 'b']);
  for (const bad of ['c', 'd', 'e', 'f', 'h']) expect(ids).not.toContain(bad);
});

it('навыки влияют на порядок', () => {
  expect(pickIssues(issues, { skills: ['TypeScript'] }, now)).toEqual(['g', 'b', 'a', 'i']);
});

it('limit обрезает список; по умолчанию 5', () => {
  expect(pickIssues(issues, { skills: ['react', 'typescript'], limit: 2 }, now)).toEqual(['g', 'a']);
  const many = Array.from({ length: 8 }, (_, i) => ({ id: 'x' + i, labels: ['good first issue'], comments: 0, updatedAt: 990, assignee: null, state: 'open' }));
  expect(pickIssues(many, undefined, now)).toHaveLength(5);
});

it('границы: 180 дней включительно, свежесть — 30 дней включительно', () => {
  const edge = [
    { id: 'x', labels: ['good first issue'], comments: 0, updatedAt: 820, assignee: null, state: 'open' },
    { id: 'y', labels: ['good first issue'], comments: 0, updatedAt: 819, assignee: null, state: 'open' },
    { id: 'z', labels: ['good first issue'], comments: 0, updatedAt: 970, assignee: null, state: 'open' },
  ];
  expect(pickIssues(edge, {}, now)).toEqual(['z', 'x']);
});

it('при равенстве очков порядок в списке сохраняется', () => {
  const same = [
    { id: 'p', labels: ['good first issue'], comments: 0, updatedAt: 500 + 500, assignee: null, state: 'open' },
    { id: 'q', labels: ['good first issue'], comments: 0, updatedAt: 1000, assignee: null, state: 'open' },
  ];
  expect(pickIssues(same, {}, now)).toEqual(['p', 'q']);
});

it('очки: свежесть даёт +2, и этого хватает, чтобы догнать help wanted', () => {
  const list = [
    { id: 'old', labels: ['good first issue', 'help wanted'], comments: 0, updatedAt: 900, assignee: null, state: 'open' },
    { id: 'fresh', labels: ['good first issue'], comments: 0, updatedAt: 970, assignee: null, state: 'open' },
  ];
  expect(pickIssues(list, {}, now)).toEqual(['fresh', 'old']);
});

it('очки: штраф только при comments > 10', () => {
  const list = [
    { id: 'quiet', labels: ['good first issue'], comments: 0, updatedAt: 850, assignee: null, state: 'open' },
    { id: 'ten', labels: ['good first issue'], comments: 10, updatedAt: 900, assignee: null, state: 'open' },
    { id: 'eleven', labels: ['good first issue'], comments: 11, updatedAt: 950, assignee: null, state: 'open' },
  ];
  expect(pickIssues(list, {}, now)).toEqual(['ten', 'quiet', 'eleven']);
});

it('неверные данные — ошибка, вход не меняется', () => {
  expect(() => pickIssues(null, {}, now)).toThrow('bad issues');
  const copy = JSON.stringify(issues);
  pickIssues(issues, { skills: ['react'] }, now);
  expect(JSON.stringify(issues)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не «первая попавшаяся» задача', text: 'Метка `good first issue` — не гарантия. Задачу уже могут делать, она может быть устаревшей, а под ней — спор на пятнадцать комментариев. Новичок теряет вечер и энтузиазм. Выбор задачи — это **фильтр по признакам риска + оценка пользы лично для вас**.' },
      { title: 'Сначала жёсткие фильтры', text: 'Открыта, никто не назначен, метка есть, нет `wontfix`, не старше полугода. Метки сравниваем без регистра: в репозиториях пишут по-разному.', code: "it.state === 'open' && !it.assignee && labels.includes('good first issue') && now - it.updatedAt <= 180" },
      { title: 'Потом очки', text: 'Совпавшие навыки дают +3 каждый, `help wanted` — +2 (мейнтейнеры ждут помощи), свежая активность — +2, длинная дискуссия — −2: вокруг задачи нет согласия.' },
      { title: 'Стабильный порядок', text: 'Очки → свежесть → исходный индекс. Исходный индекс хранится заранее, чтобы порядок не зависел от движка. Результат — `slice(0, limit)`, а входной массив не меняем.' },
    ],
    mistakes: [
      'Проверять метку с учётом регистра: `Good First Issue` пропадает.',
      'Сортировать входной массив на месте: вызывающий видит чужое изменение.',
      'Считать `assignee: undefined` занятой задачей.',
      'Использовать строгое `<` на границе 180/30 дней, когда в условии «включительно».',
    ],
  },
  hints: [
    'Сначала `filter` по жёстким условиям, затем `map` с очками.',
    'Навык совпадает, если нижний регистр метки равен нижнему регистру навыка.',
    'Индекс элемента нужен для третьего ключа сортировки — сохраните его до `filter`.',
  ],
});

export const codeMapExercise = exercise({
  id: 'learn-further-code-map',
  title: '🔧 createCodeMap: карта вызовов для чтения чужого кода',
  level: 'S',
  starter: `
// Карта вызовов — то, что вы рисуете на бумаге, читая чужой код: кто кого вызывает.
// createCodeMap(graph) -> { nodes, entryPoints, callers, pathTo, readingOrder }
//   • graph: { [функция]: string[] } — список вызываемых функций; вызываемые, которых нет среди ключей, — тоже узлы;
//       значение не массив / graph не объект → Error('bad graph'); повторы в списке вызовов игнорируются;
//   • nodes() — все узлы: сначала ключи в порядке объекта, затем остальные вызываемые в порядке появления;
//   • entryPoints() — узлы, которые никто не вызывает (самовызов не считается), в порядке nodes();
//   • callers(fn) — кто вызывает fn (без самой fn), в порядке nodes(); неизвестный fn → Error('unknown');
//   • pathTo(from, to) — кратчайший путь вызовов массивом; при равной длине выбираем по порядку списков вызовов;
//       from === to -> [from]; пути нет -> null; неизвестный узел -> Error('unknown');
//   • readingOrder(entry) — порядок чтения вширь (BFS) от entry: каждый достижимый узел один раз;
//       неизвестный entry -> Error('unknown').
function createCodeMap(graph) {
  return {
    nodes() { return []; },
    entryPoints() { return []; },
    callers() { return []; },
    pathTo() { return null; },
    readingOrder() { return []; },
  };
}
`,
  solution: `
function createCodeMap(graph) {
  if (graph === null || typeof graph !== 'object' || Array.isArray(graph)) throw new Error('bad graph');
  const edges = new Map();
  for (const key of Object.keys(graph)) {
    if (!Array.isArray(graph[key])) throw new Error('bad graph');
    edges.set(key, [...new Set(graph[key])]);
  }
  const order = [...edges.keys()];
  for (const list of edges.values()) {
    for (const c of list) if (!edges.has(c) && !order.includes(c)) order.push(c);
  }
  const out = (fn) => edges.get(fn) || [];
  const check = (fn) => {
    if (!order.includes(fn)) throw new Error('unknown');
  };
  const calls = (a, b) => a !== b && out(a).includes(b);
  return {
    nodes() {
      return [...order];
    },
    entryPoints() {
      return order.filter((n) => !order.some((m) => calls(m, n)));
    },
    callers(fn) {
      check(fn);
      return order.filter((m) => calls(m, fn));
    },
    pathTo(from, to) {
      check(from);
      check(to);
      if (from === to) return [from];
      const prev = new Map([[from, null]]);
      const queue = [from];
      while (queue.length) {
        const cur = queue.shift();
        for (const next of out(cur)) {
          if (prev.has(next)) continue;
          prev.set(next, cur);
          if (next === to) {
            const path = [];
            for (let n = to; n !== null; n = prev.get(n)) path.unshift(n);
            return path;
          }
          queue.push(next);
        }
      }
      return null;
    },
    readingOrder(entry) {
      check(entry);
      const seen = new Set([entry]);
      const queue = [entry];
      const result = [];
      while (queue.length) {
        const cur = queue.shift();
        result.push(cur);
        for (const next of out(cur)) {
          if (seen.has(next)) continue;
          seen.add(next);
          queue.push(next);
        }
      }
      return result;
    },
  };
}
`,
  tests: `
const graph = {
  main: ['parse', 'render'],
  parse: ['tokenize', 'validate'],
  render: ['layout', 'paint'],
  validate: ['tokenize'],
  layout: [],
  paint: ['raster'],
  helper: ['tokenize'],
};

it('nodes: сначала ключи, потом остальные вызываемые', () => {
  expect(createCodeMap(graph).nodes()).toEqual(['main', 'parse', 'render', 'validate', 'layout', 'paint', 'helper', 'tokenize', 'raster']);
});

it('entryPoints: узлы, которые никто не вызывает', () => {
  expect(createCodeMap(graph).entryPoints()).toEqual(['main', 'helper']);
});

it('entryPoints: самовызов не считается, цикл без входа даёт пусто', () => {
  expect(createCodeMap({ f: ['f', 'g'] }).entryPoints()).toEqual(['f']);
  expect(createCodeMap({ a: ['b'], b: ['a', 'c'] }).entryPoints()).toEqual([]);
});

it('callers: кто использует функцию', () => {
  const map = createCodeMap(graph);
  expect(map.callers('tokenize')).toEqual(['parse', 'validate', 'helper']);
  expect(map.callers('main')).toEqual([]);
  expect(() => map.callers('nope')).toThrow('unknown');
});

it('pathTo: кратчайший путь', () => {
  const map = createCodeMap(graph);
  expect(map.pathTo('main', 'tokenize')).toEqual(['main', 'parse', 'tokenize']);
  expect(map.pathTo('main', 'raster')).toEqual(['main', 'render', 'paint', 'raster']);
  expect(map.pathTo('parse', 'parse')).toEqual(['parse']);
});

it('pathTo: нет пути — null, неизвестный узел — ошибка', () => {
  const map = createCodeMap(graph);
  expect(map.pathTo('parse', 'paint')).toBeNull();
  expect(map.pathTo('tokenize', 'main')).toBeNull();
  expect(() => map.pathTo('x', 'main')).toThrow('unknown');
  expect(() => map.pathTo('main', 'x')).toThrow('unknown');
});

it('pathTo: цикл не зацикливает поиск', () => {
  const map = createCodeMap({ a: ['b'], b: ['a', 'c'] });
  expect(map.pathTo('a', 'c')).toEqual(['a', 'b', 'c']);
  expect(map.pathTo('c', 'a')).toBeNull();
});

it('readingOrder: вширь от входной точки, без повторов', () => {
  const map = createCodeMap(graph);
  expect(map.readingOrder('main')).toEqual(['main', 'parse', 'render', 'tokenize', 'validate', 'layout', 'paint', 'raster']);
  expect(map.readingOrder('helper')).toEqual(['helper', 'tokenize']);
  expect(createCodeMap({ a: ['b'], b: ['a', 'c'] }).readingOrder('a')).toEqual(['a', 'b', 'c']);
  expect(() => map.readingOrder('x')).toThrow('unknown');
});

it('pathTo: при равной длине берётся путь по порядку списков вызовов; короткий путь побеждает длинный, даже если он записан позже', () => {
  expect(createCodeMap({ a: ['b', 'c'], b: ['d'], c: ['d'] }).pathTo('a', 'd')).toEqual(['a', 'b', 'd']);
  expect(createCodeMap({ a: ['c', 'b'], b: ['d'], c: ['d'] }).pathTo('a', 'd')).toEqual(['a', 'c', 'd']);
  // прямой вызов записан последним, но он короче обхода через b и c
  expect(createCodeMap({ a: ['b', 'd'], b: ['c'], c: ['d'] }).pathTo('a', 'd')).toEqual(['a', 'd']);
  // обход вглубь пошёл бы по первой ветке до конца и нашёл бы длинный путь
  expect(createCodeMap({ a: ['b', 'e'], b: ['c'], c: ['d'], d: ['t'], e: ['t'] }).pathTo('a', 't')).toEqual(['a', 'e', 't']);
});

it('внешние функции (без собственной записи) — тоже полноценные узлы: путь к ним, из них, чтение от них', () => {
  const map = createCodeMap({ a: ['x'], b: ['x', 'y'] });
  expect(map.nodes()).toEqual(['a', 'b', 'x', 'y']);
  expect(map.callers('x')).toEqual(['a', 'b']);
  expect(map.callers('y')).toEqual(['b']);
  expect(map.pathTo('x', 'x')).toEqual(['x']);
  expect(map.pathTo('x', 'y')).toBeNull();
  expect(map.pathTo('b', 'y')).toEqual(['b', 'y']);
  expect(map.readingOrder('x')).toEqual(['x']);
  expect(map.entryPoints()).toEqual(['a', 'b']);
});

it('порядок узлов: ключи как в объекте, затем внешние в порядке первого появления, без повторов', () => {
  const map = createCodeMap({ a: ['z', 'y', 'z'], b: ['y', 'x'], c: [] });
  expect(map.nodes()).toEqual(['a', 'b', 'c', 'z', 'y', 'x']);
  expect(map.callers('y')).toEqual(['a', 'b']);
});

it('самовызов: у рекурсивной функции нет «вызывающей» самой себя, но путь и чтение работают', () => {
  const map = createCodeMap({ f: ['f', 'g'], g: [] });
  expect(map.callers('f')).toEqual([]);
  expect(map.callers('g')).toEqual(['f']);
  expect(map.readingOrder('f')).toEqual(['f', 'g']);
  expect(map.pathTo('f', 'g')).toEqual(['f', 'g']);
});

it('readingOrder: узел, достижимый двумя путями разной длины, стоит на месте по самому короткому', () => {
  // d достижим и через b (глубина 2), и напрямую (глубина 1)
  expect(createCodeMap({ a: ['b', 'd'], b: ['c', 'd'], c: [], d: ['e'] }).readingOrder('a')).toEqual(['a', 'b', 'd', 'c', 'e']);
  expect(createCodeMap({ a: [] }).readingOrder('a')).toEqual(['a']);
});

it('пустой граф и разные виды неверных графов', () => {
  const empty = createCodeMap({});
  expect(empty.nodes()).toEqual([]);
  expect(empty.entryPoints()).toEqual([]);
  expect(() => empty.callers('a')).toThrow('unknown');
  for (const bad of [undefined, 'a', 42, [], [['a', 'b']]]) expect(() => createCodeMap(bad)).toThrow('bad graph');
  for (const value of [null, undefined, { b: 1 }, 5]) expect(() => createCodeMap({ a: value })).toThrow('bad graph');
});

it('повторы вызовов игнорируются, неверный граф — ошибка', () => {
  expect(createCodeMap({ a: ['b', 'b'] }).readingOrder('a')).toEqual(['a', 'b']);
  expect(() => createCodeMap(null)).toThrow('bad graph');
  expect(() => createCodeMap({ a: 'b' })).toThrow('bad graph');
});

it('граф не меняется', () => {
  const copy = JSON.stringify(graph);
  const map = createCodeMap(graph);
  map.readingOrder('main');
  map.pathTo('main', 'raster');
  expect(JSON.stringify(graph)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Читать код — значит строить карту', text: 'В большом проекте нельзя прочитать всё. Опытные разработчики держат в голове (или на бумаге) **карту вызовов**: где вход, кто кого зовёт, по какому пути данные попадают в интересующее место. `createCodeMap` — эта карта в виде данных. Обход вширь тот же, что в уроке про [графы](/learn/44-algorithms/02-trees-graphs).' },
      { title: 'Узлы и входные точки', text: 'Узлы — и ключи графа, и вызываемые функции, которых нет среди ключей (например, внешние). Входная точка — узел, которого никто не вызывает: обработчик события, `main`, экспорт библиотеки. Самовызов не считается, иначе у рекурсивной функции не было бы входа.', code: 'const calls = (a, b) => a !== b && out(a).includes(b);\nentryPoints() { return order.filter((n) => !order.some((m) => calls(m, n))); }' },
      { title: 'Кратчайший путь: BFS с запоминанием предка', text: 'Чтобы ответить «как `main` доходит до `raster`», идём вширь и запоминаем для каждого узла, откуда пришли. Нашли цель — разворачиваем цепочку назад. `Map` предков заодно защищает от циклов: посещённый узел второй раз не берём.', code: 'prev.set(next, cur);\nif (next === to) { /* собрать путь через prev */ }' },
      { title: 'Порядок чтения', text: '`readingOrder` — тот же обход без цели: сначала ближайшие вызовы, потом глубже. Так удобно планировать чтение: сначала понять, что делает `main` на верхнем уровне, и только потом спускаться.' },
    ],
    mistakes: [
      'Не запоминать посещённые узлы: цикл `a → b → a` вешает цикл `while`.',
      'Считать самовызов входящим ребром: рекурсивная функция «пропадает» из входных точек.',
      'Терять вызываемые функции, которых нет среди ключей: путь до внешней функции не находится.',
      'Использовать `queue.pop()` вместо `shift()`: получается обход вглубь, а не вширь.',
    ],
  },
  hints: [
    'Сначала постройте `Map` рёбер (с дедупликацией через `Set`) и массив `order` всех узлов.',
    'Входные точки: у узла нет вызывающих, кроме него самого.',
    'Для пути храните `prev` — «откуда пришли»; цепочку разверните с конца через `unshift`.',
    '`readingOrder` — тот же BFS, но без цели.',
  ],
});
