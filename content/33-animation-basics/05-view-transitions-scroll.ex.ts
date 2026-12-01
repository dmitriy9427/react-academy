import { exercise, playground, quiz } from '../../src/data/types';

export const namesQuiz = quiz({
  id: 'anim-vt-names-quiz',
  level: 'M',
  question:
    'Во время view transition два элемента получили одинаковый `view-transition-name: card`. Что сделает браузер?',
  options: [
    {
      text: 'Пропустит переход целиком: промис `ready` отклонится, DOM обновится без анимации',
      correct: true,
      explain:
        'Имя должно быть уникальным в пределах документа в момент съёмки. Дубликат — ошибка, переход пропускается (`ready` отклоняется, `updateCallbackDone` всё равно выполняется). Для списков имена выдают на каждый элемент: `style={{ viewTransitionName: `card-${id}` }}`.',
    },
    {
      text: 'Анимирует первый найденный элемент, второй проигнорирует',
      explain: 'Нет, браузер не выбирает «первый»: неоднозначность — причина отмены всего перехода.',
    },
    {
      text: 'Сделает из двух элементов одну группу и анимирует их вместе',
      explain: 'Группа — это пара «старый снимок + новый снимок» одного имени, а не несколько элементов.',
    },
    {
      text: 'Ничего особенного: имена нужны только для CSS-селекторов, на анимацию они не влияют',
      explain:
        'Наоборот: именно имя связывает старый и новый снимки в одну пару `::view-transition-group(name)`.',
    },
  ],
});

export const scrollTimelineQuiz = quiz({
  id: 'anim-vt-scroll-quiz',
  level: 'M',
  question:
    'Чем scroll-driven анимация (`animation-timeline: scroll()`) принципиально отличается от обычной CSS-анимации?',
  options: [
    {
      text: 'Прогресс берётся не из часов, а из позиции прокрутки: `animation-duration` не задаёт длительность, а время «стоит», когда пользователь не скроллит',
      correct: true,
      explain:
        'Таймлайн — это источник прогресса. У `document.timeline` он идёт сам, у `scroll()`/`view()` привязан к прокрутке, поэтому анимацию можно «перемотать» пальцем в обе стороны. Длительность в секундах для неё не имеет смысла (в `animation` её ставят `auto`).',
    },
    {
      text: 'Анимация запускается быстрее, потому что работает только на CPU',
      explain: 'Скорость тут ни при чём; такие анимации как раз могут идти на compositor-потоке.',
    },
    {
      text: 'Она работает только со свойством `scroll-top`',
      explain: 'Анимировать можно любые свойства, как в обычных keyframes; прокрутка лишь задаёт прогресс.',
    },
    {
      text: 'Она требует JavaScript-обработчика `onscroll` для пересчёта значений',
      explain: 'Весь смысл в том, что JS не нужен: браузер сам связывает прогресс с прокруткой.',
    },
  ],
});

