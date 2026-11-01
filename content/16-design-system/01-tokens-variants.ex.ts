import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from '../02-ts/helpers';

export const resolveTokens = exercise({
  id: 'ds-resolve-tokens',
  title: '🔧 Разрешение ссылок между токенами',
  level: 'S',
  starter: `
// resolveTokens(tokens) → новый объект, где все ссылки заменены значениями
// tokens: плоский объект { 'gray.900': '#0f172a', 'color.fg': '{gray.900}', 'button.fg': '{color.fg}' }
// - значение целиком из одной ссылки '{a.b}' → значение токена a.b (тип сохраняется: число остаётся числом)
// - ссылки внутри строки: '1px solid {color.border}' → '1px solid #e2e8f0'
// - цепочки любой длины: button.fg → color.fg → gray.900
// - ссылка на несуществующий токен → Error, в сообщении имя ссылки и токен, где она встретилась
// - цикл (a → b → a) → Error с путём через ' → ', например 'Цикл: a → b → a'
function resolveTokens(tokens) {
  return { ...tokens };
}
`,
  solution: `
const WHOLE = /^\\{([^}]+)\\}$/;
const ANY = /\\{([^}]+)\\}/g;

function resolveTokens(tokens) {
  const out = {};

  // path — цепочка токенов, через которую мы сюда пришли (для циклов и сообщений)
  const resolve = (name, path) => {
    if (name in out) return out[name];
    if (path.includes(name)) throw new Error('Цикл: ' + [...path, name].join(' → '));
    if (!(name in tokens)) throw new Error('Неизвестный токен {' + name + '} в ' + path[path.length - 1]);

    const raw = tokens[name];
    const next = [...path, name];
    let value = raw;
    if (typeof raw === 'string') {
      const whole = raw.match(WHOLE);
      value = whole
        ? resolve(whole[1], next)
        : raw.replace(ANY, (_, ref) => String(resolve(ref, next)));
    }
    out[name] = value;
    return value;
  };

  for (const name of Object.keys(tokens)) resolve(name, []);
  return out;
}
`,
  tests: `
it('примитивы остаются как есть', () => {
  expect(resolveTokens({ 'gray.900': '#0f172a', 'space.4': 16 })).toEqual({ 'gray.900': '#0f172a', 'space.4': 16 });
});
it('цепочка ссылок', () => {
  const r = resolveTokens({ 'button.fg': '{color.fg}', 'color.fg': '{gray.900}', 'gray.900': '#0f172a' });
  expect(r).toEqual({ 'button.fg': '#0f172a', 'color.fg': '#0f172a', 'gray.900': '#0f172a' });
});
it('ссылка целиком сохраняет тип', () => {
  expect(resolveTokens({ 'space.4': 16, 'space.inset': '{space.4}' })['space.inset']).toBe(16);
});
it('ссылки внутри строки', () => {
  const r = resolveTokens({
    'gray.200': '#e2e8f0',
    'color.border': '{gray.200}',
    'border.default': '1px solid {color.border}',
    'space.2': 8,
    'space.4': 16,
    'padding.button': '{space.2} {space.4}',
  });
  expect(r['border.default']).toBe('1px solid #e2e8f0');
  expect(r['padding.button']).toBe('8 16');
});
it('неизвестная ссылка — ошибка с именами', () => {
  expect(() => resolveTokens({ 'color.fg': '{gray.999}' })).toThrow(/gray\\.999[\\s\\S]*color\\.fg/);
});
it('цикл — ошибка с путём', () => {
  expect(() => resolveTokens({ a: '{b}', b: '{a}' })).toThrow('Цикл: a → b → a');
  expect(() => resolveTokens({ x: '1px {x}' })).toThrow('Цикл: x → x');
});
it('исходный объект не меняется', () => {
  const tokens = { a: '{b}', b: 1 };
  resolveTokens(tokens);
  expect(tokens).toEqual({ a: '{b}', b: 1 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем ссылки',
        text: 'Семантический токен `color.fg` не хранит цвет — он **указывает** на примитив `gray.900`. Сменили палитру — изменились все роли. Так устроены формат W3C Design Tokens, Style Dictionary и Figma Variables: значение `{gray.900}` — это ссылка.',
      },
      {
        title: 'Рекурсия с памятью',
        text: 'Разрешаем каждый токен функцией `resolve`. Уже посчитанные кладём в `out`: если на `color.fg` ссылаются двадцать компонентных токенов, цепочку пройдём один раз.',
        code: `if (name in out) return out[name];`,
      },
      {
        title: 'Путь ловит циклы',
        text: '`path` — токены, через которые мы пришли. Если текущий уже в пути, мы ходим по кругу. Путь же даёт понятное сообщение: в системе из тысячи токенов «цикл» без пути бесполезен.',
        code: `if (path.includes(name)) throw new Error('Цикл: ' + [...path, name].join(' → '));
if (!(name in tokens)) throw new Error('Неизвестный токен {' + name + '} в ' + path[path.length - 1]);`,
      },
      {
        title: 'Целиком или внутри строки',
        text: 'Если значение — ровно одна ссылка, возвращаем значение как есть (число 16 останется числом). Иначе заменяем каждую ссылку внутри строки — так собираются составные значения вроде `1px solid {color.border}`.',
        code: `const whole = raw.match(WHOLE);
value = whole
  ? resolve(whole[1], next)
  : raw.replace(ANY, (_, ref) => String(resolve(ref, next)));`,
      },
    ],
    mistakes: [
      'Заменять ссылки один раз, без рекурсии — цепочка `button.fg → color.fg → gray.900` даст `{gray.900}` в результате.',
      'Защищаться от циклов счётчиком глубины — работает, но сообщение «превышена глубина» не говорит, где ошибка.',
      'Всегда делать `replace` — число превращается в строку `"16"`, и арифметика в теме ломается.',
    ],
  },
  hints: [
    'Напиши рекурсивную `resolve(name, path)` и кэшируй результат в объекте `out`.',
    'Перед разрешением проверь: `name` уже в `path` — цикл; `name` нет в tokens — неизвестная ссылка.',
    'Регэксп `/^\\{([^}]+)\\}$/` — значение целиком из ссылки; `/\\{([^}]+)\\}/g` — ссылки внутри строки.',
  ],
});

export const toCssVars = exercise({
  id: 'ds-to-css-vars',
  title: 'Токены → CSS-переменные с темами',
  level: 'M',
  starter: `
