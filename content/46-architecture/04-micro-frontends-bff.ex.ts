import { exercise, quiz } from '../../src/data/types';

export const mfDecisionQuiz = quiz({
  id: 'arch-mf-decision-quiz',
  level: 'S',
  question: 'Какие из этих причин действительно оправдывают переход на микрофронтенды? (несколько ответов)',
  options: [
    { text: 'Восемь команд работают над одним продуктом, мешают друг другу в релизах, и каждой нужно выкатываться независимо от остальных', correct: true, explain: 'Это главная причина: оргмасштаб и независимые релизы. МФ решают проблему координации команд, а не технологии.' },
    { text: 'Части продукта пишутся на разных фреймворках из-за истории (старый Angular-раздел, новый React), и переписать всё сразу нельзя', correct: true, explain: 'Постепенная миграция («удушающий» паттерн, strangler): новые части живут рядом со старыми, пока старые не заменены.' },
    { text: 'Команда из четырёх человек, один репозиторий, один релиз в неделю, но хочется «как у больших компаний»', explain: 'Нет. Накладные расходы (общие зависимости, версионирование контрактов, сложный деплой, дублирование кода) без выигрыша. Хватит модульного монолита с границами FSD и проверками в CI.' },
    { text: 'Нужно ускорить загрузку страницы и уменьшить размер бандла', explain: 'МФ чаще ухудшают: дублируются зависимости, больше запросов, сложнее общий кэш. Для скорости помогают разделение кода, ленивая загрузка и оптимизация (модуль 13).' },
  ],
});

export const singletonQuiz = quiz({
  id: 'arch-singleton-quiz',
  level: 'M',
  question: 'Почему `react` и `react-dom` в Module Federation объявляют как `singleton: true`?',
  options: [
    { text: 'Две копии React на странице ломают хуки и контекст: компонент из одного React не видит состояние другого', correct: true, explain: 'Хуки хранят состояние во внутренних структурах конкретной копии React. Две копии — «Invalid hook call» и недоступный контекст. Одну копию делят все.' },
    { text: 'Чтобы бандлы микрофронтендов были меньше: библиотека скачивается один раз', explain: 'Экономия тоже есть, но это не причина `singleton`: для экономии достаточно `shared`. `singleton` нужен для корректности — запрещает вторую копию.' },
    { text: 'Чтобы удалённые приложения всегда брали самую старую версию', explain: 'Наоборот: по умолчанию выбирается самая высокая совместимая версия из объявленных; несовместимые получают предупреждение или ошибку (при `strictVersion`).' },
    { text: 'Это требование браузера для динамического `import()`', explain: 'Нет, это правило конфигурации Federation, а не браузерное ограничение.' },
  ],
});

