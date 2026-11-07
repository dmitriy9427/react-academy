import { exercise, lab, quiz } from '../../src/data/types';

// Общие куски. Через String.raw. Внутрь нельзя: обратные кавычки и ${.
// Все модели — обычные функции на объектах и строках: ни git, ни файловой системы не нужно.
// Каждая модель сверена с настоящим git (см. docs/modules/25-git.md, статус урока 04).

const REACH_CODE = String.raw`
// reach(parents, id) → Set всех коммитов, до которых можно дойти от id по родителям (включая сам id).
function reach(parents, id) {
  const seen = new Set();
  const stack = [id];
  while (stack.length) {
    const at = stack.pop();
    if (seen.has(at)) continue;
    seen.add(at);
    for (const parent of parents[at]) stack.push(parent);
  }
  return seen;
}
`;

const EXIT_CODE = String.raw`
function exitVerdict(code) {
  if (code === 0) return 'good';
  if (code === 125) return 'skip';              // «этот коммит проверить нельзя»
  if (code >= 1 && code <= 127) return 'bad';   // любая другая ошибка — коммит плохой
  return 'abort';                               // 128 и больше (убит сигналом) или отрицательный код: сам тест сломан, останавливаемся
}
`;

const MID_CODE = String.raw`
function bisectMiddle(parents, bad, goods) {
  const excluded = new Set();                   // всё, что достижимо от любого good, — заведомо хорошее
  for (const good of goods) for (const id of reach(parents, good)) excluded.add(id);
  const fromBad = reach(parents, bad);
  const candidates = Object.keys(parents).filter((id) => fromBad.has(id) && !excluded.has(id));
  const inside = new Set(candidates);
  let middle = null;
  let reaches = 0;
  let bestDistance = -1;
  for (const id of candidates) {
    // вес — сколько подозреваемых (с ним самим) достижимо от этого коммита
    const weight = [...reach(parents, id)].filter((other) => inside.has(other)).length;
    const distance = Math.min(weight, candidates.length - weight);
    if (distance > bestDistance) {              // строго больше: при ничьей остаётся тот, кто раньше (старее)
      bestDistance = distance;
      middle = id;
      reaches = weight;
    }
  }
  return { candidates, middle, reaches };
}
`;

const ESTIMATE_CODE = String.raw`
// estimate(all) → сколько проверок git обещает впереди («roughly N steps») при all подозреваемых.
// Это оценка самого git: примерно log2 от числа подозреваемых, с поправкой для «некруглых» чисел.
function estimate(all) {
  if (all < 3) return 0;
  const n = Math.floor(Math.log2(all));
  const e = 2 ** n;
  return e < 3 * (all - e) ? n : n - 1;
}
`;

const BISECT_CODE = String.raw`
function createBisect(parents) {
  let run = null;   // идущий поиск: { bad, goods, current, first, tested }

  // Выбрать следующий коммит для проверки — или объявить ответ.
  function next() {
    const { candidates, middle, reaches } = bisectMiddle(parents, run.bad, run.goods);
    if (candidates.length === 1) {              // остался один подозреваемый — он и есть первый плохой
      run.first = candidates[0];
      run.current = null;
      return { status: 'done', first: run.first };
    }
    run.current = middle;
    return { status: 'test', commit: middle, candidates: candidates.length, left: candidates.length - reaches - 1, steps: estimate(candidates.length) };
  }

  // Записать вердикт о коммите, который сейчас проверяем.
  function mark(verdict) {
    if (!run) throw new Error('not bisecting');
    if (run.first) throw new Error('already finished');
    if (verdict === 'good') run.goods.push(run.current);   // хороший коммит и всё до него — вне подозрений
    else run.bad = run.current;                            // плохой становится новой «верхней границей»
    run.tested.push(verdict + ' ' + run.current);
    return next();
  }

  return {
    start(bad, goods) {
      for (const id of [bad, ...goods]) if (!(id in parents)) throw new Error('unknown commit: ' + id);
      run = { bad, goods: [...goods], current: null, first: null, tested: [] };
      return next();
    },
    good: () => mark('good'),
    bad: () => mark('bad'),
    log: () => (run ? [...run.tested] : []),
    reset() { run = null; },
  };
}
`;

const VERSION_CODE = String.raw`
function nextVersion(current, messages) {
  const [, prefix, major, minor, patch] = current.match(/^(v?)(\d+)\.(\d+)\.(\d+)$/);
  const rank = { patch: 1, minor: 2, major: 3 };
  let bump = null;
  for (const message of messages) {
    const [subject, ...body] = message.split('\n');
    const head = subject.match(/^([A-Za-z]+)(?:\([^)]*\))?(!)?: \S/);
    if (!head) continue;                                  // не по правилам Conventional Commits — для версии не считается
    const type = head[1].toLowerCase();
    let level = null;
    if (type === 'feat') level = 'minor';
    else if (type === 'fix') level = 'patch';
    if (head[2] || body.some((line) => /^BREAKING[ -]CHANGE: /.test(line))) level = 'major';
    if (level && (!bump || rank[level] > rank[bump])) bump = level;
  }
  const next = { major: [+major + 1, 0, 0], minor: [+major, +minor + 1, 0], patch: [+major, +minor, +patch + 1], null: [+major, +minor, +patch] }[bump];
  return { version: prefix + next.join('.'), bump };
}
`;

const BRANCH_CODE = String.raw`
function branchType(strategy, name) {
  const part = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;      // кусок имени: буквы и цифры, между ними по одному . _ -
  const version = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
  const [head, ...rest] = name.split('/');
  const tail = rest.join('/');
  if (name.endsWith('.lock')) return null;                    // git не разрешает имена, заканчивающиеся на .lock
  if (strategy === 'trunk') {
    if (name === 'main') return 'trunk';
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) && name.length <= 30 ? 'short' : null;
  }
  if (strategy === 'github-flow') {
    if (name === 'main') return 'main';
    return /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(name) && name.length <= 50 ? 'topic' : null;
  }
  if (strategy === 'gitflow') {
    if (name === 'main' || name === 'develop') return name;
    if (head === 'feature' && part.test(tail)) return 'feature';
    if ((head === 'release' || head === 'hotfix') && version.test(tail)) return head;
    return null;
  }
  throw new Error('unknown strategy: ' + strategy);
}
`;

const DESCRIBE_CODE = String.raw`
function parseDescribe(text) {
  const match = text.trim().match(/^(.+?)(?:-(\d+)-g([0-9a-f]{4,40}))?(-dirty)?$/);
  return { tag: match[1], ahead: match[2] ? Number(match[2]) : 0, hash: match[3] ?? null, dirty: Boolean(match[4]) };
}
`;

// Тестовые помощники: независимый подсчёт веса и расстояния, граф из лабы.
const TEST_HELPERS = String.raw`
const reachSet = (parents, from) => {
  const seen = new Set();
  const stack = [from];
  while (stack.length) {
    const at = stack.pop();
    if (seen.has(at)) continue;
    seen.add(at);
    for (const parent of parents[at]) stack.push(parent);
  }
  return seen;
};
// история из лабы: c1 ← c2 ← c3 ← c4, от c4 ответвляется f1 ← f2 ← f3, на main параллельно c5 ← c6; потом слияние m и ещё два коммита
const G = {
  c1: [], c2: ['c1'], c3: ['c2'], c4: ['c3'],
  f1: ['c4'], c5: ['c4'], f2: ['f1'], c6: ['c5'], f3: ['f2'],
  m: ['c6', 'f3'], c7: ['m'], c8: ['c7'],
};
`;

// ---------------------------------------------------------------------------
// 1. exitVerdict (J)
// ---------------------------------------------------------------------------