// toCssVars(tokens, themes = {}) → строка CSS
// - имя: точки → дефисы, префикс --: 'color.fg' → '--color-fg'
// - ссылки НЕ разрешаются, а становятся var(): '{gray.900}' → 'var(--gray-900)',
//   и внутри строки тоже: '1px solid {color.border}' → '1px solid var(--color-border)'
// - базовые токены — в блоке ':root', порядок — как в объекте
// - каждая тема: блок '[data-theme="<имя>"]' ТОЛЬКО с теми токенами, что отличаются от базы;
//   если отличий нет — блок не выводится
// - формат: строка селектора + ' {', строки '  --имя: значение;', строка '}'; строки через \\n, без \\n в конце
function toCssVars(tokens, themes = {}) {
  return Object.entries(tokens)
    .map(([name, value]) => name + ': ' + value)
    .join('\\n');
}
`,
  solution: `
const varName = (name) => '--' + name.replace(/\\./g, '-');
const toValue = (value) => String(value).replace(/\\{([^}]+)\\}/g, (_, ref) => 'var(' + varName(ref) + ')');

function block(selector, entries) {
  return [selector + ' {', ...entries.map(([name, value]) => '  ' + varName(name) + ': ' + toValue(value) + ';'), '}'];
}

function toCssVars(tokens, themes = {}) {
  const lines = block(':root', Object.entries(tokens));
  for (const [theme, overrides] of Object.entries(themes)) {
    const changed = Object.entries(overrides).filter(([name, value]) => tokens[name] !== value);
    if (changed.length) lines.push(...block('[data-theme="' + theme + '"]', changed));
  }
  return lines.join('\\n');
}
`,
  tests: `
const NL = String.fromCharCode(10);
const lines = (css) => css.split(NL);