export const resolveSharedExercise = exercise({
  id: 'arch-resolve-shared',
  title: '🔧 resolveShared: общие зависимости Module Federation',
  level: 'S',
  starter: `
// Хост и удалённые приложения объявляют общие зависимости. Нужно решить, какие версии загрузить, и найти конфликты.
// 1) satisfies(version, range) -> boolean. range: '*', точная '1.2.3', '^1.2.3', '~1.2.3' (версии — 'x.y.z').
//    ~1.2.3: >=1.2.3 и та же минорная (<1.3.0).
//    ^1.2.3: >=1.2.3 и тот же мажор (<2.0.0); ^0.2.3: >=0.2.3 <0.3.0; ^0.0.3: только 0.0.3.
//    Неизвестный формат range -> false.
// 2) resolveShared(apps) -> { resolved, errors, warnings }.
//    apps: [{ name, shared: { пакет: { version, requiredVersion?, singleton?, strict? } } }].
//    requiredVersion по умолчанию '^' + version.
//    Для каждого пакета:
//      - если НИ одно приложение не объявило singleton: resolved[пакет] = { singleton: false, versions: [...уникальные версии по возрастанию] }
//        (каждое приложение грузит свою копию, конфликтов нет);
//      - иначе singleton: выбирается ВЫСШАЯ из объявленных версий: resolved[пакет] = { singleton: true, version, providedBy }
//        (providedBy — имя первого приложения, объявившего эту версию);
//        каждое приложение, чей requiredVersion не подходит выбранной версии, даёт запись { pkg, app, required, got }:
//        в errors, если у этого приложения для пакета strict: true, иначе в warnings.
//    Порядок записей в errors / warnings — в порядке приложений.
function satisfies(version, range) {
  return false;
}

function resolveShared(apps) {
  return { resolved: {}, errors: [], warnings: [] };
}
`,
  solution: `
const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return 0;
};

function satisfies(version, range) {
  if (range === '*') return true;
  const m = /^([\\^~]?)(\\d+\\.\\d+\\.\\d+)$/.exec(range);
  if (!m) return false;
  const v = parse(version);
  const r = parse(m[2]);
  if (m[1] === '') return cmp(v, r) === 0;
  if (cmp(v, r) < 0) return false;
  if (m[1] === '~') return v[0] === r[0] && v[1] === r[1];
  if (r[0] > 0) return v[0] === r[0];
  if (r[1] > 0) return v[0] === 0 && v[1] === r[1];
  return cmp(v, r) === 0;
}

function resolveShared(apps) {
  const byPkg = {};
  for (const app of apps) {
    for (const [pkg, cfg] of Object.entries(app.shared ?? {})) {
      (byPkg[pkg] ??= []).push({ app: app.name, ...cfg });
    }
  }
  const resolved = {};
  const errors = [];
  const warnings = [];
  for (const [pkg, entries] of Object.entries(byPkg)) {
    const sorted = [...new Set(entries.map((e) => e.version))].sort((a, b) => cmp(parse(a), parse(b)));
    if (!entries.some((e) => e.singleton)) {
      resolved[pkg] = { singleton: false, versions: sorted };
      continue;
    }
    const version = sorted[sorted.length - 1];
    resolved[pkg] = { singleton: true, version, providedBy: entries.find((e) => e.version === version).app };
    for (const e of entries) {
      const required = e.requiredVersion ?? '^' + e.version;
      if (satisfies(version, required)) continue;
      (e.strict ? errors : warnings).push({ pkg, app: e.app, required, got: version });
    }
  }
  return { resolved, errors, warnings };
}
`,
  tests: `
it('satisfies: точные версии и *', () => {
  expect(satisfies('1.2.3', '1.2.3')).toBe(true);
  expect(satisfies('1.2.4', '1.2.3')).toBe(false);
  expect(satisfies('9.9.9', '*')).toBe(true);
});

it('satisfies: ^ держит мажор', () => {
  expect(satisfies('18.3.1', '^18.2.0')).toBe(true);
  expect(satisfies('18.2.0', '^18.2.0')).toBe(true);
  expect(satisfies('18.1.9', '^18.2.0')).toBe(false);
  expect(satisfies('19.0.0', '^18.2.0')).toBe(false);
  expect(satisfies('17.0.2', '^18.0.0')).toBe(false);
});

it('satisfies: ^0.x держит минор, ^0.0.x — точную версию', () => {
  expect(satisfies('0.2.9', '^0.2.3')).toBe(true);
  expect(satisfies('0.3.0', '^0.2.3')).toBe(false);
  expect(satisfies('0.0.3', '^0.0.3')).toBe(true);
  expect(satisfies('0.0.4', '^0.0.3')).toBe(false);
});

it('satisfies: ~ держит минор; мусор -> false', () => {
  expect(satisfies('1.2.9', '~1.2.3')).toBe(true);
  expect(satisfies('1.3.0', '~1.2.3')).toBe(false);
  expect(satisfies('1.2.2', '~1.2.3')).toBe(false);
  expect(satisfies('1.0.0', '>=1.0.0')).toBe(false);
  expect(satisfies('1.0.0', 'latest')).toBe(false);
});

const shell = { name: 'shell', shared: { react: { version: '18.3.1', singleton: true }, lodash: { version: '4.17.21' } } };

it('singleton: выбирается высшая версия и указывается, кто её даёт', () => {
  const a = { name: 'cart', shared: { react: { version: '18.2.0', singleton: true } } };
  const res = resolveShared([a, shell]);
  expect(res.resolved.react).toEqual({ singleton: true, version: '18.3.1', providedBy: 'shell' });
  expect(res.errors).toEqual([]);
  expect(res.warnings).toEqual([]);
});

it('не singleton: у каждого своя копия, версии по возрастанию без дублей', () => {
  const a = { name: 'cart', shared: { lodash: { version: '4.17.20' } } };
  const b = { name: 'search', shared: { lodash: { version: '4.17.21' } } };
  const res = resolveShared([shell, a, b]);
  expect(res.resolved.lodash).toEqual({ singleton: false, versions: ['4.17.20', '4.17.21'] });
  expect(res.errors).toEqual([]);
});

it('несовместимое требование: предупреждение, а при strict — ошибка', () => {
  const old = { name: 'legacy', shared: { react: { version: '17.0.2', singleton: true } } };
  const strictOld = { name: 'billing', shared: { react: { version: '17.0.2', singleton: true, strict: true } } };
  const res = resolveShared([shell, old, strictOld]);
  expect(res.resolved.react.version).toBe('18.3.1');
  expect(res.warnings).toEqual([{ pkg: 'react', app: 'legacy', required: '^17.0.2', got: '18.3.1' }]);
  expect(res.errors).toEqual([{ pkg: 'react', app: 'billing', required: '^17.0.2', got: '18.3.1' }]);
});

it('явный requiredVersion шире версии приложения', () => {
  const a = { name: 'cart', shared: { react: { version: '18.2.0', singleton: true, requiredVersion: '^18.0.0', strict: true } } };
  const res = resolveShared([shell, a]);
  expect(res.errors).toEqual([]);
  expect(res.warnings).toEqual([]);
});

it('singleton достаточно объявить одному приложению', () => {
  const a = { name: 'cart', shared: { lodash: { version: '4.17.20', singleton: true } } };
  const res = resolveShared([shell, a]);
  expect(res.resolved.lodash).toEqual({ singleton: true, version: '4.17.21', providedBy: 'shell' });
});

it('разные пакеты и приложения без shared', () => {
  const res = resolveShared([shell, { name: 'bare' }]);
  expect(Object.keys(res.resolved).sort()).toEqual(['lodash', 'react']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что решает Federation', text: 'Приложения собираются отдельно, но на странице работают вместе. Если каждый тащит свой React, получится две копии: хуки и контекст ломаются. Секция `shared` говорит рантайму: «версию этой библиотеки согласуйте между собой». При `singleton` копия одна, при обычном `shared` — переиспользуется совместимая, иначе у приложения своя.' },
      { title: 'Сравнение версий', text: 'Сначала нужен `satisfies`. Правило `^` — «не ломающие» обновления: у `^18.2.0` допустимо всё от 18.2.0 до 19.0.0 не включительно; для `0.x` минор считается «мажором». Версии сравниваем по компонентам как числа, а не строками (`"18.10.0" < "18.9.0"` в строках!).', code: `const cmp = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0; };` },
      { title: 'Группировка и выбор', text: 'Собираем по пакетам все объявления. Для `singleton` берём высшую версию (так делает рантайм) и проверяем, устраивает ли она требование каждого приложения. Несовместимость без `strictVersion` — только предупреждение в консоли и, скорее всего, работающая страница; со `strict` — ошибка загрузки.', code: `(e.strict ? errors : warnings).push({ pkg, app: e.app, required, got: version });` },
    ],
    mistakes: [
      'Сравнивать версии как строки: `"18.10.0" < "18.9.0"`.',
      'Не делать React singleton: «Invalid hook call» и расколотый контекст.',
      'Ставить `strictVersion` везде: любая мелкая рассинхронизация роняет продакшен целиком.',
      'Считать `^0.2.3` совместимым с `0.3.0` — для 0.x минорная версия ломающая.',
    ],
  },
  hints: [
    'Версию разберите в `[major, minor, patch]` числами и напишите функцию сравнения `cmp`.',
    'Регуляркой `^([\\^~]?)(\\d+\\.\\d+\\.\\d+)$` отделите оператор от базовой версии.',
    'Сначала сгруппируйте объявления по пакетам, потом применяйте правило singleton / не singleton.',
  ],
});

export const bffAggregator = exercise({
  id: 'arch-bff-aggregator',
  title: '🔧 BFF-агрегатор: таймауты и частичный ответ',
  level: 'S',
  starter: `
// BFF (Backend for Frontend) собирает данные экрана из нескольких сервисов в один ответ.
// createAggregator({ sources, setTimer }) -> { run() } (async).
//   sources: { имя: { fetch(deps), timeout?, required?, after?, fallback? } }
//     fetch(deps) -> Promise (deps — объект { имяЗависимости: значение } только для источников из after);
//     timeout — мс; setTimer(fn, ms) -> cancel() запускается, когда источник СТАРТОВАЛ; не задан — без таймаута;
//     required — без него экран невозможен (по умолчанию false);
//     after — массив имён: стартовать после успеха всех перечисленных; если какой-то из них не удался — источник
//       пропускается с ошибкой { kind: 'skipped', message: 'Недоступна зависимость: ' + имя }, fetch не вызывается;
//     fallback — значение для data при ошибке этого источника (в errors запись всё равно остаётся).
// run() -> Promise<{ ok, data, errors }>, НИКОГДА не реджектится:
//   - источники без зависимостей стартуют сразу и ПАРАЛЛЕЛЬНО;
//   - data[имя] — результат успешного источника (или fallback при ошибке, если он задан);
//   - errors[имя] = { kind: 'timeout' | 'error' | 'skipped', message }; таймаут: kind 'timeout', message 'Таймаут N мс';
//     ошибка fetch (в том числе синхронная): kind 'error', message = текст ошибки;
//   - ok = false, если упал любой required-источник (даже с fallback); иначе true;
//   - по завершении источника таймер обязательно снимается; запоздавший ответ после таймаута игнорируется.
function createAggregator({ sources, setTimer }) {
  return {
    async run() {
      return { ok: false, data: {}, errors: {} };
    },
  };
}
`,
  solution: `
function createAggregator({ sources, setTimer }) {
  function guarded(src, deps) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (outcome) => {
        if (done) return;
        done = true;
        cancel();
        resolve(outcome);
      };
      const cancel = src.timeout
        ? setTimer(() => finish({ ok: false, error: { kind: 'timeout', message: 'Таймаут ' + src.timeout + ' мс' } }), src.timeout)
        : () => {};
      new Promise((r) => r(src.fetch(deps))).then(
        (value) => finish({ ok: true, value }),
        (e) => finish({ ok: false, error: { kind: 'error', message: String(e?.message ?? e) } }),
      );
    });
  }

  return {
    async run() {
      const outcomes = {};
      const start = (name) => {
        if (outcomes[name]) return outcomes[name];
        const src = sources[name];
        outcomes[name] = (async () => {
          const after = src.after ?? [];
          const depResults = await Promise.all(after.map(start));
          const deps = {};
          for (let i = 0; i < after.length; i++) {
            if (!depResults[i].ok) {
              return { ok: false, error: { kind: 'skipped', message: 'Недоступна зависимость: ' + after[i] } };
            }
            deps[after[i]] = depResults[i].value;
          }
          return guarded(src, deps);
        })();
        return outcomes[name];
      };
      const names = Object.keys(sources);
      const results = await Promise.all(names.map(start));
      const data = {};
      const errors = {};
      let ok = true;
      names.forEach((name, i) => {
        const r = results[i];
        const src = sources[name];
        if (r.ok) {
          data[name] = r.value;
        } else {
          errors[name] = r.error;
          if ('fallback' in src) data[name] = src.fallback;
          if (src.required) ok = false;
        }
      });
      return { ok, data, errors };
    },
  };
}
`,
  tests: `