export const exitVerdictExercise = exercise({
  id: 'git-bisect-exit-verdict',
  title: 'exitVerdict: что значит код выхода скрипта для bisect run',
  level: 'J',
  starter: String.raw`
// git bisect run <скрипт> сам проверяет каждый коммит: переключается на него, запускает ваш скрипт
// и смотрит на КОД ВЫХОДА процесса (число, которое программа возвращает операционной системе: 0 — «всё хорошо», не ноль — «ошибка»).
//
// exitVerdict(code) → одна из строк:
//   'good'  — код 0: коммит хороший;
//   'skip'  — код 125: «этот коммит проверить нельзя» (например, он не собирается по причине, не связанной с багом) — git берёт другой;
//   'bad'   — любой другой код от 1 до 127 (кроме 125): коммит плохой;
//   'abort' — код 128 и больше или меньше нуля (так завершается процесс, убитый сигналом): сам скрипт сломан, поиск останавливается.
//
// Примеры:  exitVerdict(0) → 'good',  exitVerdict(1) → 'bad',  exitVerdict(125) → 'skip',  exitVerdict(130) → 'abort'.

function exitVerdict(code) {
  return null;
}
`,
  solution: EXIT_CODE,
  tests: String.raw`
it('0 — хороший коммит', () => {
  expect(exitVerdict(0)).toBe('good');
});

it('125 — пропустить: не хороший и не плохой', () => {
  expect(exitVerdict(125)).toBe('skip');
});

it('остальные коды от 1 до 127 — плохой коммит', () => {
  for (const code of [1, 2, 3, 42, 100, 124, 126, 127]) expect(exitVerdict(code)).toBe('bad');
});

it('128 и больше, а также отрицательные — остановка поиска', () => {
  for (const code of [128, 129, 130, 137, 255, -1]) expect(exitVerdict(code)).toBe('abort');
});

it('границы: 124 и 126 — «плохой», 125 — «пропустить», 127 — «плохой», 128 — «остановка»', () => {
  expect([124, 125, 126, 127, 128].map(exitVerdict)).toEqual(['bad', 'skip', 'bad', 'bad', 'abort']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала самое простое: ноль', text: 'По традиции программы возвращают `0`, когда всё хорошо. Для `bisect run` это значит «баг на этом коммите не воспроизвёлся», то есть `good`.', code: "if (code === 0) return 'good';" },
      { title: 'Особое число 125', text: 'Оно выбрано потому, что почти ничем другим не занято. Скрипт возвращает его, когда проверить коммит невозможно: не установились зависимости, не собирается по чужой причине. Нужен отдельный ответ `skip`, чтобы такой коммит не записали ни в хорошие, ни в плохие.', code: "if (code === 125) return 'skip';" },
      { title: 'Все остальные ошибки — плохой', text: 'Если тест упал с `1`, `2`, `42` — для git это одно и то же: баг есть. Условие `code >= 1 && code <= 127` уже не включает 125 (мы вышли раньше).', code: "if (code >= 1 && code <= 127) return 'bad';" },
      { title: 'Остальное — тревога', text: 'Коды от 128 означают, что процесс убит сигналом (например, `130` — Ctrl-C, `137` — убит из-за нехватки памяти): сам тест сломан, и записывать такой коммит плохим нельзя — это испортило бы ответ. Отрицательные числа сюда же. Поэтому последняя строка — `abort`.', code: "return 'abort';" },
    ],
    mistakes: [
      'Считать «плохим» только код 1: скрипт, упавший с `2` (например, `grep` не нашёл файл), тоже означает баг.',
      'Забыть про 125 и вернуть для него `bad`: пропущенный коммит попадёт в плохие, и git назовёт виновным не того.',
      'Считать код 128+ «плохим»: так сломанный тест выдаст случайный ответ вместо остановки.',
    ],
  },
  hints: [
    'Сначала проверьте особые коды: `0` и `125`.',
    'Всё, что от 1 до 127 и не 125, — `bad`. Порядок проверок важен.',
    'Оставшееся (128 и больше, меньше нуля) — `abort`.',
  ],
});

// ---------------------------------------------------------------------------
// 2. bisectMiddle (M)
// ---------------------------------------------------------------------------

export const bisectMiddleExercise = exercise({
  id: 'git-bisect-middle',
  title: 'bisectMiddle: подозреваемые и коммит «посередине»',
  level: 'M',
  starter: String.raw`
// Главный вопрос bisect: какой коммит проверить следующим? В линейной истории это просто середина.
// Но если в истории были ветки и слияния, «середина» — не по порядку на экране, а по смыслу: тот коммит, проверка которого
// отсеет больше всего подозреваемых в любом исходе.
//
//   parents — граф { id: [родители] }; ключи идут от СТАРЫХ коммитов к новым (так отдаёт  git rev-list --reverse);
//   bad     — коммит, на котором баг точно есть;
//   goods   — массив коммитов, на которых бага точно нет.
//
// bisectMiddle(parents, bad, goods) → { candidates, middle, reaches }
//   candidates — ПОДОЗРЕВАЕМЫЕ: коммиты, достижимые от bad (включая сам bad), но НЕ достижимые ни от одного из goods. Порядок — как в parents.
//   Для каждого подозреваемого считаем ВЕС — сколько подозреваемых достижимо от него по родителям (включая его самого).
//   Если проверить коммит и он окажется плохим — останется «вес» подозреваемых, если хорошим — «всего минус вес».
//   РАССТОЯНИЕ = min(вес, всего − вес): сколько подозреваемых отсеется В ХУДШЕМ случае. Чем оно больше, тем лучше коммит.
//   middle  — подозреваемый с наибольшим расстоянием; при ничьей берите того, кто раньше в candidates.
//   reaches — вес middle.
//
// Пример: a ← b ← c ← d ← e ← f (цепочка), bad = 'f', goods = ['a'].
//   Подозреваемые: b, c, d, e, f (5). Веса: 1, 2, 3, 4, 5. Расстояния: 1, 2, 2, 1, 0 → middle = 'c', reaches = 2.
//
// Помощник reach(parents, id) → Set всех коммитов, достижимых от id (включая id), — уже написан.
${REACH_CODE}

function bisectMiddle(parents, bad, goods) {
  return { candidates: [], middle: null, reaches: 0 };
}
`,
  solution: REACH_CODE + '\n' + MID_CODE,
  tests: String.raw`
${TEST_HELPERS}
const chain = { a: [], b: ['a'], c: ['b'], d: ['c'], e: ['d'], f: ['e'] };

it('цепочка: подозреваемые — всё между good (не включая) и bad (включая), в порядке от старого к новому', () => {
  const { candidates } = bisectMiddle(chain, 'f', ['a']);
  expect(candidates).toEqual(['b', 'c', 'd', 'e', 'f']);
});

it('цепочка из пяти: середина — один из двух средних (c или d), reaches — её вес', () => {
  const { middle, reaches } = bisectMiddle(chain, 'f', ['a']);
  expect(['c', 'd']).toContain(middle);
  expect(reaches).toBe(middle === 'c' ? 2 : 3);
});

it('цепочка из четырёх: середина единственная', () => {
  const four = { a: [], b: ['a'], c: ['b'], d: ['c'], e: ['d'] };
  const { candidates, middle, reaches } = bisectMiddle(four, 'e', ['a']);
  expect(candidates).toEqual(['b', 'c', 'd', 'e']);
  expect(middle).toBe('c');
  expect(reaches).toBe(2);
});

it('good — родитель bad: подозреваемый один, он и есть середина', () => {
  const { candidates, middle, reaches } = bisectMiddle(chain, 'f', ['e']);
  expect(candidates).toEqual(['f']);
  expect(middle).toBe('f');
  expect(reaches).toBe(1);
});

it('история с веткой и слиянием (граф из лабы): десять подозреваемых, середина — f3 с весом 5', () => {
  const { candidates, middle, reaches } = bisectMiddle(G, 'c8', ['c2']);
  expect(candidates).toEqual(['c3', 'c4', 'f1', 'c5', 'f2', 'c6', 'f3', 'm', 'c7', 'c8']);
  expect(middle).toBe('f3');
  expect(reaches).toBe(5);
});

it('слияние считается один раз: вес m — 5, а не «вес c6 плюс вес f3»', () => {
  // good = f1: подозреваемые c5, f2, c6, f3, m, c7, c8 (семь); у m достижимы m, c6, c5, f3, f2 — пять штук
  const { candidates, middle, reaches } = bisectMiddle(G, 'c8', ['f1']);
  expect(candidates).toEqual(['c5', 'f2', 'c6', 'f3', 'm', 'c7', 'c8']);
  // расстояния при N = 7: c5 1, f2 1, c6 2, f3 2, m 2, c7 1, c8 0 → лучшие c6, f3, m
  expect(['c6', 'f3', 'm']).toContain(middle);
  expect(reaches).toBe({ c6: 2, f3: 2, m: 5 }[middle]);
});

it('два good на разных линиях: исключается всё, что достижимо от любого из них', () => {
  const { candidates, middle, reaches } = bisectMiddle(G, 'c8', ['f2', 'c5']);
  expect(candidates).toEqual(['c6', 'f3', 'm', 'c7', 'c8']);
  expect(middle).toBe('m');
  expect(reaches).toBe(3);
});

it('выбранный коммит всегда лучший по расстоянию (проверка на нескольких запросах)', () => {
  for (const [bad, goods] of [['c8', ['c1']], ['c8', ['c3']], ['m', ['c2']], ['c7', ['c4']], ['f3', ['c1']], ['c8', ['f1', 'c5']]]) {
    const { candidates, middle, reaches } = bisectMiddle(G, bad, goods);
    const inside = new Set(candidates);
    const weight = (id) => [...reachSet(G, id)].filter((x) => inside.has(x)).length;
    const distance = (id) => Math.min(weight(id), candidates.length - weight(id));
    expect(distance(middle)).toBe(Math.max(...candidates.map(distance)));
    expect(reaches).toBe(weight(middle));
  }
});

it('граф не меняется', () => {
  const copy = JSON.stringify(G);
  bisectMiddle(G, 'c8', ['c2']);
  expect(JSON.stringify(G)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Подозреваемые', text: 'Баг мог появиться в любом коммите, который уже есть у `bad`, но которого ещё нет ни у одного `good`. Это «достижимые от bad, но не достижимые от goods». Сначала собираем всё, что достижимо от хороших (`excluded`), потом оставляем коммиты из `reach(parents, bad)`, которых там нет. Порядок берём из `Object.keys(parents)` — от старых к новым.', code: "const excluded = new Set();\nfor (const good of goods) for (const id of reach(parents, good)) excluded.add(id);\nconst fromBad = reach(parents, bad);\nconst candidates = Object.keys(parents).filter((id) => fromBad.has(id) && !excluded.has(id));" },
      { title: 'Вес коммита', text: 'Вес — сколько подозреваемых «стоит за спиной» у коммита: сам он и все подозреваемые, до которых можно дойти по родителям. Считаем заново обходом `reach`, а затем оставляем только тех, кто в множестве подозреваемых. Так слияние само не посчитает общего предка дважды: `Set` хранит каждый коммит один раз.', code: "const weight = [...reach(parents, id)].filter((other) => inside.has(other)).length;" },
      { title: 'Расстояние до середины', text: 'Если проверим коммит и он окажется плохим, подозреваемыми останутся `weight` коммитов; если хорошим — `всего − weight`. В худшем случае отсеется `min(weight, всего − weight)`. Эта величина и есть расстояние: чем больше, тем коммит ближе к «настоящей» середине.', code: "const distance = Math.min(weight, candidates.length - weight);" },
      { title: 'Лучший — первый среди равных', text: 'Идём по подозреваемым и запоминаем коммит, расстояние которого строго больше лучшего на данный момент. Из-за строгого «больше» при ничьей остаётся более старый. Заодно запоминаем его вес — это `reaches`.', code: "if (distance > bestDistance) {\n  bestDistance = distance;\n  middle = id;\n  reaches = weight;\n}" },
    ],
    mistakes: [
      'Считать вес слияния как сумму весов его родителей: общие предки посчитаются дважды. Нужно множество (`Set`) достижимых и подсчёт его размера.',
      'Включать в подозреваемых коммиты, достижимые от `good` по другой ветке: они заведомо хорошие. Исключать надо всё достижимое от `goods`, а не только сами `goods`.',
      'Брать середину по номеру в массиве `candidates`: в истории с ветками середина по списку и середина по смыслу — разные коммиты.',
    ],
  },
  hints: [
    'Подозреваемые = достижимые от `bad` минус достижимые от любого `good`. Берите их из `Object.keys(parents)`, чтобы сохранить порядок.',
    'Вес коммита: размер множества `reach(parents, id)` после фильтрации по подозреваемым.',
    'Расстояние — `Math.min(weight, candidates.length - weight)`; выбирайте коммит с наибольшим, при равенстве — первого.',
  ],
});

// ---------------------------------------------------------------------------
// 3. createBisect (S)
// ---------------------------------------------------------------------------

export const bisectExercise = exercise({
  id: 'git-bisect-run',
  title: '🔧 createBisect: свой git bisect',
  level: 'S',
  starter: String.raw`
// Соберём git bisect целиком: он помнит границы поиска, выбирает коммит, получает ваш вердикт и сужает круг подозреваемых,
// пока не останется один.
//
// createBisect(parents) → объект с методами:
//   start(bad, goods) — начать поиск: bad — плохой коммит, goods — массив хороших. Неизвестный id → Error('unknown commit: …').
//   good()  — сообщить: коммит, который мы просили проверить, ХОРОШИЙ.
//   bad()   — сообщить: он ПЛОХОЙ.
//   log()   — журнал вердиктов по порядку: ['good id', 'bad id', …] (как git bisect log).
//   reset() — прекратить поиск (после reset методы good/bad выбрасывают Error('not bisecting')).
//
// start, good и bad возвращают одно из двух:
//   { status: 'test', commit, candidates, left, steps } — проверьте commit.
//       candidates — сколько подозреваемых сейчас; left — сколько ещё останется ПОСЛЕ этой проверки в «лучшем» исходе
//       (candidates − reaches − 1; именно это число git пишет в «N revisions left to test after this»); steps — оценка estimate(candidates).
//   { status: 'done', first }   — первый плохой коммит найден (остался один подозреваемый, и это сам bad).
// good/bad после 'done' выбрасывают Error('already finished'); повторный start начинает поиск заново.
//
// Что делает вердикт:  good → коммит добавляется в goods (он и всё до него вне подозрений);  bad → он становится новым bad.
// Затем bisectMiddle заново считает подозреваемых и выбирает середину.
//
// Помощники bisectMiddle (прошлая задача) и estimate — готовы.
${REACH_CODE}
${MID_CODE}
${ESTIMATE_CODE}

function createBisect(parents) {
  return {
    start(bad, goods) { return null; },
    good() { return null; },
    bad() { return null; },
    log() { return []; },
    reset() {},
  };
}
`,
  solution: REACH_CODE + '\n' + MID_CODE + '\n' + ESTIMATE_CODE + '\n' + BISECT_CODE,
  tests: String.raw`
${TEST_HELPERS}
const verdictFor = (parents, culprit) => {
  const bad = new Set(Object.keys(parents).filter((id) => reachSet(parents, id).has(culprit)));
  return (id) => (bad.has(id) ? 'bad' : 'good');
};

// Полный прогон: ответы даём по «настоящему» виновнику и по дороге проверяем каждый шаг.
function search(parents, bad, goods, culprit) {
  const bisect = createBisect(parents);
  const verdict = verdictFor(parents, culprit);
  let step = bisect.start(bad, goods);
  let curBad = bad;
  const curGoods = [...goods];
  const tested = [];
  while (step.status === 'test') {
    const info = bisectMiddle(parents, curBad, curGoods);
    const inside = new Set(info.candidates);
    const weight = (id) => [...reachSet(parents, id)].filter((x) => inside.has(x)).length;
    const distance = (id) => Math.min(weight(id), info.candidates.length - weight(id));
    expect(info.candidates).toContain(step.commit);
    expect(distance(step.commit)).toBe(Math.max(...info.candidates.map(distance)));
    expect(step.candidates).toBe(info.candidates.length);
    expect(step.left).toBe(info.candidates.length - weight(step.commit) - 1);
    tested.push(step.commit);
    if (verdict(step.commit) === 'good') {
      curGoods.push(step.commit);
      step = bisect.good();
    } else {
      curBad = step.commit;
      step = bisect.bad();
    }
  }
  return { first: step.first, tested };
}

it('цепочка из четырёх подозреваемых: ход поиска от начала до ответа', () => {
  const four = { a: [], b: ['a'], c: ['b'], d: ['c'], e: ['d'] };
  const bisect = createBisect(four);
  expect(bisect.start('e', ['a'])).toEqual({ status: 'test', commit: 'c', candidates: 4, left: 1, steps: 1 });
  expect(bisect.good()).toEqual({ status: 'test', commit: 'd', candidates: 2, left: 0, steps: 0 });
  expect(bisect.bad()).toEqual({ status: 'done', first: 'd' });
  expect(bisect.log()).toEqual(['good c', 'bad d']);
});

it('цепочка из 12 коммитов: любой виновник находится не больше чем за ⌈log₂ N⌉ проверок', () => {
  const ids = Array.from({ length: 13 }, (_, i) => 'k' + i);
  const line = Object.fromEntries(ids.map((id, i) => [id, i ? [ids[i - 1]] : []]));
  for (let culprit = 1; culprit <= 12; culprit++) {
    const { first, tested } = search(line, 'k12', ['k0'], 'k' + culprit);
    expect(first).toBe('k' + culprit);
    expect(tested.length).toBeLessThanOrEqual(Math.ceil(Math.log2(12)));
  }
});

it('история с ветками и слиянием: любой из десяти подозреваемых находится правильно', () => {
  for (const culprit of ['c3', 'c4', 'f1', 'c5', 'f2', 'c6', 'f3', 'm', 'c7', 'c8']) {
    // виновник должен быть «предком» плохого конца, иначе verdictFor пометит плохими не тех: берём только настоящие случаи
    const { first } = search(G, 'c8', ['c2'], culprit);
    expect(first).toBe(culprit);
  }
});

it('виновник на боковой ветке (f2): плохими считаются f2, f3 и всё после слияния, а c5 и c6 хорошие', () => {
  const { first, tested } = search(G, 'c8', ['c2'], 'f2');
  expect(first).toBe('f2');
  expect(tested[0]).toBe('f3');
});

it('несколько хороших коммитов', () => {
  const { first } = search(G, 'c8', ['f1', 'c5'], 'm');
  expect(first).toBe('m');
});

it('good — родитель bad: ответ сразу, проверять нечего', () => {
  const bisect = createBisect(G);
  expect(bisect.start('c8', ['c7'])).toEqual({ status: 'done', first: 'c8' });
});

it('неизвестный коммит при старте', () => {
  const bisect = createBisect(G);
  expect(() => bisect.start('zzz', ['c1'])).toThrow('unknown commit');
  expect(() => bisect.start('c8', ['zzz'])).toThrow('unknown commit');
});

it('good/bad до start, после reset и после ответа — ошибки', () => {
  const bisect = createBisect(G);
  expect(() => bisect.good()).toThrow('not bisecting');
  bisect.start('c8', ['c1']);
  bisect.reset();
  expect(() => bisect.bad()).toThrow('not bisecting');
  const four = { a: [], b: ['a'], c: ['b'], d: ['c'], e: ['d'] };
  const done = createBisect(four);
  done.start('e', ['a']);
  done.good();
  done.bad();
  expect(() => done.good()).toThrow('already finished');
  expect(done.start('e', ['a']).status).toBe('test');
  expect(done.log()).toEqual([]);
});

it('после ответа ни good, ни bad ничего не записывают: журнал не растёт, ответ не меняется', () => {
  const four = { a: [], b: ['a'], c: ['b'], d: ['c'], e: ['d'] };
  const done = createBisect(four);
  done.start('e', ['a']);
  done.good();
  expect(done.bad()).toEqual({ status: 'done', first: 'd' });
  const before = done.log();
  expect(before.length).toBe(2);
  expect(() => done.bad()).toThrow('already finished');
  expect(() => done.good()).toThrow('already finished');
  expect(() => done.bad()).toThrow('already finished');
  expect(done.log()).toEqual(before);
  // новый поиск после ответа начинается с чистого листа и снова даёт вердикты как обычно
  expect(done.start('e', ['b'])).toMatchObject({ status: 'test', commit: 'c' });
  expect(done.bad()).toEqual({ status: 'done', first: 'c' });
  expect(done.log()).toEqual(['bad c']);
});

it('граф не меняется, список goods из аргумента — тоже', () => {
  const copy = JSON.stringify(G);
  const goods = ['c2'];
  const bisect = createBisect(G);
  bisect.start('c8', goods);
  bisect.good();
  expect(JSON.stringify(G)).toBe(copy);
  expect(goods).toEqual(['c2']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние поиска', text: 'Между вызовами нужно помнить четыре вещи: текущий `bad`, список `goods`, коммит, который мы сейчас просим проверить (`current`), и журнал `tested`. Всё это в одной переменной `run`, а пока поиск не идёт, там `null`.', code: "let run = null; // { bad, goods, current, first, tested }" },
      { title: 'next(): выбрать коммит или объявить ответ', text: 'Спрашиваем `bisectMiddle`. Если подозреваемый один — он и есть первый плохой: запоминаем в `run.first` и возвращаем `done`. Иначе запоминаем `middle` как `current` и возвращаем `test` с числами: `left = candidates.length - reaches - 1` и `steps = estimate(candidates.length)`.', code: "if (candidates.length === 1) {\n  run.first = candidates[0];\n  return { status: 'done', first: run.first };\n}\nrun.current = middle;" },
      { title: 'mark(): применить вердикт', text: 'Вердикт `good` кладёт текущий коммит в `goods` (все его предки вне подозрений); вердикт `bad` делает его новым `bad` (все не-предки отпадают). Запись для журнала — `вердикт + id`. Затем снова `next()`. До этого проверяем: поиск идёт (`run` не `null`) и ещё не закончен (`run.first` пуст).', code: "if (verdict === 'good') run.goods.push(run.current);\nelse run.bad = run.current;\nrun.tested.push(verdict + ' ' + run.current);\nreturn next();" },
      { title: 'start, log, reset', text: '`start` проверяет, что все id есть в графе (`id in parents`), создаёт `run` (с копией массива `goods`: вызывающий не должен увидеть чужих изменений) и вызывает `next()`. `log` отдаёт копию журнала, `reset` ставит `run = null`.' },
    ],
    mistakes: [
      'Не копировать `goods`: тогда `push` в `mark` испортит массив, который вам передал вызывающий.',
      'Забыть, что после `bad` меняется сам `bad`, а не `goods`: если положить плохой коммит в `goods`, подозреваемых станет ноль.',
      'Вычислять `left` как `candidates.length / 2`: git пишет именно «сколько останется после этой проверки в лучшем исходе», то есть `candidates − вес − 1`.',
    ],
  },
  hints: [
    'Заведите `let run = null` и маленькую функцию `next()`, которая зовёт `bisectMiddle(parents, run.bad, run.goods)` и решает: `done` или `test`.',
    'Вердикт — это одна строка: `good` добавляет `current` в `run.goods`, `bad` записывает его в `run.bad`. Потом снова `next()`.',
    'Не забудьте ошибки: `not bisecting` (нет `run`), `already finished` (есть `run.first`), `unknown commit` (id нет в `parents`).',
  ],
});

// ---------------------------------------------------------------------------
// 4. nextVersion (M)
// ---------------------------------------------------------------------------

export const nextVersionExercise = exercise({
  id: 'git-bisect-next-version',
  title: 'nextVersion: следующая версия по сообщениям коммитов',
  level: 'M',
  starter: String.raw`
// Соглашение Conventional Commits (урок 24/01) делает из сообщений коммитов «машиночитаемую» историю.
// По ней можно выбрать номер следующей версии (SemVer: МАЖОР.МИНОР.ПАТЧ, урок 23/01).
//
// nextVersion(current, messages) → { version, bump }
//   current  — текущая версия: '1.2.3' или с буквой v в начале: 'v1.2.3' (буква сохраняется);
//   messages — полные сообщения коммитов с прошлой версии (первая строка — заголовок, дальше пустая строка и тело).
//   bump     — 'major' | 'minor' | 'patch' | null — самое «большое» изменение среди всех сообщений.
//
// Правила для каждого сообщения (заголовок: тип(область)!: описание):
//   • заголовок вида  feat: …  или  feat(область): …  — тип feat → 'minor'; fix → 'patch'. Тип можно писать в любом регистре.
//   • после типа (или области) стоит ! (feat!: … , fix(api)!: …) ИЛИ в теле (строки после заголовка) есть строка,
//     начинающаяся с  BREAKING CHANGE:  или  BREAKING-CHANGE:  → 'major', каким бы ни был тип;
//   • остальные типы (docs, chore, refactor, …) и сообщения не по правилам (нет двоеточия с пробелом и описания) версию не меняют.
// Версия растёт так: major → МАЖОР+1.0.0;  minor → МАЖОР.МИНОР+1.0;  patch → МАЖОР.МИНОР.ПАТЧ+1;  bump null → версия прежняя.
//
// Примеры:
//   nextVersion('1.2.3', ['fix: trim query', 'docs: readme'])  → { version: '1.2.4', bump: 'patch' }
//   nextVersion('v1.2.3', ['fix: a', 'feat(ui): b'])           → { version: 'v1.3.0', bump: 'minor' }
//   nextVersion('1.2.3', ['refactor: x\n\nBREAKING CHANGE: убрали старый API']) → { version: '2.0.0', bump: 'major' }

function nextVersion(current, messages) {
  return { version: current, bump: null };
}
`,
  solution: VERSION_CODE,
  tests: String.raw`
it('fix → patch', () => {
  expect(nextVersion('1.2.3', ['fix: trim query'])).toEqual({ version: '1.2.4', bump: 'patch' });
});

it('feat → minor, патч обнуляется', () => {
  expect(nextVersion('1.2.3', ['feat: add search'])).toEqual({ version: '1.3.0', bump: 'minor' });
});

it('побеждает самое «большое» изменение из всех сообщений', () => {
  expect(nextVersion('1.2.3', ['fix: a', 'feat(ui): b', 'fix: c'])).toEqual({ version: '1.3.0', bump: 'minor' });
  expect(nextVersion('1.2.3', ['feat: a', 'fix!: b', 'fix: c'])).toEqual({ version: '2.0.0', bump: 'major' });
});

it('! после типа или после области — major', () => {
  expect(nextVersion('1.2.3', ['feat!: drop node 18']).bump).toBe('major');
  expect(nextVersion('1.2.3', ['fix(api)!: rename field']).bump).toBe('major');
  expect(nextVersion('0.9.9', ['chore!: drop legacy build'])).toEqual({ version: '1.0.0', bump: 'major' });
});

it('BREAKING CHANGE в теле (обе записи) — major, каким бы ни был тип', () => {
  expect(nextVersion('1.2.3', ['refactor: x\n\nBREAKING CHANGE: убрали старый API'])).toEqual({ version: '2.0.0', bump: 'major' });
  expect(nextVersion('1.2.3', ['docs: y\n\nпояснение\nBREAKING-CHANGE: другое']).bump).toBe('major');
});

it('упоминание BREAKING CHANGE в заголовке или посреди строки — не в счёт', () => {
  expect(nextVersion('1.2.3', ['docs: mention BREAKING CHANGE: in readme'])).toEqual({ version: '1.2.3', bump: null });
  expect(nextVersion('1.2.3', ['fix: a\n\nthis is not a BREAKING CHANGE: really']).bump).toBe('patch');
});

it('docs, chore, refactor и сообщения не по правилам версию не меняют', () => {
  expect(nextVersion('1.2.3', ['docs: readme', 'chore: bump', 'refactor(core): split', 'update stuff', "Merge branch 'cache'"])).toEqual({ version: '1.2.3', bump: null });
  expect(nextVersion('1.2.3', [])).toEqual({ version: '1.2.3', bump: null });
});

it('нужен пробел и описание после двоеточия; тип — в любом регистре', () => {
  expect(nextVersion('1.2.3', ['feat:no space', 'feat: ', 'feat(ui)']).bump).toBe(null);
  expect(nextVersion('1.2.3', ['FEAT: shouting']).bump).toBe('minor');
});

it('буква v в начале сохраняется; числа считаются как числа, не как строки', () => {
  expect(nextVersion('v1.9.9', ['fix: a']).version).toBe('v1.9.10');
  expect(nextVersion('v1.9.9', ['feat: a']).version).toBe('v1.10.0');
  expect(nextVersion('v9.9.9', ['feat!: a']).version).toBe('v10.0.0');
});
`,
  walkthrough: {
    steps: [
      { title: 'Разобрать текущую версию', text: 'Регулярное выражение `^(v?)(\\d+)\\.(\\d+)\\.(\\d+)$` делит строку на необязательную `v` и три числа. Числа пока остаются строками — превратим их в числа перед сложением (`+major`), иначе `"9" + 1` даст `"91"`.', code: "const [, prefix, major, minor, patch] = current.match(/^(v?)(\\d+)\\.(\\d+)\\.(\\d+)$/);" },
      { title: 'Разобрать заголовок', text: 'Сообщение режем по строкам: первая — заголовок, остальное — тело. Заголовок проверяем регуляркой «тип, необязательная область в скобках, необязательный `!`, двоеточие, пробел, хотя бы один видимый символ описания». Не подошёл — пропускаем сообщение (`continue`).', code: "const [subject, ...body] = message.split('\\n');\nconst head = subject.match(/^([A-Za-z]+)(?:\\([^)]*\\))?(!)?: \\S/);\nif (!head) continue;" },
      { title: 'Уровень одного сообщения', text: 'Тип `feat` даёт `minor`, `fix` — `patch`, остальные — ничего. Затем «ломающие» признаки перебивают всё: восклицательный знак в заголовке (`head[2]`) или строка тела, начинающаяся с `BREAKING CHANGE: ` / `BREAKING-CHANGE: `, — это `major`.', code: "if (head[2] || body.some((line) => /^BREAKING[ -]CHANGE: /.test(line))) level = 'major';" },
      { title: 'Выбрать самое большое', text: 'Чтобы сравнивать уровни, заводим таблицу рангов (`patch` 1, `minor` 2, `major` 3). Остаётся запоминать больший. В конце по `bump` собираем новые числа и возвращаем строку с прежним префиксом `v`.', code: "if (level && (!bump || rank[level] > rank[bump])) bump = level;" },
    ],
    mistakes: [
      'Искать `BREAKING CHANGE` по всему сообщению: попадёт и заголовок вроде `docs: mention BREAKING CHANGE: …`. По спецификации это служебная строка в конце тела.',
      'Складывать строки: `\'9\' + 1` равно `\'91\'`. Приводите части версии к числам.',
      'Не сбрасывать младшие числа: после `minor` патч должен стать 0, после `major` — и минор, и патч.',
    ],
  },
  hints: [
    'Сначала разберите `current`: `(v?)(\\d+)\\.(\\d+)\\.(\\d+)` — и приведите числа к `Number`.',
    'Для заголовка нужна одна регулярка: тип, `(область)?`, `(!)?`, `: ` и непробельный символ. Для тела — строки после первой.',
    'Заведите таблицу рангов `{ patch: 1, minor: 2, major: 3 }` и храните наибольший.',
  ],
});