it('имена и значения', () => {
  expect(lines(toCssVars({ 'gray.900': '#0f172a', 'space.4': '16px' }))).toEqual([
    ':root {',
    '  --gray-900: #0f172a;',
    '  --space-4: 16px;',
    '}',
  ]);
});
it('ссылки становятся var()', () => {
  expect(lines(toCssVars({ 'color.fg': '{gray.900}', 'border.default': '1px solid {color.border}' }))).toEqual([
    ':root {',
    '  --color-fg: var(--gray-900);',
    '  --border-default: 1px solid var(--color-border);',
    '}',
  ]);
});
it('тема — только отличия', () => {
  const css = toCssVars(
    { 'color.bg': '{gray.50}', 'color.fg': '{gray.900}', 'color.primary': '{brand.600}' },
    { dark: { 'color.bg': '{gray.950}', 'color.fg': '{gray.50}', 'color.primary': '{brand.600}' } },
  );
  expect(lines(css)).toEqual([
    ':root {',
    '  --color-bg: var(--gray-50);',
    '  --color-fg: var(--gray-900);',
    '  --color-primary: var(--brand-600);',
    '}',
    '[data-theme="dark"] {',
    '  --color-bg: var(--gray-950);',
    '  --color-fg: var(--gray-50);',
    '}',
  ]);
});
it('тема без отличий не выводится', () => {
  expect(toCssVars({ a: '1' }, { dark: { a: '1' } })).toBe([':root {', '  --a: 1;', '}'].join(NL));
});
it('числа', () => {
  expect(lines(toCssVars({ 'z.modal': 100 }))[1]).toBe('  --z-modal: 100;');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему var(), а не значения',
        text: 'Если подставить готовые цвета, тёмной теме придётся переопределять **все** переменные, включая компонентные. А с `--color-fg: var(--gray-900)` браузер разрешает ссылку сам при каждом использовании: тема переопределяет только семантический слой, и компоненты подхватывают его автоматически.',
      },
      {
        title: 'Имя и значение',
        text: 'Две маленькие функции: точку меняем на дефис, ссылку — на `var()`. Регэксп с флагом `g` заменяет все ссылки в строке.',
        code: `const varName = (name) => '--' + name.replace(/\\./g, '-');
const toValue = (value) => String(value).replace(/\\{([^}]+)\\}/g, (_, ref) => 'var(' + varName(ref) + ')');`,
      },
      {
        title: 'Блок — массив строк',
        text: 'Собираем строки массивом и склеиваем один раз в конце — так проще не ошибиться с переводами строк.',
        code: `function block(selector, entries) {
  return [selector + ' {', ...entries.map(([name, value]) => '  ' + varName(name) + ': ' + toValue(value) + ';'), '}'];
}`,
      },
      {
        title: 'Тема — только разница',
        text: 'Переменные наследуются: всё, что тема не переопределила, берётся из `:root`. Поэтому в блок темы попадают только отличия, а пустой блок не выводим.',
        code: `const changed = Object.entries(overrides).filter(([name, value]) => tokens[name] !== value);
if (changed.length) lines.push(...block('[data-theme="' + theme + '"]', changed));`,
      },
    ],
    mistakes: [
      'Разрешать ссылки до генерации CSS — тема перестаёт каскадироваться, и каждый компонентный токен приходится дублировать.',
      '`replace` без флага `g` — заменится только первая ссылка в составном значении.',
      'Дублировать в теме все токены — CSS растёт, а при правке базы легко забыть тему.',
    ],
  },
  hints: [
    'Две функции: `varName(name)` и `toValue(value)` с `replace(/\\{([^}]+)\\}/g, …)`.',
    'Собери массив строк: блок `:root`, затем для каждой темы — отфильтрованные отличия.',
  ],
});

export const themeQuiz = quiz({
  id: 'ds-theme-layer',
  level: 'M',
  question: 'В системе три слоя: примитивы (gray.900), семантика (color.fg) и компонентные токены (button.fg). Что должна переопределять тёмная тема?',
  options: [
    {
      text: 'Только семантический слой: color.fg начинает указывать на gray.50',
      correct: true,
      explain: 'Семантика описывает роли («основной текст»), и в тёмной теме роли остаются теми же, меняется только цвет. Компонентные токены ссылаются на семантику и подстраиваются сами.',
    },
    { text: 'Примитивы: gray.900 становится светлым', explain: 'Тогда «gray.900» перестаёт значить «самый тёмный серый», и все места, где примитив использован напрямую (графики, иллюстрации), ломаются непредсказуемо.' },
    { text: 'Компонентные токены каждого компонента', explain: 'Работает, но это сотни переопределений и новый компонент без тёмной темы «по умолчанию». Слой семантики придуман именно для того, чтобы этого избежать.' },
    { text: 'Ничего: достаточно filter: invert(1) на html', explain: 'Инвертирует и картинки, и бренд-цвета, ломает контраст и тени. Тёмная тема — это отдельный набор решений, а не негатив.' },
  ],
});