export const pairTransitions = exercise({
  id: 'anim-vt-pair-transitions',
  title: 'pairTransitions: кто морфится, кто входит, кто уходит',
  level: 'J',
  starter: `
// pairTransitions(oldNames, newNames) -> { morph, exit, enter }
// oldNames — view-transition-name элементов ДО обновления DOM, newNames — ПОСЛЕ.
// Элемент без имени (null / undefined / '') в переходе не участвует — пропустите его.
//   - morph: имена, которые есть и в старом, и в новом (старый и новый снимки соединяются в пару);
//   - exit:  имена только в старом состоянии (у такого есть только ::view-transition-old);
//   - enter: имена только в новом состоянии (есть только ::view-transition-new).
// Порядок в каждом массиве — как в соответствующем исходном (morph — как в oldNames).
function pairTransitions(oldNames, newNames) {
  return { morph: [], exit: [], enter: [] };
}
`,
  solution: `
function pairTransitions(oldNames, newNames) {
  const oldSet = new Set(oldNames.filter(Boolean));
  const newSet = new Set(newNames.filter(Boolean));
  return {
    morph: [...oldSet].filter((n) => newSet.has(n)),
    exit: [...oldSet].filter((n) => !newSet.has(n)),
    enter: [...newSet].filter((n) => !oldSet.has(n)),
  };
}
`,
  tests: `
it('общие имена морфятся, остальные входят и уходят', () => {
  expect(pairTransitions(['a', 'b', 'c'], ['b', 'c', 'd'])).toEqual({
    morph: ['b', 'c'],
    exit: ['a'],
    enter: ['d'],
  });
});

it('порядок morph и exit берётся из старого списка, enter — из нового', () => {
  const r = pairTransitions(['x', 'y', 'z'], ['z', 'w', 'x', 'v']);
  expect(r.morph).toEqual(['x', 'z']);
  expect(r.exit).toEqual(['y']);
  expect(r.enter).toEqual(['w', 'v']);
});

it('элементы без имени игнорируются', () => {
  const r = pairTransitions(['a', null, ''], [undefined, 'a', 'b']);
  expect(r).toEqual({ morph: ['a'], exit: [], enter: ['b'] });
});

it('пустые состояния', () => {
  expect(pairTransitions([], ['a'])).toEqual({ morph: [], exit: [], enter: ['a'] });
  expect(pairTransitions(['a'], [])).toEqual({ morph: [], exit: ['a'], enter: [] });
  expect(pairTransitions([], [])).toEqual({ morph: [], exit: [], enter: [] });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Имя — это ключ пары',
        text: 'Браузер строит по каждому `view-transition-name` отдельную группу `::view-transition-group(name)`. Если имя есть **и до, и после** — внутри группы лежат оба снимка, и она плавно переезжает из старого прямоугольника в новый (морфинг). Это тот же FLIP из [урока 04](/learn/33-animation-basics/04-flip), только его делает браузер.',
      },
      {
        title: 'Множества вместо вложенных циклов',
        text: 'Нам нужно три раза спросить «есть ли это имя в другом списке». Проверка `Set.has` — O(1), поэтому сначала собираем два множества (заодно отбрасываем элементы без имени через `filter(Boolean)`).',
        code: `const oldSet = new Set(oldNames.filter(Boolean));
const newSet = new Set(newNames.filter(Boolean));`,
      },
      {
        title: 'Три выборки',
        text: 'morph — пересечение, exit — «только старое» (рисуется один `::view-transition-old`, по умолчанию он растворяется), enter — «только новое» (рисуется `::view-transition-new`, проявляется). Порядок берём из исходных массивов, поэтому итерируем по ним.',
        code: `morph: [...oldSet].filter((n) => newSet.has(n)),
exit:  [...oldSet].filter((n) => !newSet.has(n)),
enter: [...newSet].filter((n) => !oldSet.has(n)),`,
      },
    ],
    mistakes: [
      'Не отфильтровать пустые имена: `null` попадёт в `exit` как «ушедший элемент».',
      'Брать `morph` из нового списка: порядок должен совпадать со старым.',
      'Забыть, что дубликаты в одном состоянии в реальном API отменяют переход; здесь мы просто схлопываем их множеством.',
    ],
  },
  hints: [
    'Сделайте два `Set` из имён, отбросив пустые значения.',
    'morph и exit фильтруются из старого списка по наличию в новом множестве; enter — из нового по наличию в старом.',
  ],
});

export const viewProgress = exercise({
  id: 'anim-vt-view-progress',
  title: 'viewProgress: прогресс view()-таймлайна',
  level: 'M',
  starter: `
// viewProgress(rect, viewport, range) -> число 0..1
// Модель animation-timeline: view(). Элемент проезжает через область просмотра (скроллпорт).
//   rect = { top, height } — положение элемента относительно верха области просмотра (может быть < 0);
//   viewport — высота области просмотра.
// Сдвиг s = viewport - rect.top: 0, когда верхний край элемента касается нижней границы области
// (элемент начинает входить), и растёт при прокрутке.
// Именованные диапазоны (в единицах s):
//   'cover'   — от 0 до viewport + height  (от первого касания до полного ухода);
//   'contain' — от min(height, viewport) до max(height, viewport)
//               (элемент целиком внутри; если он выше области — пока он закрывает её целиком);
//   'entry'   — от 0 до начала contain     (элемент въезжает: для невысокого — от 0 до height);
//   'exit'    — от конца contain до viewport + height (элемент уезжает: для невысокого — от viewport).
// range:
//   строка — имя диапазона целиком ('cover' по умолчанию);
//   { start: { name, pct }, end: { name, pct } } — как animation-range: entry 25% exit 75%;
//     позиция = from + (to - from) * pct / 100, где from/to — границы диапазона name.
// Результат — (s - startPos) / (endPos - startPos), зажатый в [0, 1].
function viewProgress(rect, viewport, range = 'cover') {
  return 0;
}
`,
  solution: `
function viewProgress(rect, viewport, range = 'cover') {
  const h = rect.height;
  const lo = Math.min(h, viewport);
  const hi = Math.max(h, viewport);
  const bounds = {
    cover: [0, viewport + h],
    entry: [0, lo],
    contain: [lo, hi],
    exit: [hi, viewport + h],
  };
  const at = ({ name, pct }) => {
    const [from, to] = bounds[name];
    return from + ((to - from) * pct) / 100;
  };
  const r =
    typeof range === 'string'
      ? { start: { name: range, pct: 0 }, end: { name: range, pct: 100 } }
      : range;
  const start = at(r.start);
  const end = at(r.end);
  const s = viewport - rect.top;
  const p = (s - start) / (end - start);
  return Math.min(1, Math.max(0, p));
}
`,
  tests: `
const el = (top) => ({ top, height: 200 });
const VP = 800;

it('cover: 0 до появления, 1 после ухода', () => {
  expect(viewProgress(el(800), VP)).toBe(0);
  expect(viewProgress(el(1500), VP)).toBe(0);
  expect(viewProgress(el(-200), VP)).toBe(1);
  expect(viewProgress(el(-900), VP)).toBe(1);
});

it('cover: линейно между краями', () => {
  // полный путь = 800 + 200 = 1000; середина — когда top = 300
  expect(viewProgress(el(300), VP)).toBeCloseTo(0.5, 6);
  expect(viewProgress(el(550), VP)).toBeCloseTo(0.25, 6);
});

it('entry: заканчивается, когда элемент въехал целиком', () => {
  expect(viewProgress(el(700), VP, 'entry')).toBeCloseTo(0.5, 6);
  expect(viewProgress(el(600), VP, 'entry')).toBe(1);
  expect(viewProgress(el(300), VP, 'entry')).toBe(1);
});

it('exit: начинается, когда верх элемента дошёл до верха области', () => {
  expect(viewProgress(el(100), VP, 'exit')).toBe(0);
  expect(viewProgress(el(0), VP, 'exit')).toBe(0);
  expect(viewProgress(el(-100), VP, 'exit')).toBeCloseTo(0.5, 6);
  expect(viewProgress(el(-200), VP, 'exit')).toBe(1);
});

it('contain: пока элемент целиком виден — от 0 до 1 внутри окна', () => {
  // s от 200 до 800
  expect(viewProgress(el(600), VP, 'contain')).toBe(0);
  expect(viewProgress(el(300), VP, 'contain')).toBeCloseTo(0.5, 6);
  expect(viewProgress(el(0), VP, 'contain')).toBe(1);
});

it('contain для элемента выше области просмотра использует min и max', () => {
  const tall = { top: 0, height: 1000 };
  // границы [800, 1000]; s = 800 - 0 = 800 -> 0
  expect(viewProgress(tall, VP, 'contain')).toBe(0);
  expect(viewProgress({ top: -100, height: 1000 }, VP, 'contain')).toBeCloseTo(0.5, 6);
});

it('высокий элемент: entry кончается там, где начинается contain, exit начинается там, где contain кончается', () => {
  // height 1000, viewport 800: entry [0, 800], contain [800, 1000], exit [1000, 1800]
  const tall = (top) => ({ top, height: 1000 });
  expect(viewProgress(tall(400), VP, 'entry')).toBeCloseTo(0.5, 6); // s = 400
  expect(viewProgress(tall(0), VP, 'entry')).toBe(1); // s = 800: закрыл область целиком
  expect(viewProgress(tall(-200), VP, 'exit')).toBe(0); // s = 1000: низ дошёл до низа области
  expect(viewProgress(tall(-600), VP, 'exit')).toBeCloseTo(0.5, 6); // s = 1400
});

it('составной диапазон: entry 25% — cover 50%', () => {
  const range = { start: { name: 'entry', pct: 25 }, end: { name: 'cover', pct: 50 } };
  // start = 50, end = 500; s = 275 -> 0.5
  expect(viewProgress(el(525), VP, range)).toBeCloseTo(0.5, 6);
  expect(viewProgress(el(750), VP, range)).toBe(0);
  expect(viewProgress(el(300), VP, range)).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Одна координата вместо двух',
        text: 'У `view()`-таймлайна один ползунок: на сколько элемент «проехал». Удобно измерять сдвигом `s = viewport − top`: ноль в момент, когда верхний край касается низа области, и растёт при прокрутке вниз. Все названия диапазонов — это просто пары значений `s`.',
        code: `const s = viewport - rect.top;`,
      },
      {
        title: 'Границы именованных диапазонов',
        text: '`cover` — весь путь (`viewport + height`), `contain` — середина, пока элемент целиком внутри. Если элемент выше области просмотра, «целиком внутри» невозможно, и `contain` — это время, пока он закрывает область целиком: границы меняются местами, отсюда `min`/`max`. По спецификации `entry` идёт от начала `cover` до начала `contain`, а `exit` — от конца `contain` до конца `cover`. Для невысокого элемента это первые и последние `height` пикселей пути, для высокого — нет.',
        code: `const lo = Math.min(h, viewport);
const hi = Math.max(h, viewport);
const bounds = {
  cover: [0, viewport + h],
  entry: [0, lo],
  contain: [lo, hi],
  exit: [hi, viewport + h],
};`,
      },
      {
        title: 'Проценты внутри диапазона',
        text: '`entry 25%` — это четверть пути от начала до конца `entry`. Позиция = `from + (to − from) · pct / 100`. Строка `\'cover\'` равна `cover 0%` … `cover 100%`, поэтому её удобно привести к общему виду.',
      },
      {
        title: 'Нормировка и зажим',
        text: 'Прогресс — доля пройденного пути между `start` и `end`. За пределами диапазона анимация стоит на краю (если нет fill — на самом деле её просто нет, но для модели хватает зажима в [0, 1]).',
        code: `return Math.min(1, Math.max(0, (s - start) / (end - start)));`,
      },
    ],
    mistakes: [
      'Считать прогресс от верха элемента до верха области: `cover` начинается, когда элемент **касается нижней** границы.',
      'Забыть `min`/`max` для `contain`: на высоком элементе знаменатель становится отрицательным и прогресс инвертируется.',
      'Считать `entry` всегда длиной `height`: у элемента выше области въезд заканчивается, когда он закрыл область целиком (`s = viewport`).',
      'Не зажать результат: анимация «уезжает» за 1 при длинной прокрутке.',
      'Путать проценты `entry 25%` и `cover 25%`: проценты берутся от длины именно указанного диапазона.',
    ],
  },
  hints: [
    'Введите `s = viewport - rect.top` — всё остальное считается в этих единицах.',
    'Заведите таблицу границ для каждого имени диапазона и функцию `at({ name, pct })`.',
    'Строку `range` приведите к виду `{ start: { name, pct: 0 }, end: { name, pct: 100 } }`.',
  ],
});