// ---------------------------------------------------------------------------
// 5. branchType (J)
// ---------------------------------------------------------------------------

export const branchTypeExercise = exercise({
  id: 'git-bisect-branch-type',
  title: 'branchType: имя ветки по правилам стратегии',
  level: 'J',
  starter: String.raw`
// Каждая стратегия ветвления — это договорённость об именах. По имени сразу видно, что за ветка и куда её вливать.
// Правила ниже — упрощённые, для упражнения; у вашей команды будут свои.
//
// branchType(strategy, name) → тип ветки (строка) или null, если имя не по правилам.
//
//   strategy 'trunk' (разработка от общего ствола): 'main' → 'trunk'; короткая рабочая ветка — только строчные буквы и цифры,
//            слова через дефис, не длиннее 30 символов (fix-login) → 'short'.
//   strategy 'github-flow': 'main' → 'main'; тематическая ветка — строчные буквы и цифры, минимум два слова через дефис
//            (add-search-box), не длиннее 50 символов → 'topic'.
//   strategy 'gitflow': 'main' → 'main', 'develop' → 'develop'; 'feature/' и дальше название из букв, цифр и одиночных  . _ -
//            между ними (feature/login-form, feature/JIRA-12) → 'feature'; 'release/' или 'hotfix/' и дальше версия
//            МАЖОР.МИНОР.ПАТЧ без лишних нулей в начале (release/1.4.0) → 'release' / 'hotfix'.
//   Во всех стратегиях имя, заканчивающееся на  .lock , запрещено самим git, поэтому тоже null.
//   Другая стратегия → Error('unknown strategy: …').
//
// Примеры:  branchType('gitflow', 'hotfix/1.0.1') → 'hotfix',   branchType('gitflow', 'wip') → null,   branchType('trunk', 'main') → 'trunk'.

function branchType(strategy, name) {
  return null;
}
`,
  solution: BRANCH_CODE,
  tests: String.raw`
it('trunk: main и короткие ветки', () => {
  expect(branchType('trunk', 'main')).toBe('trunk');
  expect(branchType('trunk', 'fix-login')).toBe('short');
  expect(branchType('trunk', 'x')).toBe('short');
  expect(branchType('trunk', 'a'.repeat(30))).toBe('short');
});

it('trunk: длинные, с заглавными, со слэшем и «чужие» имена не подходят', () => {
  expect(branchType('trunk', 'a'.repeat(31))).toBe(null);
  expect(branchType('trunk', 'Fix-Login')).toBe(null);
  expect(branchType('trunk', 'feature/login')).toBe(null);
  expect(branchType('trunk', 'develop')).toBe('short');
  expect(branchType('trunk', 'fix_login')).toBe(null);
  expect(branchType('trunk', '-fix')).toBe(null);
  expect(branchType('trunk', 'fix-')).toBe(null);
});

it('github-flow: main и описательные ветки из двух и более слов', () => {
  expect(branchType('github-flow', 'main')).toBe('main');
  expect(branchType('github-flow', 'add-search-box')).toBe('topic');
  expect(branchType('github-flow', 'fix-404')).toBe('topic');
  expect(branchType('github-flow', 'fix')).toBe(null);
  expect(branchType('github-flow', 'Add-search')).toBe(null);
  expect(branchType('github-flow', 'add--search')).toBe(null);
  expect(branchType('github-flow', 'a-' + 'b'.repeat(49))).toBe(null);
  expect(branchType('github-flow', 'a-' + 'b'.repeat(48))).toBe('topic');
});

it('gitflow: постоянные ветки', () => {
  expect(branchType('gitflow', 'main')).toBe('main');
  expect(branchType('gitflow', 'develop')).toBe('develop');
  expect(branchType('gitflow', 'master')).toBe(null);
});

it('gitflow: feature/…', () => {
  expect(branchType('gitflow', 'feature/login-form')).toBe('feature');
  expect(branchType('gitflow', 'feature/JIRA-12')).toBe('feature');
  expect(branchType('gitflow', 'feature/v1.2_beta')).toBe('feature');
  expect(branchType('gitflow', 'feature/')).toBe(null);
  expect(branchType('gitflow', 'feature')).toBe(null);
  expect(branchType('gitflow', 'feature/a b')).toBe(null);
  expect(branchType('gitflow', 'feature/a..b')).toBe(null);
  expect(branchType('gitflow', 'feature/x.lock')).toBe(null);
  expect(branchType('gitflow', 'feature/a/b')).toBe(null);
  expect(branchType('gitflow', 'Feature/login')).toBe(null);
});

it('gitflow: release/… и hotfix/… — только версии', () => {
  expect(branchType('gitflow', 'release/1.4.0')).toBe('release');
  expect(branchType('gitflow', 'release/10.0.12')).toBe('release');
  expect(branchType('gitflow', 'hotfix/1.0.1')).toBe('hotfix');
  expect(branchType('gitflow', 'hotfix/0.0.1')).toBe('hotfix');
  expect(branchType('gitflow', 'release/1.4')).toBe(null);
  expect(branchType('gitflow', 'release/v1.4.0')).toBe(null);
  expect(branchType('gitflow', 'release/01.4.0')).toBe(null);
  expect(branchType('gitflow', 'hotfix/1.0.1-rc')).toBe(null);
});

it('неизвестная стратегия — ошибка', () => {
  expect(() => branchType('svn', 'main')).toThrow('unknown strategy');
});
`,
  walkthrough: {
    steps: [
      { title: 'Общая проверка', text: 'Запрет на `.lock` в конце действует в любой стратегии, поэтому проверяем его до выбора стратегии: если имя кончается на `.lock`, сразу `null`.', code: "if (name.endsWith('.lock')) return null;" },
      { title: 'Простые стратегии — одна регулярка', text: 'Для `trunk`: `main` либо «слова из строчных букв и цифр через дефис» (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) и длина не больше 30. Для `github-flow` — то же, но слов минимум два (`+` вместо `*` у группы) и длина до 50. Регулярка сама запрещает пробел, `_`, начальный и конечный дефис, двойной дефис.', code: "/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) && name.length <= 30" },
      { title: 'gitflow: голова и хвост', text: 'Режем имя по первому слэшу на `head` и `tail` (`name.split(\'/\')`, остальное склеиваем). Постоянные ветки сравниваем целиком. `feature` — хвост из «кусков» (`part`); `release` и `hotfix` — хвост-версия `\\d+.\\d+.\\d+` без ведущих нулей: `(0|[1-9]\\d*)` для каждого числа.', code: "if (head === 'feature' && part.test(tail)) return 'feature';\nif ((head === 'release' || head === 'hotfix') && version.test(tail)) return head;" },
      { title: 'Неизвестная стратегия', text: 'Если ни одна из трёх веток `if` не сработала, имя стратегии неверно — бросаем ошибку, а не возвращаем `null` (иначе опечатка в названии выглядела бы как «все ветки неправильные»).', code: "throw new Error('unknown strategy: ' + strategy);" },
    ],
    mistakes: [
      'Забыть якоря `^` и `$` в регулярке: тогда `fix login` или `x/y` пройдут, потому что подходит их часть.',
      'Разрешить `release/1.4`: версия — это три числа, как в SemVer.',
      'Вернуть `null` для неизвестной стратегии: такая ошибка в коде молча превращается в «все имена плохие».',
    ],
  },
  hints: [
    'Для каждой стратегии свой `if`: в нём сначала `main`, потом одна регулярка и проверка длины.',
    'Для gitflow разрежьте имя по `/`: первая часть — `head` (`feature`, `release`, `hotfix`), остальное — `tail`.',
    'Версию проверяйте регуляркой с тремя числами без ведущих нулей: `(0|[1-9]\\d*)`.',
  ],
});

