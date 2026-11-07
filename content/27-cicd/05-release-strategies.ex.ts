import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// ---------------------------------------------------------------------------
// Общий код: хеш и inRollout (решение первой задачи; в 🔧-задаче дан готовым)
// ---------------------------------------------------------------------------

const HASH_CODE = String.raw`
function hash32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}
`;

const ROLLOUT_CODE =
  HASH_CODE +
  String.raw`
function inRollout(userId, flag, percent) {
  return hash32(flag + ':' + userId) % 100 < percent;
}
`;

// ---------------------------------------------------------------------------
// 1. inRollout (J)
// ---------------------------------------------------------------------------

export const inRolloutExercise = exercise({
  id: 'release-in-rollout',
  title: 'inRollout: входит ли пользователь в процент',
  level: 'J',
  starter:
    String.raw`
// Включаем новую возможность (флаг) только части пользователей: «10 %». Выбор должен быть СТАБИЛЬНЫМ: один и тот же
// пользователь при каждом заходе получает один и тот же ответ (иначе интерфейс будет мигать). Поэтому вместо случайного числа
// берём ХЕШ — число, которое получается из текста по фиксированному рецепту: тот же текст — то же число.
// Функция hash32(text) дана готовой (рецепт FNV-1a, 32 бита): превращает строку в целое число от 0 до 4294967295.
` +
    HASH_CODE +
    String.raw`
// inRollout(userId, flag, percent) -> true | false
//   userId  — строка или число (id пользователя);  flag — имя флага, строка;
//   percent — число от 0 до 100: какой доле пользователей включено.
//   1) ключ = flag + ':' + userId   (двоеточие между ними; число userId станет частью строки само)
//   2) корзина bucket = hash32(ключ) % 100   — остаток от деления на 100, число от 0 до 99
//   3) пользователь в доле, если bucket < percent   (строго меньше: при percent = 10 это корзины 0…9, ровно десять из ста)
//   Следствия, которые проверят тесты: percent = 0 — никто, percent = 100 (и больше) — все; кто попал при 10 %, остаётся
//   в группе при 30 %; у разных флагов корзины разные (ключ включает имя флага).
function inRollout(userId, flag, percent) {
  return false;
}
`,
  solution: ROLLOUT_CODE,
  tests: String.raw`
it('значения, посчитанные вручную (корзина = hash32(флаг:id) % 100)', () => {
  // new-ui:alice -> корзина 72, new-ui:bob -> 67, new-ui:u1 -> 90, dark:bob -> 0
  expect(inRollout('alice', 'new-ui', 72)).toBe(false);
  expect(inRollout('alice', 'new-ui', 73)).toBe(true);
  expect(inRollout('bob', 'new-ui', 67)).toBe(false);
  expect(inRollout('bob', 'new-ui', 68)).toBe(true);
  expect(inRollout('u1', 'new-ui', 90)).toBe(false);
  expect(inRollout('u1', 'new-ui', 91)).toBe(true);
  expect(inRollout('bob', 'dark', 0)).toBe(false);
  expect(inRollout('bob', 'dark', 1)).toBe(true);
  expect(inRollout('alice', 'dark', 11)).toBe(false);
  expect(inRollout('alice', 'dark', 12)).toBe(true);
});

it('0 % — никто, 100 % и больше — все', () => {
  for (let i = 0; i < 300; i++) {
    expect(inRollout('user' + i, 'f', 0)).toBe(false);
    expect(inRollout('user' + i, 'f', -5)).toBe(false);
    expect(inRollout('user' + i, 'f', 100)).toBe(true);
    expect(inRollout('user' + i, 'f', 150)).toBe(true);
  }
});

it('стабильность: тот же пользователь — тот же ответ; число и строка — одно и то же', () => {
  for (let i = 0; i < 200; i++) {
    const a = inRollout('user' + i, 'f', 37);
    expect(inRollout('user' + i, 'f', 37)).toBe(a);
  }
  expect(inRollout(42, 'f', 50)).toBe(inRollout('42', 'f', 50));
});

it('рост процента только добавляет пользователей, никого не убирает', () => {
  for (let i = 0; i < 300; i++) {
    let was = false;
    for (let p = 0; p <= 100; p += 5) {
      const now = inRollout('user' + i, 'f', p);
      if (was) expect(now).toBe(true);
      was = now;
    }
  }
});

it('доля близка к заявленному проценту', () => {
  let ten = 0;
  let half = 0;
  for (let i = 0; i < 10000; i++) {
    if (inRollout('user' + i, 'f', 10)) ten++;
    if (inRollout('user' + i, 'f', 50)) half++;
  }
  expect(ten).toBeGreaterThan(850);
  expect(ten).toBeLessThan(1150);
  expect(half).toBeGreaterThan(4800);
  expect(half).toBeLessThan(5200);
});

it('разные флаги делят пользователей независимо', () => {
  let both = 0;
  let same = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const a = inRollout('user' + i, 'flag-a', 50);
    const b = inRollout('user' + i, 'flag-b', 50);
    if (a && b) both++;
    if (a === b) same++;
  }
  expect(both).toBeGreaterThan(n * 0.2);
  expect(both).toBeLessThan(n * 0.3);
  expect(same).toBeLessThan(n * 0.6);
});

it('дробный процент работает как «меньше»', () => {
  expect(inRollout('alice', 'new-ui', 72.5)).toBe(true);
  expect(inRollout('alice', 'new-ui', 72)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем хеш', text: 'Случайное число при каждом запросе дало бы пользователю то новый интерфейс, то старый. Хеш одной и той же строки всегда один и тот же, а у разных строк он «перемешан»: корзины от 0 до 99 заполняются почти поровну.' },
      { title: 'Ключ', text: 'В ключ входит имя флага, иначе у каждого пользователя была бы одна корзина для всех флагов: первые 10 % получали бы все новинки сразу, а остальные — ни одной.', code: "const key = flag + ':' + userId;" },
      { title: 'Корзина', text: 'Остаток от деления на 100 даёт число от 0 до 99. Это «номер пользователя в очереди» для данного флага.', code: 'const bucket = hash32(key) % 100;' },
      { title: 'Сравнение', text: 'Строго меньше процента: при 10 % входят корзины 0…9, это ровно десять номеров из ста. Если бы стояло `<=`, при 0 % включался бы один человек из ста.', code: 'return bucket < percent;' },
    ],
    mistakes: [
      'Сравнивать `bucket <= percent`: при `percent = 0` включается корзина 0, при 100 корзин получается 101.',
      'Хешировать только `userId` без имени флага: у всех флагов одна и та же группа «первых».',
      'Использовать `Math.random()`: ответ меняется при каждом запросе, а доля «в среднем» верна, но один человек видит мигание.',
    ],
  },
  hints: ['`hash32` уже написана, вызывайте её на строке `flag + \':\' + userId`.', 'Остаток от деления — оператор `%`.', 'Корзин ровно сто (0…99), поэтому условие — «корзина меньше процента».'],
});