export const cva = exercise({
  id: 'ds-mini-cva',
  title: '🔧 Свой cva: варианты компонента',
  level: 'S',
  starter: `
// cva(base, { variants, compoundVariants, defaultVariants }) → (props) => строка классов
// Порядок классов: base, затем варианты в порядке ключей variants, затем подходящие compoundVariants,
// затем props.class и props.className. Пустые строки и undefined пропускаются, классы через пробел.
// - значение варианта: props[name], если не undefined, иначе defaultVariants[name]
// - null — вариант выключен (даже если есть значение по умолчанию)
// - булевы варианты: ключи 'true' / 'false' в конфиге, в props — true / false
// - compoundVariants: [{ intent: 'danger', size: ['md', 'lg'], class: '…' }] — подходит, если ВСЕ условия
//   совпали с выбранными значениями (с учётом значений по умолчанию); значение условия может быть массивом
function cva(base, config = {}) {
  return (props = {}) => {
    const classes = [base];
    for (const name of Object.keys(config.variants ?? {})) {
      classes.push(config.variants[name][props[name]]);
    }
    return classes.join(' ');
  };
}
`,
  solution: `
function cva(base, config = {}) {
  const { variants = {}, compoundVariants = [], defaultVariants = {} } = config;

  return (props = {}) => {
    const classes = [base];
    const chosen = {}; // имя варианта → выбранный ключ-строка

    for (const name of Object.keys(variants)) {
      const value = props[name] !== undefined ? props[name] : defaultVariants[name];
      if (value === null || value === undefined) continue;
      const key = String(value); // true → 'true'
      chosen[name] = key;
      classes.push(variants[name][key]);
    }

    for (const { class: cls, className, ...when } of compoundVariants) {
      const matches = Object.entries(when).every(([name, expected]) =>
        (Array.isArray(expected) ? expected : [expected]).some((v) => String(v) === chosen[name]),
      );
      if (matches) classes.push(cls, className);
    }

    classes.push(props.class, props.className);
    return classes.filter(Boolean).join(' ');
  };
}
`,
  tests: `
const button = cva('btn', {
  variants: {
    intent: { primary: 'bg-primary', danger: 'bg-danger', ghost: 'bg-transparent' },
    size: { sm: 'h-8', md: 'h-10', lg: 'h-12' },
    fullWidth: { true: 'w-full', false: '' },
  },
  compoundVariants: [
    { intent: 'danger', size: 'lg', class: 'uppercase' },
    { intent: 'ghost', fullWidth: true, className: 'justify-start' },
    { intent: ['primary', 'danger'], size: 'sm', class: 'text-sm' },
  ],
  defaultVariants: { intent: 'primary', size: 'md', fullWidth: false },
});

it('значения по умолчанию', () => {
  expect(button()).toBe('btn bg-primary h-10');
});
it('выбранные варианты', () => {
  expect(button({ intent: 'danger', size: 'sm' })).toBe('btn bg-danger h-8 text-sm');
});
it('булев вариант', () => {
  expect(button({ fullWidth: true })).toBe('btn bg-primary h-10 w-full');
});
it('compound учитывает значения по умолчанию', () => {
  expect(button({ intent: 'danger', size: 'lg' })).toBe('btn bg-danger h-12 uppercase');
  expect(button({ intent: 'ghost', fullWidth: true })).toBe('btn bg-transparent h-10 w-full justify-start');
});
it('compound с массивом значений', () => {
  expect(button({ size: 'sm' })).toBe('btn bg-primary h-8 text-sm');
  expect(button({ intent: 'ghost', size: 'sm' })).toBe('btn bg-transparent h-8');
});
it('null выключает вариант', () => {
  expect(button({ size: null })).toBe('btn bg-primary');
});
it('undefined — значит по умолчанию', () => {
  expect(button({ size: undefined })).toBe('btn bg-primary h-10');
});
it('class и className в конце', () => {
  expect(button({ class: 'mt-2', className: 'shadow' })).toBe('btn bg-primary h-10 mt-2 shadow');
});
it('без конфига', () => {
  expect(cva('box')()).toBe('box');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что решает cva',
        text: 'Без него варианты кнопки — цепочка тернарников в `className`, и каждый компонент делает это по-своему. cva (class-variance-authority) описывает варианты **данными**: какие оси есть, что по умолчанию, какие комбинации особые. Из того же конфига выводятся типы пропсов.',
      },
      {
        title: 'Выбор значения',
        text: '`undefined` значит «не передали» — берём значение по умолчанию. `null` — «явно без варианта». `String(value)` превращает `true` в ключ `"true"`: в объекте конфига ключи всегда строки.',
        code: `const value = props[name] !== undefined ? props[name] : defaultVariants[name];
if (value === null || value === undefined) continue;
const key = String(value);
chosen[name] = key;
classes.push(variants[name][key]);`,
      },
      {
        title: 'Составные варианты',
        text: 'Отделяем классы от условий деструктуризацией с rest. Условие подходит, если совпали **все** поля, а массив значит «любое из». Сравниваем с `chosen` — там уже учтены значения по умолчанию.',
        code: `for (const { class: cls, className, ...when } of compoundVariants) {
  const matches = Object.entries(when).every(([name, expected]) =>
    (Array.isArray(expected) ? expected : [expected]).some((v) => String(v) === chosen[name]),
  );
  if (matches) classes.push(cls, className);
}`,
      },
      {
        title: 'Сборка',
        text: 'Классы пользователя идут **последними**: при слиянии через twMerge (следующая задача) они побеждают классы варианта. `filter(Boolean)` убирает пустые строки (`false: ""`) и undefined.',
        code: `classes.push(props.class, props.className);
return classes.filter(Boolean).join(' ');`,
      },
    ],
    mistakes: [
      '`props[name] ?? defaultVariants[name]` — тогда `null` тоже заменится значением по умолчанию, и вариант нельзя выключить.',
      'Сравнивать compound-условия с `props`, а не с выбранными значениями, — `{ intent: "danger", size: "lg" }` не сработает, если size пришёл по умолчанию.',
      'Забыть `String(value)` — `variants.fullWidth[true]` работает (ключ приводится к строке), но сравнение `true === "true"` в compound — нет.',
    ],
  },
  hints: [
    'Для каждого варианта выбери значение: props, если не undefined, иначе default; null — пропустить.',
    'Запомни выбранные ключи-строки в объекте `chosen` — по нему проверяй compoundVariants.',
    '`{ class: cls, className, ...when }` — rest-деструктуризация отделит условия от классов.',
  ],
});

export const mergeClasses = exercise({
  id: 'ds-merge-classes',
  title: 'cn: слияние классов без конфликтов',
  level: 'M',
  starter: `
// Группы конфликтующих утилит (упрощённо, как в tailwind-merge)
const GROUPS = [
  [/^px-/, 'px'], [/^py-/, 'py'], [/^p-/, 'p'], [/^h-/, 'h'], [/^w-/, 'w'],
  [/^text-(xs|sm|base|lg|xl)$/, 'text-size'], [/^text-/, 'text-color'],
  [/^bg-/, 'bg'], [/^rounded/, 'rounded'], [/^font-/, 'font-weight'], [/^justify-/, 'justify'],
  [/^(flex|inline-flex|block|grid|hidden)$/, 'display'],
];
// groupOf('hover:bg-red') → 'hover:bg' (модификатор — часть группы); неизвестный класс → null
function groupOf(cls) {
  const i = cls.lastIndexOf(':');
  const base = cls.slice(i + 1);
  const g = GROUPS.find(([re]) => re.test(base));
  return g ? cls.slice(0, i + 1) + g[1] : null;
}

// cn(...inputs) → строка
// - inputs: строки (несколько классов через пробелы), массивы, объекты { класс: условие }, falsy — пропуск
// - из каждой группы остаётся ПОСЛЕДНИЙ класс, на месте своего последнего появления
// - неизвестные классы сохраняются, точные повторы — один раз (последнее вхождение)
function cn(...inputs) {
  return inputs.filter(Boolean).join(' ');
}
`,
  solution: `
const GROUPS = [
  [/^px-/, 'px'], [/^py-/, 'py'], [/^p-/, 'p'], [/^h-/, 'h'], [/^w-/, 'w'],
  [/^text-(xs|sm|base|lg|xl)$/, 'text-size'], [/^text-/, 'text-color'],
  [/^bg-/, 'bg'], [/^rounded/, 'rounded'], [/^font-/, 'font-weight'], [/^justify-/, 'justify'],
  [/^(flex|inline-flex|block|grid|hidden)$/, 'display'],
];
function groupOf(cls) {
  const i = cls.lastIndexOf(':');
  const base = cls.slice(i + 1);
  const g = GROUPS.find(([re]) => re.test(base));
  return g ? cls.slice(0, i + 1) + g[1] : null;
}

// clsx: всё в плоский список классов
function collect(input, list) {
  if (!input) return;
  if (Array.isArray(input)) input.forEach((x) => collect(x, list));
  else if (typeof input === 'object') {
    for (const [cls, on] of Object.entries(input)) if (on) list.push(cls);
  } else list.push(...String(input).split(/\\s+/).filter(Boolean));
}

function cn(...inputs) {
  const list = [];
  inputs.forEach((x) => collect(x, list));

  // идём с конца: первый встреченный класс группы — победитель
  const seen = new Set();
  const kept = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const cls = list[i];
    const key = groupOf(cls) ?? 'class:' + cls;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(cls);
  }
  return kept.reverse().join(' ');
}
`,
  tests: `
it('последний в группе побеждает', () => {
  expect(cn('px-4 py-2 bg-primary', 'px-8')).toBe('py-2 bg-primary px-8');
});
it('размер и цвет текста — разные группы', () => {
  expect(cn('text-sm text-fg', 'text-lg')).toBe('text-fg text-lg');
  expect(cn('text-fg', 'text-danger')).toBe('text-danger');
});
it('модификаторы — отдельные группы', () => {
  expect(cn('bg-primary hover:bg-primary-dark', 'bg-danger')).toBe('hover:bg-primary-dark bg-danger');
  expect(cn('hover:bg-a', 'hover:bg-b')).toBe('hover:bg-b');
});
it('falsy, массивы и объекты', () => {
  expect(cn('btn', false, null, undefined, ['h-10', ['w-full']], { 'opacity-50': true, 'cursor-wait': false })).toBe(
    'btn h-10 w-full opacity-50',
  );
});
it('неизвестные классы сохраняются, повторы — один раз', () => {
  expect(cn('btn shadow', 'shadow ring')).toBe('btn shadow ring');
});
it('лишние пробелы', () => {
  expect(cn('  px-2   h-8 ', '')).toBe('px-2 h-8');
});
it('display', () => {
  expect(cn('inline-flex items-center', 'hidden')).toBe('items-center hidden');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему конфликт',
        text: 'Кнопка задаёт `px-4`, пользователь передал `className="px-8"`. В строке оба класса, и победит не последний, а тот, что **позже в CSS-файле** — порядок атрибута class на каскад не влияет. Поэтому `cn = twMerge(clsx(...))` убирает проигравший класс ещё до рендера.',
      },
      {
        title: 'Сначала clsx',
        text: 'Приводим всё к плоскому списку: строки режем по пробелам, массивы обходим рекурсивно, из объектов берём ключи с истинным значением.',
        code: `function collect(input, list) {
  if (!input) return;
  if (Array.isArray(input)) input.forEach((x) => collect(x, list));
  else if (typeof input === 'object') {
    for (const [cls, on] of Object.entries(input)) if (on) list.push(cls);
  } else list.push(...String(input).split(/\\s+/).filter(Boolean));
}`,
      },
      {
        title: 'Потом слияние с конца',
        text: 'Идём справа налево: первый класс группы, который встретили, — последний в исходной строке, он и побеждает. Остальные из той же группы пропускаем. Неизвестный класс — сам себе группа, поэтому точные повторы тоже схлопываются.',
        code: `for (let i = list.length - 1; i >= 0; i--) {
  const cls = list[i];
  const key = groupOf(cls) ?? 'class:' + cls;
  if (seen.has(key)) continue;
  seen.add(key);
  kept.push(cls);
}
return kept.reverse().join(' ');`,
      },
      {
        title: 'Чего здесь нет',
        text: 'Настоящий tailwind-merge знает сотни групп и **частичные** конфликты: `p-4` после `px-2` убирает `px-2`, а `px-2` после `p-4` оставляет оба. Он также понимает произвольные значения `px-[13px]` и порядок модификаторов. Идея та же — группа и «последний побеждает».',
      },
    ],
    mistakes: [
      'Просто склеивать строки — исход зависит от порядка правил в CSS, а не от того, что передал пользователь.',
      'Удалять повторы по полному имени без групп — `px-4` и `px-8` не считаются конфликтом.',
      'Не учитывать модификатор — `hover:bg-x` удалит обычный `bg-y`, и кнопка потеряет фон.',
    ],
  },
  hints: [
    'Сначала собери плоский список классов (как clsx), потом сливай.',
    'Иди с конца и запоминай группы в Set: класс, чья группа уже встречалась, пропускай.',
    'Ключ для неизвестных классов — сам класс, например `"class:" + cls`.',
  ],
});