export const createViewTransition = exercise({
  id: 'anim-vt-create',
  title: '🔧 createViewTransitions: жизненный цикл с отменой',
  level: 'S',
  starter: `
// createViewTransitions({ supported = true, capture, play }) -> { start(update) }
// Модель document.startViewTransition. Зависимости передаются снаружи, чтобы тест был детерминированным:
//   capture() -> снимок состояния (синхронно);  play(oldShot, newShot) -> Promise, выполняется по окончании анимации.
//
// start(update) возвращает transition:
//   { ready, finished, updateCallbackDone, skipTransition() } — все три — промисы (кроме метода).
// Порядок работы:
//   1. Если уже идёт предыдущий переход — сначала пропустить его (skipTransition).
//   2. oldShot = capture()  (СИНХРОННО, до update — иначе старого состояния уже нет).
//   3. updateCallbackDone = результат update() (вызывается ровно один раз, даже если переход пропущен).
//   4. После update: newShot = capture(); ready выполняется; затем await play(oldShot, newShot);
//      finished выполняется после play.
// Отмена (skipTransition(), следующий start, supported === false):
//   - update всё равно выполняется;
//   - если ready ещё не выполнен — он отклоняется ошибкой с name === 'AbortError';
//   - finished выполняется, когда update закончился (если анимация уже шла — сразу, play не ждём);
//   - при supported === false capture и play не вызываются.
// Если update упал (reject / throw): updateCallbackDone, ready и finished отклоняются этой ошибкой.
function createViewTransitions({ supported = true, capture, play }) {
  return { start() {} };
}
`,
  solution: `
function createViewTransitions({ supported = true, capture, play }) {
  let current = null;

  function start(update) {
    if (current) current.skipTransition();

    let skipped = false;
    let readySettled = false;
    let resolveReady;
    let rejectReady;
    let skipSignal;
    const skipPromise = new Promise((res) => (skipSignal = res));
    const ready = new Promise((res, rej) => {
      resolveReady = res;
      rejectReady = rej;
    });
    ready.catch(() => {});

    const abortError = () => {
      const e = new Error('Transition was skipped');
      e.name = 'AbortError';
      return e;
    };

    function skipTransition() {
      if (skipped) return;
      skipped = true;
      if (!readySettled) {
        readySettled = true;
        rejectReady(abortError());
      }
      skipSignal();
    }

    const oldShot = supported ? capture() : null;
    const updateCallbackDone = Promise.resolve().then(update);
    updateCallbackDone.catch(() => {});

    const finished = (async () => {
      try {
        await updateCallbackDone;
      } catch (e) {
        if (!readySettled) {
          readySettled = true;
          rejectReady(e);
        }
        skipped = true;
        throw e;
      } finally {
        if (current === transition && skipped) current = null;
      }
      if (skipped) return;
      const newShot = capture();
      readySettled = true;
      resolveReady();
      await Promise.race([play(oldShot, newShot), skipPromise]);
      if (current === transition) current = null;
    })();
    finished.catch(() => {});

    const transition = { ready, finished, updateCallbackDone, skipTransition };
    current = transition;
    if (!supported) skipTransition();
    return transition;
  }

  return { start };
}
`,
  tests: `
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
const settle = async (p) => {
  try { await p; return 'ok'; } catch (e) { return e.name || 'error'; }
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function setup(opts = {}) {
  const log = [];
  const anim = deferred();
  const vt = createViewTransitions({
    capture: () => { log.push('capture'); return log.length; },
    play: (a, b) => { log.push('play:' + a + '>' + b); return anim.promise; },
    ...opts,
  });
  return { log, anim, vt };
}

it('порядок: capture старого, update, capture нового, play', async () => {
  const { log, anim, vt } = setup();
  const t = vt.start(() => { log.push('update'); });
  expect(log).toEqual(['capture']);
  await t.ready;
  expect(log).toEqual(['capture', 'update', 'capture', 'play:1>3']);
  anim.resolve();
  await t.finished;
  expect(await settle(t.updateCallbackDone)).toBe('ok');
});

it('finished ждёт конца анимации', async () => {
  const { anim, vt } = setup();
  const t = vt.start(() => {});
  await t.ready;
  let done = false;
  t.finished.then(() => (done = true));
  await flush();
  expect(done).toBe(false);
  anim.resolve();
  await t.finished;
  expect(done).toBe(true);
});

it('update может быть асинхронным: ready ждёт его', async () => {
  const { log, vt } = setup();
  const gate = deferred();
  const t = vt.start(() => gate.promise);
  await flush();
  expect(log).toEqual(['capture']);
  gate.resolve();
  await t.ready;
  expect(log.slice(0, 2)).toEqual(['capture', 'capture']);
});

it('skipTransition до ready: ready отклоняется AbortError, update всё равно выполняется', async () => {
  const { log, vt } = setup();
  const gate = deferred();
  const t = vt.start(() => { log.push('update'); return gate.promise; });
  t.skipTransition();
  expect(await settle(t.ready)).toBe('AbortError');
  gate.resolve();
  expect(await settle(t.finished)).toBe('ok');
  expect(log.filter((x) => x === 'update').length).toBe(1);
  expect(log.some((x) => x.startsWith('play'))).toBe(false);
});

it('skipTransition во время анимации: finished выполняется сразу', async () => {
  const { vt } = setup();
  const t = vt.start(() => {});
  await t.ready;
  t.skipTransition();
  expect(await settle(t.finished)).toBe('ok');
  expect(await settle(t.ready)).toBe('ok');
});

it('новый start пропускает предыдущий переход', async () => {
  const { vt } = setup();
  const gate = deferred();
  const first = vt.start(() => gate.promise);
  const second = vt.start(() => {});
  expect(await settle(first.ready)).toBe('AbortError');
  gate.resolve();
  expect(await settle(first.finished)).toBe('ok');
  expect(await settle(second.ready)).toBe('ok');
});

it('ошибка в update отклоняет все три промиса', async () => {
  const { vt } = setup();
  const t = vt.start(() => { throw new Error('boom'); });
  expect(await settle(t.updateCallbackDone)).toBe('Error');
  expect(await settle(t.ready)).toBe('Error');
  expect(await settle(t.finished)).toBe('Error');
});

it('пропуск до конца update: новый снимок не делается, finished ждёт update, а не выполняется сразу', async () => {
  const { log, vt } = setup();
  const gate = deferred();
  const t = vt.start(() => gate.promise);
  t.skipTransition();
  t.skipTransition();   // повторный пропуск ничего не ломает
  let done = false;
  t.finished.then(() => (done = true));
  await flush();
  expect(done).toBe(false);
  gate.resolve();
  expect(await settle(t.finished)).toBe('ok');
  expect(log.filter((x) => x === 'capture').length).toBe(1);
  expect(await settle(t.ready)).toBe('AbortError');
});

it('пропуск после ready не превращает уже выполненный ready в ошибку', async () => {
  const { vt } = setup();
  const t = vt.start(() => {});
  await t.ready;
  t.skipTransition();
  t.skipTransition();
  expect(await settle(t.ready)).toBe('ok');
  expect(await settle(t.finished)).toBe('ok');
});

it('пропуск и потом ошибка update: ready остаётся AbortError, finished и updateCallbackDone — ошибка update', async () => {
  const { log, vt } = setup();
  const gate = deferred();
  const t = vt.start(() => gate.promise.then(() => { throw new Error('boom'); }));
  t.skipTransition();
  gate.resolve();
  expect(await settle(t.ready)).toBe('AbortError');
  expect(await settle(t.updateCallbackDone)).toBe('Error');
  expect(await settle(t.finished)).toBe('Error');
  expect(log).toEqual(['capture']);
});

it('закончившийся переход больше не «идёт»: следующий start его не пропускает', async () => {
  const cases = {
    'обычное завершение': async (t, anim) => { await t.ready; anim.resolve(); await settle(t.finished); },
    'пропуск во время анимации': async (t) => { await t.ready; t.skipTransition(); await settle(t.finished); },
    'пропуск до конца update': async (t, anim, gate) => { t.skipTransition(); gate.resolve(); await settle(t.finished); },
    'ошибка в update': async (t, anim, gate) => { gate.resolve(); await settle(t.finished); },
  };
  for (const name of Object.keys(cases)) {
    const { vt, anim } = setup();
    const gate = deferred();
    const failing = name === 'ошибка в update';
    const first = vt.start(() => (failing ? gate.promise.then(() => { throw new Error('boom'); }) : gate.promise));
    if (!failing && name !== 'пропуск до конца update') gate.resolve();
    await cases[name](first, anim, gate);
    await flush();
    let skipCalls = 0;
    const original = first.skipTransition;
    first.skipTransition = () => { skipCalls++; return original(); };
    vt.start(() => {});
    expect(skipCalls, name).toBe(0);
  }
});

it('идущий переход пропускается ровно один раз при следующем start', async () => {
  const { vt, log } = setup();
  const gate = deferred();
  const first = vt.start(() => gate.promise);
  const second = vt.start(() => {});
  const third = vt.start(() => {});
  expect(await settle(first.ready)).toBe('AbortError');
  expect(await settle(second.ready)).toBe('AbortError');
  gate.resolve();
  await settle(first.finished);
  expect(log.filter((x) => x === 'capture').length).toBeGreaterThanOrEqual(3);
  expect(await settle(third.ready)).toBe('ok');
});

it('конец старого пропущенного перехода не «забывает» новый: следующий start всё ещё пропускает его', async () => {
  const { vt } = setup();
  const gateA = deferred();
  const gateB = deferred();
  const a = vt.start(() => gateA.promise);
  const b = vt.start(() => gateB.promise);   // a пропущен, текущий — b
  expect(await settle(a.ready)).toBe('AbortError');
  gateA.resolve();
  expect(await settle(a.finished)).toBe('ok');   // старый переход полностью завершился
  await flush();
  const c = vt.start(() => {});
  expect(await settle(b.ready)).toBe('AbortError');   // b всё ещё считался идущим, и c его пропустил
  gateB.resolve();
  expect(await settle(b.finished)).toBe('ok');
  expect(await settle(c.ready)).toBe('ok');
});

it('без поддержки: update вызывается, capture и play — нет', async () => {
  const { log, vt } = setup({ supported: false });
  const t = vt.start(() => { log.push('update'); });
  expect(await settle(t.ready)).toBe('AbortError');
  expect(await settle(t.finished)).toBe('ok');
  expect(log).toEqual(['update']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Старый снимок — до изменений',
        text: 'Главное правило API: браузер фотографирует старое состояние **синхронно** при вызове `startViewTransition`, а потом уже вызывает ваш `update`. Поэтому `capture()` стоит строго перед `update`. Новый снимок делается после того, как `update` завершился (он может быть `async`, например, ждёт данные).',
        code: `const oldShot = capture();
const updateCallbackDone = Promise.resolve().then(update);`,
      },
      {
        title: 'Три промиса',
        text: '`updateCallbackDone` — результат вашего колбэка; `ready` — «снимки готовы, псевдоэлементы построены, можно запускать свои WAAPI-анимации»; `finished` — «всё закончено». Типичная ошибка — ждать `finished`, когда нужна кастомная анимация: она должна стартовать по `ready`.',
      },
      {
        title: 'Отмена: update выполняется всегда',
        text: 'Пропущенный переход значит «без красоты», а не «без обновления»: DOM должен измениться в любом случае. Поэтому `skipTransition` не трогает `update`, зато отклоняет `ready` (если он ещё не выполнился) и прерывает ожидание анимации, чтобы `finished` выполнился сразу. Так же поступает новый `start`: он пропускает предыдущий переход.',
        code: `if (!readySettled) rejectReady(abortError());
skipSignal(); // для Promise.race с play`,
      },
      {
        title: 'Ошибка в update',
        text: 'Если колбэк упал, обновление DOM не состоялось, а значит, анимировать нечего: все три промиса отклоняются той же ошибкой. Не забывайте вешать `.catch` на промисы, которые никто не ждёт, иначе получите `unhandled rejection` — в реальном API так и бывает при пропущенном `ready`.',
      },
      {
        title: 'Откат без поддержки',
        text: 'В браузере без API вы пишете `if (!document.startViewTransition) { update(); return; }`. Мы моделируем то же самое внутри: переход сразу считается пропущенным, `capture` и `play` не вызываются.',
      },
    ],
    mistakes: [
      'Вызвать `capture()` после `update()`: «старое» состояние уже не существует.',
      'Не вызывать `update`, если переход пропущен: интерфейс остаётся в прежнем состоянии.',
      'Ждать `finished` после `skipTransition`, не дождавшись `update`: промис должен выполниться только когда колбэк завершился.',
      'Оставить `ready` без обработчика отклонения: в консоль уходит `unhandled rejection` при каждом быстром втором клике.',
    ],
  },
  hints: [
    'Начните с `if (current) current.skipTransition()`, затем `capture()` и `Promise.resolve().then(update)`.',
    '`finished` удобно писать как async IIFE: `await updateCallbackDone`, потом `capture()`, `resolveReady()`, `await play(...)`.',
    'Чтобы отмена прервала ожидание `play`, используйте `Promise.race([play(...), skipPromise])`.',
    'Не забудьте `.catch(() => {})` на `ready`, `finished`, `updateCallbackDone`, чтобы тесты не падали на unhandled rejection.',
  ],
});

