import { exercise, quiz } from '../../src/data/types';

export const resolveExports = exercise({
  id: 'ds-resolve-exports',
  title: '🔧 Свой resolveExports: что отдаст пакет по полю exports',
  level: 'S',
  starter: `
// resolveExports(pkgExports, subpath, conditions) — разрешение поля "exports" из package.json, как делает Node.
//   pkgExports — значение поля exports; subpath — подпуть: '.' или './button'; conditions — активные условия,
//   например ['node', 'import']. Условие 'default' активно всегда.
// Правила:
//   - exports-строка — сокращение для { ".": строка }; объект без ключей на "." — сокращение для { ".": объект };
//   - точное совпадение ключа побеждает; иначе ищем ключ с "*" ("./icons/*"): то, что подставилось вместо "*",
//     подставляется в цель вместо каждой "*"; если подошло несколько шаблонов — побеждает с самым длинным
//     префиксом до "*" (то есть самый конкретный);
//   - цель-объект — это условия: идём по ключам В ПОРЯДКЕ ОБЪЕКТА и берём первый активный; вложенные условия
//     разбираются так же, а если внутри ничего не подошло — идём к следующему ключу;
//   - цель null закрывает путь;
//   - если подпуть не разрешился (нет ключа, null, ни одно условие не подошло) — бросить Error, в тексте которого
//     есть 'ERR_PACKAGE_PATH_NOT_EXPORTED'.
// Вернуть строку-путь к файлу.
function resolveExports(pkgExports, subpath, conditions) {
  return null;
}
`,
  solution: `
function resolveExports(pkgExports, subpath, conditions) {
  const fail = () => {
    throw new Error('ERR_PACKAGE_PATH_NOT_EXPORTED: ' + subpath);
  };
  let map = pkgExports;
  const isSubpathMap = map && typeof map === 'object' && Object.keys(map).some((k) => k.startsWith('.'));
  if (map == null) fail();
  if (!isSubpathMap) map = { '.': map };

  const active = new Set([...conditions, 'default']);
  let target;
  let star = '';
  if (subpath in map && !subpath.includes('*')) {
    target = map[subpath];
  } else {
    let best = null;
    for (const key of Object.keys(map)) {
      const i = key.indexOf('*');
      if (i === -1) continue;
      const pre = key.slice(0, i);
      const post = key.slice(i + 1);
      if (subpath.length >= key.length && subpath.startsWith(pre) && subpath.endsWith(post)) {
        if (!best || pre.length > best.pre.length) best = { key, pre, post };
      }
    }
    if (!best) fail();
    star = subpath.slice(best.pre.length, subpath.length - best.post.length);
    target = map[best.key];
  }

  const walk = (t) => {
    if (t === null) return null;
    if (typeof t === 'string') return t.split('*').join(star);
    for (const [cond, sub] of Object.entries(t)) {
      if (!active.has(cond)) continue;
      const r = walk(sub);
      if (r !== undefined) return r;
    }
    return undefined;
  };
  const result = walk(target);
  if (result == null) fail();
  return result;
}
`,
  tests: `
const pkg = {
  '.': {
    types: './dist/index.d.ts',
    node: { import: './dist/node.mjs', require: './dist/node.cjs' },
    default: './dist/index.mjs',
  },
  './button': { import: './dist/button.mjs', require: './dist/button.cjs' },
  './icons/*': { import: './dist/icons/*.mjs', require: './dist/icons/*.cjs' },
  './styles.css': './dist/styles.css',
  './internal/*': null,
};
const code = (fn) => {
  try {
    fn();
  } catch (e) {
    return String(e.message);
  }
  return 'не бросило';
};

it('точное совпадение ключа и строковая цель', () => {
  expect(resolveExports(pkg, './styles.css', [])).toBe('./dist/styles.css');
});

it('условия выбираются по порядку объекта, а не по порядку списка условий', () => {
  expect(resolveExports(pkg, '.', ['node', 'import'])).toBe('./dist/node.mjs');
  expect(resolveExports(pkg, '.', ['import', 'node'])).toBe('./dist/node.mjs');
  expect(resolveExports(pkg, '.', ['node', 'require'])).toBe('./dist/node.cjs');
  expect(resolveExports(pkg, '.', ['types', 'node', 'import'])).toBe('./dist/index.d.ts');
});

it('вложенное условие без совпадения — идём к следующему ключу, default ловит остальное', () => {
  expect(resolveExports(pkg, '.', ['node'])).toBe('./dist/index.mjs');
  expect(resolveExports(pkg, '.', [])).toBe('./dist/index.mjs');
  expect(resolveExports(pkg, './button', ['import'])).toBe('./dist/button.mjs');
});

it('шаблон со звёздочкой подставляется в цель', () => {
  expect(resolveExports(pkg, './icons/arrow', ['import'])).toBe('./dist/icons/arrow.mjs');
  expect(resolveExports(pkg, './icons/arrow', ['require'])).toBe('./dist/icons/arrow.cjs');
  expect(resolveExports(pkg, './icons/a/b', ['import'])).toBe('./dist/icons/a/b.mjs');
});

it('шаблон с постфиксом и самый длинный префикс побеждает', () => {
  const p = {
    './features/*': './src/features/*.js',
    './features/private/*': null,
    './assets/*.svg': './icons/*.svg',
  };
  expect(resolveExports(p, './features/a', [])).toBe('./src/features/a.js');
  expect(code(() => resolveExports(p, './features/private/key', []))).toMatch('ERR_PACKAGE_PATH_NOT_EXPORTED');
  expect(resolveExports(p, './assets/logo.svg', [])).toBe('./icons/logo.svg');
  expect(code(() => resolveExports(p, './assets/logo.png', []))).toMatch('ERR_PACKAGE_PATH_NOT_EXPORTED');
});

it('закрытые и неэкспортированные пути бросают ERR_PACKAGE_PATH_NOT_EXPORTED', () => {
  expect(code(() => resolveExports(pkg, './internal/utils', ['import']))).toMatch('ERR_PACKAGE_PATH_NOT_EXPORTED');
  expect(code(() => resolveExports(pkg, './dist/index.mjs', ['import']))).toMatch('ERR_PACKAGE_PATH_NOT_EXPORTED');
  expect(code(() => resolveExports(pkg, './icons/', ['import']))).toMatch('ERR_PACKAGE_PATH_NOT_EXPORTED');
});

it('ни одно условие не подошло и default нет — ошибка', () => {
  expect(code(() => resolveExports({ '.': { import: './a.mjs' } }, '.', ['require']))).toMatch(
    'ERR_PACKAGE_PATH_NOT_EXPORTED',
  );
});

it('сокращения: строка и объект условий вместо карты подпутей', () => {
  expect(resolveExports('./index.js', '.', [])).toBe('./index.js');
  const cond = { import: './a.mjs', require: './a.cjs' };
  expect(resolveExports(cond, '.', ['require'])).toBe('./a.cjs');
  expect(code(() => resolveExports(cond, './other', ['require']))).toMatch('ERR_PACKAGE_PATH_NOT_EXPORTED');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем вообще exports',
        text: 'Без `exports` потребитель может импортировать любой файл пакета, и ваша внутренняя папка `dist/internal` становится публичным API. `exports` — это **белый список**: что не перечислено, того снаружи не существует. Заодно он выбирает файл под среду (Node/браузер, `import`/`require`).',
      },
      {
        title: 'Нормализуем сокращения',
        text: 'Строка и объект условий — это записи для подпути `.`. Отличить карту подпутей легко: все её ключи начинаются с точки.',
        code: `const isSubpathMap = map && typeof map === 'object' && Object.keys(map).some((k) => k.startsWith('.'));
if (!isSubpathMap) map = { '.': map };`,
      },
      {
        title: 'Ключ: точный или шаблон',
        text: 'Сначала точное совпадение. Иначе перебираем ключи со `*`: подпуть должен начинаться с префикса и заканчиваться постфиксом. Из подошедших берём тот, у кого длиннее префикс — более конкретный. То, что оказалось на месте звёздочки, запоминаем.',
        code: `star = subpath.slice(best.pre.length, subpath.length - best.post.length);`,
      },
      {
        title: 'Условия — по порядку объекта',
        text: 'Рекурсивно идём по ключам цели. `undefined` значит «ничего не подошло — иди дальше», а `null` — «путь закрыт, дальше не ищи». Это два разных исхода, поэтому их нельзя смешивать.',
        code: `for (const [cond, sub] of Object.entries(t)) {
  if (!active.has(cond)) continue;
  const r = walk(sub);
  if (r !== undefined) return r;
}
return undefined;`,
      },
      {
        title: 'Итог',
        text: 'Если результат `null` или `undefined` — бросаем ошибку с кодом. Строку возвращаем, подставив в неё `star`.',
      },
    ],
    mistakes: [
      'Идти по списку условий потребителя, а не по ключам объекта: порядок решает файл `package.json`, а не вызывающий.',
      'Считать `null` и «ничего не нашли» одним и тем же: `null` в цели останавливает поиск, а пустой результат вложенного объекта — нет.',
      'Подставлять `*` только один раз: в цели она может встречаться несколько раз.',
      'Выбирать шаблон по порядку ключей, а не по длине префикса: `./features/private/*` должен победить `./features/*`.',
    ],
  },
  hints: [
    'Сначала приведи exports к карте подпутей, потом ищи ключ, потом разбирай цель.',
    'Для шаблонов запомни `pre` и `post` — части ключа до и после `*`; подпуть должен начинаться с `pre` и заканчиваться на `post`.',
    'Рекурсивная функция walk: `null` → закрыто, строка → результат, объект → первый активный ключ, у которого результат не `undefined`.',
  ],
});

export const exportsQuiz = quiz({
  id: 'ds-exports-order',
  level: 'M',
  question: 'Что получит потребитель с условием import для такого exports?',
  code: `"exports": {
  ".": {
    "default": "./dist/index.cjs",
    "import": "./dist/index.mjs"
  }
}`,
  options: [
    { text: './dist/index.cjs', correct: true, explain: 'Ключи проверяются сверху вниз, а default подходит всегда — до import очередь не дойдёт.' },
    { text: './dist/index.mjs', explain: 'Это было бы так, если бы import стоял выше default. Порядок ключей в объекте значим.' },
    { text: 'Ошибка ERR_PACKAGE_PATH_NOT_EXPORTED', explain: 'Ошибка была бы без default и без подходящего условия; здесь default есть.' },
    { text: 'Зависит от порядка условий, переданных сборщиком', explain: 'Нет: порядок задаёт автор пакета, а сборщик лишь сообщает, какие условия активны.' },
  ],
});

export const bumpPlan = exercise({
  id: 'ds-bump-plan',
  title: '🔧 Свой bumpPlan: план релиза по changesets',
  level: 'S',
  starter: `
// bumpPlan(packages, changesets) — какие пакеты монорепозитория и с какими версиями выйдут в релиз.
//   packages: [{ name, version: '1.4.2', deps?: [имена], peerDeps?: [имена] }]
//   changesets: [{ releases: [[имя, 'patch' | 'minor' | 'major'], ...] }]
// Результат: { [имя]: { type, version } } только для пакетов, которые выходят в релиз.
// Правила:
//   - если пакет упомянут в нескольких changeset — побеждает старший bump (major > minor > patch);
//   - если пакет из deps обновился, зависимый пакет тоже выходит с patch (чтобы обновить диапазон), и так по цепочке;
//   - если обновился пакет из peerDeps — зависимый выходит с major (его потребителям придётся обновить обе библиотеки);
//     дальше это правило работает по цепочке как обычно;
//   - зависимость не понижает bump: если у пакета уже есть minor, patch от зависимости его не меняет;
//   - версия: major → X+1.0.0, minor → X.Y+1.0, patch → X.Y.Z+1;
//   - changeset с неизвестным именем пакета — бросить Error.
function bumpPlan(packages, changesets) {
  return {};
}
`,
  solution: `
const RANK = { patch: 1, minor: 2, major: 3 };

function bumpVersion(version, type) {
  const [ma, mi, pa] = version.split('.').map(Number);
  if (type === 'major') return (ma + 1) + '.0.0';
  if (type === 'minor') return ma + '.' + (mi + 1) + '.0';
  return ma + '.' + mi + '.' + (pa + 1);
}

function bumpPlan(packages, changesets) {
  const known = new Set(packages.map((p) => p.name));
  const plan = {};
  const raise = (name, type) => {
    if (plan[name] && RANK[plan[name]] >= RANK[type]) return false;
    plan[name] = type;
    return true;
  };

  for (const cs of changesets) {
    for (const [name, type] of cs.releases) {
      if (!known.has(name)) throw new Error('Неизвестный пакет: ' + name);
      raise(name, type);
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const p of packages) {
      for (const d of p.peerDeps ?? []) if (plan[d] && raise(p.name, 'major')) changed = true;
      for (const d of p.deps ?? []) if (plan[d] && raise(p.name, 'patch')) changed = true;
    }
  }

  const result = {};
  for (const p of packages) {
    if (plan[p.name]) result[p.name] = { type: plan[p.name], version: bumpVersion(p.version, plan[p.name]) };
  }
  return result;
}
`,
  tests: `
const pkgs = [
  { name: 'tokens', version: '1.4.2' },
  { name: 'icons', version: '0.6.1' },
  { name: 'ui', version: '2.3.0', deps: ['tokens', 'icons'] },
  { name: 'charts', version: '1.0.4', deps: ['ui'] },
  { name: 'docs', version: '3.0.0' },
];

it('один changeset — один пакет, остальные не затронуты', () => {
  expect(bumpPlan(pkgs, [{ releases: [['docs', 'minor']] }])).toEqual({ docs: { type: 'minor', version: '3.1.0' } });
});

it('несколько changeset на один пакет — старший bump', () => {
  const plan = bumpPlan(pkgs, [
    { releases: [['docs', 'patch']] },
    { releases: [['docs', 'major']] },
    { releases: [['docs', 'minor']] },
  ]);
  expect(plan.docs).toEqual({ type: 'major', version: '4.0.0' });
});

it('зависимые получают patch по цепочке', () => {
  const plan = bumpPlan(pkgs, [{ releases: [['tokens', 'minor']] }]);
  expect(plan).toEqual({
    tokens: { type: 'minor', version: '1.5.0' },
    ui: { type: 'patch', version: '2.3.1' },
    charts: { type: 'patch', version: '1.0.5' },
  });
});

it('зависимость не понижает собственный bump пакета', () => {
  const plan = bumpPlan(pkgs, [{ releases: [['tokens', 'patch'], ['ui', 'minor']] }]);
  expect(plan.ui).toEqual({ type: 'minor', version: '2.4.0' });
  expect(plan.charts.type).toBe('patch');
});

it('major у 0.x.y выходит как 1.0.0', () => {
  const plan = bumpPlan(pkgs, [{ releases: [['icons', 'major']] }]);
  expect(plan.icons).toEqual({ type: 'major', version: '1.0.0' });
});

it('peerDependencies: любое обновление peer — major у зависимого, и дальше по цепочке', () => {
  const ws = [
    { name: 'core', version: '1.2.3' },
    { name: 'react-bindings', version: '1.0.0', peerDeps: ['core'] },
    { name: 'app-kit', version: '4.5.6', deps: ['react-bindings'] },
  ];
  const plan = bumpPlan(ws, [{ releases: [['core', 'patch']] }]);
  expect(plan).toEqual({
    core: { type: 'patch', version: '1.2.4' },
    'react-bindings': { type: 'major', version: '2.0.0' },
    'app-kit': { type: 'patch', version: '4.5.7' },
  });
});

it('peer-повышение перекрывает patch от обычной зависимости в любом порядке', () => {
  const ws = [
    { name: 'app-kit', version: '1.0.0', deps: ['core'], peerDeps: ['react-bindings'] },
    { name: 'react-bindings', version: '1.0.0', deps: ['core'] },
    { name: 'core', version: '1.0.0' },
  ];
  const plan = bumpPlan(ws, [{ releases: [['core', 'minor']] }]);
  expect(plan['react-bindings'].type).toBe('patch');
  expect(plan['app-kit']).toEqual({ type: 'major', version: '2.0.0' });
});

it('неизвестный пакет в changeset — ошибка', () => {
  expect(() => bumpPlan(pkgs, [{ releases: [['nope', 'patch']] }])).toThrow();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что делает changesets',
        text: 'В репозитории лежат файлы `.changeset/*.md`: «пакет такой-то, bump такой-то, вот описание». Команда `changeset version` собирает их в план: поднимает версии, пишет CHANGELOG и удаляет обработанные файлы. Мы пишем ядро этого плана.',
      },
      {
        title: 'Максимум из заявок',
        text: 'Функция `raise` поднимает bump пакета, только если новый старше текущего, и сообщает, изменилось ли что-то. Этот флаг пригодится в цикле распространения.',
        code: `const raise = (name, type) => {
  if (plan[name] && RANK[plan[name]] >= RANK[type]) return false;
  plan[name] = type;
  return true;
};`,
      },
      {
        title: 'Распространение по зависимостям',
        text: 'Зависимый пакет надо выпустить, потому что в его `package.json` поменяется диапазон версии зависимости. Повторяем проход, пока что-то меняется, — так цепочка `tokens → ui → charts` проходится целиком независимо от порядка пакетов в списке.',
        code: `while (changed) {
  changed = false;
  for (const p of packages) {
    for (const d of p.peerDeps ?? []) if (plan[d] && raise(p.name, 'major')) changed = true;
    for (const d of p.deps ?? []) if (plan[d] && raise(p.name, 'patch')) changed = true;
  }
}`,
      },
      {
        title: 'Почему peer — это major',
        text: 'Обычная зависимость скрыта внутри пакета: потребитель не заметит. Peer-зависимость — часть публичного контракта: «мне нужен твой React/ядро нужной версии». Если она меняется, потребителю придётся обновить обе библиотеки, а это по определению ломающее изменение.',
      },
    ],
    mistakes: [
      'Один проход по пакетам без цикла: если зависимый стоит в списке раньше зависимости, он останется без bump.',
      'Присвоить patch зависимому, не сравнивая с текущим: можно понизить minor или major до patch.',
      'Забыть, что major от peer тоже должен распространяться дальше по цепочке.',
    ],
  },
  hints: [
    'Заведи таблицу рангов `{ patch: 1, minor: 2, major: 3 }` и функцию raise, которая возвращает true только при реальном повышении.',
    'Распространение — цикл «пока что-то изменилось»: так не важен порядок пакетов в списке.',
    'Версию считай отдельной функцией bumpVersion; в результат попадают только пакеты из плана.',
  ],
});

export const storyPlay = exercise({
  id: 'ds-story-play',
  title: 'Play-функции историй как тесты формы',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';

function LoginForm({ onSubmit }) {
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get('email'));
        if (!email.includes('@')) {
          setError('Введите корректный email');
          return;
        }
        setError('');
        onSubmit({ email });
      }}
    >
      <label>
        Email
        <input name="email" />
      </label>
      <button type="submit">Войти</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

// История в формате CSF3: args — пропсы, play — сценарий после рендера.
// Storybook вызывает play({ args, canvas, userEvent, expect }); canvas — запросы по ролям, как screen.
//
// InvalidEmail: введи в поле «Email» строку без @, нажми «Войти» и убедись, что появилось сообщение
//   «Введите корректный email» (role="alert") и onSubmit не вызывался.
// ValidSubmit: введи правильный адрес, нажми «Войти» — onSubmit должен вызваться с { email } из поля.
// Если сценарий нарушен, play обязан упасть (бросить ошибку) — иначе история ничего не проверяет.
export const InvalidEmail = {
  args: { onSubmit: () => {} },
  play: async ({ args, canvas, userEvent, expect }) => {},
};

export const ValidSubmit = {
  args: { onSubmit: () => {} },
  play: async ({ args, canvas, userEvent, expect }) => {},
};
`,
  solution: `
import { useState } from 'react';

function LoginForm({ onSubmit }) {
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get('email'));
        if (!email.includes('@')) {
          setError('Введите корректный email');
          return;
        }
        setError('');
        onSubmit({ email });
      }}
    >
      <label>
        Email
        <input name="email" />
      </label>
      <button type="submit">Войти</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export const InvalidEmail = {
  args: { onSubmit: () => {} },
  play: async ({ args, canvas, userEvent, expect }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Email' }), 'nope');
    await userEvent.click(canvas.getByRole('button', { name: 'Войти' }));
    expect(await canvas.findByRole('alert')).toHaveTextContent('Введите корректный email');
  },
};

export const ValidSubmit = {
  args: { onSubmit: () => {} },
  play: async ({ args, canvas, userEvent, expect }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Email' }), 'ada@example.com');
    await userEvent.click(canvas.getByRole('button', { name: 'Войти' }));
    expect(canvas.queryByRole('alert')).toBeNull();
  },
};
`,
  tests: `
function BrokenForm({ onSubmit }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); }}>
      <label>
        Email
        <input name="email" />
      </label>
      <button type="submit">Войти</button>
    </form>
  );
}

async function runStory(story, Component, spy) {
  render(<Component {...story.args} onSubmit={spy ?? story.args.onSubmit} />);
  await story.play({ args: { ...story.args, onSubmit: spy ?? story.args.onSubmit }, canvas: screen, userEvent: userEvent.setup(), expect });
}

async function rejects(promise) {
  try {
    await promise;
  } catch {
    return true;
  }
  return false;
}

it('InvalidEmail проходит на рабочей форме и показывает ошибку', async () => {
  const calls = [];
  await runStory(InvalidEmail, LoginForm, (v) => calls.push(v));
  expect(screen.getByRole('alert')).toHaveTextContent('Введите корректный email');
  expect(calls).toEqual([]);
});

it('InvalidEmail действительно вводит текст и нажимает кнопку', async () => {
  await runStory(InvalidEmail, LoginForm);
  expect(screen.getByRole('textbox', { name: 'Email' }).value).not.toContain('@');
  expect(screen.getByRole('textbox', { name: 'Email' }).value).not.toBe('');
});

it('ValidSubmit отправляет введённый адрес', async () => {
  const calls = [];
  await runStory(ValidSubmit, LoginForm, (v) => calls.push(v));
  expect(calls).toHaveLength(1);
  expect(calls[0].email).toContain('@');
  expect(calls[0].email).toBe(screen.getByRole('textbox', { name: 'Email' }).value);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('play-функция падает, если компонент сломан: ошибка не показывается', async () => {
  render(<BrokenForm {...InvalidEmail.args} />);
  const failed = await rejects(
    InvalidEmail.play({ args: InvalidEmail.args, canvas: screen, userEvent: userEvent.setup(), expect }),
  );
  expect(failed).toBe(true);
});

it('play-функция падает, если форма не вызывает onSubmit', async () => {
  const calls = [];
  const args = { onSubmit: (v) => calls.push(v) };
  render(<BrokenForm {...args} />);
  await rejects(ValidSubmit.play({ args, canvas: screen, userEvent: userEvent.setup(), expect }));
  expect(calls).toHaveLength(0);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое play',
        text: 'История в Storybook — это просто состояние компонента (`args`). Функция `play` запускается **после рендера** и имитирует действия пользователя. Если внутри что-то не сошлось, история краснеет — то есть это интеграционный тест, который ещё и виден глазами.',
      },
      {
        title: 'Ищем по ролям',
        text: '`canvas` в Storybook — это Testing Library, привязанная к области истории. Запросы те же, что мы учили в модуле про тестирование: по роли и доступному имени. Так история заодно проверяет, что форма понятна скринридеру.',
        code: `await userEvent.type(canvas.getByRole('textbox', { name: 'Email' }), 'nope');`,
      },
      {
        title: 'Действие и проверка',
        text: 'После клика появляется сообщение — оно асинхронно (состояние обновилось), поэтому берём `findByRole`, а не `getByRole`.',
        code: `await userEvent.click(canvas.getByRole('button', { name: 'Войти' }));
expect(await canvas.findByRole('alert')).toHaveTextContent('Введите корректный email');`,
      },
      {
        title: 'Тест, который не может упасть, — не тест',
        text: 'Пустой `play` «проходит» всегда. Поэтому наши проверки запускают его и на сломанном компоненте: хорошая история обязана на нём упасть.',
      },
    ],
    mistakes: [
      'Забыть `await` перед `userEvent` или `expect(...)` с асинхронным запросом — play завершится раньше действий.',
      'Искать элементы по тексту или CSS-классам вместо ролей: история ломается от косметических правок.',
      'Проверять только «ничего не упало»: без `expect` play ничего не доказывает.',
    ],
  },
  hints: [
    'Элементы бери через `canvas.getByRole(...)`, действия — через `await userEvent.type/click`.',
    'Сообщение об ошибке появляется после обновления состояния, поэтому для него — `await canvas.findByRole("alert")`.',
    'Для ValidSubmit проверь, что ошибки нет: `canvas.queryByRole("alert")` вернёт `null`.',
  ],
});

export const codemod = exercise({
  id: 'ds-codemod',
  title: 'Мини-codemod: variant → intent у компонентов из пакета',
  level: 'S',
  starter: `
// codemod(source, pkg) — переименовывает проп variant в intent у JSX-компонентов, импортированных из пакета pkg.
//   source — текст файла, pkg — имя пакета, например '@acme/ui'.
// Правила:
//   - рассматриваем только именованные импорты из pkg: import { Button, Badge as Tag } from '@acme/ui' → локальные
//     имена Button и Tag (алиас важен);
//   - переименовываем атрибут variant только в открывающих тегах этих компонентов (в том числе на нескольких
//     строках и в самозакрывающихся тегах);
//   - не трогаем: компоненты с таким же именем из другого пакета, не импортированные компоненты, атрибуты
//     вроде data-variant, а также слово variant вне JSX-атрибутов (объекты, переменные).
// Вернуть новый текст файла.
function codemod(source, pkg) {
  return source;
}
`,
  solution: `
function codemod(source, pkg) {
  const names = new Set();
  const importRe = /import\\s*\\{([^}]*)\\}\\s*from\\s*['"]([^'"]+)['"]/g;
  for (const m of source.matchAll(importRe)) {
    if (m[2] !== pkg) continue;
    for (const part of m[1].split(',')) {
      const spec = part.trim();
      if (!spec) continue;
      const local = spec.split(/\\s+as\\s+/).pop();
      names.add(local.trim());
    }
  }
  if (names.size === 0) return source;

  return source.replace(/<([A-Z][\\w.]*)((?:=>|[^>])*)>/g, (whole, tag, attrs) => {
    if (!names.has(tag)) return whole;
    return '<' + tag + attrs.replace(/(\\s)variant(?==)/g, '$1intent') + '>';
  });
}
`,
  tests: `
const src = (body, imp = "import { Button } from '@acme/ui';") => imp + '\\n\\n' + body;

it('переименовывает у импортированного компонента', () => {
  const out = codemod(src('<Button variant="primary">Ок</Button>'), '@acme/ui');
  expect(out).toContain('<Button intent="primary">Ок</Button>');
  expect(out).not.toContain('variant');
});

it('самозакрывающиеся и многострочные теги', () => {
  const out = codemod(
    src('<Button\\n  size="sm"\\n  variant={kind}\\n  onClick={() => go()}\\n/>\\n<Button variant="ghost" />'),
    '@acme/ui',
  );
  expect(out).toContain('intent={kind}');
  expect(out).toContain('<Button intent="ghost" />');
  expect(out).toContain('onClick={() => go()}');
  expect(out).not.toContain('variant');
});

it('атрибуты после стрелочной функции тоже переименовываются', () => {
  const out = codemod(src('<Button onClick={() => go()} variant="x">a</Button>'), '@acme/ui');
  expect(out).toContain('<Button onClick={() => go()} intent="x">a</Button>');
});

it('алиас импорта: работает по локальному имени', () => {
  const out = codemod(
    src('<Tag variant="new" /> <Badge variant="old" />', "import { Button, Badge as Tag } from '@acme/ui';"),
    '@acme/ui',
  );
  expect(out).toContain('<Tag intent="new" />');
  expect(out).toContain('<Badge variant="old" />');
});

it('компонент с тем же именем из другого пакета не трогаем', () => {
  const code = src('<Button variant="a" />', "import { Button } from 'other-ui';");
  expect(codemod(code, '@acme/ui')).toBe(code);
});

it('не импортированный из пакета компонент и не-JSX слова остаются', () => {
  const code = src(
    'const config = { variant: 1 };\\nconst variantName = "variant";\\n<Card variant="x" />\\n<Button data-variant="x" />',
  );
  const out = codemod(code, '@acme/ui');
  expect(out).toContain('{ variant: 1 }');
  expect(out).toContain('const variantName = "variant";');
  expect(out).toContain('<Card variant="x" />');
  expect(out).toContain('data-variant="x"');
});

it('несколько именованных импортов из пакета и несколько импортов', () => {
  const imp = "import React from 'react';\\nimport { Button, Badge } from '@acme/ui';\\nimport { Chip } from '@acme/other';";
  const out = codemod(src('<Button variant="a" /><Badge variant="b" /><Chip variant="c" />', imp), '@acme/ui');
  expect(out).toContain('<Button intent="a" />');
  expect(out).toContain('<Badge intent="b" />');
  expect(out).toContain('<Chip variant="c" />');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем codemod',
        text: 'Вы переименовали проп в библиотеке — это breaking change (major). Сотни потребителей не будут править код руками: вы выпускаете **codemod** — программу, которая сама переписывает их исходники. На практике используют `jscodeshift` или `ts-morph` (разбор в AST), мы делаем упрощённую версию на регулярках.',
      },
      {
        title: 'Сначала узнаём локальные имена',
        text: 'Нельзя переименовывать у любого `Button`: их может быть несколько в разных пакетах. Из импорта берём только имена из нужного пакета и учитываем `as`.',
        code: `const local = spec.split(/\\s+as\\s+/).pop();`,
      },
      {
        title: 'Находим открывающие теги',
        text: 'Регулярка ищет `<Имя …>`. В середине тега может быть `=>`, содержащий `>`, поэтому атрибуты — это «стрелка или любой символ, кроме `>`».',
        code: `/<([A-Z][\\w.]*)((?:=>|[^>])*)>/g`,
      },
      {
        title: 'Переименование только атрибута',
        text: 'Перед `variant` обязательно пробельный символ, а после — `=`. Так `data-variant` и слово в тексте не пострадают.',
        code: `attrs.replace(/(\\s)variant(?==)/g, '$1intent')`,
      },
    ],
    mistakes: [
      'Заменить `variant=` по всему файлу: заденет объекты, строки и чужие компоненты.',
      'Игнорировать алиасы импорта: `Badge as Tag` в коде называется `Tag`.',
      'Искать конец тега по первому `>`: `onClick={() => ...}` оборвёт разбор. Именно поэтому настоящие codemod-ы работают через AST, а не через регулярки.',
    ],
  },
  hints: [
    'Сначала собери множество локальных имён из `import { … } from "pkg"`, учитывая `X as Y`.',
    'Для тегов используй replace с функцией: если имя тега не в множестве, возвращай исходный текст.',
    'Внутри атрибутов заменяй `(\\s)variant(?==)` на `$1intent`: пробел впереди защитит `data-variant`.',
  ],
});

export const semverQuiz = quiz({
  id: 'ds-semver-breaking',
  level: 'M',
  question: 'Какие изменения библиотеки компонентов потребуют major-версии (ломают потребителей)?',
  options: [
    { text: 'У Button появился обязательный проп `label`', correct: true, explain: 'Существующий код без этого пропа перестанет проходить проверку типов и сломается в рантайме.' },
    { text: 'peerDependencies: react поменялся с ^18 на ^19 (18 больше не поддерживается)', correct: true, explain: 'Потребитель на React 18 больше не может обновиться на эту версию без обновления React: это часть контракта.' },
    { text: 'Из индекса убрали экспорт `Tooltip`', correct: true, explain: 'Любой `import { Tooltip }` перестанет работать. Удаление публичного API — классический breaking change.' },
    { text: 'Добавили новый компонент `Tabs` и экспорт `Tabs`', explain: 'Это minor: новый API, старый код работает как раньше.' },
    { text: 'У Button появился необязательный проп `loading`', explain: 'Необязательный проп с безопасным значением по умолчанию — minor.' },
    { text: 'Исправили обрезанное кольцо фокуса у Input', explain: 'Исправление ошибки без изменения API — patch.' },
  ],
});