export const variantProps = exercise({
  id: 'ds-variant-props',
  title: 'VariantProps: типы пропсов из конфига вариантов',
  env: 'types',
  level: 'S',
  starter: `
// VariantProps<C>: C — конфиг вида { variants: { intent: { primary: '…', danger: '…' }, fullWidth: { true: '…', false: '…' } } }
// → { intent?: 'primary' | 'danger' | null; fullWidth?: boolean | null }
// - каждый вариант — необязательный проп
// - тип значения — ключи объекта варианта; ключи 'true' и 'false' превращаются в boolean
// - плюс null (вариант выключен)
// - если variants нет — {}
type VariantProps<C> = any;
`,
  solution: `
type StringToBoolean<T> = T extends 'true' | 'false' ? boolean : T;

type VariantProps<C> = C extends { variants: infer V }
  ? { [K in keyof V]?: StringToBoolean<keyof V[K]> | null }
  : {};
`,
  tests: `const config = {
  variants: {
    intent: { primary: 'bg-primary', danger: 'bg-danger' },
    size: { sm: 'h-8', lg: 'h-12' },
    fullWidth: { true: 'w-full', false: '' },
  },
};

type cases = [
  Expect<Equal<VariantProps<typeof config>, { intent?: 'primary' | 'danger' | null; size?: 'sm' | 'lg' | null; fullWidth?: boolean | null }>>,
  Expect<Equal<VariantProps<{ variants: { on: { true: 'x' } } }>, { on?: boolean | null }>>,
  Expect<Equal<VariantProps<{}>, {}>>,
];

declare function button(props?: VariantProps<typeof config>): string;
button({ intent: 'danger', fullWidth: true });
button({ size: null });
// @ts-expect-error — такого варианта нет
button({ intent: 'warning' });
// @ts-expect-error — булев вариант не принимает строку
button({ fullWidth: 'yes' });
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      {
        title: 'Один источник правды',
        text: 'Варианты уже описаны в конфиге cva. Если руками писать `type ButtonProps = { intent?: "primary" | "danger" }`, при добавлении варианта легко забыть тип. `VariantProps<typeof button>` выводит пропсы из конфига — именно так делает настоящий cva.',
      },
      {
        title: 'Достаём variants',
        text: '`infer V` вытаскивает тип объекта variants. Если поля нет — пустой объект.',
        code: `type VariantProps<C> = C extends { variants: infer V } ? … : {};`,
      },
      {
        title: 'Ключи вариантов — значения пропа',
        text: 'Mapped type с `?` делает каждый вариант необязательным. `keyof V[K]` — ключи объекта варианта: для intent это `"primary" | "danger"`.',
        code: `{ [K in keyof V]?: StringToBoolean<keyof V[K]> | null }`,
      },
      {
        title: 'Булевы варианты',
        text: 'Ключи объекта — строки, а пользователю удобнее `fullWidth={true}`. Условный тип **дистрибутивен** по объединению: `"true" | "false"` по отдельности превращается в `boolean`, а другие ключи остаются как есть.',
        code: `type StringToBoolean<T> = T extends 'true' | 'false' ? boolean : T;`,
      },
    ],
    mistakes: [
      '`keyof V[K]` без StringToBoolean — проп `fullWidth` будет типа `"true" | "false"`, и `fullWidth={true}` не скомпилируется.',
      'Забыть `?` — все варианты станут обязательными, хотя у них есть значения по умолчанию.',
      'Забыть `| null` — нельзя явно выключить вариант, хотя рантайм cva это поддерживает.',
    ],
  },
  hints: [
    'Вытащи variants через `C extends { variants: infer V } ? … : {}`.',
    'Mapped type: `{ [K in keyof V]?: … }`, значение — `keyof V[K]`.',
    'Вспомогательный `StringToBoolean<T>` превратит `"true" | "false"` в boolean.',
  ],
});