// ---------------------------------------------------------------------------
// 2. canaryPlan (M)
// ---------------------------------------------------------------------------

const CANARY_CODE = String.raw`
function canaryPlan(config, observations) {
  const log = [];
  let idx = 0;
  for (const o of observations) {
    const percent = config.steps[idx];
    if (o.requests < config.minRequests) {
      log.push({ percent, verdict: 'wait' });
      continue;
    }
    const errorRate = o.errors / o.requests;
    if (errorRate > config.maxErrorRate || o.latencyMs > config.maxLatencyMs) {
      log.push({ percent, verdict: 'fail' });
      return { status: 'rolledBack', percent: 0, log };
    }
    log.push({ percent, verdict: 'pass' });
    if (idx === config.steps.length - 1) return { status: 'done', percent, log };
    idx++;
  }
  return { status: 'running', percent: config.steps[idx], log };
}
`;

export const canaryPlanExercise = exercise({
  id: 'release-canary-plan',
  title: 'canaryPlan: ступени, метрики и откат',
  level: 'M',
  starter: String.raw`
// Canary-выкладка («канарейка»): новую версию сначала получает малая доля трафика, мы смотрим на метрики и только потом
// растим долю. Если метрики плохие — возвращаем всё на старую версию.
//
// canaryPlan(config, observations) -> { status, percent, log }
//   config = { steps, maxErrorRate, maxLatencyMs, minRequests }
//     steps        — ступени доли трафика, например [5, 25, 50, 100] (непустой массив, растёт; последняя — полный трафик);
//     maxErrorRate — допустимая доля ошибок (0.02 = 2 %); maxLatencyMs — допустимое время ответа в мс;
//     minRequests  — минимум запросов, чтобы считать замер надёжным (при 5 % трафика за минуту может прийти 3 запроса,
//                    и одна ошибка даст «33 % ошибок» — это шум, а не вывод).
//   observations — замеры по порядку, каждый { requests, errors, latencyMs } (requests ≥ 1): метрики новой версии на ТЕКУЩЕЙ ступени.
//   Идём по замерам. Текущая ступень сначала steps[0]. Для каждого замера:
//     1) requests < minRequests            -> запись { percent: текущая ступень, verdict: 'wait' }; ступень та же, замер «не считается»;
//     2) иначе errorRate = errors / requests; если errorRate > maxErrorRate ИЛИ latencyMs > maxLatencyMs
//                                          -> запись { …, verdict: 'fail' } и СТОП: { status: 'rolledBack', percent: 0, log };
//     3) иначе запись { …, verdict: 'pass' }; если это была последняя ступень -> СТОП: { status: 'done', percent: эта ступень, log };
//        иначе переходим на следующую ступень.
//   Замеры после остановки игнорируются. Если замеры кончились раньше: { status: 'running', percent: текущая ступень, log }.
//   Границы: errorRate РОВНО равная maxErrorRate и latencyMs РОВНО равное maxLatencyMs — ещё нормально (сравнение строгое).
//   log — массив записей { percent, verdict } в порядке обработки.
function canaryPlan(config, observations) {
  return { status: 'running', percent: 0, log: [] };
}
`,
  solution: CANARY_CODE,
  tests: String.raw`
const cfg = { steps: [5, 25, 50, 100], maxErrorRate: 0.02, maxLatencyMs: 300, minRequests: 100 };
const obs = (requests, errors, latencyMs) => ({ requests, errors, latencyMs });
const good = obs(1000, 5, 200);

it('без замеров — первая ступень', () => {
  expect(canaryPlan(cfg, [])).toEqual({ status: 'running', percent: 5, log: [] });
});

it('здоровый замер — переход на следующую ступень', () => {
  expect(canaryPlan(cfg, [good])).toEqual({ status: 'running', percent: 25, log: [{ percent: 5, verdict: 'pass' }] });
  expect(canaryPlan(cfg, [good, good]).percent).toBe(50);
});

it('все ступени пройдены — done на последней', () => {
  const r = canaryPlan(cfg, [good, good, good, good]);
  expect(r.status).toBe('done');
  expect(r.percent).toBe(100);
  expect(r.log).toEqual([
    { percent: 5, verdict: 'pass' },
    { percent: 25, verdict: 'pass' },
    { percent: 50, verdict: 'pass' },
    { percent: 100, verdict: 'pass' },
  ]);
});

it('слишком много ошибок — откат, доля 0', () => {
  const r = canaryPlan(cfg, [good, obs(1000, 30, 200)]);
  expect(r).toEqual({
    status: 'rolledBack',
    percent: 0,
    log: [
      { percent: 5, verdict: 'pass' },
      { percent: 25, verdict: 'fail' },
    ],
  });
});

it('слишком медленно — тоже откат', () => {
  const r = canaryPlan(cfg, [obs(1000, 0, 450)]);
  expect(r.status).toBe('rolledBack');
  expect(r.log).toEqual([{ percent: 5, verdict: 'fail' }]);
});

it('границы строгие: ровно норма — проходит, чуть больше — нет', () => {
  expect(canaryPlan(cfg, [obs(1000, 20, 200)]).log[0].verdict).toBe('pass');
  expect(canaryPlan(cfg, [obs(1000, 21, 200)]).log[0].verdict).toBe('fail');
  expect(canaryPlan(cfg, [obs(1000, 0, 300)]).log[0].verdict).toBe('pass');
  expect(canaryPlan(cfg, [obs(1000, 0, 301)]).log[0].verdict).toBe('fail');
});

it('мало запросов — ждём, даже если цифры ужасные', () => {
  const r = canaryPlan(cfg, [obs(50, 40, 999), good]);
  expect(r).toEqual({
    status: 'running',
    percent: 25,
    log: [
      { percent: 5, verdict: 'wait' },
      { percent: 5, verdict: 'pass' },
    ],
  });
});

it('граница minRequests: ровно столько — уже считаем, на один меньше — ждём', () => {
  expect(canaryPlan(cfg, [obs(100, 0, 100)]).log[0].verdict).toBe('pass');
  expect(canaryPlan(cfg, [obs(99, 0, 100)]).log[0].verdict).toBe('wait');
  expect(canaryPlan(cfg, [obs(100, 3, 100)]).log[0].verdict).toBe('fail');
});

it('ожидание не сдвигает ступень, в том числе на последней', () => {
  const r = canaryPlan({ ...cfg, steps: [10, 100] }, [good, obs(10, 0, 100), obs(10, 0, 100)]);
  expect(r.status).toBe('running');
  expect(r.percent).toBe(100);
  expect(r.log.map((e) => e.verdict)).toEqual(['pass', 'wait', 'wait']);
});

it('замеры после остановки игнорируются', () => {
  const failed = canaryPlan(cfg, [obs(1000, 100, 100), good, good]);
  expect(failed.status).toBe('rolledBack');
  expect(failed.log.length).toBe(1);
  const done = canaryPlan(cfg, [good, good, good, good, obs(1000, 900, 9999)]);
  expect(done.status).toBe('done');
  expect(done.log.length).toBe(4);
});

it('одна ступень — сразу done', () => {
  const r = canaryPlan({ ...cfg, steps: [100] }, [good]);
  expect(r).toEqual({ status: 'done', percent: 100, log: [{ percent: 100, verdict: 'pass' }] });
});

it('не меняет переданные данные', () => {
  const c = JSON.parse(JSON.stringify(cfg));
  const o = [good, good];
  const copy = JSON.parse(JSON.stringify(o));
  canaryPlan(c, o);
  expect(c).toEqual(cfg);
  expect(o).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Canary ограничивает ущерб: если в новой версии ошибка, её увидит 5 % пользователей, а не все. Но «ограничить» — значит ещё и вовремя заметить. Эта функция — решающее правило: смотрит на метрики и говорит, расти дальше, подождать или откатывать.' },
      { title: 'Текущая ступень', text: 'Храним индекс ступени `idx`. Каждый замер относится к ступени `steps[idx]`: именно на такой доле трафика сняты метрики.', code: 'const percent = config.steps[idx];' },
      { title: 'Мало данных — ждём', text: 'При малой доле трафика три запроса и одна ошибка дадут «33 % ошибок». Это шум. Запись `wait`, переход к следующему замеру, ступень не меняется.', code: "if (o.requests < config.minRequests) { log.push({ percent, verdict: 'wait' }); continue; }" },
      { title: 'Плохие метрики — откат', text: 'Ошибки или медленные ответы выше нормы — сразу `rolledBack` и доля 0, остальные замеры не нужны. Сравнение строгое: ровно норма ещё допустима.', code: 'if (errorRate > config.maxErrorRate || o.latencyMs > config.maxLatencyMs) …' },
      { title: 'Хорошие — вперёд', text: 'После `pass` либо это была последняя ступень (`done`), либо `idx++`. Если замеры кончились, возвращаем `running` и текущую ступень.', code: 'if (idx === config.steps.length - 1) return { status: "done", percent, log };\nidx++;' },
    ],
    mistakes: [
      'Считать ошибки при малом числе запросов: два запроса, один с ошибкой — и откат без причины.',
      'Сравнивать `>=` вместо `>`: версия с ровно допустимой долей ошибок откатывается.',
      'Продолжать читать замеры после отката: «зелёный» замер после красного не отменяет откат.',
      'Двигать ступень на `wait`: тогда доля растёт без подтверждения метриками.',
    ],
  },
  hints: ['Нужны индекс ступени и список записей `log`; цикл — по замерам.', 'Порядок проверок в замере: мало запросов → плохие метрики → хорошие.', 'Доля ошибок — `errors / requests`; сравнивать с `maxErrorRate` строго больше.'],
});

// ---------------------------------------------------------------------------
// 3. createRouter (S)
// ---------------------------------------------------------------------------

const ROUTER_CODE = String.raw`
function createRouter(options) {
  const versions = new Set([options.stable]);
  let stable = options.stable;
  let canary = null;
  const history = [];
  const flags = new Map();
  const checkPercent = (p) => {
    if (typeof p !== 'number' || !(p >= 0 && p <= 100)) throw new RangeError('bad percent');
  };
  const checkKnown = (v) => {
    if (!versions.has(v)) throw new Error('unknown version');
  };
  return {
    deploy(version) {
      if (versions.has(version)) throw new Error('already deployed');
      versions.add(version);
    },
    switchTo(version) {
      checkKnown(version);
      if (canary) throw new Error('canary in progress');
      if (version === stable) return;
      history.push(stable);
      stable = version;
    },
    startCanary(version, percent) {
      checkKnown(version);
      if (version === stable) throw new Error('already stable');
      if (canary) throw new Error('canary in progress');
      checkPercent(percent);
      canary = { version, percent };
    },
    setCanary(percent) {
      if (!canary) throw new Error('no canary');
      checkPercent(percent);
      canary.percent = percent;
    },
    promote() {
      if (!canary) throw new Error('no canary');
      history.push(stable);
      stable = canary.version;
      canary = null;
    },
    rollback() {
      if (canary) {
        canary = null;
        return stable;
      }
      if (history.length === 0) throw new Error('nothing to roll back');
      stable = history.pop();
      return stable;
    },
    route(userId) {
      if (canary && inRollout(userId, 'canary:' + canary.version, canary.percent)) return canary.version;
      return stable;
    },
    setFlag(name, percent) {
      checkPercent(percent);
      flags.set(name, percent);
    },
    flag(name, userId) {
      return flags.has(name) ? inRollout(userId, name, flags.get(name)) : false;
    },
    state() {
      return {
        stable,
        canary: canary ? { version: canary.version, percent: canary.percent } : null,
        history: [...history],
        versions: [...versions].sort(),
      };
    },
  };
}
`;

export const createRouterExercise = exercise({
  id: 'release-create-router',
  title: '🔧 createRouter: blue-green, canary, флаги и откат',
  level: 'S',
  starter:
    String.raw`
// Мини-маршрутизатор трафика: решает, какая версия приложения отвечает пользователю. Функции hash32 и inRollout ниже —
// решение предыдущей задачи (менять не нужно).
` +
    ROLLOUT_CODE +
    String.raw`
// createRouter({ stable }) -> объект. stable — имя версии, которая уже работает и получает весь трафик (например 'v1').
//   Версии — строки. «Развёрнутая» версия — та, что запущена и готова принять трафик (сначала только stable).
//
//   deploy(version)        — развернуть версию (трафик ей НЕ идёт). Уже развёрнута -> throw new Error('already deployed').
//   switchTo(version)      — blue-green: мгновенно отдать ВЕСЬ трафик этой версии.
//                            Не развёрнута -> Error('unknown version'); идёт canary -> Error('canary in progress')
//                            (проверки именно в таком порядке); версия уже основная -> ничего не делать.
//                            Прежняя основная версия кладётся в историю (history — стек, последняя — сверху).
//   startCanary(version, percent) — часть трафика (percent, число 0…100) отдать новой версии, остальное — основной.
//                            Порядок проверок: не развёрнута -> Error('unknown version'); это основная -> Error('already stable');
//                            canary уже идёт -> Error('canary in progress'); percent не число или вне 0…100 -> throw new RangeError('bad percent').
//   setCanary(percent)     — изменить долю идущего canary. Нет canary -> Error('no canary'); плохой percent -> RangeError('bad percent').
//   promote()              — canary прошёл: его версия становится основной, прежняя основная — в историю, canary кончается.
//                            Нет canary -> Error('no canary').
//   rollback()             — откат, возвращает версию, получающую весь трафик после отката:
//                            идёт canary -> отменить его (основная версия и история не меняются) и вернуть основную;
//                            иначе взять последнюю версию из истории, сделать её основной (в историю ничего не кладём);
//                            истории нет -> Error('nothing to roll back').
//   route(userId)          — какая версия отвечает пользователю: если идёт canary и inRollout(userId, 'canary:' + версия canary, её percent)
//                            — версия canary, иначе основная. Состояние не меняет.
//   setFlag(name, percent) — задать процент флага (0…100, иначе RangeError('bad percent')).
//   flag(name, userId)     — включён ли флаг пользователю: inRollout(userId, name, percent флага); флага нет -> false.
//   state()                — копия состояния: { stable, canary: { version, percent } | null, history: [...снизу вверх], versions: [...по алфавиту] }.
//                            Изменение возвращённого объекта не должно ломать роутер.
function createRouter(options) {
  return {
    deploy(version) {},
    switchTo(version) {},
    startCanary(version, percent) {},
    setCanary(percent) {},
    promote() {},
    rollback() {
      return null;
    },
    route(userId) {
      return null;
    },
    setFlag(name, percent) {},
    flag(name, userId) {
      return false;
    },
    state() {
      return null;
    },
  };
}
`,
  solution: ROLLOUT_CODE + ROUTER_CODE,
  tests: String.raw`
const users = [];
for (let i = 0; i < 2000; i++) users.push('user' + i);
const count = (r, v) => users.filter((u) => r.route(u) === v).length;

it('начальное состояние: весь трафик на основную версию', () => {
  const r = createRouter({ stable: 'v1' });
  expect(r.state()).toEqual({ stable: 'v1', canary: null, history: [], versions: ['v1'] });
  expect(r.route('alice')).toBe('v1');
  expect(count(r, 'v1')).toBe(2000);
});

it('deploy добавляет версию без трафика; повтор — ошибка', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v3');
  r.deploy('v2');
  expect(r.state().versions).toEqual(['v1', 'v2', 'v3']);
  expect(count(r, 'v1')).toBe(2000);
  expect(() => r.deploy('v2')).toThrow('already deployed');
  expect(() => r.deploy('v1')).toThrow('already deployed');
});

it('blue-green: переключение мгновенное и для всех, откат возвращает', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.switchTo('v2');
  expect(count(r, 'v2')).toBe(2000);
  expect(r.state().stable).toBe('v2');
  expect(r.state().history).toEqual(['v1']);
  expect(r.rollback()).toBe('v1');
  expect(count(r, 'v1')).toBe(2000);
  expect(r.state().history).toEqual([]);
});