const tick = () => new Promise((r) => setTimeout(r, 0));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

function setup(defs) {
  const timers = [];
  const calls = [];
  const dfs = {};
  const sources = {};
  for (const [name, def] of Object.entries(defs)) {
    dfs[name] = deferred();
    sources[name] = {
      ...def,
      fetch: (deps) => { calls.push({ name, deps }); return dfs[name].promise; },
    };
  }
  const agg = createAggregator({
    sources,
    setTimer: (fn, ms) => { const t = { fn, ms, off: false }; timers.push(t); return () => { t.off = true; }; },
  });
  return { agg, timers, calls, dfs };
}

it('собирает данные всех источников', async () => {
  const s = setup({ user: {}, orders: {} });
  const p = s.agg.run();
  s.dfs.user.resolve({ id: 1 });
  s.dfs.orders.resolve([10, 11]);
  expect(await p).toEqual({ ok: true, data: { user: { id: 1 }, orders: [10, 11] }, errors: {} });
});

it('независимые источники стартуют параллельно', async () => {
  const s = setup({ a: {}, b: {}, c: {} });
  const p = s.agg.run();
  await tick();
  expect(s.calls.map((c) => c.name).sort()).toEqual(['a', 'b', 'c']);
  for (const k of ['a', 'b', 'c']) s.dfs[k].resolve(k);
  await p;
});