// ---------------------------------------------------------------------------
// 6. parseDescribe (J)
// ---------------------------------------------------------------------------

export const parseDescribeExercise = exercise({
  id: 'git-bisect-parse-describe',
  title: 'parseDescribe: разобрать вывод git describe',
  level: 'J',
  starter: String.raw`
// git describe отвечает на вопрос «где мы относительно последнего тега?». Вывод бывает трёх видов:
//   v1.2.0                 — HEAD ровно на теге;
//   v1.2.0-3-g6a1b2c3      — после тега v1.2.0 есть ещё 3 коммита; 6a1b2c3 — сокращённый хеш текущего коммита с буквой g
//                             («git») впереди, чтобы отличить хеш от номера;
//   v1.2.0-3-g6a1b2c3-dirty — то же, но в рабочей папке есть незакоммиченные правки (флаг  git describe --dirty ).
// Имя тега само может содержать дефисы:  v2.0.0-rc.1  или  v2.0.0-rc.1-4-gabc1234.
//
// parseDescribe(text) → { tag, ahead, hash, dirty }
//   tag   — имя тега; ahead — число коммитов после него (на самом теге 0); hash — сокращённый хеш БЕЗ буквы g (на самом теге null);
//   dirty — true, если в конце есть  -dirty .
//
// Примеры:
//   parseDescribe('v1.2.0')                    → { tag: 'v1.2.0', ahead: 0, hash: null, dirty: false }
//   parseDescribe('v1.2.0-3-g6a1b2c3')         → { tag: 'v1.2.0', ahead: 3, hash: '6a1b2c3', dirty: false }
//   parseDescribe('v2.0.0-rc.1-4-gabc1234-dirty') → { tag: 'v2.0.0-rc.1', ahead: 4, hash: 'abc1234', dirty: true }

function parseDescribe(text) {
  return { tag: '', ahead: 0, hash: null, dirty: false };
}
`,
  solution: DESCRIBE_CODE,
  tests: String.raw`
it('HEAD ровно на теге', () => {
  expect(parseDescribe('v1.2.0')).toEqual({ tag: 'v1.2.0', ahead: 0, hash: null, dirty: false });
});

it('после тега есть коммиты', () => {
  expect(parseDescribe('v1.2.0-3-g6a1b2c3')).toEqual({ tag: 'v1.2.0', ahead: 3, hash: '6a1b2c3', dirty: false });
  expect(parseDescribe('v1.0.0-10-g962ed67')).toEqual({ tag: 'v1.0.0', ahead: 10, hash: '962ed67', dirty: false });
});

it('есть незакоммиченные правки', () => {
  expect(parseDescribe('v1.2.0-3-g6a1b2c3-dirty')).toEqual({ tag: 'v1.2.0', ahead: 3, hash: '6a1b2c3', dirty: true });
  expect(parseDescribe('v1.2.0-dirty')).toEqual({ tag: 'v1.2.0', ahead: 0, hash: null, dirty: true });
});

it('в имени тега есть дефисы и даже цифры после них', () => {
  expect(parseDescribe('v2.0.0-rc.1')).toEqual({ tag: 'v2.0.0-rc.1', ahead: 0, hash: null, dirty: false });
  expect(parseDescribe('v2.0.0-rc.1-4-gabc1234-dirty')).toEqual({ tag: 'v2.0.0-rc.1', ahead: 4, hash: 'abc1234', dirty: true });
  expect(parseDescribe('release-3')).toEqual({ tag: 'release-3', ahead: 0, hash: null, dirty: false });
  expect(parseDescribe('v1.2.3-4-beta-7-gdeadbeef')).toEqual({ tag: 'v1.2.3-4-beta', ahead: 7, hash: 'deadbeef', dirty: false });
});

it('git describe --long на самом теге: ahead 0 и хеш есть', () => {
  expect(parseDescribe('v1.0.0-0-g3f6ccc0')).toEqual({ tag: 'v1.0.0', ahead: 0, hash: '3f6ccc0', dirty: false });
});

it('перевод строки в конце (так печатает команда) не мешает', () => {
  expect(parseDescribe('v1.2.0-3-g6a1b2c3\n')).toEqual({ tag: 'v1.2.0', ahead: 3, hash: '6a1b2c3', dirty: false });
});

it('длинный хеш (--abbrev=40)', () => {
  const hash = '0123456789abcdef0123456789abcdef01234567';
  expect(parseDescribe('v1-2-g' + hash).hash).toBe(hash);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что в конце строки', text: 'Хвост у вывода бывает двух необязательных видов: `-N-gХЕШ` (после тега есть коммиты) и `-dirty`. Всё, что слева, — имя тега. Значит, нужна регулярка «тег, необязательный хвост с коммитами, необязательный `-dirty`, конец строки».' },
      { title: 'Имя тега — «ленивый» захват', text: 'Тег сам может содержать дефисы, поэтому пишем `(.+?)` — с вопросительным знаком, «лениво»: берём как можно короче и расширяем, только пока остальная часть строки не подходит. Для `v2.0.0-rc.1-4-gabc1234` сначала попробуется `v2.0.0`, но дальше `-rc.1-4-g…` не подходит к хвосту, и захват растёт, пока тег не станет `v2.0.0-rc.1`.', code: "/^(.+?)(?:-(\\d+)-g([0-9a-f]{4,40}))?(-dirty)?$/" },
      { title: 'Собрать результат', text: 'Группы 2 и 3 существуют не всегда: если хвоста нет, там `undefined`. Поэтому `ahead` — число или 0, `hash` — строка или `null` (`??` подставит `null`), `dirty` — `Boolean(группа 4)`. Перед разбором уберите пробелы и перевод строки у `text` методом `trim()`.', code: "return { tag: match[1], ahead: match[2] ? Number(match[2]) : 0, hash: match[3] ?? null, dirty: Boolean(match[4]) };" },
    ],
    mistakes: [
      'Ленивый захват заменить жадным (`(.+)`): он «съест» весь вывод как имя тега, а хвост окажется пустым.',
      'Забыть `trim()`: команда печатает перевод строки в конце, и `$` не совпадёт.',
      'Оставить в `hash` букву `g`: это не часть хеша, а метка «git» перед ним.',
    ],
  },
  hints: [
    'Нужна одна регулярка с двумя необязательными группами в конце: `(?:-(\\d+)-g([0-9a-f]+))?` и `(-dirty)?`.',
    'Имя тега — `(.+?)` (ленивое), чтобы хвост успел «отъесть» то, что ему положено.',
    'Для `ahead` и `hash` учтите, что группы могут отсутствовать.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const stepsQuiz = quiz({
  id: 'git-bisect-steps-quiz',
  level: 'M',
  question: 'Баг появился где-то среди 1000 коммитов подряд (линейная история). Какое наибольшее число проверок потребуется `git bisect`, чтобы найти виновный коммит?',
  options: [
    { text: '10', correct: true, explain: 'Каждая проверка делит подозреваемых пополам: 1000 → 500 → 250 → 125 → 63 → 32 → 16 → 8 → 4 → 2 → 1. Это 10 проверок: 2¹⁰ = 1024 — первая степень двойки, не меньшая 1000.' },
    { text: '500', explain: '500 — это если проверять коммиты подряд с середины и считать каждую половину отдельно. Bisect после каждой проверки выбрасывает половину оставшегося, а не по одному коммиту.' },
    { text: '100', explain: 'Было бы так, если бы каждая проверка отсеивала по 90% коммитов. Реально отсеивается ровно половина.' },
    { text: '1000', explain: 'Это перебор по одному коммиту, как делали бы вручную. Бинарный поиск нужен именно затем, чтобы так не делать.' },
  ],
});

export const strategyQuiz = quiz({
  id: 'git-bisect-strategy-quiz',
  level: 'M',
  question: 'Команда из шести человек делает веб-приложение и выкладывает его на продакшен несколько раз в день. Одновременно живёт одна версия, старые не поддерживаются. Какая стратегия ветвления подойдёт лучше всего?',
  options: [
    { text: 'GitHub Flow или trunk-based: `main` всегда готова к выкладке, рабочие ветки короткие и вливаются через pull request', correct: true, explain: 'Когда выкладывать можно в любой момент, а старые версии не нужны, долгоживущие `develop` и `release` только добавляют слияния и задержки.' },
    { text: 'GitFlow: ветки `develop`, `release/*` и `hotfix/*`', explain: 'GitFlow создан для продуктов с редкими релизами и несколькими поддерживаемыми версиями. Здесь он замедлит выкладку: каждый релиз проходит через отдельную ветку.' },
    { text: 'Каждый работает в своей долгоживущей ветке, раз в месяц все вливают в `main`', explain: 'Чем дольше ветка живёт отдельно, тем больше конфликтов при слиянии и тем позже обнаруживаются ошибки совместной работы.' },
    { text: 'Только `main`, и никаких веток — коммитить прямо в неё без проверки', explain: 'Короткие ветки с проверкой нужны, чтобы CI и ревью успели поймать ошибку до попадания в `main`. Без них `main` перестанет быть «всегда готовой».' },
  ],
});

export const exitCodeQuiz = quiz({
  id: 'git-bisect-exit-quiz',
  level: 'M',
  question: 'Ваш скрипт для `git bisect run` запускает `npm test`. На части старых коммитов проект вообще не собирается (сломан конфиг сборки), и `npm test` падает с кодом 1. Что произойдёт и как поступить?',
  options: [
    { text: 'Эти коммиты будут записаны как плохие, и ответ может оказаться неверным. Надо вернуть 125 для коммитов, которые не собираются', correct: true, explain: 'Код 1 для git — «баг есть». Коммит, который не собрался, — «проверить нельзя», и на такие случаи есть код 125 (`skip`): git выберет соседний коммит.' },
    { text: 'Git поймёт, что причина не в баге, и пропустит коммиты сам', explain: 'Git видит только число. Отличить «не собралось» от «тест упал» без вашей помощи он не может.' },
    { text: 'Поиск остановится с ошибкой', explain: 'Остановка бывает только при кодах от 128 и выше (или отрицательных). Код 1 — обычный «плохой».' },
    { text: 'Ничего страшного: «плохой» всегда ближе к ответу, чем «хороший»', explain: 'Нет. Неверно записанный «плохой» коммит сужает поиск не в ту сторону, и найден будет не тот коммит.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

const GRAPH_READ = String.raw`
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

// граф из настоящего репозитория: { id: [родители] }; ключи — от старых коммитов к новым
const parents = {};
for (const line of git('rev-list', '--parents', '--reverse', '--all').split('\n')) {
  const [id, ...list] = line.split(' ');
  parents[id] = list;
}
const [badName, goodName] = process.argv.slice(2);
const bad = git('rev-parse', badName + '^{commit}');
const good = git('rev-parse', goodName + '^{commit}');   // v1.0.0 — аннотированный тег: ^{commit} достаёт коммит под ним
const subject = (id) => git('log', '-1', '--format=%s', id);
`;

const MID_SCRIPT = String.raw`
import { execFileSync } from 'node:child_process';
${REACH_CODE}
${MID_CODE}
${GRAPH_READ}

const mine = bisectMiddle(parents, bad, [good]);
const vars = {};
for (const line of git('rev-list', '--bisect-vars', bad, '^' + good).split('\n')) {
  const [key, value] = line.split('=');
  vars[key] = value.replace(/'/g, '');
}
// расстояние до середины: min(вес, подозреваемых − вес), вес считаем сами по настоящему графу
const inside = new Set(mine.candidates);
const distance = (id) => {
  const weight = [...reach(parents, id)].filter((other) => inside.has(other)).length;
  return Math.min(weight, mine.candidates.length - weight);
};
const dm = distance(mine.middle);
const dg = distance(vars.bisect_rev);
console.log('кандидатов: модель ' + mine.candidates.length + ', git ' + vars.bisect_all + (mine.candidates.length === Number(vars.bisect_all) ? ' — совпало' : ' — РАЗНЫЕ'));
console.log('середина: модель «' + subject(mine.middle) + '», git «' + subject(vars.bisect_rev) + '»');
console.log('расстояние до середины: модель ' + dm + ', git ' + dg + (dm === dg ? ' — совпало' : ' — РАЗНЫЕ'));
`;

const BISECT_SCRIPT = String.raw`
import { execFileSync, spawnSync } from 'node:child_process';
${REACH_CODE}
${MID_CODE}
${ESTIMATE_CODE}
${BISECT_CODE}
${GRAPH_READ}

// 1. Ваша модель. «Тест» — тот же, что в test.sh: в check.txt написано ok. Читаем файл прямо из коммита, ничего не переключая.
const isGood = (id) => git('show', id + ':check.txt') === 'ok';
const bisect = createBisect(parents);
let step = bisect.start(bad, [good]);
const total = step.candidates;
let tests = 0;
while (step.status === 'test') {
  tests++;
  step = isGood(step.commit) ? bisect.good() : bisect.bad();
}
const mineFirst = step.first;

// 2. Настоящий git: тот же поиск через bisect run. Считаем строки «running …» — по одной на проверку.
git('bisect', 'start', bad, good);
const run = spawnSync('git', ['bisect', 'run', './test.sh'], { encoding: 'utf8' });
const out = run.stdout + run.stderr;
const realTests = (out.match(/^running /gm) || []).length;
const realFirst = out.match(/^([0-9a-f]{40}) is the first bad commit/m)[1];
git('bisect', 'reset');

const limit = Math.ceil(Math.log2(total));
console.log('кандидатов: ' + total + ', предел проверок ⌈log₂ ' + total + '⌉ = ' + limit);
console.log('git: проверок ' + realTests + ', первый плохой — ' + subject(realFirst));
console.log('модель: проверок ' + tests + ', первый плохой — ' + subject(mineFirst));
console.log(mineFirst === realFirst && tests <= limit ? 'первый плохой совпал, проверок не больше предела: да' : 'РАЗНЫЕ: проверьте createBisect');
`;

const EXIT_SCRIPT = String.raw`
${EXIT_CODE}
for (const arg of process.argv.slice(2)) console.log(arg + ' → ' + exitVerdict(Number(arg)));
`;

const BRANCH_SCRIPT = String.raw`
import { execFileSync } from 'node:child_process';
${BRANCH_CODE}
const strategy = process.argv[2];
const names = execFileSync('git', ['branch', '--format=%(refname:short)'], { encoding: 'utf8' }).trim().split('\n');
for (const name of names) console.log(name + ' → ' + (branchType(strategy, name) ?? 'не по правилам ' + strategy));
`;

const VERSION_SCRIPT = String.raw`
import { execFileSync } from 'node:child_process';
${DESCRIBE_CODE}
${VERSION_CODE}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

// где мы относительно последнего тега
const info = parseDescribe(git('describe'));
// сообщения коммитов после тега (разделитель %x00 — нулевой символ между сообщениями) плюс те, что дали в аргументах
const messages = git('log', info.tag + '..HEAD', '--format=%B%x00').split('\0').map((m) => m.trim()).filter(Boolean);
messages.push(...process.argv.slice(2));
const next = nextVersion(info.tag, messages);
console.log('последний тег ' + info.tag + ', после него коммитов: ' + info.ahead + ', сообщений: ' + messages.length);
console.log('следующая версия: ' + next.version + ' (' + (next.bump ?? 'без релиза') + ')');
`;

export const bisectLab = lab({
  id: 'git-bisect-lab',
  title: 'Найти виновный коммит: bisect, ветки, теги и версии',
  level: 'M',
  goal: 'на настоящем git найти коммит, сломавший проект, двумя способами — вручную и через `git bisect run`, — увидеть, как поиск ведёт себя в истории с веткой и слиянием, как пропускаются непроверяемые коммиты и что делают разные коды выхода; затем разобрать имена веток по правилам GitFlow и посчитать следующую версию по сообщениям коммитов. Ваши `bisectMiddle`, `createBisect`, `exitVerdict`, `branchType`, `parseDescribe` и `nextVersion` проверяются против настоящего git. GitHub не нужен.',
  requires: ['Git 2.30+', 'Node.js 20+', 'терминал bash или zsh'],
  steps: [
    {
      title: 'Подготовка: репозиторий, «часы» и тест',
      text: 'Создаём папку и репозиторий. Хеши коммитов зависят от автора, почты и времени, поэтому мы задаём их жёстко: скрипт `c.sh` делает коммит (или слияние, если первый аргумент `merge`), и каждый раз «заводит часы» на минуту вперёд. Тогда **у вас получатся те же хеши, что в уроке**. Файл `test.sh` — наш «тест»: он возвращает код 0, если в `check.txt` написано ровно `ok` (`grep -x` ищет строку целиком; без него `broken` тоже совпало бы с `ok`, потому что содержит `ok` внутри). Скрипты скрыты от `git status` через `.git/info/exclude`. Выполняйте все шаги в одном окне терминала по порядку.',
      commands: String.raw`
mkdir git-bisect-lab
cd git-bisect-lab
git init -q -b main
git config user.name "Ann"
git config user.email "ann@example.com"
printf "*.mjs\n*.tmp\n*.sh\n" >> .git/info/exclude
cat > c.sh <<'EOF'
#!/bin/sh
# c.sh "сообщение": коммит со временем на минуту больше прошлого; c.sh merge ветка "сообщение": слияние (всегда с коммитом)
t=$(cat .git/clock 2>/dev/null || echo 1700000000)
t=$((t + 60))
echo "$t" > .git/clock
export GIT_AUTHOR_DATE="$t +0300" GIT_COMMITTER_DATE="$t +0300"
if [ "$1" = merge ]; then git merge -q --no-ff -m "$3" "$2"; else git commit -q -m "$1"; fi
EOF
cat > test.sh <<'EOF'
#!/bin/sh
# тест: код 0, если в check.txt написано ok, иначе 1
grep -qx ok check.txt
EOF
chmod +x c.sh test.sh
git config user.email
ls *.sh
`,
      expected: 'почта `ann@example.com` и два файла: `c.sh`, `test.sh`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: '^ann@example\\.com$', fail: 'Почта автора должна быть `ann@example.com`: от неё зависят хеши коммитов.' },
          { re: '^c\\.sh$', fail: 'Нет файла `c.sh`: он создаётся блоком `cat > c.sh <<\'EOF\'` … `EOF`, строка `EOF` должна стоять отдельно.' },
          { re: '^test\\.sh$', fail: 'Нет файла `test.sh`: он создаётся вторым блоком `cat > test.sh <<\'EOF\'` … `EOF`.' },
        ],
        reject: [{ re: 'fatal|error|not found', fail: 'Git или оболочка сообщили об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
ann@example.com
c.sh
test.sh
`,
      },
      hints: ['Если `git init -b main` не знает флаг `-b` (старый Git), выполни `git init` и затем `git branch -m main`.'],
    },
    {
      title: 'Сцена: ветка `cache` с багом и слияние',
      text: 'Строим историю из урока: двенадцать коммитов, на `feat: add search` стоит тег `v1.0.0` (последняя заведомо хорошая версия). От `fix: trim query` ответвляется ветка `cache`; в её коммите `feat: cache results` в `check.txt` вместо `ok` появляется `broken` — это и есть «баг». Потом `main` и `cache` сливаются, и все коммиты после слияния унаследовали баг. Автор «не заметил»: тесты никто не запускал. Теперь нужно найти виновника, не зная заранее.',
      commands: String.raw`
printf 'ok\n' > check.txt
printf '# shop\n' > README.md
git add . && ./c.sh "chore: init"
printf 'search\n' > search.js
git add . && ./c.sh "feat: add search"
GIT_COMMITTER_DATE="1700000090 +0300" git tag -a v1.0.0 -m "1.0.0"
printf 'docs\n' > docs.md
git add . && ./c.sh "docs: describe search"
printf 'trim\n' > search.js
git add . && ./c.sh "fix: trim query"
git switch -q -c cache
printf 'cache\n' > cache.js
git add . && ./c.sh "feat: add cache layer"
git switch -q main
printf 'lint\n' > lint.json
git add . && ./c.sh "chore: bump lint rules"
git switch -q cache
printf 'broken\n' > check.txt
printf 'cache v2\n' > cache.js
git add . && ./c.sh "feat: cache results"
git switch -q main
printf 'esc\n' > escape.js
git add . && ./c.sh "fix: escape html"
git switch -q cache
printf 'notes\n' > cache.md
git add . && ./c.sh "docs: cache notes"
git switch -q main
./c.sh merge cache "Merge branch 'cache'"
printf 'sort\n' > sort.js
git add . && ./c.sh "feat: add sorting"
printf 'stable\n' > sort.js
git add . && ./c.sh "fix: sort stability"
git branch -d cache
git log --graph --oneline
./test.sh; echo "exit=$?"
`,
      expected: 'граф из двенадцати коммитов с веткой и слиянием, `exit=1` в конце: на `main` тест падает.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: '^\\* 962ed67 fix: sort stability$', fail: 'Верхним должен быть `962ed67 fix: sort stability`. Если хеш другой, значит, имя, почта или время коммитов отличаются от урока: проверь, что коммиты делались через `./c.sh`, а не `git commit`.' },
          { re: '^\\*   083a3e8 Merge branch \'cache\'$', fail: 'Ожидался коммит слияния `083a3e8 Merge branch \'cache\'` (у него два родителя).' },
          { re: '^\\| \\* 3be55a7 feat: cache results$', fail: 'Ожидался коммит `3be55a7 feat: cache results` в линии `cache` — это наш «виновник».' },
          { re: '^\\* 3f6ccc0 feat: add search$', fail: 'Тег `v1.0.0` будет стоять на `3f6ccc0 feat: add search`.' },
          { re: '^exit=1$', fail: 'На `main` тест должен падать (`exit=1`): в `check.txt` лежит `broken`. Проверь, что шаг выполнен целиком.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
Deleted branch cache (was 8c2ff47).
* 962ed67 fix: sort stability
* 76822ea feat: add sorting
*   083a3e8 Merge branch 'cache'
|\\  
| * 8c2ff47 docs: cache notes
| * 3be55a7 feat: cache results
| * b2f6c3b feat: add cache layer
* | e8ab06c fix: escape html
* | adf58c0 chore: bump lint rules
|/  
* 3972176 fix: trim query
* a46fcd2 docs: describe search
* 3f6ccc0 feat: add search
* bf118ef chore: init
exit=1
`,
      },
    },
    {
      title: 'Первые ходы bisect вручную',
      text: 'Сообщаем git: плохой коммит — `main`, последний хороший — `v1.0.0`. Строка `Bisecting: 4 revisions left to test after this (roughly 2 steps)` говорит: «после этой проверки в лучшем случае останется проверить ещё 4, примерно 2 шага». Подозреваемых десять (все коммиты после тега), и git сразу переключил рабочую папку на коммит из середины. Проверяем его тестом сами: код `1` — коммит плохой.',
      commands: String.raw`
git bisect start
git bisect bad main
git bisect good v1.0.0
git log -1 --format=%s
cat check.txt
./test.sh; echo "exit=$?"
`,
      expected: 'git выбрал `docs: cache notes`, в `check.txt` — `broken`, тест вернул 1.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: '^Bisecting: 4 revisions left to test after this \\(roughly 2 steps\\)$', fail: 'Git должен был сообщить про 4 revisions и 2 steps. Проверь, что тег `v1.0.0` стоит на `feat: add search` (шаг 2) и что команды выполнены по порядку.' },
          { re: '^\\[8c2ff47[0-9a-f]*\\] docs: cache notes$', fail: 'Первым проверяемым должен быть коммит `8c2ff47 docs: cache notes` — середина по весу, а не по номеру на экране.' },
          { re: '^broken$', fail: 'В `check.txt` на этом коммите должно быть `broken`.' },
          { re: '^exit=1$', fail: 'Тест на плохом коммите должен вернуть 1.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
status: waiting for both good and bad commits
status: waiting for good commit(s), bad commit known
Bisecting: 4 revisions left to test after this (roughly 2 steps)
[8c2ff47951c9116b7706e37f48f6d5aa511bd5ad] docs: cache notes
docs: cache notes
broken
exit=1
`,
      },
      hints: ['Если `git bisect start` пишет, что вы уже ищете, выполните `git bisect reset` и повторите шаг.'],
    },
    {
      title: 'Дальше — bisect run',
      text: 'Продолжать можно командами `git bisect good` / `git bisect bad`, а можно отдать работу скрипту: `git bisect run ./test.sh` сам запускает тест на каждом выбранном коммите и по коду выхода решает, какой он. Он даже учитывает текущий коммит, на котором мы остановились. Строки `Date` и `Author` отфильтрованы, чтобы вывод не зависел от часового пояса. Потом `git bisect log` хранит все вердикты (по ним можно «переиграть» поиск), а `git bisect reset` возвращает вас на `main`.',
      commands: String.raw`
git bisect run ./test.sh 2>&1 | grep -v "^Date:\|^Author:"
git bisect log | grep "^# first bad"
git bisect reset 2>&1 | tail -1
git status --short
`,
      expected: 'четыре проверки, виновник `3be55a7 feat: cache results`, возврат на `main`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: '^3be55a77fee89560c18ba90dec756ab407c61746 is the first bad commit$', fail: 'Виновником должен оказаться `3be55a7… feat: cache results`. Если git назвал другой коммит, проверь шаг 2: в `check.txt` на этом коммите должно появиться `broken`.' },
          { re: '^bisect found first bad commit$', fail: 'В конце git пишет `bisect found first bad commit` — значит, поиск довёл дело до ответа.' },
          { re: '^# first bad commit: \\[3be55a7[0-9a-f]*\\] feat: cache results$', fail: '`git bisect log` должен закончиться строкой с первым плохим коммитом.' },
          { re: '^Switched to branch \'main\'$', fail: '`git bisect reset` должен вернуть вас на ветку `main`.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
running './test.sh'
Bisecting: 2 revisions left to test after this (roughly 1 step)
[3972176478d1500a7d358c6e68eb43c362c7cdfb] fix: trim query
running './test.sh'
Bisecting: 0 revisions left to test after this (roughly 1 step)
[3be55a77fee89560c18ba90dec756ab407c61746] feat: cache results
running './test.sh'
Bisecting: 0 revisions left to test after this (roughly 0 steps)
[b2f6c3b61494c5baf7535480e2cf8e55af0d284e] feat: add cache layer
running './test.sh'
3be55a77fee89560c18ba90dec756ab407c61746 is the first bad commit
commit 3be55a77fee89560c18ba90dec756ab407c61746

    feat: cache results

 cache.js  | 2 +-
 check.txt | 2 +-
 2 files changed, 2 insertions(+), 2 deletions(-)
bisect found first bad commit
# first bad commit: [3be55a77fee89560c18ba90dec756ab407c61746] feat: cache results
Switched to branch 'main'
`,
      },
    },
    {
      title: 'Ваш bisectMiddle против git rev-list --bisect-vars',
      text: 'Команда `git rev-list --bisect-vars плохой ^хороший` печатает то, как git видит задачу: число подозреваемых (`bisect_all`) и выбранную середину (`bisect_rev`). Сохраните в `mid-check.mjs` скрипт ниже (в нём ваше решение `bisectMiddle` и готовая `reach`). Граф берётся из настоящего репозитория. Скрипт сравнивает число подозреваемых и **расстояние** до середины у вашего выбора и у выбора git. Сами коммиты могут отличаться: при ничьей git выбирает по своему порядку обхода, а расстояние у лучших коммитов одинаковое.',
      file: { path: 'mid-check.mjs', code: MID_SCRIPT },
      commands: String.raw`
node mid-check.mjs main v1.0.0
`,
      expected: 'три строки: число подозреваемых совпало, середина `docs: cache notes`, расстояние 5 у обоих.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод скрипта:',
        rules: [
          { re: '^кандидатов: модель 10, git 10 — совпало$', fail: 'Подозреваемых должно быть десять (все коммиты после тега `v1.0.0`). Проверьте, что `candidates` = достижимые от `bad` минус достижимые от `goods`.' },
          { re: '^середина: модель «docs: cache notes», git «docs: cache notes»$', fail: 'Для этой истории лучшая середина единственная — `docs: cache notes` (вес 5 из 10). Если у модели другой коммит, проверьте подсчёт веса.' },
          { re: '^расстояние до середины: модель 5, git 5 — совпало$', fail: 'Расстояние до середины у лучшего коммита — 5: вес 5 из 10 подозреваемых.' },
        ],
        reject: [{ re: 'РАЗНЫЕ|Error', fail: 'Результат разошёлся с git или скрипт упал: сравните скрипт с вашим решением `bisectMiddle`.' }],
        sample: `
кандидатов: модель 10, git 10 — совпало
середина: модель «docs: cache notes», git «docs: cache notes»
расстояние до середины: модель 5, git 5 — совпало
`,
      },
    },
    {
      title: 'Ваш createBisect против git bisect run',
      text: 'Скрипт `bisect-check.mjs` (ниже; в нём ваши `bisectMiddle`, `createBisect` и готовые `reach`, `estimate`) проходит весь поиск дважды: вашей моделью и настоящим `git bisect run ./test.sh`. «Тест» для модели — тот же `check.txt`, который читается прямо из коммита (`git show коммит:check.txt`), без переключений. Сравниваются: **первый плохой коммит** (должен совпасть) и число проверок (не больше ⌈log₂ N⌉). Точное число проверок у вас и у git может отличаться на одну: при ничьей git и ваш код могут выбрать разные коммиты.',
      file: { path: 'bisect-check.mjs', code: BISECT_SCRIPT },
      commands: String.raw`
node bisect-check.mjs main v1.0.0
git status --short
`,
      expected: 'виновник `feat: cache results` у git и у модели, проверок не больше четырёх.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод скрипта:',
        rules: [
          { re: '^кандидатов: 10, предел проверок ⌈log₂ 10⌉ = 4$', fail: 'Подозреваемых должно быть десять, предел — четыре проверки.' },
          { re: '^git: проверок 4, первый плохой — feat: cache results$', fail: 'Настоящий `git bisect run` должен найти `feat: cache results` за четыре проверки.' },
          { re: '^модель: проверок \\d+, первый плохой — feat: cache results$', fail: 'Ваша модель должна назвать `feat: cache results`. Если назвала другой коммит, проверьте, что `good` добавляет `current` в `goods`, а `bad` меняет `bad`.' },
          { re: '^первый плохой совпал, проверок не больше предела: да$', fail: 'Либо первый плохой разошёлся с git, либо проверок больше ⌈log₂ N⌉: значит, середина выбирается не по расстоянию.' },
        ],
        reject: [{ re: 'РАЗНЫЕ|Error|fatal', fail: 'Результат разошёлся с git или скрипт упал: сравните скрипт с вашими решениями.' }],
        sample: `
Previous HEAD position was b2f6c3b feat: add cache layer
Switched to branch 'main'
кандидатов: 10, предел проверок ⌈log₂ 10⌉ = 4
git: проверок 4, первый плохой — feat: cache results
модель: проверок 4, первый плохой — feat: cache results
первый плохой совпал, проверок не больше предела: да
`,
      },
      hints: ['Если скрипт говорит, что поиск уже идёт, выполните `git bisect reset` и повторите шаг.'],
    },
    {
      title: 'Пропуск (125) и остановка (130): коды выхода',
      text: 'Пусть коммиты `docs:` «нельзя проверить» (в реальности — например, не собирается сторонняя зависимость). Скрипт `flaky.sh` возвращает для них 125, и git берёт соседний коммит: в выводе видно, что проверка `docs: cache notes` пропущена и выбран `feat: add cache layer`, но ответ тот же. Потом запускаем `git bisect run sh -c \'exit 130\'`: код 130 — «тест сломан», git останавливается с ошибкой, не записывая вердикт. Скрипт `exit-check.mjs` с вашей `exitVerdict` печатает, как вы разобрали эти же коды.',
      file: { path: 'exit-check.mjs', code: EXIT_SCRIPT },
      commands: String.raw`
printf '#!/bin/sh\nif git log -1 --format=%%s | grep -q "^docs:"; then exit 125; fi\ngrep -qx ok check.txt\n' > flaky.sh
chmod +x flaky.sh
git bisect start main v1.0.0 | grep "^\["
git bisect run ./flaky.sh 2>&1 | grep "^\[\|is the first bad"
git bisect reset > /dev/null 2>&1
git bisect start main v1.0.0 > /dev/null
git bisect run sh -c 'exit 130' 2>&1 | grep error
git bisect reset > /dev/null 2>&1
node exit-check.mjs 0 1 125 127 130
`,
      expected: 'виновник найден и с пропуском; ошибка `exit code 130 … is < 0 or >= 128`; ваши вердикты `good`, `bad`, `skip`, `bad`, `abort`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^\\[8c2ff47[0-9a-f]*\\] docs: cache notes$', fail: 'Первым git проверяет `docs: cache notes`, и скрипт отвечает для него 125.' },
          { re: '^\\[b2f6c3b[0-9a-f]*\\] feat: add cache layer$', fail: 'После пропуска git должен выбрать другой коммит: `feat: add cache layer`.' },
          { re: '^3be55a77fee89560c18ba90dec756ab407c61746 is the first bad commit$', fail: 'Даже с пропуском виновник тот же: `3be55a7… feat: cache results`.' },
          { re: '^error: bisect run failed: exit code 130 from .* is < 0 or >= 128$', fail: 'Код 130 должен остановить `bisect run` с ошибкой «exit code 130 … is < 0 or >= 128».' },
          { re: '^0 → good$', fail: 'Код 0 — хороший коммит.' },
          { re: '^1 → bad$', fail: 'Код 1 — плохой коммит.' },
          { re: '^125 → skip$', fail: 'Код 125 — пропуск.' },
          { re: '^127 → bad$', fail: 'Код 127 для `exitVerdict` — тоже плохой (диапазон 1–127, кроме 125).' },
          { re: '^130 → abort$', fail: 'Код 130 (и все от 128) — остановка поиска.' },
        ],
        reject: [{ re: 'fatal|РАЗНЫЕ|TypeError|ReferenceError', fail: 'Git или скрипт сообщили о неожиданной ошибке: найди первую строку с `fatal`, `TypeError` или `РАЗНЫЕ`. (Строка `error: bisect run failed … 130` — ожидаемая.)' }],
        sample: `
[8c2ff47951c9116b7706e37f48f6d5aa511bd5ad] docs: cache notes
[b2f6c3b61494c5baf7535480e2cf8e55af0d284e] feat: add cache layer
[083a3e8be20a37a325fdc0a75c2a5aa190269e47] Merge branch 'cache'
[e8ab06c4571305f03c94db0a9a1639f97192ed3e] fix: escape html
[3be55a77fee89560c18ba90dec756ab407c61746] feat: cache results
3be55a77fee89560c18ba90dec756ab407c61746 is the first bad commit
error: bisect run failed: exit code 130 from 'sh' '-c' 'exit 130' is < 0 or >= 128
0 → good
1 → bad
125 → skip
127 → bad
130 → abort
`,
      },
      hints: ['В `printf` записано `%%s` — это знак процента для самого `printf`; в файле `flaky.sh` получится `%s`.'],
    },
    {
      title: 'Ветки GitFlow и ваш branchType',
      text: 'Создаём ветки по правилам GitFlow (`develop`, `feature/…`, `release/…`, `hotfix/…`) и две «неправильные» (`Fix_Login`, `wip_old`). Скрипт `branch-check.mjs` с вашей `branchType` читает все ветки репозитория (`git branch --format=\'%(refname:short)\'`) и печатает тип каждой по правилам выбранной стратегии. Потом тот же скрипт — по правилам GitHub Flow (одна ветка `fix-login-redirect` — «тематическая», остальные не подходят).',
      file: { path: 'branch-check.mjs', code: BRANCH_SCRIPT },
      commands: String.raw`
git branch develop main
git branch feature/login-form develop
git branch release/1.1.0 develop
git branch hotfix/1.0.1 main
git branch Fix_Login main
git branch wip_old main
git branch fix-login-redirect main
node branch-check.mjs gitflow
echo "---"
node branch-check.mjs github-flow
`,
      expected: 'для GitFlow: `main`, `develop`, `feature`, `release`, `hotfix` и две «не по правилам»; для GitHub Flow — только `main` и `fix-login-redirect`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^develop → develop$', fail: '`develop` в GitFlow — постоянная ветка.' },
          { re: '^feature/login-form → feature$', fail: '`feature/login-form` — ветка типа `feature`.' },
          { re: '^release/1\\.1\\.0 → release$', fail: '`release/1.1.0` — ветка релиза.' },
          { re: '^hotfix/1\\.0\\.1 → hotfix$', fail: '`hotfix/1.0.1` — срочное исправление.' },
          { re: '^Fix_Login → не по правилам gitflow$', fail: '`Fix_Login` не подходит ни под один шаблон GitFlow.' },
          { re: '^wip_old → не по правилам gitflow$', fail: '`wip_old` не подходит ни под один шаблон GitFlow.' },
          { re: '^fix-login-redirect → topic$', fail: 'В GitHub Flow `fix-login-redirect` — тематическая ветка (два и более слова через дефис).' },
          { re: '^develop → не по правилам github-flow$', fail: 'В GitHub Flow нет ветки `develop` — одно слово, не подходит под «тематическую».' },
        ],
        reject: [{ re: 'fatal|Error:', fail: 'Git или скрипт сообщили об ошибке: найди первую строку с `fatal` или `Error`.' }],
        sample: `
Fix_Login → не по правилам gitflow
develop → develop
feature/login-form → feature
fix-login-redirect → не по правилам gitflow
hotfix/1.0.1 → hotfix
main → main
release/1.1.0 → release
wip_old → не по правилам gitflow
---
Fix_Login → не по правилам github-flow
develop → не по правилам github-flow
feature/login-form → не по правилам github-flow
fix-login-redirect → topic
hotfix/1.0.1 → не по правилам github-flow
main → main
release/1.1.0 → не по правилам github-flow
wip_old → не по правилам github-flow
`,
      },
    },
    {
      title: 'git describe и следующая версия',
      text: '`git describe` называет текущий коммит по ближайшему тегу: `v1.0.0-10-g962ed67` — «после `v1.0.0` десять коммитов, текущий — `962ed67`». Скрипт `version-check.mjs` разбирает это вашей `parseDescribe`, собирает сообщения коммитов с тега (`git log v1.0.0..HEAD`) и считает следующую версию вашей `nextVersion`. Второй запуск добавляет к списку сообщение `feat!: drop the old api` — «ломающее» изменение, и версия становится `v2.0.0`.',
      file: { path: 'version-check.mjs', code: VERSION_SCRIPT },
      commands: String.raw`
git describe
git describe --tags --long
git describe v1.0.0
node version-check.mjs
node version-check.mjs 'feat!: drop the old api'
`,
      expected: '`v1.0.0-10-g962ed67`, `v1.0.0-10-g962ed67`, `v1.0.0`; следующая версия `v1.1.0` (minor), с ломающим сообщением `v2.0.0` (major).',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^v1\\.0\\.0-10-g962ed67$', fail: '`git describe` должен показать десять коммитов после тега и хеш `962ed67`.' },
          { re: '^v1\\.0\\.0$', fail: '`git describe v1.0.0` на самом теге печатает только имя тега.' },
          { re: '^последний тег v1\\.0\\.0, после него коммитов: 10, сообщений: 10$', fail: 'Ваша `parseDescribe` должна вернуть тег `v1.0.0` и `ahead` 10; сообщений после тега тоже десять.' },
          { re: '^следующая версия: v1\\.1\\.0 \\(minor\\)$', fail: 'После тега есть `feat:` коммиты, но нет ломающих — версия должна стать `v1.1.0` (minor).' },
          { re: '^последний тег v1\\.0\\.0, после него коммитов: 10, сообщений: 11$', fail: 'Во втором запуске к десяти сообщениям добавилось одиннадцатое — из аргумента.' },
          { re: '^следующая версия: v2\\.0\\.0 \\(major\\)$', fail: 'Сообщение `feat!: …` содержит `!` после типа — версия должна стать `v2.0.0` (major).' },
        ],
        reject: [{ re: 'fatal|Error:|TypeError', fail: 'Git или скрипт сообщили об ошибке: найди первую строку с `fatal` или `Error`.' }],
        sample: `
v1.0.0-10-g962ed67
v1.0.0-10-g962ed67
v1.0.0
последний тег v1.0.0, после него коммитов: 10, сообщений: 10
следующая версия: v1.1.0 (minor)
последний тег v1.0.0, после него коммитов: 10, сообщений: 11
следующая версия: v2.0.0 (major)
`,
      },
    },
    {
      title: 'Вопрос: что выбрать',
      text: 'Подведём итог.',
      check: {
        type: 'question',
        question: 'Библиотеку (npm-пакет) используют тысячи проектов. Одновременно поддерживаются версии 3.x и 4.x: в 3.x выпускают только исправления безопасности. Какая организация веток подходит лучше всего?',
        options: [
          { text: 'Долгоживущие ветки под каждую поддерживаемую версию (например, `release/3.x` и `main` для 4.x); исправления вносятся в `main` и переносятся (`cherry-pick`) в `release/3.x`; релиз — тег на нужной ветке', correct: true, explain: 'Когда живут несколько версий одновременно, у каждой должна быть своя ветка, на которой ставят теги и выпускают патчи. Остальную работу всё равно ведут короткими ветками через pull request.' },
          { text: 'Одна ветка `main` и теги: исправления для 3.x делаются откатом `main` на старый тег', explain: 'Откат стирает все новые изменения 4.x. Для 3.x нужна отдельная ветка, куда можно коммитить, пока `main` идёт вперёд.' },
          { text: 'По одной ветке на каждого разработчика, из которых собирается релиз', explain: 'Ветки по людям, а не по задачам и версиям, не говорят о том, что и куда вливать, и копят конфликты.' },
          { text: 'Только GitHub Flow: любая версия — это просто состояние `main` на момент релиза', explain: 'GitHub Flow предполагает одну живую версию. Для поддержки старой версии нужна ветка, которая от `main` отстаёт сознательно.' },
        ],
      },
    },
  ],
  cleanup: `cd .. && rm -rf git-bisect-lab`,
});