it('switchTo: неизвестная версия — ошибка, та же версия — без последствий', () => {
  const r = createRouter({ stable: 'v1' });
  expect(() => r.switchTo('v9')).toThrow('unknown version');
  r.switchTo('v1');
  expect(r.state().history).toEqual([]);
  expect(r.state().stable).toBe('v1');
});

it('откат идёт по стеку: v3 -> v2 -> v1, дальше — ошибка', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.deploy('v3');
  r.switchTo('v2');
  r.switchTo('v3');
  expect(r.state().history).toEqual(['v1', 'v2']);
  expect(r.rollback()).toBe('v2');
  expect(r.state().history).toEqual(['v1']);
  expect(r.rollback()).toBe('v1');
  expect(r.route('alice')).toBe('v1');
  expect(() => r.rollback()).toThrow('nothing to roll back');
});

it('после отката новая версия снова кладёт основную в историю', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.deploy('v3');
  r.switchTo('v2');
  r.switchTo('v3');
  r.rollback();
  r.switchTo('v3');
  expect(r.state().history).toEqual(['v1', 'v2']);
});

it('canary: доля трафика близка к заявленной и берётся из inRollout', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.startCanary('v2', 10);
  const n = count(r, 'v2');
  expect(n).toBeGreaterThan(130);
  expect(n).toBeLessThan(270);
  for (const u of users) expect(r.route(u)).toBe(inRollout(u, 'canary:v2', 10) ? 'v2' : 'v1');
  expect(r.state().canary).toEqual({ version: 'v2', percent: 10 });
  expect(r.state().stable).toBe('v1');
});