it('необязательный источник упал — частичный ответ, ok остаётся true', async () => {
  const s = setup({ user: { required: true }, recs: {} });
  const p = s.agg.run();
  s.dfs.user.resolve('Аня');
  s.dfs.recs.reject(new Error('сервис недоступен'));
  expect(await p).toEqual({
    ok: true,
    data: { user: 'Аня' },
    errors: { recs: { kind: 'error', message: 'сервис недоступен' } },
  });
});

it('упал обязательный источник — ok: false', async () => {
  const s = setup({ user: { required: true }, recs: {} });
  const p = s.agg.run();
  s.dfs.user.reject(new Error('500'));
  s.dfs.recs.resolve([1]);
  const res = await p;
  expect(res.ok).toBe(false);
  expect(res.data).toEqual({ recs: [1] });
  expect(res.errors.user).toEqual({ kind: 'error', message: '500' });
});

it('fallback подставляется в data, ошибка остаётся', async () => {
  const s = setup({ recs: { fallback: [] } });
  const p = s.agg.run();
  s.dfs.recs.reject(new Error('x'));
  expect(await p).toEqual({ ok: true, data: { recs: [] }, errors: { recs: { kind: 'error', message: 'x' } } });
});

it('таймаут: источник помечается timeout, запоздавший ответ игнорируется', async () => {
  const s = setup({ user: {}, slow: { timeout: 300 } });
  const p = s.agg.run();
  await tick();
  expect(s.timers.length).toBe(1);
  expect(s.timers[0].ms).toBe(300);
  s.dfs.user.resolve('u');
  s.timers[0].fn();
  s.dfs.slow.resolve('поздно');
  expect(await p).toEqual({
    ok: true,
    data: { user: 'u' },
    errors: { slow: { kind: 'timeout', message: 'Таймаут 300 мс' } },
  });
});

