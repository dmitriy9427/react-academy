import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).
// Выражения GitHub Actions («доллар, две фигурные скобки») в этом файле пишем через «@@» и заменяем функцией GH.

const GH = (s: string) => s.split('@@').join('$');

// ---------------------------------------------------------------------------
// 1. flakyVerdict (J)
// ---------------------------------------------------------------------------

const FLAKY_CODE = String.raw`
function flakyVerdict(results, retries) {
  const max = retries + 1;
  for (let i = 0; i < max; i++) {
    if (results[i]) return { verdict: i === 0 ? 'pass' : 'flaky', attempts: i + 1 };
  }
  return { verdict: 'fail', attempts: max };
}
`;

export const flakyVerdictExercise = exercise({
  id: 'pipeline-flaky-verdict',
  title: 'flakyVerdict: прошёл, нестабилен или упал',
  level: 'J',
  starter: String.raw`
// Нестабильный (flaky) тест то проходит, то падает на одном и том же коде. Чтобы он не краснил весь пайплайн,
// CI умеет перезапускать упавший тест: «retries» — сколько ДОПОЛНИТЕЛЬНЫХ попыток разрешено.
//
// flakyVerdict(results, retries) -> { verdict, attempts }
//   results — что дали бы попытки по порядку: true — тест прошёл, false — упал. Хватит ли элементов, можно не проверять:
//             их всегда не меньше retries + 1.
//   Всего разрешено retries + 1 попыток (первая и retries повторов). Попытки идут, пока тест не пройдёт.
//   attempts — сколько попыток реально потрачено (останавливаемся на первой успешной).
//   verdict:
//     'pass'  — прошёл с первой попытки;
//     'flaky' — первая упала, но одна из повторных прошла (тест зелёный, но его надо чинить);
//     'fail'  — все разрешённые попытки упали.
function flakyVerdict(results, retries) {
  return { verdict: 'fail', attempts: 0 };
}
`,
  solution: FLAKY_CODE,
  tests: String.raw`
it('прошёл с первой попытки', () => {
  expect(flakyVerdict([true], 2)).toEqual({ verdict: 'pass', attempts: 1 });
  expect(flakyVerdict([true, false, false], 2)).toEqual({ verdict: 'pass', attempts: 1 });
});

it('упал, но прошёл на повторе — flaky', () => {
  expect(flakyVerdict([false, true, true], 2)).toEqual({ verdict: 'flaky', attempts: 2 });
  expect(flakyVerdict([false, false, true], 2)).toEqual({ verdict: 'flaky', attempts: 3 });
});

it('все разрешённые попытки упали — fail', () => {
  expect(flakyVerdict([false, false, false], 2)).toEqual({ verdict: 'fail', attempts: 3 });
});

it('попытки сверх лимита не учитываются', () => {
  expect(flakyVerdict([false, false, false, true], 2)).toEqual({ verdict: 'fail', attempts: 3 });
  expect(flakyVerdict([false, true], 0)).toEqual({ verdict: 'fail', attempts: 1 });
});

it('без повторов результат — pass или fail', () => {
  expect(flakyVerdict([true], 0)).toEqual({ verdict: 'pass', attempts: 1 });
  expect(flakyVerdict([false], 0)).toEqual({ verdict: 'fail', attempts: 1 });
});

it('одна попытка при retries = 1 и сразу зелёный', () => {
  expect(flakyVerdict([true, true], 1)).toEqual({ verdict: 'pass', attempts: 1 });
  expect(flakyVerdict([false, true], 1)).toEqual({ verdict: 'flaky', attempts: 2 });
  expect(flakyVerdict([false, false], 1)).toEqual({ verdict: 'fail', attempts: 2 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Повтор упавшего теста — компромисс: он спасает пайплайн от случайных сбоев (сеть, гонка в тесте), но может спрятать настоящую поломку. Поэтому полезно различать «прошёл сразу» (`pass`) и «прошёл только с повтора» (`flaky`): второй случай надо чинить, хотя пайплайн зелёный.' },
      { title: 'Сколько попыток', text: 'Разрешено `retries + 1` попыток: одна обязательная и `retries` повторов. При `retries = 0` повторов нет вообще.', code: 'const max = retries + 1;' },
      { title: 'Идём по попыткам и останавливаемся', text: 'Перебираем попытки по порядку. Как только встретили `true` — останавливаемся: дальше ничего не запускаем. Номер попытки `i` даёт и вердикт (`0` — `pass`, иначе `flaky`), и число потраченных попыток (`i + 1`).', code: "if (results[i]) return { verdict: i === 0 ? 'pass' : 'flaky', attempts: i + 1 };" },
      { title: 'Всё упало', text: 'Если цикл закончился, ни одна попытка не прошла: `fail`, потрачено столько попыток, сколько разрешено. Элементы `results` за пределами `max` игнорируем: CI их просто не запускал бы.' },
    ],
    mistakes: [
      'Пройти весь массив `results` до конца и взять любую `true`: тест, запущенный в четвёртый раз при `retries = 2`, в CI не запускается.',
      'Считать `attempts = results.length`: считаются только реально выполненные попытки.',
      'Вернуть `flaky` для теста, упавшего во всех попытках: нестабильность — это «иногда проходит».',
    ],
  },
  hints: ['Попытки нумеруются с нуля: первая — `results[0]`.', 'Цикл `for (let i = 0; i < max; i++)` с `return` внутри, и один `return` после цикла для «всё упало».'],
});

// ---------------------------------------------------------------------------
// 2. pipelineCost (M)
// ---------------------------------------------------------------------------

const COST_CODE = String.raw`
function pipelineCost(jobs) {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const finish = new Map();
  const via = new Map();
  const visiting = new Set();
  function end(id) {
    if (finish.has(id)) return finish.get(id);
    if (visiting.has(id)) throw new Error('cycle');
    visiting.add(id);
    let start = 0;
    let from = null;
    for (const n of byId.get(id).needs || []) {
      if (!byId.has(n)) throw new Error('unknown job: ' + n);
      const e = end(n);
      if (from === null || e > start) {
        start = e;
        from = n;
      }
    }
    visiting.delete(id);
    via.set(id, from);
    finish.set(id, start + byId.get(id).minutes);
    return finish.get(id);
  }
  let total = 0;
  let last = null;
  let serial = 0;
  for (const j of jobs) {
    const e = end(j.id);
    serial += j.minutes;
    if (last === null || e > total) {
      total = e;
      last = j.id;
    }
  }
  const path = [];
  for (let id = last; id !== null; id = via.get(id)) path.unshift(id);
  return { total, path, serial };
}
`;

export const pipelineCostExercise = exercise({
  id: 'pipeline-cost',
  title: 'pipelineCost: сколько идёт пайплайн и что его тормозит',
  level: 'M',
  starter: String.raw`
// Jobs без зависимостей друг от друга идут ОДНОВРЕМЕННО, зависимые ждут. Значит, время пайплайна —
// не сумма времён всех jobs, а длина самой долгой цепочки зависимостей (её называют критическим путём).
//
// pipelineCost(jobs) -> { total, path, serial }
//   jobs — массив { id, needs?: [id, ...], minutes }. needs можно не указывать (тогда job стартует сразу).
//          Jobs могут идти в любом порядке: needs может ссылаться и на job, записанный ниже.
//   total  — за сколько минут завершится всё: job стартует, когда закончились ВСЕ его needs
//            (если needs нет — в минуту 0), и работает minutes минут. total — самый поздний конец среди jobs.
//   path   — массив id по критическому пути: от job без needs до job, который закончился последним.
//            У job на пути предыдущим берётся та зависимость, которая закончилась ПОЗЖЕ всех.
//   serial — сумма minutes всех jobs (столько занял бы пайплайн без параллельности).
//   Равенства: если две зависимости закончились одновременно — берётся та, что раньше записана в needs;
//   если несколько jobs закончились в total одновременно — берётся тот, что раньше стоит в массиве jobs.
//   Пустой массив: { total: 0, path: [], serial: 0 }.
//   Ошибки: needs называет несуществующий job — throw new Error('unknown job: имя');
//   jobs ждут друг друга по кругу (в том числе job ждёт сам себя) — throw new Error('cycle').
function pipelineCost(jobs) {
  return { total: 0, path: [], serial: 0 };
}
`,
  solution: COST_CODE,
  tests: String.raw`
const PIPE = [
  { id: 'lint', minutes: 2 },
  { id: 'typecheck', minutes: 3 },
  { id: 'test', minutes: 6 },
  { id: 'build', needs: ['lint', 'typecheck', 'test'], minutes: 4 },
  { id: 'e2e', needs: ['build'], minutes: 8 },
  { id: 'deploy', needs: ['e2e'], minutes: 2 },
];

it('пример из урока: 20 минут при 25 последовательных', () => {
  expect(pipelineCost(PIPE)).toEqual({ total: 20, path: ['test', 'build', 'e2e', 'deploy'], serial: 25 });
});

it('ускорили test с 6 до 1 минуты — выигрыш ограничен typecheck', () => {
  const faster = PIPE.map((j) => (j.id === 'test' ? { ...j, minutes: 1 } : j));
  expect(pipelineCost(faster)).toEqual({ total: 17, path: ['typecheck', 'build', 'e2e', 'deploy'], serial: 20 });
});

it('независимые jobs идут параллельно: время — самый долгий', () => {
  const r = pipelineCost([{ id: 'a', minutes: 3 }, { id: 'b', minutes: 7 }, { id: 'c', minutes: 5 }]);
  expect(r).toEqual({ total: 7, path: ['b'], serial: 15 });
});

it('цепочка: время — сумма', () => {
  const r = pipelineCost([{ id: 'a', minutes: 1 }, { id: 'b', needs: ['a'], minutes: 2 }, { id: 'c', needs: ['b'], minutes: 3 }]);
  expect(r).toEqual({ total: 6, path: ['a', 'b', 'c'], serial: 6 });
});

it('порядок записи не важен: needs может ссылаться вперёд', () => {
  const r = pipelineCost([{ id: 'deploy', needs: ['build'], minutes: 1 }, { id: 'build', minutes: 4 }]);
  expect(r).toEqual({ total: 5, path: ['build', 'deploy'], serial: 5 });
});

it('ромб: путь идёт через более долгую ветку', () => {
  const r = pipelineCost([
    { id: 'a', minutes: 1 },
    { id: 'slow', needs: ['a'], minutes: 9 },
    { id: 'fast', needs: ['a'], minutes: 2 },
    { id: 'z', needs: ['fast', 'slow'], minutes: 1 },
  ]);
  expect(r).toEqual({ total: 11, path: ['a', 'slow', 'z'], serial: 13 });
});

it('равные зависимости — берётся первая из needs', () => {
  const r = pipelineCost([{ id: 'a', minutes: 5 }, { id: 'b', minutes: 5 }, { id: 'c', needs: ['a', 'b'], minutes: 1 }]);
  expect(r.path).toEqual(['a', 'c']);
  const r2 = pipelineCost([{ id: 'a', minutes: 5 }, { id: 'b', minutes: 5 }, { id: 'c', needs: ['b', 'a'], minutes: 1 }]);
  expect(r2.path).toEqual(['b', 'c']);
});

it('равные концы — берётся тот, что раньше в массиве', () => {
  expect(pipelineCost([{ id: 'x', minutes: 3 }, { id: 'y', minutes: 3 }]).path).toEqual(['x']);
  expect(pipelineCost([{ id: 'y', minutes: 3 }, { id: 'x', minutes: 3 }]).path).toEqual(['y']);
});

it('пустой пайплайн', () => {
  expect(pipelineCost([])).toEqual({ total: 0, path: [], serial: 0 });
});

it('нулевые минуты не ломают путь', () => {
  const r = pipelineCost([{ id: 'a', minutes: 0 }, { id: 'b', needs: ['a'], minutes: 0 }, { id: 'c', needs: ['b'], minutes: 1 }]);
  expect(r).toEqual({ total: 1, path: ['a', 'b', 'c'], serial: 1 });
  // все концы равны 0: берётся первый job массива
  expect(pipelineCost([{ id: 'a', minutes: 0 }, { id: 'b', needs: ['a'], minutes: 0 }]).path).toEqual(['a']);
});

it('ошибки: неизвестная зависимость и цикл', () => {
  expect(() => pipelineCost([{ id: 'a', needs: ['ghost'], minutes: 1 }])).toThrow('unknown job: ghost');
  expect(() => pipelineCost([{ id: 'a', needs: ['b'], minutes: 1 }, { id: 'b', needs: ['a'], minutes: 1 }])).toThrow('cycle');
  expect(() => pipelineCost([{ id: 'a', needs: ['a'], minutes: 1 }])).toThrow('cycle');
});

it('входной массив не меняется', () => {
  const copy = JSON.stringify(PIPE);
  pipelineCost(PIPE);
  expect(JSON.stringify(PIPE)).toBe(copy);
});

// Общее положение: случайные графы против независимого перебора всех цепочек.
function rng(seed) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

it('случайные графы: total — самая долгая цепочка, path — настоящая цепочка с суммой total', () => {
  const rand = rng(7);
  for (let round = 0; round < 60; round++) {
    const n = 1 + Math.floor(rand() * 8);
    const jobs = [];
    for (let i = 0; i < n; i++) {
      const needs = [];
      for (let k = 0; k < i; k++) if (rand() < 0.4) needs.push('j' + k);
      jobs.push({ id: 'j' + i, needs, minutes: Math.floor(rand() * 10) });
    }
    for (let i = jobs.length - 1; i > 0; i--) {
      const k = Math.floor(rand() * (i + 1));
      [jobs[i], jobs[k]] = [jobs[k], jobs[i]];
    }
    const byId = Object.fromEntries(jobs.map((j) => [j.id, j]));
    const longest = (id) => byId[id].minutes + Math.max(0, ...byId[id].needs.map(longest));
    const expected = Math.max(...jobs.map((j) => longest(j.id)));
    const r = pipelineCost(jobs);
    expect(r.total).toBe(expected);
    expect(r.serial).toBe(jobs.reduce((s, j) => s + j.minutes, 0));
    expect(r.path.reduce((s, id) => s + byId[id].minutes, 0)).toBe(expected);
    expect(byId[r.path[0]].needs).toEqual([]);
    for (let i = 1; i < r.path.length; i++) expect(byId[r.path[i]].needs).toContain(r.path[i - 1]);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Чтобы ускорить пайплайн, надо знать, ЧТО его тормозит. Ускорение job, которого нет на критическом пути, не изменит общее время вообще. Функция показывает и время, и цепочку, которую стоит оптимизировать.' },
      { title: 'Когда закончится job', text: 'Job стартует, когда закончились все его зависимости, то есть в момент «самая поздняя из зависимостей». Без зависимостей — в минуту 0. Конец = старт + `minutes`. Это рекурсия: чтобы узнать конец job, узнаём концы его зависимостей.', code: 'finish(id) = max(finish(n) для n из needs, 0) + minutes' },
      { title: 'Запоминаем и ловим цикл', text: 'Один и тот же job может понадобиться нескольким: результат запоминаем в `Map`. Чтобы заметить круг (`a` ждёт `b`, `b` ждёт `a`), помечаем job «в работе» на время рекурсии: если зашли в уже помеченный — цикл.', code: "if (visiting.has(id)) throw new Error('cycle');" },
      { title: 'Откуда пришли', text: 'Для каждого job запоминаем, ИЗ какой зависимости он стартовал (та, что закончилась позже всех; при равенстве — первая, поэтому сравнение строгое `>`). Это ссылки «назад»: по ним можно пройти цепочку от последнего job к первому.' },
      { title: 'Собираем путь', text: 'Выбираем job с самым поздним концом (при равенстве — первый в массиве, опять строгое `>`) и идём по ссылкам «назад», добавляя в начало массива, пока не упрёмся в job без зависимостей.', code: 'for (let id = last; id !== null; id = via.get(id)) path.unshift(id);' },
    ],
    mistakes: [
      'Сложить минуты всех jobs: это `serial`, а не время параллельного пайплайна.',
      'Взять `max` минут среди jobs: цепочка зависимых jobs идёт по очереди, и их времена складываются.',
      'Сравнивать `>=` вместо `>`: при равенстве выберется последний кандидат, а контракт требует первого.',
      'Не проверять `needs` на несуществующие имена: `byId.get(n)` вернёт `undefined`, и код упадёт непонятной ошибкой.',
    ],
  },
  hints: ['Конец job = (самый поздний конец его зависимостей, либо 0) + minutes. Считайте рекурсивно и запоминайте в Map.', 'Для пути храните «через какую зависимость пришли» и разворачивайте цепочку с конца.', 'Для цикла: Set job-ов, которые сейчас в рекурсии; повторный заход — цикл.'],
});

// ---------------------------------------------------------------------------
// 3. affectedTasks (M)
// ---------------------------------------------------------------------------

const PATH_MATCH_CODE = String.raw`
function pathMatches(pattern, file) {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        if (pattern[i + 2] === '/') {
          re += '(?:.*/)?';
          i += 2;
        } else {
          re += '.*';
          i += 1;
        }
      } else {
        re += '[^/]*';
      }
    } else {
      re += ch.replace(/[.+?^$|(){}\[\]\\]/g, '\\$&');
    }
  }
  return new RegExp('^' + re + '$').test(file);
}
`;

const AFFECTED_CODE = String.raw`
function affectedTasks(tasks, changed) {
  const run = new Set();
  const hits = (t) => (t.paths !== undefined ? t.paths.some((p) => changed.some((f) => pathMatches(p, f))) : false);
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of tasks) {
      if (run.has(t.id)) continue;
      const needs = t.needs || [];
      const go = t.paths === undefined && needs.length === 0 ? true : hits(t) || needs.some((n) => run.has(n));
      if (go) {
        run.add(t.id);
        grew = true;
      }
    }
  }
  return tasks.filter((t) => run.has(t.id)).map((t) => t.id);
}
`;

export const affectedTasksExercise = exercise({
  id: 'pipeline-affected-tasks',
  title: 'affectedTasks: запустить только то, что затронуто',
  level: 'M',
  starter:
    String.raw`
// В репозитории с несколькими проектами правка документации не должна гонять e2e-тесты на полчаса.
// Поэтому у каждой задачи (task) указано, за какими путями она следит. Дальше — выбрать, что запускать.
//
// affectedTasks(tasks, changed) -> массив id задач, которые надо запустить, В ТОМ ЖЕ ПОРЯДКЕ, что в tasks.
//   tasks   — массив { id, paths?: [шаблон, ...], needs?: [id, ...] }
//   changed — массив изменённых файлов, например ['web/src/App.tsx', 'README.md']
//   Правила:
//     1) paths указан: задача запускается, если хотя бы один изменённый файл подходит хотя бы к одному шаблону.
//        paths: [] — не подходит ничего (задача сама не запустится);
//     2) paths не указан и needs нет — задача запускается ВСЕГДА (например, линтер);
//     3) needs: задача запускается и тогда, когда запускается ЛЮБАЯ из задач needs (результат зависимой задачи
//        поменяться мог: сборка ждёт тесты, e2e ждёт сборку, и так по цепочке). Задачи в tasks могут идти в любом
//        порядке: needs может ссылаться и на запись ниже. Неизвестный id в needs просто не запускается.
//     4) paths и needs вместе: достаточно любого из двух условий.
//   Шаблон: pathMatches(шаблон, файл) уже написана ниже (готовая, менять не нужно):
//     «*» — любые символы, кроме «/»; «**» — любые символы, включая «/»; «**/» — любая вложенность папок (или никакой);
//     остальное — буквально. Шаблон сравнивается с путём целиком: 'web/**' подходит 'web/a.ts', но не 'src/web/a.ts'.
` +
    PATH_MATCH_CODE +
    String.raw`
function affectedTasks(tasks, changed) {
  return [];
}
`,
  solution: PATH_MATCH_CODE + AFFECTED_CODE,
  tests: String.raw`
const TASKS = [
  { id: 'lint' },
  { id: 'web', paths: ['web/**', 'package-lock.json'] },
  { id: 'api', paths: ['api/**', 'package-lock.json'] },
  { id: 'e2e', needs: ['web', 'api'] },
  { id: 'docs', paths: ['docs/**', '*.md'] },
];

it('правка одного проекта: он, всё зависимое и всегда-запускаемое', () => {
  expect(affectedTasks(TASKS, ['web/src/a.ts'])).toEqual(['lint', 'web', 'e2e']);
  expect(affectedTasks(TASKS, ['api/x/y.ts'])).toEqual(['lint', 'api', 'e2e']);
});

it('правка документации не трогает тесты', () => {
  expect(affectedTasks(TASKS, ['README.md'])).toEqual(['lint', 'docs']);
  expect(affectedTasks(TASKS, ['docs/guide/a.md'])).toEqual(['lint', 'docs']);
});

it('общий файл поднимает несколько задач', () => {
  expect(affectedTasks(TASKS, ['package-lock.json'])).toEqual(['lint', 'web', 'api', 'e2e']);
});

it('нет изменений — только то, что запускается всегда', () => {
  expect(affectedTasks(TASKS, [])).toEqual(['lint']);
  expect(affectedTasks(TASKS, ['web'])).toEqual(['lint']);
  expect(affectedTasks(TASKS, ['src/web/a.ts'])).toEqual(['lint']);
});

it('несколько изменённых файлов объединяются', () => {
  expect(affectedTasks(TASKS, ['README.md', 'api/a.ts'])).toEqual(['lint', 'api', 'e2e', 'docs']);
});

it('«*» не пересекает «/»', () => {
  const t = [{ id: 't', paths: ['*.md'] }];
  expect(affectedTasks(t, ['b.md'])).toEqual(['t']);
  expect(affectedTasks(t, ['a/b.md'])).toEqual([]);
});

it('«**/» — любая вложенность, включая нулевую', () => {
  const t = [{ id: 't', paths: ['**/*.test.ts'] }];
  expect(affectedTasks(t, ['a.test.ts'])).toEqual(['t']);
  expect(affectedTasks(t, ['x/y/a.test.ts'])).toEqual(['t']);
  expect(affectedTasks(t, ['x/a.ts'])).toEqual([]);
});

it('точка в шаблоне — обычная точка', () => {
  const t = [{ id: 't', paths: ['package.json'] }];
  expect(affectedTasks(t, ['package.json'])).toEqual(['t']);
  expect(affectedTasks(t, ['packageXjson'])).toEqual([]);
});

it('порядок записи: зависимость может стоять ниже, результат — в порядке tasks', () => {
  const t = [{ id: 'e2e', needs: ['web'] }, { id: 'web', paths: ['web/**'] }];
  expect(affectedTasks(t, ['web/a.ts'])).toEqual(['e2e', 'web']);
  expect(affectedTasks(t, ['x'])).toEqual([]);
});

it('цепочка зависимостей поднимается целиком', () => {
  const t = [
    { id: 'deploy', needs: ['build'] },
    { id: 'build', needs: ['web'] },
    { id: 'web', paths: ['web/**'] },
  ];
  expect(affectedTasks(t, ['web/a'])).toEqual(['deploy', 'build', 'web']);
});

it('paths и needs вместе: достаточно любого условия', () => {
  const t = [{ id: 'web', paths: ['web/**'] }, { id: 'x', paths: ['x/**'], needs: ['web'] }];
  expect(affectedTasks(t, ['x/a'])).toEqual(['x']);
  expect(affectedTasks(t, ['web/a'])).toEqual(['web', 'x']);
});

it('paths: [] не запускается сам; неизвестный need не запускается', () => {
  const t = [{ id: 'never', paths: [] }, { id: 'ghosty', needs: ['ghost'] }];
  expect(affectedTasks(t, ['anything'])).toEqual([]);
});

it('входные данные не меняются', () => {
  const copy = JSON.stringify(TASKS);
  const ch = ['web/a.ts'];
  affectedTasks(TASKS, ch);
  expect(JSON.stringify(TASKS)).toBe(copy);
  expect(ch).toEqual(['web/a.ts']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Большие репозитории устроены как несколько проектов в одной папке (монорепозиторий, см. [23/03](/learn/23-packages/03-monorepo)). Запускать все проверки на любую правку дорого и медленно. Зная, какие файлы изменены, можно запустить только затронутое: так делают Nx, Turborepo и фильтры `paths` в GitHub Actions.' },
      { title: 'Что значит «задача затронута»', text: 'Три случая: у задачи есть `paths` и один из изменённых файлов подошёл; у задачи нет ни `paths`, ни `needs` (линтер: смотрит на всё, запускается всегда); одна из её зависимостей `needs` запускается (результат зависимой задачи мог измениться).' },
      { title: 'Зависимости: повторяем, пока что-то добавляется', text: 'Задачи могут идти в любом порядке, поэтому одного прохода мало: `e2e` может стоять выше `web`. Повторяем проход, пока хоть одна задача добавляется в множество запускаемых; цепочка `web → build → deploy` поднимется целиком.', code: 'let grew = true;\nwhile (grew) { grew = false; /* проход по задачам */ }' },
      { title: 'Порядок результата', text: 'Результат — это `tasks.filter(...)`: порядок как в исходном массиве, а не порядок, в котором задачи «зажглись».' },
    ],
    mistakes: [
      'Делать один проход по задачам: зависимость, записанная ниже зависимой, не успеет «зажечься».',
      'Считать `paths: []` как «нет paths» — это «никогда не подходит»: разница между `undefined` и пустым массивом.',
      'Забыть про задачи без `paths` и `needs`: линтер должен запускаться даже при пустом списке изменений.',
      'Возвращать порядок «по мере срабатывания» вместо порядка из `tasks`.',
    ],
  },
  hints: ['Заведите множество `run` запускаемых id и функцию «подходит ли хотя бы один файл к paths».', 'Повторяйте проход по всем задачам, пока множество растёт.', 'В конце верните `tasks.filter(...)`, а не множество, чтобы сохранить порядок.'],
});

// ---------------------------------------------------------------------------
// 4. createPipeline (S)
// ---------------------------------------------------------------------------

const PIPELINE_CODE = String.raw`
function createPipeline(jobs) {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  for (const j of jobs) {
    for (const n of j.needs || []) {
      if (!byId.has(n)) throw new Error('unknown job: ' + n);
    }
  }
  const level = new Map();
  const state = new Map();
  function depth(id) {
    if (level.has(id)) return level.get(id);
    if (state.get(id) === 1) throw new Error('cycle');
    state.set(id, 1);
    let d = 0;
    for (const n of byId.get(id).needs || []) d = Math.max(d, depth(n) + 1);
    state.set(id, 2);
    level.set(id, d);
    return d;
  }
  for (const j of jobs) depth(j.id);
  const order = jobs
    .map((j, i) => ({ j, i }))
    .sort((a, b) => level.get(a.j.id) - level.get(b.j.id) || a.i - b.i)
    .map((x) => x.j);
  function ancestors(id, acc) {
    for (const n of byId.get(id).needs || []) {
      if (!acc.has(n)) {
        acc.add(n);
        ancestors(n, acc);
      }
    }
    return acc;
  }
  const producer = new Map();
  for (const j of jobs) {
    if (j.produces === undefined) continue;
    if (producer.has(j.produces)) throw new Error('duplicate artifact: ' + j.produces);
    producer.set(j.produces, j.id);
  }
  for (const j of jobs) {
    const anc = ancestors(j.id, new Set());
    for (const a of j.consumes || []) {
      if (!producer.has(a) || !anc.has(producer.get(a))) throw new Error('artifact not available: ' + a);
    }
  }
  return {
    run(ctx) {
      const artifacts = {};
      const status = new Map();
      const out = [];
      for (const j of order) {
        const blocked = (j.when === 'main' && ctx.branch !== 'main') || (j.needs || []).some((n) => status.get(n) !== 'success');
        if (blocked) {
          status.set(j.id, 'skipped');
          out.push({ id: j.id, status: 'skipped', attempts: 0, flaky: false });
          continue;
        }
        const inputs = {};
        for (const a of j.consumes || []) inputs[a] = artifacts[a];
        const max = 1 + (j.retries || 0);
        let attempts = 0;
        let res = null;
        while (attempts < max) {
          attempts++;
          try {
            res = j.exec(inputs);
          } catch (e) {
            res = { ok: false };
          }
          if (res && res.ok) break;
        }
        const ok = Boolean(res && res.ok);
        if (ok && j.produces !== undefined) artifacts[j.produces] = res.artifact;
        status.set(j.id, ok ? 'success' : 'failure');
        out.push({ id: j.id, status: ok ? 'success' : 'failure', attempts, flaky: ok && attempts > 1 });
      }
      return { status: out.some((r) => r.status === 'failure') ? 'failure' : 'success', jobs: out, artifacts };
    },
  };
}
`;

export const createPipelineExercise = exercise({
  id: 'pipeline-create-pipeline',
  title: '🔧 createPipeline: мини-пайплайн с артефактами',
  level: 'S',
  starter: String.raw`
// Мини-раннер пайплайна: jobs по needs, артефакты между ними, условия и повторы нестабильных jobs.
//
// createPipeline(jobs) -> { run(ctx) }
//   job: { id, needs?: [id], when?: 'main', produces?: имяАртефакта, consumes?: [имя], retries?: число, exec(inputs) }
//     exec(inputs) выполняет job и возвращает { ok: true|false, artifact?: любое значение }.
//     inputs — объект { имяАртефакта: значение } ТОЛЬКО из тех артефактов, что указаны в consumes.
//     Если exec бросил исключение — это неудачная попытка (как { ok: false }).
//
// Проверки при СОЗДАНИИ (throw new Error с точным текстом):
//   needs называет несуществующий job            -> 'unknown job: имя'
//   jobs ждут друг друга по кругу (и сам себя)   -> 'cycle'
//   два job делают артефакт с одним именем       -> 'duplicate artifact: имя'
//   job берёт (consumes) артефакт, который не делает НИ ОДИН из его предков по needs (прямых и дальних:
//   другая машина видит только то, что передали выше по цепочке)
//                                                -> 'artifact not available: имя'
//
// run(ctx), ctx = { branch }. Каждый запуск начинается с пустого набора артефактов.
//   Порядок: волны по needs (волна 0 — jobs без needs, волна 1 — те, кому нужны только волна 0, и т. д.);
//   внутри волны — в порядке записи в jobs. Результат перечисляет jobs именно в этом порядке.
//   Job получает статус 'skipped' (exec не вызывается, attempts 0), если when === 'main', а ctx.branch не 'main',
//   или если хоть один из needs не 'success' (упал или пропущен).
//   Иначе exec вызывается до 1 + (retries || 0) раз: до первого { ok: true }. attempts — сколько вызовов было.
//   Успех: status 'success'; если есть produces — артефакт сохраняется под этим именем (значение — res.artifact).
//   Все попытки неудачны: 'failure', артефакт не сохраняется.
//   flaky: true, если job прошёл, но не с первой попытки.
//   Возвращает { status, jobs: [{ id, status, attempts, flaky }], artifacts }.
//   status запуска: 'failure', если хоть один job 'failure'; иначе 'success' (пропущенные не мешают).
function createPipeline(jobs) {
  return {
    run(ctx) {
      return { status: 'failure', jobs: [], artifacts: {} };
    },
  };
}
`,
  solution: PIPELINE_CODE,
  tests: String.raw`
let calls = [];
beforeEach(() => {
  calls = [];
});
const ok = (id, extra) => ({ ok: true, ...(extra || {}) });
const job = (id, o) => ({
  id,
  exec: () => {
    calls.push(id);
    return { ok: true };
  },
  ...(o || {}),
});
const fail = (id) => () => {
  calls.push(id);
  return { ok: false };
};
const st = (r) => r.jobs.map((j) => j.id + '=' + j.status);

it('волны по needs, внутри волны — порядок записи', () => {
  const p = createPipeline([
    job('deploy', { needs: ['build'] }),
    job('build', { needs: ['test', 'lint'] }),
    job('test'),
    job('lint'),
  ]);
  const r = p.run({ branch: 'main' });
  expect(r.status).toBe('success');
  expect(r.jobs.map((j) => j.id)).toEqual(['test', 'lint', 'build', 'deploy']);
  expect(calls).toEqual(['test', 'lint', 'build', 'deploy']);
});

it('большая волна сохраняет порядок записи', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f'];
  const p = createPipeline([...names.map((n) => job(n)), job('end', { needs: names })]);
  expect(p.run({ branch: 'main' }).jobs.map((j) => j.id)).toEqual([...names, 'end']);
  const q = createPipeline([job('z1'), job('mid', { needs: ['z1'] }), job('z2'), job('z3'), job('mid2', { needs: ['z3'] }), job('z4')]);
  expect(q.run({ branch: 'main' }).jobs.map((j) => j.id)).toEqual(['z1', 'z2', 'z3', 'z4', 'mid', 'mid2']);
});

it('формат результата job', () => {
  const r = createPipeline([job('a')]).run({ branch: 'main' });
  expect(r).toEqual({ status: 'success', jobs: [{ id: 'a', status: 'success', attempts: 1, flaky: false }], artifacts: {} });
});

it('упал job — зависимые пропущены и не вызываются, независимые идут', () => {
  const p = createPipeline([
    job('lint'),
    job('test', { exec: fail('test') }),
    job('build', { needs: ['lint', 'test'] }),
    job('deploy', { needs: ['build'] }),
    job('docs'),
  ]);
  const r = p.run({ branch: 'main' });
  expect(r.status).toBe('failure');
  expect(st(r)).toEqual(['lint=success', 'test=failure', 'docs=success', 'build=skipped', 'deploy=skipped']);
  expect(calls).toEqual(['lint', 'test', 'docs']);
  expect(r.jobs.find((j) => j.id === 'build')).toEqual({ id: 'build', status: 'skipped', attempts: 0, flaky: false });
});

it('when: main — вне main job пропущен, запуск зелёный', () => {
  const p = createPipeline([job('test'), job('deploy', { needs: ['test'], when: 'main' }), job('notify', { needs: ['deploy'] })]);
  const r = p.run({ branch: 'feature/x' });
  expect(r.status).toBe('success');
  expect(st(r)).toEqual(['test=success', 'deploy=skipped', 'notify=skipped']);
  expect(calls).toEqual(['test']);
  const m = p.run({ branch: 'main' });
  expect(st(m)).toEqual(['test=success', 'deploy=success', 'notify=success']);
});

it('build once: артефакт собирается один раз и доходит до deploy тем же', () => {
  let builds = 0;
  let seenByE2e = null;
  let seenByDeploy = null;
  const p = createPipeline([
    { id: 'build', produces: 'dist', exec: () => ((builds += 1), { ok: true, artifact: 'bundle-1' }) },
    { id: 'e2e', needs: ['build'], consumes: ['dist'], exec: (inp) => ((seenByE2e = inp.dist), { ok: true }) },
    { id: 'deploy', needs: ['e2e'], consumes: ['dist'], exec: (inp) => ((seenByDeploy = inp.dist), { ok: true }) },
  ]);
  const r = p.run({ branch: 'main' });
  expect(builds).toBe(1);
  expect(seenByE2e).toBe('bundle-1');
  expect(seenByDeploy).toBe('bundle-1');
  expect(r.artifacts).toEqual({ dist: 'bundle-1' });
});

it('job видит только те артефакты, что перечислил в consumes', () => {
  let keys = null;
  const p = createPipeline([
    { id: 'a', produces: 'one', exec: () => ({ ok: true, artifact: 1 }) },
    { id: 'b', produces: 'two', exec: () => ({ ok: true, artifact: 2 }) },
    { id: 'c', needs: ['a', 'b'], consumes: ['one'], exec: (inp) => ((keys = Object.keys(inp)), { ok: true }) },
    { id: 'd', needs: ['a'], exec: (inp) => ((keys = keys.concat(['d:' + Object.keys(inp).length])), { ok: true }) },
  ]);
  p.run({ branch: 'main' });
  expect(keys).toEqual(['one', 'd:0']);
});

it('каждый запуск начинается с чистого набора артефактов', () => {
  let n = 0;
  const seen = [];
  const p = createPipeline([
    { id: 'build', produces: 'dist', exec: () => ({ ok: true, artifact: 'v' + ++n }) },
    { id: 'deploy', needs: ['build'], consumes: ['dist'], exec: (inp) => (seen.push(inp.dist), { ok: true }) },
  ]);
  const r1 = p.run({ branch: 'main' });
  const r2 = p.run({ branch: 'main' });
  expect(seen).toEqual(['v1', 'v2']);
  expect(r1.artifacts).toEqual({ dist: 'v1' });
  expect(r2.artifacts).toEqual({ dist: 'v2' });
});

it('упавший производитель: артефакта нет, потребитель пропущен', () => {
  const p = createPipeline([
    { id: 'build', produces: 'dist', exec: () => ({ ok: false, artifact: 'half' }) },
    job('deploy', { needs: ['build'], consumes: ['dist'] }),
  ]);
  const r = p.run({ branch: 'main' });
  expect(r.artifacts).toEqual({});
  expect(st(r)).toEqual(['build=failure', 'deploy=skipped']);
});

it('пропущенный производитель не создаёт артефакт', () => {
  const p = createPipeline([
    { id: 'build', when: 'main', produces: 'dist', exec: () => ({ ok: true, artifact: 'x' }) },
  ]);
  expect(p.run({ branch: 'dev' }).artifacts).toEqual({});
  expect(p.run({ branch: 'main' }).artifacts).toEqual({ dist: 'x' });
});

it('retries: нестабильный job проходит со второй попытки — flaky', () => {
  let n = 0;
  const p = createPipeline([
    { id: 'e2e', retries: 2, exec: () => ((n += 1), { ok: n >= 2 }) },
    job('deploy', { needs: ['e2e'] }),
  ]);
  const r = p.run({ branch: 'main' });
  expect(r.status).toBe('success');
  expect(r.jobs[0]).toEqual({ id: 'e2e', status: 'success', attempts: 2, flaky: true });
  expect(r.jobs[1].status).toBe('success');
});

it('retries: все попытки упали — failure, attempts = 1 + retries', () => {
  let n = 0;
  const p = createPipeline([{ id: 'e2e', retries: 1, exec: () => ((n += 1), { ok: false }) }]);
  const r = p.run({ branch: 'main' });
  expect(n).toBe(2);
  expect(r.jobs[0]).toEqual({ id: 'e2e', status: 'failure', attempts: 2, flaky: false });
  expect(r.status).toBe('failure');
});

it('retries: без повторов одна попытка; с первой попытки — не flaky', () => {
  let n = 0;
  const a = createPipeline([{ id: 'a', exec: () => ((n += 1), { ok: false }) }]).run({ branch: 'main' });
  expect(n).toBe(1);
  expect(a.jobs[0].attempts).toBe(1);
  const b = createPipeline([{ id: 'b', retries: 3, exec: () => ({ ok: true }) }]).run({ branch: 'main' });
  expect(b.jobs[0]).toEqual({ id: 'b', status: 'success', attempts: 1, flaky: false });
});

it('исключение в exec — неудачная попытка', () => {
  let n = 0;
  const p = createPipeline([
    {
      id: 'x',
      retries: 1,
      exec: () => {
        n += 1;
        if (n === 1) throw new Error('boom');
        return { ok: true };
      },
    },
  ]);
  expect(p.run({ branch: 'main' }).jobs[0]).toEqual({ id: 'x', status: 'success', attempts: 2, flaky: true });
  const q = createPipeline([
    {
      id: 'y',
      exec: () => {
        throw new Error('boom');
      },
    },
  ]);
  expect(q.run({ branch: 'main' }).jobs[0].status).toBe('failure');
});

it('ошибки при создании: неизвестный job и цикл', () => {
  expect(() => createPipeline([job('a', { needs: ['ghost'] })])).toThrow('unknown job: ghost');
  expect(() => createPipeline([job('a', { needs: ['b'] }), job('b', { needs: ['a'] })])).toThrow('cycle');
  expect(() => createPipeline([job('a', { needs: ['a'] })])).toThrow('cycle');
});

it('ошибка при создании: артефакт недоступен', () => {
  expect(() => createPipeline([job('deploy', { consumes: ['dist'] })])).toThrow('artifact not available: dist');
  expect(() =>
    createPipeline([{ id: 'build', produces: 'dist', exec: () => ({ ok: true }) }, job('deploy', { consumes: ['dist'] })]),
  ).toThrow('artifact not available: dist');
});

it('артефакт доступен от дальнего предка', () => {
  expect(() =>
    createPipeline([
      { id: 'build', produces: 'dist', exec: () => ({ ok: true }) },
      job('e2e', { needs: ['build'] }),
      job('deploy', { needs: ['e2e'], consumes: ['dist'] }),
    ]),
  ).not.toThrow();
});

it('ошибка при создании: два производителя одного имени', () => {
  expect(() =>
    createPipeline([
      { id: 'a', produces: 'dist', exec: () => ({ ok: true }) },
      { id: 'b', produces: 'dist', exec: () => ({ ok: true }) },
    ]),
  ).toThrow('duplicate artifact: dist');
});

it('exec не вызывается при создании', () => {
  createPipeline([job('a'), job('b', { needs: ['a'] })]);
  expect(calls).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Это модель того, что делает CI: порядок jobs по `needs`, передача файлов между ними как **артефактов**, условия и повтор нестабильных шагов. Главная идея — «build once, deploy many»: собрать один раз, а дальше проверять и выкладывать именно этот результат.' },
      { title: 'Проверки при создании', text: 'Ошибки в описании надо ловить до запуска: неизвестный `needs`, цикл, два производителя одного артефакта. Самая тонкая — доступность артефакта: job видит только артефакты своих **предков** по `needs` (прямых и дальних), потому что другие jobs идут на других машинах. Предков собираем обходом `needs` вглубь.' },
      { title: 'Порядок: волны', text: 'Глубина job = 0, если у него нет `needs`, иначе `1 + максимум глубин зависимостей`. Сортируем jobs по глубине, при равной — по месту в массиве. Заодно рекурсия по глубине замечает цикл (как в `pipelineCost`).' },
      { title: 'Запуск одного job', text: 'Сначала решаем, пропускать ли: `when: main` не на ветке `main`, или любой из `needs` не `success`. Иначе собираем `inputs` из артефактов по списку `consumes` и вызываем `exec` до `1 + retries` раз, пока не получим `{ ok: true }`. Исключение в `exec` ловим `try/catch` и считаем неудачей.', code: 'while (attempts < max) {\n  attempts++;\n  try { res = j.exec(inputs); } catch (e) { res = { ok: false }; }\n  if (res && res.ok) break;\n}' },
      { title: 'Результат', text: 'При успехе кладём `res.artifact` в общий объект под именем `produces`. `flaky` — это «прошёл, но не с первой попытки». Итог запуска красный, если упал хоть один job; пропущенные его не краснят.' },
    ],
    mistakes: [
      'Создавать общий набор артефактов один раз на весь `createPipeline`: каждый `run` должен начинаться с пустого.',
      'Отдавать job все артефакты подряд, а не только перечисленные в `consumes`: тогда зависимость от артефакта можно не заметить.',
      'Проверять доступность артефакта только по прямым `needs`: `deploy` после `e2e` берёт артефакт `build` — предок дальний.',
      'Считать пропущенный job упавшим: в GitHub Actions пропуск не краснит запуск, но и не даёт зависимым выполниться.',
    ],
  },
  hints: ['Разбейте работу на две части: проверка и подготовка порядка при создании, запуск в `run`.', 'Для списка предков job — рекурсивный обход по `needs` с множеством уже посещённых.', 'Результат попытки: `res && res.ok`; цикл `while (attempts < max)` с `break` при успехе.'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const buildOnceQuiz = quiz({
  id: 'pipeline-build-once-quiz',
  level: 'M',
  question: 'В пайплайне job `test` собирает приложение и проверяет его, а job `deploy` перед выкладкой собирает его ещё раз командой `npm run build`. Почему так делать не стоит?',
  options: [
    { text: 'Вторая сборка может дать другой результат (вышла новая версия зависимости, изменилась переменная окружения, сборка зависит от времени), и на сервер уйдёт не то, что проверили тесты. Надёжнее собрать один раз, сохранить результат как артефакт и выкладывать именно его.', correct: true, explain: 'Принцип «build once, deploy many»: проверяется и выкладывается один и тот же артефакт; тот же артефакт можно без пересборки продвигать из staging в production.' },
    { text: 'Две сборки подряд запрещены правилами GitHub Actions.', explain: 'Запрета нет: пересборка работает, просто небезопасна и тратит время.' },
    { text: 'Вторая сборка всегда медленнее первой из-за кэша.', explain: 'Дело не в скорости: главная проблема в том, что результаты могут различаться.' },
    { text: 'Артефакт нужен только для хранения истории сборок, на выкладку он не влияет.', explain: 'Наоборот: смысл артефакта в том, что выкладывается ровно он.' },
  ],
});

export const failFastQuiz = quiz({
  id: 'pipeline-fail-fast-quiz',
  level: 'M',
  question: 'Проверки: линтер (20 секунд), typecheck (1 минута), юнит-тесты (3 минуты), e2e-тесты (10 минут). Все независимы друг от друга. Как их лучше расположить, чтобы разработчик быстрее всего узнал о типичной ошибке (например, забытой точке с запятой)?',
  options: [
    { text: 'Дешёвые и быстрые запускать первыми (линтер, typecheck, юнит-тесты), а дорогие e2e — после них, и только если первые зелёные. Так опечатка вскроется за секунды, а не через 10 минут, и не потратит время машин.', correct: true, explain: 'Принцип fail fast: чем раньше и дешевле найдена ошибка, тем лучше. Независимые быстрые проверки при этом можно гнать параллельно.' },
    { text: 'Начать с e2e: они самые полные, значит, найдут больше всего.', explain: 'Полнее, но медленнее: из-за одной опечатки разработчик ждал бы 10 минут и тратил машинное время.' },
    { text: 'Порядок не важен: всё равно все проверки должны пройти.', explain: 'Итог одинаков, но время до первой красной проверки и стоимость запусков при ошибке — сильно разные.' },
    { text: 'Запускать по алфавиту, чтобы порядок был предсказуемым.', explain: 'Алфавит ничего не говорит ни о стоимости проверки, ни о вероятности ошибки.' },
  ],
});

export const concurrencyQuiz = quiz({
  id: 'pipeline-concurrency-quiz',
  level: 'M',
  question: 'В workflow для pull request стоит `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`. Разработчик отправил два коммита с интервалом в минуту. Что произойдёт, и можно ли такую настройку ставить на job выкладки в production?',
  options: [
    { text: 'Запуск от первого коммита отменится, когда стартует второй: результат по устаревшему коду никому не нужен, а машины освободятся. А вот выкладку в production так отменять нельзя: оборванная посреди выкладка оставит систему в неопределённом состоянии; для неё ставят `cancel-in-progress: false`, и запуски идут по очереди.', correct: true, explain: '`group` — «корзина»: в одной корзине выполняется один запуск. Для проверок отмена устаревших экономит время; для выкладки безопаснее дождаться окончания.' },
    { text: 'Оба запуска пойдут параллельно, `concurrency` влияет только на количество матриц.', explain: 'Как раз наоборот: `concurrency` ограничивает параллельные запуски одной группы.' },
    { text: 'Отменится второй запуск, а первый продолжится.', explain: 'С `cancel-in-progress: true` отменяется именно более старый (выполняющийся) запуск.' },
    { text: 'Оба запуска отменятся, чтобы не мешать друг другу.', explain: 'Группа гарантирует, что остаётся один запуск, а не ноль: последний.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

const LAST_RUN = `gh run view $(gh run list --limit 1 --json databaseId --jq '.[0].databaseId')`;

export const pipelineLab = lab({
  id: 'pipeline-artifact-concurrency-lab',
  samplesFromDocs: true,
  title: 'Пайплайн: параллельные проверки, артефакт и отмена устаревших запусков',
  level: 'M',
  goal: 'Собрать workflow с jobs `lint` и `test` (параллельно), `build` (после них, сохраняет артефакт) и `deploy` (берёт артефакт и выполняется только на `main`). Увидеть, что артефакт доходит до `deploy` без пересборки, а при двух быстрых коммитах устаревший запуск отменяется.',
  requires: ['Git', 'Node 20+ и npm', 'Аккаунт GitHub и утилита gh (GitHub CLI), выполнен `gh auth login`'],
  steps: [
    {
      title: 'Проект: линтер, тест, сборка',
      text: 'Заводим минимальный проект без зависимостей. `lint` проверяет синтаксис файла `build.js` (`node --check`), `test` запускает встроенный тест-раннер Node, `build` создаёт папку `dist` с одним файлом. В файл сборки записывается номер запуска в GitHub (`GITHUB_RUN_NUMBER`, а локально — слово local): так мы потом увидим, что в `deploy` приехал именно собранный файл.',
      file: {
        path: 'build.js',
        code: `const fs = require('node:fs');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/app.txt', 'build of run ' + (process.env.GITHUB_RUN_NUMBER || 'local') + '\\n');`,
      },
      commands: `
mkdir pipe-lab && cd pipe-lab
git init -b main
cat > package.json <<'EOF'
{
  "name": "pipe-lab",
  "version": "1.0.0",
  "scripts": {
    "lint": "node --check build.js",
    "test": "node --test",
    "build": "node build.js"
  }
}
EOF
# создай build.js с содержимым выше, затем:
cat > sum.test.js <<'EOF'
const test = require('node:test');
const assert = require('node:assert');
test('сложение', () => assert.equal(1 + 1, 2));
EOF
npm run lint && npm test && npm run build && cat dist/app.txt
echo dist > .gitignore
`,
      expected: 'Все три команды проходят, последняя печатает `build of run local`.',
    },
    {
      title: 'Workflow',
      text: 'Четыре jobs. `lint` и `test` без `needs` идут параллельно; `build` ждёт обоих и **сохраняет** `dist/` как артефакт (`upload-artifact`); `deploy` ждёт `build`, **скачивает** артефакт (`download-artifact`) и выводит файл (настоящая выкладка отправила бы его на сервер). Условие `if` на `deploy` — только на `main`. Блок `concurrency` отменяет устаревшие запуски одной ветки (`github.ref` — полное имя ветки).',
      file: {
        path: '.github/workflows/ci.yml',
        code: GH(`name: CI
on:
  push:
    branches: [main]
  pull_request:
concurrency:
  group: ci-@@{{ github.ref }}
  cancel-in-progress: true
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm run lint
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm test
  build:
    needs: [lint, test]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm run build
      - uses: actions/upload-artifact@v7
        with:
          name: dist
          path: dist/
  deploy:
    needs: build
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v8
        with:
          name: dist
          path: dist
      - run: cat dist/app.txt`),
      },
    },
    {
      title: 'Отправь на GitHub и посмотри на jobs',
      text: 'Создаём репозиторий и отправляем код. Через ~40 секунд выведем итог каждого job: по строке на job. Если вывод пустой, запуск ещё идёт, повторите команду.',
      commands: `
git add -A
git commit -m "Add pipeline"
gh repo create pipe-lab --private --source=. --push
# подожди ~40 секунд
${LAST_RUN} --json jobs --jq '.jobs[] | .name + " " + .conclusion'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [
          { re: '^lint success', fail: 'Нет строки «lint success». Если вывод пустой — запуск ещё идёт; иначе смотри `gh run view --log-failed`.' },
          { re: '^test success', fail: 'Нет строки «test success». Проверь, что файл sum.test.js закоммичен.' },
          { re: '^build success', fail: 'Нет строки «build success». Сборка стартует только после lint и test.' },
          { re: '^deploy success', fail: 'Нет строки «deploy success». deploy выполняется только на ветке main и после успешного build.' },
        ],
        reject: [{ re: 'failure', fail: 'Один из jobs красный. Причина: `gh run view --log-failed`.' }],
        sample: `lint success
test success
build success
deploy success`,
      },
      hints: ['Если gh пишет, что не авторизован: `gh auth login`.', 'Если `deploy` пропущен (skipped) — проверь, что ветка называется `main`: `git branch --show-current`.'],
    },
    {
      title: 'Артефакт дошёл до deploy',
      text: 'Файл `dist/app.txt` создан в job `build` (на другой машине!), а `deploy` его не собирал, только скачал. Посмотрим, что он напечатал.',
      commands: `
${LAST_RUN} --log | grep "build of run"
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: 'build of run \\d+', fail: 'Нет строки «build of run N». Если вывод пустой — запуск ещё идёт; если job deploy не выполнился — он стартует только на main после build.' }],
        reject: [{ re: 'build of run local', fail: 'Печатается «local»: значит, файл собрался не в GitHub, а в твоей папке. Проверь, что dist не закоммичен (он в .gitignore).' }],
        sample: `deploy	Run cat dist/app.txt	2025-01-15T10:00:00.1234567Z build of run 1`,
      },
    },
    {
      title: 'Отмена устаревших запусков',
      text: 'Отправим два пустых коммита подряд, не дожидаясь результата первого. Второй запуск стартует в той же группе `concurrency` и отменит первый, пока тот идёт. Через ~40 секунд посмотрим итоги двух последних запусков (первая строка — самый новый).',
      commands: `
git commit --allow-empty -m "one" && git push
git commit --allow-empty -m "two" && git push
# подожди ~40 секунд
gh run list --limit 2 --json conclusion --jq '.[].conclusion'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [
          { re: '^success\\s*$', fail: 'Нет строки success: последний запуск должен завершиться успешно. Если вывод пустой или есть пустая строка — запуск ещё идёт, повтори.' },
          { re: '^cancelled\\s*$', fail: 'Нет строки cancelled: первый запуск не отменился. Проверь блок `concurrency` (group и cancel-in-progress: true) и что второй push был отправлен, пока первый шёл.' },
        ],
        sample: `success
cancelled`,
      },
      hints: ['Если оба запуска успешны — первый успел закончиться: отправь два коммита быстрее (в одной команде через `&&`).'],
    },
    {
      title: 'Что делает красную проверку обязательной',
      text: 'Подумай: workflow красный, но кнопка «Merge» на pull request всё равно доступна. Что это значит?',
      check: {
        type: 'question',
        question: 'Как сделать так, чтобы pull request с красной проверкой физически нельзя было слить в `main`?',
        options: [
          { text: 'В настройках репозитория включить защиту ветки `main` (branch protection или ruleset) и отметить проверки `lint` и `test` обязательными (required status checks). Тогда GitHub не даст слить PR, пока они не зелёные.', correct: true, explain: 'Сам по себе красный workflow ничего не запрещает: это лишь информация. Запрещает именно правило защиты ветки.' },
          { text: 'Ничего делать не нужно: красный workflow сам блокирует слияние.', explain: 'Без правила защиты ветки красная проверка только показывается в PR; слить его можно.' },
          { text: 'Добавить в workflow шаг `exit 1` на ветке `main`.', explain: 'Это сломает все запуски, а слияние всё равно не заблокирует.' },
        ],
      },
    },
  ],
  cleanup: `# Удаление требует отдельного разрешения, gh один раз спросит подтверждение в браузере
gh auth refresh -s delete_repo
gh repo delete pipe-lab --yes
cd .. && rm -rf pipe-lab`,
});