it('canary: рост доли никого не возвращает на старую версию', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.startCanary('v2', 10);
  const early = users.filter((u) => r.route(u) === 'v2');
  r.setCanary(30);
  const later = new Set(users.filter((u) => r.route(u) === 'v2'));
  expect(later.size).toBeGreaterThan(early.length);
  for (const u of early) expect(later.has(u)).toBe(true);
  r.setCanary(0);
  expect(count(r, 'v2')).toBe(0);
  r.setCanary(100);
  expect(count(r, 'v2')).toBe(2000);
});

it('promote: canary становится основной версией', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.startCanary('v2', 25);
  r.promote();
  expect(r.state()).toEqual({ stable: 'v2', canary: null, history: ['v1'], versions: ['v1', 'v2'] });
  expect(count(r, 'v2')).toBe(2000);
  expect(r.rollback()).toBe('v1');
});

it('rollback во время canary отменяет только canary', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.startCanary('v2', 50);
  expect(r.rollback()).toBe('v1');
  expect(r.state()).toEqual({ stable: 'v1', canary: null, history: [], versions: ['v1', 'v2'] });
  expect(count(r, 'v1')).toBe(2000);
  expect(() => r.rollback()).toThrow('nothing to roll back');
});

it('ошибки canary и их порядок', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.deploy('v3');
  expect(() => r.startCanary('v9', 10)).toThrow('unknown version');
  expect(() => r.startCanary('v1', 10)).toThrow('already stable');
  expect(() => r.startCanary('v9', 500)).toThrow('unknown version');
  expect(() => r.startCanary('v1', 500)).toThrow('already stable');
  expect(() => r.startCanary('v2', -1)).toThrow(RangeError);
  expect(() => r.startCanary('v2', 101)).toThrow(RangeError);
  expect(() => r.startCanary('v2', '10')).toThrow(RangeError);
  expect(() => r.startCanary('v2', NaN)).toThrow(RangeError);
  expect(r.state().canary).toBe(null);
  r.startCanary('v2', 0);
  expect(() => r.startCanary('v3', 10)).toThrow('canary in progress');
  expect(() => r.startCanary('v2', 500)).toThrow('canary in progress');
  expect(() => r.switchTo('v3')).toThrow('canary in progress');
  expect(() => r.switchTo('v9')).toThrow('unknown version');
  expect(() => r.setCanary(200)).toThrow(RangeError);
  expect(r.state().canary).toEqual({ version: 'v2', percent: 0 });
});