export const viewTransitionDemo = playground({
  id: 'anim-vt-demo',
  env: 'react',
  title: 'startViewTransition: плитки с морфингом и прокрутка с view()',
  code: `
import { useState } from 'react';
import { flushSync } from 'react-dom';

const css = \`
.grid { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0; }
.tile { width: 84px; height: 84px; border-radius: 12px; color: #fff; font: 600 20px system-ui;
  display: grid; place-items: center; }
.row { font: 14px system-ui; margin: 6px 0; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
button { font: 14px system-ui; padding: 6px 12px; }
.reveal { height: 120px; margin: 12px 0; border-radius: 12px; background: #4f46e5; color: #fff; display: grid;
  place-items: center; font: 600 16px system-ui; animation: rise linear both; animation-timeline: view(); animation-range: entry 0% cover 40%; }
@keyframes rise { from { opacity: 0; transform: translateY(40px) scale(.9); } to { opacity: 1; transform: none; } }
.scroller { height: 220px; overflow: auto; border: 1px solid #d4d4dc; border-radius: 12px; padding: 12px; }
\`;

const COLORS = ['#4f46e5', '#db2777', '#059669', '#d97706', '#0ea5e9', '#7c3aed'];

export default function App() {
  const [order, setOrder] = useState([0, 1, 2, 3, 4, 5]);
  const supported = typeof document.startViewTransition === 'function';

  const change = (next) => {
    const apply = () => setOrder(next);
    if (!document.startViewTransition) return apply();
    // flushSync нужен, чтобы DOM обновился внутри колбэка
    document.startViewTransition(() => flushSync(apply));
  };

  const shuffle = () => change([...order].sort(() => Math.random() - 0.5));
  const dropFirst = () => change(order.slice(1));
  const reset = () => change([0, 1, 2, 3, 4, 5]);

  return (
    <>
      <style>{css}</style>
      <div className="row">
        <button onClick={shuffle}>перемешать</button>
        <button onClick={dropFirst}>убрать первую</button>
        <button onClick={reset}>сбросить</button>
        <span>startViewTransition: {supported ? 'есть' : 'нет (откат без анимации)'}</span>
      </div>
      <div className="grid">
        {order.map((i) => (
          <div key={i} className="tile" style={{ background: COLORS[i], viewTransitionName: 'tile-' + i }}>
            {i + 1}
          </div>
        ))}
      </div>
      <div className="scroller">
        <div className="row">Прокрутите вниз: блоки появляются по прогрессу view()-таймлайна.</div>
        <div style={{ height: 260 }} />
        <div className="reveal">animation-timeline: view()</div>
        <div style={{ height: 260 }} />
      </div>
    </>
  );
}
`,
});