it('таймер снимается, когда источник успел', async () => {
  const s = setup({ fast: { timeout: 300 } });
  const p = s.agg.run();
  await tick();
  s.dfs.fast.resolve(1);
  await p;
  expect(s.timers[0].off).toBe(true);
});

it('after: зависимый источник стартует после и получает значения зависимостей', async () => {
  const s = setup({ user: {}, orders: { after: ['user'] } });
  const p = s.agg.run();
  await tick();
  expect(s.calls.map((c) => c.name)).toEqual(['user']);
  s.dfs.user.resolve({ id: 7 });
  await tick();
  expect(s.calls[1]).toEqual({ name: 'orders', deps: { user: { id: 7 } } });
  s.dfs.orders.resolve(['o1']);
  expect(await p).toEqual({ ok: true, data: { user: { id: 7 }, orders: ['o1'] }, errors: {} });
});

it('зависимость упала — источник пропускается без вызова fetch', async () => {
  const s = setup({ user: {}, orders: { after: ['user'], required: true } });
  const p = s.agg.run();
  s.dfs.user.reject(new Error('down'));
  const res = await p;
  expect(res.ok).toBe(false);
  expect(res.errors.orders).toEqual({ kind: 'skipped', message: 'Недоступна зависимость: user' });
  expect(s.calls.map((c) => c.name)).toEqual(['user']);
});