it('без canary: setCanary и promote — ошибка', () => {
  const r = createRouter({ stable: 'v1' });
  expect(() => r.setCanary(10)).toThrow('no canary');
  expect(() => r.promote()).toThrow('no canary');
  expect(() => r.setCanary(500)).toThrow('no canary');
});

it('границы процента: 0 и 100 допустимы, дробь — тоже', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.startCanary('v2', 100);
  r.setCanary(0);
  r.setCanary(12.5);
  expect(r.state().canary.percent).toBe(12.5);
});

it('флаги: решение inRollout, неизвестный флаг выключен, процент можно менять', () => {
  const r = createRouter({ stable: 'v1' });
  expect(r.flag('new-ui', 'alice')).toBe(false);
  r.setFlag('new-ui', 50);
  for (const u of users) expect(r.flag('new-ui', u)).toBe(inRollout(u, 'new-ui', 50));
  r.setFlag('new-ui', 0);
  expect(users.some((u) => r.flag('new-ui', u))).toBe(false);
  r.setFlag('new-ui', 100);
  expect(users.every((u) => r.flag('new-ui', u))).toBe(true);
  expect(() => r.setFlag('new-ui', 101)).toThrow(RangeError);
  expect(() => r.setFlag('new-ui', -1)).toThrow(RangeError);
  expect(r.flag('new-ui', 'alice')).toBe(true);
  expect(r.flag('other', 'alice')).toBe(false);
});

it('флаги и версии не зависят друг от друга', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.setFlag('f', 100);
  r.switchTo('v2');
  r.rollback();
  expect(r.flag('f', 'alice')).toBe(true);
  expect(r.route('alice')).toBe('v1');
});

it('state возвращает копию', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.switchTo('v2');
  r.deploy('v3');
  r.startCanary('v3', 5);
  const s = r.state();
  s.history.push('hack');
  s.versions.push('hack');
  s.canary.percent = 99;
  s.stable = 'hack';
  expect(r.state()).toEqual({ stable: 'v2', canary: { version: 'v3', percent: 5 }, history: ['v1'], versions: ['v1', 'v2', 'v3'] });
});

it('route не меняет состояние', () => {
  const r = createRouter({ stable: 'v1' });
  r.deploy('v2');
  r.startCanary('v2', 40);
  const before = JSON.stringify(r.state());
  for (const u of users.slice(0, 100)) r.route(u);
  expect(JSON.stringify(r.state())).toBe(before);
});

it('два роутера не делят состояние', () => {
  const a = createRouter({ stable: 'v1' });
  const b = createRouter({ stable: 'v1' });
  a.deploy('v2');
  a.setFlag('f', 100);
  expect(b.state().versions).toEqual(['v1']);
  expect(b.flag('f', 'alice')).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранит роутер', text: 'Всё состояние — четыре вещи: множество развёрнутых версий, основная версия `stable`, необязательный `canary` (версия и доля), стек `history` предыдущих основных версий. Флаги — отдельная карта «имя → процент»: к версиям они отношения не имеют.', code: 'const versions = new Set([options.stable]);\nlet stable = options.stable;\nlet canary = null;\nconst history = [];' },
      { title: 'Blue-green: switchTo', text: 'Переключатель мгновенный: основной становится другая, уже запущенная версия. Прежнюю кладём в историю — откат возьмёт её оттуда. Идущий canary запрещает переключение: непонятно, что делать с его долей.', code: 'history.push(stable);\nstable = version;' },
      { title: 'Canary и promote', text: '`startCanary` проверяет всё в оговорённом порядке и запоминает `{ version, percent }`. `promote` — то же, что `switchTo` для версии canary, плюс сброс canary.' },
      { title: 'Маршрутизация', text: 'Пользователь попадает в canary, если `inRollout(userId, "canary:" + версия, percent)`. Ключ включает версию: у каждой выкладки своя «первая десятка процентов». Рост доли только добавляет пользователей — это свойство хеша из прошлой задачи.', code: "if (canary && inRollout(userId, 'canary:' + canary.version, canary.percent)) return canary.version;\nreturn stable;" },
      { title: 'Откат', text: 'Если идёт canary — отменяем только его: основная версия цела. Иначе достаём из истории: `history.pop()`. Пустая история — понятная ошибка, а не `undefined` в роли основной версии.', code: "if (canary) { canary = null; return stable; }\nif (history.length === 0) throw new Error('nothing to roll back');\nstable = history.pop();\nreturn stable;" },
    ],
    mistakes: [
      'Положить версию в историю при откате: два отката подряд будут бесконечно переключать между двумя версиями.',
      'Отдавать `state()` с внутренними массивами: вызывающий код испортит историю роутера.',
      'Откат во время canary переключает основную версию: пользователи, не входившие в canary, вдруг получают прошлую версию.',
      'Брать ключ `\'canary\'` без имени версии: у каждой выкладки одна и та же группа «первых» пользователей.',
      'Проверять процент после `unknown version`/`already stable`: порядок проверок в контракте проверяют тесты.',
    ],
  },
  hints: ['Состояние: `versions` (Set), `stable`, `canary` (или `null`), `history` (массив-стек), `flags` (Map).', 'Для `route` и `flag` используйте готовую `inRollout`; ключ canary — `\'canary:\' + версия`.', '`state()` собирайте заново: `[...history]`, `[...versions].sort()`, копия canary.', 'Порядок проверок в `startCanary` — тот, что в описании: версия, основная ли, идёт ли canary, процент.'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const randomFlagQuiz = quiz({
  id: 'release-random-flag-quiz',
  level: 'M',
  question:
    'Разработчик включает новый дизайн «для 10 % пользователей» так: на каждый запрос `Math.random() < 0.1` решает, показать ли новую версию. Через час в поддержку пишут: «интерфейс то меняется, то возвращается, корзина пропадает». Что не так и как исправить?',
  options: [
    {
      text: 'Решение принимается заново на каждый запрос, поэтому один и тот же человек в среднем каждый десятый раз видит новый дизайн. Нужен стабильный выбор: считать корзину как `hash(флаг + id пользователя) % 100` и сравнивать с процентом — тогда пользователь всегда в одной группе, а при росте процента группа только пополняется.',
      correct: true,
      explain: 'Процент — это доля пользователей, а не доля запросов. Хеш превращает «id → число» в постоянное отображение: тот же id даёт ту же корзину и сегодня, и завтра, на любом сервере.',
    },
    { text: 'Нужно увеличить процент: при 10 % слишком мало людей, поэтому мигание заметно.', explain: 'Мигание вызвано нестабильностью выбора, а не малой долей: при 50 % человек увидит смену так же часто.' },
    { text: 'Нужно запоминать выбор в `localStorage`: это и есть стабильность.', explain: 'Это работает только в одном браузере и только для тех, у кого хранилище не очищено; на сервере (письма, API) выбор всё равно останется нестабильным. Хеш работает везде одинаково и ничего не хранит.' },
    { text: 'Нужно вызывать `Math.random()` один раз при запуске сервера и сохранить результат.', explain: 'Тогда все пользователи получат один и тот же ответ: или все видят новинку, или никто.' },
  ],
});

export const migrationRollbackQuiz = quiz({
  id: 'release-migration-rollback-quiz',
  level: 'S',
  question:
    'Версия 2 вместе с выкладкой применила миграцию базы: колонка `name` переименована в `full_name`. Через 10 минут выросли ошибки, и команда откатила приложение на версию 1 (предыдущий артефакт, секунда). Но ошибки только выросли. Почему и как делают правильно?',
  options: [
    {
      text: 'Старый код ищет колонку `name`, которой уже нет, поэтому откат приложения без отката базы ломает его. Схему меняют в два этапа и обратно совместимо (expand/contract): сначала добавить `full_name` и писать в обе колонки, выпустить версию, читающую новую, и только потом, когда откат на старую версию уже не нужен, удалить `name`. Тогда версия 1 и версия 2 работают с одной и той же базой.',
      correct: true,
      explain: 'Откат кода — секунды, откат данных — часто невозможен (данные уже записаны в новом виде). Поэтому схема должна быть совместима с двумя соседними версиями кода: тогда откат приложения безопасен. Подробнее про миграции — в уроке про транзакции и ORM.',
    },
    { text: 'Нужно было откатывать через `git revert`: он автоматически откатывает и базу.', explain: 'Git управляет файлами репозитория, а не данными в базе. Ни откат коммита, ни переключение версии приложения не возвращают переименованную колонку.' },
    { text: 'Нужно было выкладывать версию 2 сразу на 100 %: canary и откат ломают миграции.', explain: 'Наоборот: canary с несовместимой миграцией ломается раньше и у большей части пользователей. Причина — несовместимая схема, а не способ выкладки.' },
    { text: 'Нужно просто подождать: через несколько минут кэш обновится и версия 1 заработает.', explain: 'Кэш здесь ни при чём: колонки нет в базе, и каждый запрос версии 1 к ней падает.' },
  ],
});

export const rollbackTargetQuiz = quiz({
  id: 'release-rollback-target-quiz',
  level: 'M',
  question:
    'В проде версия с багом. Два варианта отката: (А) снова выложить предыдущий проверенный артефакт, (Б) сделать `git revert` и дождаться нового пайплайна. Какой вариант выбрать в первую очередь и почему?',
  options: [
    {
      text: '(А): артефакт уже собран и проверен в пайплайне (урок 27/02) и лежит готовый, откат занимает секунды–минуты. Revert-коммит нужен следом, чтобы `main` перестал содержать плохой код, но выкатывать в аварию заново собранное — значит рисковать ещё одной непроверенной сборкой.',
      correct: true,
      explain: 'Принцип «собрать один раз — выкладывать много»: артефакт, который уже работал в проде, надёжнее любой новой сборки. Revert через пайплайн — вторая, неспешная часть: исправить историю репозитория. Если же страницы приходят из CDN, не забыть `no-cache` для `index.html` (урок про хостинг), иначе откат «не дойдёт» до браузеров.',
    },
    { text: '(Б): revert-коммит всегда надёжнее, потому что проходит все проверки.', explain: 'Проверки полезны, но это минуты–десятки минут при действующей аварии, и собранный заново артефакт может отличаться (например, обновился транзитивный пакет). Быстрый откат и исправление истории — две разные задачи.' },
    { text: '(А) и (Б) одинаковы по скорости и риску, выбирайте по вкусу.', explain: 'Разница в этом и состоит: (А) — готовый проверенный файл, (Б) — новая сборка и ожидание пайплайна.' },
    { text: 'Ни тот, ни другой: нужно править код прямо на сервере.', explain: 'Ручные правки на сервере не воспроизводятся, не проверяются и исчезнут при следующей выкладке.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const releaseLab = lab({
  id: 'release-canary-router-lab',
  title: 'Свой маршрутизатор: canary по проценту, стабильность и откат без деплоя',
  level: 'M',
  goal: 'Запустить локальный маршрутизатор на Node, который по хешу пользователя решает, v1 или v2 ответит запросу, и убедиться: при 10 % версию v2 получают ровно 20 пользователей из 200, один и тот же пользователь всегда попадает в одну группу, при росте до 50 % никто из ранней группы не возвращается на v1, а откат — это одна правка файла.',
  requires: ['Node.js 20+', 'curl (есть в macOS и большинстве Linux; в Windows — curl.exe в PowerShell, а циклы из шагов удобнее запускать в Git Bash или WSL)'],
  steps: [
    {
      title: 'Маршрутизатор и конфиг',
      text: 'Конфиг `canary.json` хранит долю трафика для v2, а `router.mjs` читает его **на каждый запрос** — поэтому менять долю можно без перезапуска (так работают панели управления флагами: конфиг живёт отдельно от кода). Хеш и `inRollout` — те же, что в задаче урока. Пользователь приходит в заголовке `x-user`.',
      file: {
        path: 'router.mjs',
        code: `import http from 'node:http';
import { readFileSync } from 'node:fs';

function hash32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function inRollout(userId, flag, percent) {
  return hash32(flag + ':' + userId) % 100 < percent;
}

http.createServer((req, res) => {
  const { percent } = JSON.parse(readFileSync('canary.json', 'utf8'));
  const user = req.headers['x-user'] ?? 'anonymous';
  const version = inRollout(user, 'canary:v2', percent) ? 'v2' : 'v1';
  res.writeHead(200, { 'content-type': 'text/plain' });
  res.end(version + '\\n');
}).listen(8788, () => console.log('http://localhost:8788'));`,
      },
      commands: `
mkdir release-lab && cd release-lab
echo '{"percent":10}' > canary.json
# создай router.mjs с кодом выше, затем запусти сервер в фоне:
node router.mjs &
sleep 1
`,
      expected: 'Сервер печатает http://localhost:8788 и остаётся работать в фоне (знак `&` запускает команду в фоне, чтобы терминал остался свободным).',
    },
    {
      title: 'Canary на 10 %',
      text: 'Отправляем 200 «пользователей» (`user1` … `user200`), каждый со своим `x-user`, и записываем ответы в файл `at10.txt`. Затем считаем, сколько ответов `v1` и `v2`: `cut` берёт второй столбец, `sort | uniq -c` считает одинаковые строки.',
      commands: `
for i in $(seq 1 200); do echo "user$i $(curl -s -H "x-user: user$i" localhost:8788)"; done > at10.txt
cut -d' ' -f2 at10.txt | sort | uniq -c
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод второй команды (подсчёт ответов):',
        rules: [
          { re: '^\\s*180 v1\\s*$', fail: 'Ожидается строка «180 v1»: при 10 % из 200 пользователей на v1 остаётся 180. Проверь, что в `canary.json` стоит `{"percent":10}` и функции `hash32`/`inRollout` скопированы без изменений.' },
          { re: '^\\s*20 v2\\s*$', fail: 'Ожидается строка «20 v2». Хеш детерминирован, поэтому число должно совпасть у всех: значит, где-то отличается код или ключ (`canary:v2`).' },
        ],
        reject: [{ re: 'Failed to connect|Connection refused|Couldn.t connect', fail: 'Сервер не отвечает. Запусти его: `node router.mjs &` из папки `release-lab` и подожди секунду.' }],
        sample: `
 180 v1
  20 v2`,
      },
      hints: ['Если пусто — сервер не запущен или не там папка: `canary.json` читается из текущей папки сервера.', 'Если числа другие — проверь число в `canary.json` и формулу `hash32(flag + \':\' + userId) % 100`.'],
    },
    {
      title: 'Один пользователь — одна группа',
      text: 'Пользователь `user19` попал в canary. Спросим у сервера трижды: хеш не меняется, поэтому ответ каждый раз один и тот же (случайное число дало бы смесь).',
      commands: `
for n in 1 2 3 4 5; do curl -s -H 'x-user: user19' localhost:8788; done
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [{ re: '(^|\\n)v2\\s*(\\n|$)', fail: 'Ожидается `v2`: `user19` входит в 20 пользователей canary при 10 %.' }],
        reject: [{ re: 'v1', fail: 'Появилось `v1`: ответ нестабилен или не 10 %. Проверь `canary.json` и что сервер читает его на каждый запрос.' }],
        sample: `v2
v2
v2
v2
v2`,
      },
    },
    {
      title: 'Растим долю: из группы никто не уходит',
      text: 'Меняем конфиг на 50 % **без перезапуска** сервера и снова опрашиваем тех же 200 пользователей. Команда `paste` склеивает построчно старый и новый файлы, `awk` ищет тех, кто был на `v2`, а стал на `v1`. Таких быть не должно.',
      commands: `
echo '{"percent":50}' > canary.json
for i in $(seq 1 200); do echo "user$i $(curl -s -H "x-user: user$i" localhost:8788)"; done > at50.txt
cut -d' ' -f2 at50.txt | sort | uniq -c
paste at10.txt at50.txt | awk '$2=="v2" && $4=="v1"' | wc -l
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд (подсчёт и число «ушедших»):',
        rules: [
          { re: '^\\s*96 v2\\s*$', fail: 'Ожидается «96 v2»: при 50 % из 200 пользователей на v2 оказывается 96 (хеш неидеально ровный, поэтому не ровно 100).' },
          { re: '^\\s*104 v1\\s*$', fail: 'Ожидается «104 v1».' },
          { re: '^\\s*0\\s*$', fail: 'Последняя строка должна быть «0»: никто из группы 10 % не должен вернуться на v1. Если число больше нуля — в ключ входит не только флаг и пользователь, или процент сравнивается не «строго меньше».' },
        ],
        sample: `
 104 v1
  96 v2
       0`,
      },
      hints: ['Если счёт не поменялся — конфиг не перечитался: команда `echo` должна выполняться в папке сервера.'],
    },
    {
      title: 'Откат: одна правка файла',
      text: 'Допустим, на 50 % выросли ошибки. Откат — вернуть долю 0: версия v1 по-прежнему запущена, новая выкладка не нужна. Это и есть главное преимущество canary и флагов: откат — секунда, а не пересборка.',
      commands: `
echo '{"percent":0}' > canary.json
for i in $(seq 1 200); do echo "user$i $(curl -s -H "x-user: user$i" localhost:8788)"; done | cut -d' ' -f2 | sort | uniq -c
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: '^\\s*200 v1\\s*$', fail: 'Ожидается «200 v1»: при 0 % все на старой версии.' }],
        reject: [{ re: 'v2', fail: 'Остались ответы `v2` при 0 %: сервер не перечитал конфиг или в `inRollout` стоит `<=`.' }],
        sample: ' 200 v1',
      },
    },
    {
      title: 'Что откат не умеет',
      text: 'Роутер вернул всех на v1 за секунду. Выбери, чего он при этом не сделал.',
      check: {
        type: 'question',
        question: 'Версия v2 успела за время canary записать в базу данные в новом формате. Что произойдёт после отката трафика на v1?',
        options: [
          { text: 'Трафик вернётся, но данные в базе останутся в новом формате: если v1 их не понимает, она сломается на этих записях. Откат кода не откатывает данные, поэтому схему и формат данных делают совместимыми с соседней версией.', correct: true, explain: 'Маршрутизатор переключает только «кто отвечает». Данные, письма, отправленные платежи — необратимы. Поэтому миграции делают в два этапа (expand/contract), а новые форматы данных сначала читают, потом пишут.' },
          { text: 'База тоже автоматически вернётся к состоянию до выкладки.', explain: 'Роутер ничего не знает о базе. Откат данных — отдельная, часто невозможная операция.' },
          { text: 'Ничего: маршрутизатор запоминает записи v2 и пересчитывает их для v1.', explain: 'Такого механизма нет: версии приложения должны сами понимать данные друг друга.' },
        ],
      },
    },
  ],
  cleanup: `pkill -f router.mjs
cd .. && rm -rf release-lab`,
});