it('синхронное исключение в fetch не ломает run', async () => {
  const timers = [];
  const agg = createAggregator({
    sources: { bad: { fetch: () => { throw new Error('sync'); }, timeout: 100 } },
    setTimer: (fn, ms) => { const t = { off: false }; timers.push(t); return () => { t.off = true; }; },
  });
  expect(await agg.run()).toEqual({ ok: true, data: {}, errors: { bad: { kind: 'error', message: 'sync' } } });
  expect(timers[0].off).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем BFF', text: 'Экран «Профиль» требует данные из пяти сервисов. Браузер делает пять запросов по мобильной сети, склеивает ответы, обрабатывает пять видов ошибок и таймаутов. BFF — серверный слой под конкретный клиент: один запрос с телефона, а сборка, таймауты, частичные ответы и формат — на сервере, рядом с сервисами, где сеть быстрая.' },
      { title: 'Защита одного источника', text: 'Функция `guarded` оборачивает один вызов: запускает таймер, вызывает `fetch` и принимает **первый** исход — успех, ошибку или таймаут. Флаг `done` отбрасывает запоздалые, таймер снимается. Синхронное исключение ловим через `new Promise(r => r(src.fetch()))`.', code: `new Promise((r) => r(src.fetch(deps))).then(ok => finish(...), err => finish(...));` },
      { title: 'Зависимости без дублирования', text: '`start(name)` кэширует Promise источника, поэтому общую зависимость вызовут один раз, сколько бы источников от неё ни зависело. Источник ждёт результатов `after`: если любая не удалась — пропуск (`skipped`), `fetch` не вызывается.', code: `const depResults = await Promise.all(after.map(start));` },
      { title: 'Частичный ответ', text: 'Различаем обязательные и необязательные источники: без рекомендаций экран жив, без пользователя — нет. Поэтому `ok` зависит только от `required`, а `errors` всегда честно перечисляет, что не получилось — клиент может показать «часть данных недоступна».' },
    ],
    mistakes: [
      'Запускать источники последовательно: сумма задержек вместо максимума.',
      '`Promise.all` без защиты: один упавший необязательный сервис убивает весь ответ.',
      'Не снимать таймеры — утечки; не игнорировать запоздавший ответ — перезапись результата.',
      'Пропускать зависимые запросы молча: клиент не поймёт, почему нет данных.',
      'Складывать в BFF бизнес-логику вместо агрегации и приведения формата — получится ещё один монолит.',
    ],
  },
  hints: [
    'Сначала выделите функцию для одного источника: таймер + `fetch` + «первый исход выигрывает».',
    'Рекурсивная `start(name)` с кэшем Promise: ждёт `after`, потом вызывает защищённый `fetch`.',
    'В конце пройдите по именам и разложите исходы по `data` / `errors`, считая `ok` по `required`.',
  ],
});
