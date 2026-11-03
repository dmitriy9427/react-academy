import { exercise, lab, quiz } from '../../src/data/types';

// Общие помощники. Через String.raw. Внутрь нельзя: обратные кавычки и ${.

const GLOB_HELPERS = String.raw`
// ---- ГОТОВО, менять не нужно ----
// globToRegExp('src/**/*.{js,ts}') → регулярка, которая совпадает с путём целиком: 'src/a.js', 'src/x/y/b.ts'.
// Что понимает:
//   '*'    — любые символы КРОМЕ '/' (то есть в пределах одного имени папки или файла);
//   '**/'  — любое число папок, в том числе ноль ('**/a.js' подходит и 'a.js', и 'x/y/a.js');
//   '**'   — в конце шаблона: всё, что глубже ('src/**' подходит 'src/a.js' и 'src/x/y.js');
//   '?'    — ровно один символ, кроме '/';
//   '{a,b}' — «a или b» (без вложенных скобок).
// Остальные символы значат сами себя ('.' — это именно точка).
function globToRegExp(glob) {
  let re = '';
  let inBraces = false;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else if (c === '{') { re += '(?:'; inBraces = true; }
    else if (c === '}') { re += ')'; inBraces = false; }
    else if (c === ',' && inBraces) re += '|';
    else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
}
// ---- конец готового ----
`;

const NORMALIZE_RULE = String.raw`
// ---- ГОТОВО, менять не нужно (вы написали это в предыдущей задаче) ----
// normalizeRule('error') → [2]; normalizeRule(['warn', { allow: ['error'] }]) → [1, { allow: ['error'] }]
function normalizeRule(value) {
  const entry = Array.isArray(value) ? value : [value];
  const levels = { off: 0, warn: 1, error: 2, 0: 0, 1: 1, 2: 2 };
  if (!Object.prototype.hasOwnProperty.call(levels, entry[0])) throw new Error('Invalid severity: ' + entry[0]);
  return [levels[entry[0]], ...entry.slice(1)];
}
// matchesAny(['src/**/*.js', '*.md'], 'src/a/b.js') → true: подходит ли путь под какой-то шаблон из списка.
function matchesAny(patterns, path) {
  return patterns.some((p) => globToRegExp(p).test(path));
}
// isIgnoredGlobally(['dist/', 'src/*'], 'src/x/y.js') → true. Так проверяются ГЛОБАЛЬНЫЕ ignores: ESLint смотрит не только
// на путь файла, но и на пути всех его папок ('src', 'src/x'): если папка подошла, всё внутри неё отброшено.
// Поэтому 'src/*' скрывает и 'src/x/y.js' (папка 'src/x' подошла), а 'dist/' — шаблон с '/' на конце — подходит только папкам.
function isIgnoredGlobally(patterns, path) {
  const parts = path.split('/');
  return patterns.some((p) => {
    const dirOnly = p.endsWith('/');
    const re = globToRegExp(dirOnly ? p.slice(0, -1) : p);
    for (let i = 1; i <= parts.length; i++) {
      if (dirOnly && i === parts.length) break;
      if (re.test(parts.slice(0, i).join('/'))) return true;
    }
    return false;
  });
}
// ---- конец готового ----
`;

// ---------------------------------------------------------------------------
// 1. normalizeRule (J)
// ---------------------------------------------------------------------------

export const normalizeRuleExercise = exercise({
  id: 'quality-normalize-rule',
  title: 'normalizeRule: запись правила ESLint в одну форму',
  level: 'J',
  starter: String.raw`
// В eslint.config.js одно и то же правило можно записать по-разному:
//   'no-console': 'warn'                       — словом;
//   'no-console': 1                            — числом (0 — выключено, 1 — предупреждение, 2 — ошибка);
//   'no-console': ['error', { allow: ['warn'] }] — массивом: первым идёт уровень, дальше настройки правила.
// normalizeRule(value) приводит любую запись к массиву [числовой уровень, ...настройки]:
//   'off' → [0],  'warn' → [1],  'error' → [2],  2 → [2],
//   ['warn'] → [1],  ['error', 'always', { x: 1 }] → [2, 'always', { x: 1 }].
// Неизвестный уровень ('fatal', 3, 'ERROR') — throw new Error('Invalid severity: fatal') (с самим значением в конце).
function normalizeRule(value) {
  return [];
}
`,
  solution: String.raw`
function normalizeRule(value) {
  const entry = Array.isArray(value) ? value : [value];
  const levels = { off: 0, warn: 1, error: 2, 0: 0, 1: 1, 2: 2 };
  if (!Object.prototype.hasOwnProperty.call(levels, entry[0])) throw new Error('Invalid severity: ' + entry[0]);
  return [levels[entry[0]], ...entry.slice(1)];
}
`,
  tests: String.raw`
it('слова превращаются в числа', () => {
  expect(normalizeRule('off')).toEqual([0]);
  expect(normalizeRule('warn')).toEqual([1]);
  expect(normalizeRule('error')).toEqual([2]);
});

it('числа остаются числами', () => {
  expect(normalizeRule(0)).toEqual([0]);
  expect(normalizeRule(1)).toEqual([1]);
  expect(normalizeRule(2)).toEqual([2]);
});

it('массив: уровень становится числом, настройки сохраняются как есть', () => {
  expect(normalizeRule(['warn'])).toEqual([1]);
  expect(normalizeRule(['error', { allow: ['warn'] }])).toEqual([2, { allow: ['warn'] }]);
  expect(normalizeRule([2, 'always', { x: 1 }])).toEqual([2, 'always', { x: 1 }]);
});

it('не меняет входной массив', () => {
  const input = ['warn', { a: 1 }];
  normalizeRule(input);
  expect(input).toEqual(['warn', { a: 1 }]);
});

it('неизвестный уровень — ошибка со значением', () => {
  expect(() => normalizeRule('fatal')).toThrow('Invalid severity: fatal');
  expect(() => normalizeRule(3)).toThrow('Invalid severity: 3');
  expect(() => normalizeRule(['ERROR'])).toThrow('Invalid severity: ERROR');
});

it('«toString», «constructor» и прочие имена из прототипа уровнем не считаются', () => {
  expect(() => normalizeRule('toString')).toThrow('Invalid severity');
  expect(() => normalizeRule('constructor')).toThrow('Invalid severity');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это нужно', text: 'ESLint принимает правило в нескольких записях, а чтобы сравнивать и сливать конфигурации (следующая задача), удобно иметь одну форму. Так делает и сам ESLint: команда `eslint --print-config файл` печатает правила уже в виде `"no-console": [1]`.' },
      { title: 'Приведите к массиву', text: 'Если пришло не массив (`"warn"` или `1`), оберните в массив из одного элемента. Теперь первый элемент — всегда уровень, остальное — настройки.', code: 'const entry = Array.isArray(value) ? value : [value];' },
      { title: 'Переведите уровень в число', text: 'Словарь `{ off: 0, warn: 1, error: 2 }` плюс сами числа. Проверка через `hasOwnProperty`, а не `levels[x] !== undefined`: иначе `"constructor"` или `"toString"` (они есть у любого объекта) сойдут за уровень.' },
      { title: 'Соберите результат', text: 'Новый массив: числовой уровень, а за ним все настройки без изменений (`...entry.slice(1)`). Входной массив трогать нельзя.', code: 'return [levels[entry[0]], ...entry.slice(1)];' },
    ],
    mistakes: [
      'Проверять `if (!levels[entry[0]])`: уровень `off` равен нулю, и это «ложное» значение — он будет принят за ошибку.',
      'Менять `entry[0] = ...` прямо во входном массиве: конфиг пользователя окажется испорчен.',
      'Считать `"constructor"` корректным уровнем из-за обычной проверки `in` или `levels[...]`.',
    ],
  },
  hints: [
    'Сначала сделайте из любого значения массив: `Array.isArray(value) ? value : [value]`.',
    'Словарь уровней: `{ off: 0, warn: 1, error: 2, 0: 0, 1: 1, 2: 2 }`. Ключ `0` и ключ `"0"` в объекте — одно и то же, так что число 0 тоже найдётся.',
    'Спросите у словаря `Object.prototype.hasOwnProperty.call(levels, entry[0])`, чтобы не принять `"toString"`.',
  ],
});

// ---------------------------------------------------------------------------
// 2. resolveConfig (M)
// ---------------------------------------------------------------------------

const RESOLVE_CONFIG_CODE = String.raw`
function resolveConfig(configs, filePath) {
  const isGlobalIgnore = (c) =>
    c.ignores !== undefined && Object.keys(c).every((k) => k === 'ignores' || k === 'name');

  for (const c of configs) {
    if (isGlobalIgnore(c) && isIgnoredGlobally(c.ignores, filePath)) return { linted: false, reason: 'ignored' };
  }

  const rules = {};
  let known = /\.(js|mjs|cjs)$/.test(filePath);
  for (const c of configs) {
    if (isGlobalIgnore(c)) continue;
    if (c.files && !matchesAny(c.files, filePath)) continue;
    if (c.ignores && matchesAny(c.ignores, filePath)) continue;
    if (c.files && matchesAny(c.files.filter((p) => p !== '*' && !/\/\*{1,2}$/.test(p)), filePath)) known = true;
    for (const [name, value] of Object.entries(c.rules || {})) {
      const next = normalizeRule(value);
      rules[name] = next.length === 1 && rules[name] ? [next[0], ...rules[name].slice(1)] : next;
    }
  }
  if (!known) return { linted: false, reason: 'no-config' };
  return { linted: true, rules };
}
`;

export const resolveConfigExercise = exercise({
  id: 'quality-resolve-config',
  title: 'resolveConfig: какие правила ESLint получит файл',
  level: 'M',
  starter: String.raw`${GLOB_HELPERS}${NORMALIZE_RULE}
// resolveConfig(configs, filePath) — как ESLint (flat config) решает, что делать с файлом.
//   configs  — массив объектов, как в eslint.config.js: { name?, files?, ignores?, rules? };
//   filePath — путь файла от корня проекта, с '/' ('src/app.js').
// Возвращает одно из трёх:
//   { linted: false, reason: 'ignored' }    — файл попал под глобальный ignores;
//   { linted: false, reason: 'no-config' }  — ESLint не знает, что делать с таким файлом (.ts без нужного files);
//   { linted: true, rules }                 — итоговые правила: { 'no-console': [1], quotes: [2, 'single'] }.
//
// Правила:
//  1. Объект, где есть ignores и НЕТ других ключей (кроме name), — глобальный игнор: подошёл файл — он не проверяется вовсе.
//     Такие объекты проверяются первыми, порядок не важен. Подходит ли файл, решает готовая isIgnoredGlobally
//     (она учитывает и папки файла). В ЛОКАЛЬНЫХ ignores (рядом с rules или files) смотрится только путь самого файла
//     через matchesAny: папки там не считаются, а шаблон с '/' на конце ничему не подходит.
//  2. Остальные объекты применяются сверху вниз. Объект «подходит» файлу, если
//        (files нет ИЛИ файл подходит под какой-то шаблон из files) И
//        (ignores нет ИЛИ файл не подходит ни под один шаблон из ignores).
//  3. Правила подошедших объектов сливаются по имени, последний побеждает. Запись приводится normalizeRule.
//     ВАЖНО: если новая запись — только уровень (normalizeRule вернул массив из одного элемента), а у правила уже
//     были настройки, настройки остаются от прежней записи: [было 'error', 'never'] + 'warn' → [1, 'never'].
//     Запись с настройками заменяет всё целиком.
//  4. Файл проверяется, если он оканчивается на .js, .mjs или .cjs, ЛИБО подошедший объект с files содержит шаблон,
//     под который он подходит — кроме «универсальных» шаблонов: '*' и любого, что оканчивается на '/*' или '/**'
//     ('**/*', 'src/**', 'docs/*'). Они «подходят почти всему», поэтому для этого вердикта не считаются.
//     Иначе — { linted: false, reason: 'no-config' }.
function resolveConfig(configs, filePath) {
  return { linted: true, rules: {} };
}
`,
  solution: String.raw`${GLOB_HELPERS}${NORMALIZE_RULE}${RESOLVE_CONFIG_CODE}`,
  tests: String.raw`
const NO_CONSOLE = (v) => ({ rules: { 'no-console': v } });

it('объект без files подходит любому .js-файлу', () => {
  expect(resolveConfig([NO_CONSOLE('warn')], 'a.js')).toEqual({ linted: true, rules: { 'no-console': [1] } });
  expect(resolveConfig([NO_CONSOLE('warn')], 'src/deep/a.mjs')).toEqual({ linted: true, rules: { 'no-console': [1] } });
});

it('пустой конфиг: файл проверяется, правил нет', () => {
  expect(resolveConfig([], 'a.js')).toEqual({ linted: true, rules: {} });
});

it('последний объект побеждает', () => {
  const configs = [NO_CONSOLE('error'), NO_CONSOLE('off')];
  expect(resolveConfig(configs, 'a.js').rules).toEqual({ 'no-console': [0] });
});

it('files ограничивает объект: тестам можно console, остальным нельзя', () => {
  const configs = [NO_CONSOLE('error'), { files: ['**/*.test.js'], rules: { 'no-console': 'off' } }];
  expect(resolveConfig(configs, 'src/a.js').rules).toEqual({ 'no-console': [2] });
  expect(resolveConfig(configs, 'src/a.test.js').rules).toEqual({ 'no-console': [0] });
  expect(resolveConfig(configs, 'a.test.js').rules).toEqual({ 'no-console': [0] });
});

it('порядок важен: объект с files, поставленный раньше общего, проигрывает', () => {
  const configs = [{ files: ['**/*.test.js'], rules: { 'no-console': 'off' } }, NO_CONSOLE('error')];
  expect(resolveConfig(configs, 'a.test.js').rules).toEqual({ 'no-console': [2] });
});

it("шаблон '*.js' без папки подходит только файлам в корне", () => {
  const configs = [{ files: ['*.js'], rules: { semi: 'error' } }];
  expect(resolveConfig(configs, 'a.js').rules).toEqual({ semi: [2] });
  expect(resolveConfig(configs, 'src/a.js').rules).toEqual({});
});

it('локальный ignores: объект пропускается только для этих файлов', () => {
  const configs = [{ files: ['src/**/*.js'], ignores: ['src/legacy/**'], rules: { semi: 'error' } }];
  expect(resolveConfig(configs, 'src/a.js').rules).toEqual({ semi: [2] });
  expect(resolveConfig(configs, 'src/legacy/a.js')).toEqual({ linted: true, rules: {} });
});

it("глобальный ignores 'dist/' действует только на dist в корне", () => {
  const configs = [{ ignores: ['dist/'] }, NO_CONSOLE('warn')];
  expect(resolveConfig(configs, 'dist/a.js')).toEqual({ linted: false, reason: 'ignored' });
  expect(resolveConfig(configs, 'dist/x/y.js')).toEqual({ linted: false, reason: 'ignored' });
  expect(resolveConfig(configs, 'src/dist/a.js').linted).toBe(true);
});

it("глобальный ignores отбрасывает всю папку, если подошла она сама: 'src/*' скрывает и src/x/y.js", () => {
  const configs = [{ ignores: ['src/*'] }, NO_CONSOLE('warn')];
  expect(resolveConfig(configs, 'src/a.js').linted).toBe(false);
  expect(resolveConfig(configs, 'src/x/y.js').linted).toBe(false);
  expect(resolveConfig(configs, 'lib/a.js').linted).toBe(true);
});

it('а локальный ignores смотрит только на сам файл: папка src/x его не отключает', () => {
  const configs = [{ ignores: ['src/x'], rules: { semi: 'error' } }, { ignores: ['src/*'], rules: { quotes: 'error' } }];
  expect(resolveConfig(configs, 'src/x/b.js').rules).toEqual({ semi: [2], quotes: [2] });
  expect(resolveConfig(configs, 'src/a.js').rules).toEqual({ semi: [2] });
});

it("'**/dist/' игнорирует dist на любой глубине", () => {
  const configs = [{ ignores: ['**/dist/'] }, NO_CONSOLE('warn')];
  expect(resolveConfig(configs, 'dist/a.js').linted).toBe(false);
  expect(resolveConfig(configs, 'src/dist/a.js').linted).toBe(false);
  expect(resolveConfig(configs, 'src/a.js').linted).toBe(true);
});

it('объект, где ignores вместе с rules, — НЕ глобальный игнор', () => {
  const configs = [{ ignores: ['src/legacy/**'], rules: { semi: 'error' } }];
  expect(resolveConfig(configs, 'src/legacy/a.js')).toEqual({ linted: true, rules: {} });
});

it('name не мешает глобальному игнору', () => {
  const configs = [{ name: 'my/ignores', ignores: ['build/**'] }];
  expect(resolveConfig(configs, 'build/x.js')).toEqual({ linted: false, reason: 'ignored' });
});

it('только уровень сохраняет настройки прежней записи', () => {
  const configs = [{ rules: { semi: ['error', 'never'] } }, { rules: { semi: 'warn' } }];
  expect(resolveConfig(configs, 'a.js').rules).toEqual({ semi: [1, 'never'] });
});

it("уровень 'off' тоже сохраняет настройки (так eslint-config-prettier выключает правила)", () => {
  const configs = [{ rules: { quotes: ['error', 'double'] } }, { rules: { quotes: 'off' } }];
  expect(resolveConfig(configs, 'a.js').rules).toEqual({ quotes: [0, 'double'] });
});

it('запись с настройками заменяет прежние целиком', () => {
  const configs = [{ rules: { quotes: ['error', 'single', { avoidEscape: true }] } }, { rules: { quotes: ['warn', 'double'] } }];
  expect(resolveConfig(configs, 'a.js').rules).toEqual({ quotes: [1, 'double'] });
});

it('через несколько объектов: настройки живут, пока их не заменят', () => {
  const configs = [
    { rules: { semi: ['error', 'never'] } },
    { rules: { semi: 'off' } },
    { rules: { semi: 'error' } },
    { rules: { semi: ['warn', 'always'] } },
    { rules: { semi: 'error' } },
  ];
  expect(resolveConfig(configs, 'a.js').rules).toEqual({ semi: [2, 'always'] });
});

it('первое упоминание правила без настроек', () => {
  expect(resolveConfig([{ rules: { eqeqeq: 1, 'no-var': 'off' } }], 'a.js').rules).toEqual({ eqeqeq: [1], 'no-var': [0] });
});

it('.ts без files, который его упоминает, не проверяется', () => {
  const configs = [NO_CONSOLE('warn')];
  expect(resolveConfig(configs, 'src/a.ts')).toEqual({ linted: false, reason: 'no-config' });
  expect(resolveConfig(configs, 'README.md')).toEqual({ linted: false, reason: 'no-config' });
});

it("files: ['**/*.ts'] делает .ts проверяемым, а .tsx — нет", () => {
  const configs = [{ files: ['**/*.ts'], rules: { semi: 'error' } }];
  expect(resolveConfig(configs, 'a.ts')).toEqual({ linted: true, rules: { semi: [2] } });
  expect(resolveConfig(configs, 'src/b.ts').linted).toBe(true);
  expect(resolveConfig(configs, 'src/b.tsx')).toEqual({ linted: false, reason: 'no-config' });
});

it("«универсальные» шаблоны ('*', '**/*', 'src/**') не делают файл проверяемым", () => {
  const configs = [{ files: ['**/*'], rules: { semi: 'error' } }, { files: ['*'], rules: { quotes: 'error' } }];
  expect(resolveConfig(configs, 'README')).toEqual({ linted: false, reason: 'no-config' });
  expect(resolveConfig(configs, 'a.js').rules).toEqual({ semi: [2], quotes: [2] });
  const inSrc = [{ files: ['src/**'], rules: { semi: 'error' } }];
  expect(resolveConfig(inSrc, 'src/a.ts')).toEqual({ linted: false, reason: 'no-config' });
  expect(resolveConfig(inSrc, 'src/a.js').rules).toEqual({ semi: [2] });
});

it('глобальный игнор важнее всего, в том числе files', () => {
  const configs = [{ files: ['**/*.ts'], rules: { semi: 'error' } }, { ignores: ['**/*.d.ts'] }];
  expect(resolveConfig(configs, 'types/a.d.ts')).toEqual({ linted: false, reason: 'ignored' });
  expect(resolveConfig(configs, 'a.ts').linted).toBe(true);
});

it('фигурные скобки и ? в шаблонах', () => {
  const configs = [{ files: ['src/*.{js,ts}'], rules: { semi: 'error' } }, { files: ['**/a?.js'], rules: { quotes: 'error' } }];
  expect(resolveConfig(configs, 'src/a.ts').rules).toEqual({ semi: [2] });
  expect(resolveConfig(configs, 'ab.js').rules).toEqual({ quotes: [2] });
  expect(resolveConfig(configs, 'a.js').rules).toEqual({});
});

it('входной конфиг не меняется', () => {
  const configs = [{ rules: { semi: ['error', 'never'] } }, { rules: { semi: 'warn' } }];
  const copy = JSON.parse(JSON.stringify(configs));
  resolveConfig(configs, 'a.js');
  expect(configs).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Каждый, кто писал `eslint.config.js`, сталкивался с вопросами «почему правило не сработало в этой папке?» и «почему `.ts` вообще не проверяется?». Ответ всегда один и тот же алгоритм: ESLint берёт массив объектов, выбирает подходящие файлу и склеивает сверху вниз. Вы напишете именно его — после этого конфиги перестанут быть магией.' },
      { title: 'Сначала глобальные игнорирования', text: 'Объект, где из ключей только `ignores` (и необязательный `name`), — глобальный: если файл подошёл под любой шаблон, он выпадает целиком. Проверьте это до всего остального. Объект, где `ignores` рядом с `rules` или `files`, глобальным **не** считается — он лишь пропускает себя для этих файлов. Есть и тонкая разница: глобальный игнор действует на папки (подошла папка `src/x` — отброшено всё внутри), а локальный смотрит только на путь самого файла. Эту проверку делают готовые `isIgnoredGlobally` и `matchesAny`.', code: "const isGlobalIgnore = (c) =>\n  c.ignores !== undefined && Object.keys(c).every((k) => k === 'ignores' || k === 'name');" },
      { title: 'Отберите подходящие объекты', text: 'Проходите по массиву сверху вниз. Объект пропускается, если у него есть `files`, а файл под них не подошёл; или есть `ignores`, а файл под них подошёл. Всё остальное применяется. Попутно запоминайте: подошёл ли файл под «настоящий» шаблон из `files` (не «универсальный»: `*`, `**/*`, `src/**`) — это понадобится для вердикта `no-config`.' },
      { title: 'Слейте правила', text: 'Для каждой записи вызовите `normalizeRule`. Новая запись из одного элемента (только уровень) берёт настройки у прежней записи этого правила; запись с настройками заменяет всё.', code: 'rules[name] = next.length === 1 && rules[name]\n  ? [next[0], ...rules[name].slice(1)]\n  : next;' },
      { title: 'Вердикт', text: 'Файл `.js`, `.mjs`, `.cjs` проверяется всегда. Любой другой — только если какой-то подошедший объект явно назвал его в `files`. Иначе ESLint пишет «File ignored because no matching configuration was supplied», и вы возвращаете `no-config`.' },
    ],
    mistakes: [
      'Считать объект с `ignores` и `rules` глобальным игнором — тогда `ignores: ["src/legacy/**"]` рядом с правилами выключил бы ESLint для всей папки, а по правилам он лишь пропускает этот один объект.',
      'Забыть, что `files: ["*.js"]` подходит только файлам в корне: `src/a.js` не совпадёт, потому что `*` не пересекает `/`. Для «везде» нужно `**/*.js`.',
      'При слиянии просто заменять запись правила: тогда `quotes: "off"` из eslint-config-prettier стёрло бы настройки, а настоящий ESLint их сохраняет (в `--print-config` вы увидите `[0, "double"]`).',
      'Считать `files: ["src/**"]` или `["**/*"]` способом «включить все файлы»: такие «универсальные» шаблоны (`*` и всё, что оканчивается на `/*` или `/**`) ESLint намеренно не учитывает, иначе любой объект с `files` заставил бы проверять картинки и Markdown. Чтобы начать проверять `.ts`, нужен шаблон с расширением: `**/*.ts`.',
    ],
  },
  hints: [
    'Разбейте задачу на три прохода: (1) глобальные игнорирования, (2) цикл по подходящим объектам со слиянием правил, (3) вердикт «проверять или нет».',
    'Для проверки шаблонов есть две готовые функции: `matchesAny(patterns, path)` — для `files` и локальных `ignores`, и `isIgnoredGlobally(patterns, path)` — для глобальных. Пустой список шаблонов ничему не подходит.',
    'Для слияния правил: `const next = normalizeRule(value)`; если `next.length === 1` и правило уже есть, возьмите `rules[name].slice(1)` как настройки.',
  ],
});

// ---------------------------------------------------------------------------
// 3. formatJson (S)
// ---------------------------------------------------------------------------

const FORMAT_JSON_CODE = String.raw`
function formatJson(value, printWidth = 80) {
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const children = (v) => (Array.isArray(v) ? v : isObj(v) ? Object.values(v) : []);

  // Запись в одну строку.
  const flat = (v) => {
    if (Array.isArray(v)) return v.length === 0 ? '[]' : '[' + v.map(flat).join(', ') + ']';
    if (isObj(v)) {
      const entries = Object.entries(v);
      if (entries.length === 0) return '{}';
      return '{ ' + entries.map(([k, x]) => JSON.stringify(k) + ': ' + flat(x)).join(', ') + ' }';
    }
    return JSON.stringify(v);
  };

  const isNumbers = (v) => Array.isArray(v) && v.length > 1 && v.every((x) => typeof x === 'number');

  // Массив из 2+ элементов, где все — массивы (или все — объекты) и в каждом больше одного элемента.
  const forcedColumn = (v) => {
    if (!Array.isArray(v) || v.length < 2) return false;
    const first = v[0];
    if (!Array.isArray(first) && !isObj(first)) return false;
    return v.every((x) => (Array.isArray(first) ? Array.isArray(x) : isObj(x)) && children(x).length > 1);
  };

  // Разрыв «поднимается»: если внутри есть принудительный разрыв, одной строкой не обойтись.
  const mustBreak = (v) => forcedColumn(v) || children(v).some(mustBreak);

  // col — колонка, с которой начнётся значение; suffix — сколько символов обязано стоять следом в той же строке.
  const print = (v, indent, col, suffix) => {
    const one = flat(v);
    const count = children(v).length;
    if (count === 0) return one;
    if (!mustBreak(v) && col + one.length + suffix <= printWidth) return one;

    const pad = ' '.repeat(indent + 2);
    const close = ' '.repeat(indent);

    if (isNumbers(v)) {
      const lines = [];
      let line = '';
      v.forEach((n, i) => {
        const token = JSON.stringify(n) + (i < v.length - 1 ? ',' : '');
        if (line === '') line = pad + token;
        else if (line.length + 1 + token.length <= printWidth) line += ' ' + token;
        else {
          lines.push(line);
          line = pad + token;
        }
      });
      lines.push(line);
      return '[\n' + lines.join('\n') + '\n' + close + ']';
    }

    const comma = (i) => (i < count - 1 ? 1 : 0);
    if (Array.isArray(v)) {
      const rows = v.map((x, i) => pad + print(x, indent + 2, indent + 2, comma(i)) + (comma(i) ? ',' : ''));
      return '[\n' + rows.join('\n') + '\n' + close + ']';
    }
    const rows = Object.entries(v).map(([k, x], i) => {
      const key = JSON.stringify(k) + ': ';
      return pad + key + print(x, indent + 2, indent + 2 + key.length, comma(i)) + (comma(i) ? ',' : '');
    });
    return '{\n' + rows.join('\n') + '\n' + close + '}';
  };

  return print(value, 0, 0, 0);
}
`;

export const formatJsonExercise = exercise({
  id: 'quality-format-json',
  title: '🔧 formatJson: мини-Prettier для данных',
  level: 'S',
  starter: String.raw`
// formatJson(value, printWidth = 80) печатает значение как JSON, но не «всё в одну строку» (JSON.stringify без отступов)
// и не «всё столбиком» (JSON.stringify(v, null, 2)), а как Prettier: что помещается в printWidth — остаётся в одной строке.
// Значение — обычный JS: null, boolean, number, string, массив, объект (ключи в порядке Object.keys).
//
// Скаляры печатаются как JSON.stringify(x). Пустые — '[]' и '{}'.
// Запись «в одну строку» (flat): массив '[1, 2, 3]', объект '{ "a": 1, "b": 2 }' (пробел после запятой и двоеточия,
// пробелы внутри фигурных скобок, но не внутри квадратных).
//
// Правила для непустого массива или объекта:
//  1. Остаётся в одной строке, если  колонка_начала + длина_flat + хвост  <=  printWidth, где
//       колонка_начала — отступ (число пробелов) родителя + (для значения в объекте) длина '"ключ": ';
//       хвост — 1, если сразу после значения в той же строке стоит запятая (это не последний элемент родителя), иначе 0.
//  2. Иначе «разворачивается»: открывающая скобка и перевод строки; каждый элемент (или '"ключ": значение') на своей
//     строке с отступом на 2 больше, запятая после каждого, кроме последнего; закрывающая скобка с отступом родителя.
//     Каждый элемент решает про себя заново по правилу 1.
//  3. «Числа заливкой»: развёрнутый массив из 2+ элементов, где все числа, печатается несколькими числами в строке: добавлять
//     число (вместе с запятой после него, у последнего запятой нет) в текущую строку, пока длина строки с отступом
//     не превысит printWidth; иначе — с новой строки.
//  4. «Столбиком»: массив из 2+ элементов, где ВСЕ элементы — массивы или ВСЕ — объекты и в каждом больше одного элемента,
//     разворачивается всегда, даже если мал. И любой массив/объект, внутри которого такое есть (на любой глубине),
//     тоже обязан развернуться: многострочное в одной строке не уместить.
// Результат — строка без перевода строки в конце. Отступ — 2 пробела.
function formatJson(value, printWidth = 80) {
  return JSON.stringify(value);
}
`,
  solution: FORMAT_JSON_CODE,
  tests: String.raw`
it('короткий объект помещается в одну строку', () => {
  const value = {"a":1,"b":[1,2]};
  const expected = [
    "{ \"a\": 1, \"b\": [1, 2] }",
  ].join('\n');
  expect(formatJson(value, 80)).toBe(expected);
});

it('не помещается — по строке на ключ; что влезает, остаётся в строке', () => {
  const value = {"name":"Alice","tags":["admin","editor","viewer"],"address":{"city":"Berlin","zip":"10115"}};
  const expected = [
    "{",
    "  \"name\": \"Alice\",",
    "  \"tags\": [\"admin\", \"editor\", \"viewer\"],",
    "  \"address\": {",
    "    \"city\": \"Berlin\",",
    "    \"zip\": \"10115\"",
    "  }",
    "}",
  ].join('\n');
  expect(formatJson(value, 40)).toBe(expected);
});

it('внутренний объект влезает, внешний — нет', () => {
  const value = {"user":{"id":1,"roles":["a","b"]},"active":true,"note":"x"};
  const expected = [
    "{",
    "  \"user\": {",
    "    \"id\": 1,",
    "    \"roles\": [\"a\", \"b\"]",
    "  },",
    "  \"active\": true,",
    "  \"note\": \"x\"",
    "}",
  ].join('\n');
  expect(formatJson(value, 30)).toBe(expected);
});

it('пустые массив и объект остаются []', () => {
  const value = {"a":[],"b":{}};
  const expected = [
    "{",
    "  \"a\": [],",
    "  \"b\": {}",
    "}",
  ].join('\n');
  expect(formatJson(value, 5)).toBe(expected);
});

it('числа заливкой: сколько влезет в строку', () => {
  const value = [0,1,4,9,16,25,36,49,64,81,100,121,144,169,196,225,256,289,324,361,400,441,484,529];
  const expected = [
    "[",
    "  0, 1, 4, 9, 16, 25, 36, 49,",
    "  64, 81, 100, 121, 144, 169,",
    "  196, 225, 256, 289, 324,",
    "  361, 400, 441, 484, 529",
    "]",
  ].join('\n');
  expect(formatJson(value, 30)).toBe(expected);
});

it('матрица — всегда столбиком, даже если короткая', () => {
  const value = [[1,0,0],[0,1,0],[0,0,1]];
  const expected = [
    "[",
    "  [1, 0, 0],",
    "  [0, 1, 0],",
    "  [0, 0, 1]",
    "]",
  ].join('\n');
  expect(formatJson(value, 80)).toBe(expected);
});

it('массив объектов с одним ключом — в строку', () => {
  const value = [{"a":1},{"b":2}];
  const expected = [
    "[{ \"a\": 1 }, { \"b\": 2 }]",
  ].join('\n');
  expect(formatJson(value, 80)).toBe(expected);
});

it('массив объектов с двумя ключами — всегда столбиком', () => {
  const value = [{"a":1,"b":2},{"a":3,"b":4}];
  const expected = [
    "[",
    "  { \"a\": 1, \"b\": 2 },",
    "  { \"a\": 3, \"b\": 4 }",
    "]",
  ].join('\n');
  expect(formatJson(value, 80)).toBe(expected);
});

it('если не все элементы объекты — правило не срабатывает', () => {
  const value = [{"a":1,"b":2},5];
  const expected = [
    "[{ \"a\": 1, \"b\": 2 }, 5]",
  ].join('\n');
  expect(formatJson(value, 80)).toBe(expected);
});

it('принудительный разрыв поднимается к родителям', () => {
  const value = {"points":[{"x":1,"y":2},{"x":3,"y":4}],"ok":true};
  const expected = [
    "{",
    "  \"points\": [",
    "    { \"x\": 1, \"y\": 2 },",
    "    { \"x\": 3, \"y\": 4 }",
    "  ],",
    "  \"ok\": true",
    "}",
  ].join('\n');
  expect(formatJson(value, 80)).toBe(expected);
});

it('длинная строка остаётся целой', () => {
  const value = ["a very long string that cannot be split anywhere"];
  const expected = [
    "[",
    "  \"a very long string that cannot be split anywhere\"",
    "]",
  ].join('\n');
  expect(formatJson(value, 20)).toBe(expected);
});

it('кавычки и юникод', () => {
  const value = {"ключ":"он сказал \"да\""};
  const expected = [
    "{ \"ключ\": \"он сказал \\\"да\\\"\" }",
  ].join('\n');
  expect(formatJson(value, 80)).toBe(expected);
});

it('запятая после элемента считается в ширину: 32 — влезает', () => {
  const value = {"k":["xxxxxxxx","yyyyyyyy"],"z":1};
  const expected = [
    "{",
    "  \"k\": [\"xxxxxxxx\", \"yyyyyyyy\"],",
    "  \"z\": 1",
    "}",
  ].join('\n');
  expect(formatJson(value, 32)).toBe(expected);
});

it('запятая после элемента считается в ширину: 31 — уже нет', () => {
  const value = {"k":["xxxxxxxx","yyyyyyyy"],"z":1};
  const expected = [
    "{",
    "  \"k\": [",
    "    \"xxxxxxxx\",",
    "    \"yyyyyyyy\"",
    "  ],",
    "  \"z\": 1",
    "}",
  ].join('\n');
  expect(formatJson(value, 31)).toBe(expected);
});

it('ключ перед значением считается в ширину: 47 — влезает', () => {
  const value = {"aVeryLongName":["xxxxxxxxxx","yyyyyyyyyy"]};
  const expected = [
    "{",
    "  \"aVeryLongName\": [\"xxxxxxxxxx\", \"yyyyyyyyyy\"]",
    "}",
  ].join('\n');
  expect(formatJson(value, 47)).toBe(expected);
});

it('ключ перед значением считается в ширину: 46 — нет', () => {
  const value = {"aVeryLongName":["xxxxxxxxxx","yyyyyyyyyy"]};
  const expected = [
    "{",
    "  \"aVeryLongName\": [",
    "    \"xxxxxxxxxx\",",
    "    \"yyyyyyyyyy\"",
    "  ]",
    "}",
  ].join('\n');
  expect(formatJson(value, 46)).toBe(expected);
});
it('скаляры печатаются как JSON', () => {
  expect(formatJson(null)).toBe('null');
  expect(formatJson(true)).toBe('true');
  expect(formatJson(-1.5)).toBe('-1.5');
  expect(formatJson('a"b')).toBe('"a\\"b"');
  expect(formatJson([])).toBe('[]');
  expect(formatJson({})).toBe('{}');
});

it('ширина по умолчанию — 80', () => {
  const short = { a: 'x'.repeat(20), b: 'y'.repeat(20) };
  const long = { a: 'x'.repeat(40), b: 'y'.repeat(40) };
  expect(formatJson(short)).not.toContain('\n');
  expect(formatJson(long)).toContain('\n');
});

it('форматирование не меняет данные и порядок ключей', () => {
  const values = [
    { z: 1, a: [1, 2, { y: [true, null], x: 'text' }], 'мир': { k: [[1, 2], [3, 4]] } },
    [[1, 2, 3], [4, 5, 6]],
    [{ id: 1, tags: ['a', 'b'] }, { id: 2, tags: [] }],
    Array.from({ length: 40 }, (_, i) => i * 1000),
  ];
  for (const v of values) {
    for (const w of [10, 25, 40, 80]) {
      const out = formatJson(v, w);
      expect(JSON.parse(out)).toEqual(v);
      expect(JSON.stringify(JSON.parse(out))).toBe(JSON.stringify(v));
    }
  }
});

it('входное значение не меняется', () => {
  const v = { a: [1, 2, 3], b: { c: 'd' } };
  const copy = JSON.parse(JSON.stringify(v));
  formatJson(v, 5);
  expect(v).toEqual(copy);
});

it('ширина 0: всё разворачивается, как у JSON.stringify(v, null, 2)', () => {
  const v = { a: [1, 2, { b: 3 }], c: 'x', d: { e: [true, null] } };
  expect(formatJson(v, 0)).toBe(JSON.stringify(v, null, 2));
});

it('очень большая ширина: всё в одну строку, кроме обязательных разрывов', () => {
  const v = { a: [1, 2, { b: 3 }], c: 'x' };
  expect(formatJson(v, 1000)).toBe('{ "a": [1, 2, { "b": 3 }], "c": "x" }');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Prettier устроен не так, как «исправление пробелов». Он вообще не смотрит, как вы расставили переводы строк: разбирает код в дерево и **печатает заново**, решая для каждого узла «влезет ли он в `printWidth`». Эта задача — то же самое на самом маленьком дереве, какое бывает: JSON. Поняв её, вы поймёте, почему Prettier одним нажатием приводит весь проект к одному виду, и почему иногда «схлопывает» ваш аккуратный массив в одну строку.' },
      { title: 'Две функции: flat и print', text: '`flat(v)` — запись значения в одну строку (`{ "a": 1, "b": [1, 2] }`). `print(v, indent, col, suffix)` — финальная запись: либо `flat`, либо развёрнутая. `col` — колонка, где значение начнётся (с учётом `"ключ": `), `suffix` — сколько символов обязаны стоять за ним на той же строке (запятая).', code: 'if (!mustBreak(v) && col + one.length + suffix <= printWidth) return one;' },
      { title: 'Разверните, если не влезло', text: 'Открывающая скобка, затем каждый элемент на своей строке с отступом на 2 больше. Для элемента вы вызываете `print` **заново** с новым `indent` и `col`: внутри развёрнутого объекта вложенный массив снова решает, влезет ли он. Запятая — после каждого, кроме последнего, и `suffix` для элемента равен 1 ровно тогда, когда запятая будет.', code: "return '{\\n' + rows.join('\\n') + '\\n' + close + '}';" },
      { title: 'Особые случаи Prettier', text: 'Числовые массивы печатаются «заливкой» (как текст в абзаце), а массив одинаковых по форме объектов или массивов (матрица, список точек) всегда столбиком: это сознательные эвристики Prettier, они видны в реальных проектах. Разрыв «поднимается»: если внутри есть обязательный разрыв, ни один из внешних уровней одной строкой быть не может.' },
      { title: 'Проверьте на своём коде', text: 'Прогоните результат через `JSON.parse`: данные не должны измениться, только пробелы и переводы строк. Эта проверка — главное свойство любого форматтера: он обязан сохранять смысл.' },
    ],
    mistakes: [
      'Не учесть запятую после элемента (`suffix`): строка влезает ровно до границы, а с запятой — на символ длиннее ширины. Prettier считает запятую.',
      'Не учесть `"ключ": ` перед значением объекта: значение «вроде влезает», но ключ уже занял часть строки.',
      'Решать «влезает ли» один раз сверху: после разворота внешнего объекта вложенный должен проверяться заново, уже с меньшим отступом.',
      'Для столбика проверять только непосредственный массив, но не предков: массив, внутри которого матрица, тоже обязан развернуться.',
      'Для чисел заливкой считать ширину без запятой после числа: переносы окажутся на один символ позже, чем у Prettier.',
    ],
  },
  hints: [
    'Начните с `flat(v)` и условия «влезает — вернуть flat». Без обязательных разрывов и чисел заливкой это уже половина тестов.',
    'Для развёрнутого объекта: строки `pad + JSON.stringify(key) + ": " + print(value, indent + 2, indent + 2 + key.length, суффикс)`. Колонка значения — это отступ плюс длина `"ключ": `.',
    'Для «столбиком» заведите функцию `mustBreak(v)`: истинна, если v подходит под правило 4 или любой потомок `mustBreak`.',
  ],
});

// ---------------------------------------------------------------------------
// 4. lintStagedPlan (M)
// ---------------------------------------------------------------------------

export const lintStagedPlanExercise = exercise({
  id: 'quality-lint-staged-plan',
  title: 'lintStagedPlan: что запустит lint-staged перед коммитом',
  level: 'M',
  starter: String.raw`${GLOB_HELPERS}
// lintStagedPlan(config, stagedFiles) — что именно сделает lint-staged, когда вы набрали git commit.
//   config      — как в lint-staged.config.js: ключ — шаблон, значение — команда, массив команд или функция;
//   stagedFiles — пути проиндексированных (git add) файлов от корня репозитория, с '/'.
// Возвращает массив задач в порядке ключей config, только для шаблонов, под которые подошёл хотя бы один файл:
//   [{ pattern: '*.js', files: ['a.js', 'src/b.js'], commands: ['eslint --fix a.js src/b.js', 'prettier --write a.js src/b.js'] }]
//
// Правила:
//  1. Шаблон БЕЗ '/' сравнивается с ИМЕНЕМ файла (последняя часть пути) в любой папке: '*.js' ловит и 'a.js', и 'src/x/b.js'.
//     (ESLint в files так не делает! Там '*.js' — только корень.) Шаблон С '/' сравнивается с путём целиком от корня.
//  2. files — подошедшие файлы в том порядке, как они пришли в stagedFiles. Один файл может попасть в несколько шаблонов.
//  3. Строка или массив строк: к КАЖДОЙ команде через пробел дописываются все файлы шаблона.
//  4. Функция: вызывается с массивом files; то, что она вернула (строка или массив строк), и есть команды — файлы к ним
//     НЕ дописываются (нужно для tsc, который сам не принимает список файлов).
function lintStagedPlan(config, stagedFiles) {
  return [];
}
`,
  solution: String.raw`${GLOB_HELPERS}
function lintStagedPlan(config, stagedFiles) {
  const plan = [];
  for (const pattern of Object.keys(config)) {
    const re = globToRegExp(pattern);
    const byName = !pattern.includes('/');
    const files = stagedFiles.filter((f) => re.test(byName ? f.slice(f.lastIndexOf('/') + 1) : f));
    if (files.length === 0) continue;
    const task = config[pattern];
    let commands;
    if (typeof task === 'function') {
      const result = task(files);
      commands = Array.isArray(result) ? result : [result];
    } else {
      commands = (Array.isArray(task) ? task : [task]).map((cmd) => cmd + ' ' + files.join(' '));
    }
    plan.push({ pattern, files, commands });
  }
  return plan;
}
`,
  tests: String.raw`
const CONFIG = {
  '*.{js,ts}': ['eslint --fix', 'prettier --write'],
  '*.css': 'stylelint',
  '*.md': (files) => 'markdownlint-cli2 ' + files.length + ' files',
};

it('команды получают файлы, дописанные в конец', () => {
  expect(lintStagedPlan(CONFIG, ['a.js', 'src/b.ts'])).toEqual([
    {
      pattern: '*.{js,ts}',
      files: ['a.js', 'src/b.ts'],
      commands: ['eslint --fix a.js src/b.ts', 'prettier --write a.js src/b.ts'],
    },
  ]);
});

it('строка вместо массива работает так же', () => {
  expect(lintStagedPlan(CONFIG, ['x/y/z.css'])).toEqual([
    { pattern: '*.css', files: ['x/y/z.css'], commands: ['stylelint x/y/z.css'] },
  ]);
});

it("шаблон без '/' ловит файлы в любой папке (в отличие от ESLint)", () => {
  const plan = lintStagedPlan({ '*.js': 'eslint' }, ['a.js', 'src/b.js', 'src/deep/er/c.js', 'src/d.ts']);
  expect(plan[0].files).toEqual(['a.js', 'src/b.js', 'src/deep/er/c.js']);
});

it("шаблон с '/' привязан к корню", () => {
  const plan = lintStagedPlan({ 'src/*.js': 'a', 'src/**/*.js': 'b', '**/legacy/*.js': 'c' }, ['src/a.js', 'src/x/b.js', 'lib/c.js', 'x/legacy/d.js']);
  expect(plan.map((t) => [t.pattern, t.files])).toEqual([
    ['src/*.js', ['src/a.js']],
    ['src/**/*.js', ['src/a.js', 'src/x/b.js']],
    ['**/legacy/*.js', ['x/legacy/d.js']],
  ]);
});

it('порядок задач — как ключи в конфиге; шаблоны без файлов пропускаются', () => {
  const plan = lintStagedPlan({ '*.md': 'm', '*.css': 'c', '*.js': 'j' }, ['a.js', 'b.md']);
  expect(plan.map((t) => t.pattern)).toEqual(['*.md', '*.js']);
});

it('порядок файлов — как в stagedFiles', () => {
  const plan = lintStagedPlan({ '*.js': 'x' }, ['z.js', 'a.js', 'm.js']);
  expect(plan[0].files).toEqual(['z.js', 'a.js', 'm.js']);
  expect(plan[0].commands).toEqual(['x z.js a.js m.js']);
});

it('функция получает файлы и возвращает команды как есть', () => {
  expect(lintStagedPlan(CONFIG, ['README.md', 'docs/a.md'])).toEqual([
    { pattern: '*.md', files: ['README.md', 'docs/a.md'], commands: ['markdownlint-cli2 2 files'] },
  ]);
});

it('функция может вернуть массив команд (файлы не дописываются)', () => {
  const plan = lintStagedPlan({ '*.ts': () => ['tsc --noEmit', 'vitest related --run'] }, ['a.ts']);
  expect(plan[0].commands).toEqual(['tsc --noEmit', 'vitest related --run']);
});

it('файл попадает во все подходящие шаблоны', () => {
  const plan = lintStagedPlan({ '*.js': 'eslint', 'src/*': 'prettier' }, ['src/a.js']);
  expect(plan.map((t) => [t.pattern, t.files])).toEqual([['*.js', ['src/a.js']], ['src/*', ['src/a.js']]]);
});

it('файлы с точки в начале тоже подходят', () => {
  const plan = lintStagedPlan({ '*.js': 'eslint' }, ['.prettierrc.js', 'src/.hidden.js']);
  expect(plan[0].files).toEqual(['.prettierrc.js', 'src/.hidden.js']);
});

it('нет файлов — нет задач', () => {
  expect(lintStagedPlan(CONFIG, [])).toEqual([]);
  expect(lintStagedPlan({}, ['a.js'])).toEqual([]);
});

it('конфиг и список файлов не меняются', () => {
  const cmds = ['eslint', 'prettier'];
  const config = { '*.js': cmds };
  const staged = ['a.js'];
  lintStagedPlan(config, staged);
  expect(cmds).toEqual(['eslint', 'prettier']);
  expect(staged).toEqual(['a.js']);
  expect(config).toEqual({ '*.js': ['eslint', 'prettier'] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Хук `pre-commit` запускает `lint-staged`, а он решает, **какую команду на каких файлах** запустить. Типичная жалоба «хук проверяет не то» или «проверяет всё и тормозит» — почти всегда в этих двух вещах: как сопоставляются шаблоны и что делается с командами.' },
      { title: 'Сопоставьте шаблон с файлами', text: 'Для каждого ключа конфига постройте регулярку через готовую `globToRegExp`. Если в шаблоне нет `/`, сравнивайте её с именем файла (`f.slice(f.lastIndexOf("/") + 1)`), иначе с полным путём. Так `*.js` ловит `src/a/b.js`, а `src/*.js` — только прямых детей `src`.', code: "const byName = !pattern.includes('/');\nconst files = stagedFiles.filter((f) => re.test(byName ? f.slice(f.lastIndexOf('/') + 1) : f));" },
      { title: 'Пропустите пустое', text: 'Если под шаблон не подошёл ни один файл, задача не создаётся: так `lint-staged` не запускает `stylelint` в коммите, где нет `.css`.' },
      { title: 'Соберите команды', text: 'Для строки и массива строк к каждой команде дописываются файлы через пробел — так, как будто вы сами набрали `eslint --fix a.js src/b.ts`. Для функции — она получает файлы и сама строит команду; ничего не дописывается.' },
    ],
    mistakes: [
      'Сравнивать шаблон без `/` с полным путём: `*.js` не поймает `src/b.js`, и в коммит уедут непроверенные файлы из подпапок.',
      'Дописывать файлы к результату функции: `tsc --noEmit src/a.ts` игнорирует `tsconfig.json` и ломается.',
      'Менять порядок файлов (сортировать): `lint-staged` отдаёт их так, как их выдал git.',
      'Использовать `filter` по ключам через `for...in`: перебирает и унаследованные ключи; лучше `Object.keys`.',
    ],
  },
  hints: [
    'Структура: цикл по `Object.keys(config)`; внутри — отфильтровать файлы, `continue`, если пусто, собрать команды, добавить в `plan`.',
    'Имя файла — часть после последнего `/`: `f.slice(f.lastIndexOf("/") + 1)`; если слэша нет, `lastIndexOf` вернёт -1 и получится весь путь.',
    'Разберите три вида значения: `typeof task === "function"`, `Array.isArray(task)` и просто строка.',
  ],
});

// ---------------------------------------------------------------------------
// 5. parseCommit (J)
// ---------------------------------------------------------------------------

export const parseCommitExercise = exercise({
  id: 'quality-parse-commit',
  title: 'parseCommit: разобрать сообщение коммита',
  level: 'J',
  starter: String.raw`
// Conventional Commits: заголовок (первая строка) выглядит как   type(scope)!: subject
//   type    — слово из букв, цифр и _ (feat, fix, chore…); может быть пустым, если заголовок начинается с ':';
//   (scope) — необязательно, в круглых скобках: область изменения (auth, ui…);
//   !       — необязательно, сразу перед двоеточием: «ломающее изменение»;
//   ': '    — двоеточие и ровно один пробел (после ':' без пробела заголовок не считается разобранным);
//   subject — всё остальное в строке (может быть пустым и содержать пробелы по краям — их не убирайте).
// Всё после заголовка — тело (body), вместе со сносками. Строка тела, которая начинается с 'BREAKING CHANGE: '
// или 'BREAKING-CHANGE: ', тоже делает изменение ломающим.
//
// parseCommit(message) → { type, scope, breaking, subject, body }
//   type    — строка или null (заголовок не разобран или type пустой);
//   scope   — строка или null (нет скобок или они пустые);
//   breaking — true, если есть '!' в заголовке ИЛИ строка 'BREAKING CHANGE: ' / 'BREAKING-CHANGE: ' в теле;
//   subject — строка (возможно, '') или null, если заголовок не разобран;
//   body    — текст после заголовка без пустых строк по краям, или null, если там пусто.
// Строки могут оканчиваться на \r\n (Windows).
function parseCommit(message) {
  return { type: null, scope: null, breaking: false, subject: null, body: null };
}
`,
  solution: String.raw`
function parseCommit(message) {
  const lines = message.split(/\r?\n/);
  const m = /^(\w*)(?:\(([^)]*)\))?(!)?: (.*)$/.exec(lines[0]);
  const body = lines.slice(1).join('\n').trim();
  const breakingFooter = /^BREAKING[ -]CHANGE: /m.test(body);
  return {
    type: m && m[1] ? m[1] : null,
    scope: m && m[2] ? m[2] : null,
    breaking: Boolean((m && m[3]) || breakingFooter),
    subject: m ? m[4] : null,
    body: body === '' ? null : body,
  };
}
`,
  tests: String.raw`
it('type и subject', () => {
  expect(parseCommit('feat: add login')).toEqual({ type: 'feat', scope: null, breaking: false, subject: 'add login', body: null });
});

it('scope в скобках', () => {
  const r = parseCommit('fix(auth): refresh token');
  expect(r.type).toBe('fix');
  expect(r.scope).toBe('auth');
  expect(r.subject).toBe('refresh token');
});

it('восклицательный знак — ломающее изменение', () => {
  expect(parseCommit('feat!: drop node 18').breaking).toBe(true);
  const r = parseCommit('feat(api)!: remove v1');
  expect(r.breaking).toBe(true);
  expect(r.scope).toBe('api');
});

it('BREAKING CHANGE в теле', () => {
  const msg = 'feat: new config format\n\nSome words.\n\nBREAKING CHANGE: old format removed';
  const r = parseCommit(msg);
  expect(r.breaking).toBe(true);
  expect(r.body).toBe('Some words.\n\nBREAKING CHANGE: old format removed');
  expect(parseCommit('feat: x\n\nBREAKING-CHANGE: y').breaking).toBe(true);
});

it('слова BREAKING CHANGE не в начале строки ничего не значат', () => {
  expect(parseCommit('feat: x\n\nthis is not a BREAKING CHANGE: really').breaking).toBe(false);
});

it('тело: без пустых строк по краям, абзацы сохраняются', () => {
  const r = parseCommit('fix: a\n\nfirst paragraph\n\nsecond paragraph\n\n');
  expect(r.body).toBe('first paragraph\n\nsecond paragraph');
});

it('пустое тело — null', () => {
  expect(parseCommit('fix: a').body).toBe(null);
  expect(parseCommit('fix: a\n\n').body).toBe(null);
});

it('заголовок не по формату: всё null, subject тоже', () => {
  expect(parseCommit('fixed stuff')).toEqual({ type: null, scope: null, breaking: false, subject: null, body: null });
  expect(parseCommit('feat:add login').subject).toBe(null);
  expect(parseCommit('Merge branch main').type).toBe(null);
});

it('пустой subject и пробелы в нём не убираются', () => {
  expect(parseCommit('feat: ').subject).toBe('');
  expect(parseCommit('feat: add ').subject).toBe('add ');
});

it('пустые скобки — scope null; заголовок с двоеточия — type null', () => {
  const r = parseCommit('feat(): x');
  expect(r.scope).toBe(null);
  expect(r.type).toBe('feat');
  const e = parseCommit(': only subject');
  expect(e.type).toBe(null);
  expect(e.subject).toBe('only subject');
});

it('двоеточие в subject не ломает разбор', () => {
  const r = parseCommit('revert: feat: add login');
  expect(r.type).toBe('revert');
  expect(r.subject).toBe('feat: add login');
});

it('переводы строк Windows', () => {
  const r = parseCommit('feat(ui): button\r\n\r\nbody text\r\n');
  expect(r.subject).toBe('button');
  expect(r.body).toBe('body text');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Из заголовков коммитов инструменты делают CHANGELOG и вычисляют следующую версию: `feat` поднимает minor, `fix` — patch, `!` — major (как changesets в [23/04](/learn/23-packages/04-publishing), только из истории git). Разбор заголовка — первый шаг для любого такого инструмента и для проверки в `commit-msg`.' },
      { title: 'Заголовок — одна регулярка', text: 'Разберите её по частям: `(\\w*)` — type (может быть пустым), `(?:\\(([^)]*)\\))?` — необязательные скобки со scope, `(!)?` — восклицательный знак, `: ` — двоеточие и пробел, `(.*)` — остальное.', code: "const m = /^(\\w*)(?:\\(([^)]*)\\))?(!)?: (.*)$/.exec(lines[0]);" },
      { title: 'Тело — всё после первой строки', text: 'Склейте оставшиеся строки через `\\n` и обрежьте пробелы и пустые строки по краям. Если после обрезки ничего нет — `null`.' },
      { title: 'Ломающее изменение', text: 'Два источника: `!` в заголовке и строка `BREAKING CHANGE: …` (или с дефисом) в теле. Регулярка с флагом `m` и якорем `^` ловит только начало строки, поэтому фраза посреди предложения не считается.', code: "/^BREAKING[ -]CHANGE: /m.test(body)" },
    ],
    mistakes: [
      'Убирать пробелы из `subject` (`trim`): тогда правило «заголовок не оканчивается пробелом» (следующая задача) никогда не сработает.',
      'Искать `BREAKING CHANGE` без якоря начала строки: упоминание в обычной фразе поднимет major-версию.',
      'Забыть про `\\r\\n` из Windows: `subject` получит лишний `\\r` в конце.',
      'Считать пустое тело пустой строкой: контракт — `null`, иначе проверки вида `if (body)` придётся писать с оговорками.',
    ],
  },
  hints: [
    'Разбейте сообщение `message.split(/\\r?\\n/)`: первая строка — заголовок, остальное — тело.',
    'Все части заголовка берёт одна регулярка с группами; если она не совпала (`exec` вернул `null`), `type`, `scope`, `subject` — `null`.',
    'Для `breaking` нужно два условия: группа с `!` и проверка тела регуляркой с флагом `m`.',
  ],
});

// ---------------------------------------------------------------------------
// 6. lintCommit (M)
// ---------------------------------------------------------------------------

const PARSE_COMMIT_CODE = String.raw`
// ---- ГОТОВО, менять не нужно (вы написали это в предыдущей задаче) ----
function parseCommit(message) {
  const lines = message.split(/\r?\n/);
  const m = /^(\w*)(?:\(([^)]*)\))?(!)?: (.*)$/.exec(lines[0]);
  const body = lines.slice(1).join('\n').trim();
  const breakingFooter = /^BREAKING[ -]CHANGE: /m.test(body);
  return {
    type: m && m[1] ? m[1] : null,
    scope: m && m[2] ? m[2] : null,
    breaking: Boolean((m && m[3]) || breakingFooter),
    subject: m ? m[4] : null,
    body: body === '' ? null : body,
  };
}
// ---- конец готового ----
`;

const LINT_COMMIT_CODE = String.raw`
const TYPES = ['build', 'chore', 'ci', 'docs', 'feat', 'fix', 'perf', 'refactor', 'revert', 'style', 'test'];

function lintCommit(message) {
  const lines = message.split(/\r?\n/);
  const header = lines[0];
  if (/^(Merge (branch|pull request|tag|remote-tracking branch)|[Rr]evert |[Rr]eapply |(amend|fixup|squash)!)/.test(message.trimEnd())) {
    return { valid: true, errors: [], warnings: [] };
  }

  const { type, subject, body } = parseCommit(message);
  const errors = [];
  const warnings = [];

  if (type === null) errors.push('type-empty');
  else {
    if (!TYPES.includes(type)) errors.push('type-enum');
    if (type !== type.toLowerCase()) errors.push('type-case');
  }

  if (header.endsWith('.') && !header.endsWith('...')) errors.push('subject-full-stop');
  if (subject === null || subject === '') errors.push('subject-empty');
  else {
    if (/^\p{L}/u.test(subject)) {
      const plain = subject.replace(/\x60.*?\x60|".*?"|'.*?'/g, '').trim();
      const first = plain[0];
      if (plain !== '' && !/^\d/.test(plain) && first === first.toUpperCase()) errors.push('subject-case');
    }
  }

  if (header.length > 100) errors.push('header-max-length');
  if (header !== header.trim()) errors.push('header-trim');
  if (body !== null && lines[1] !== '') warnings.push('body-leading-blank');

  errors.sort();
  warnings.sort();
  return { valid: errors.length === 0, errors, warnings };
}
`;

export const lintCommitExercise = exercise({
  id: 'quality-lint-commit',
  title: 'lintCommit: правила commitlint',
  level: 'M',
  starter: String.raw`${PARSE_COMMIT_CODE}
// lintCommit(message) → { valid, errors, warnings } — проверка сообщения коммита по правилам @commitlint/config-conventional.
//   errors и warnings — массивы названий сработавших правил, отсортированные по алфавиту ('subject-case' раньше 'type-case').
//   valid — true, если errors пуст (предупреждения коммит не блокируют).
// Сначала разберите сообщение готовой parseCommit(message) → { type, scope, breaking, subject, body }.
//
// Служебные сообщения git не проверяются (valid, ошибок нет): если сообщение, обрезанное только с конца (trimEnd — git оставляет в конце перевод строки), начинается с
// 'Merge branch', 'Merge pull request', 'Merge tag', 'Merge remote-tracking branch', 'Revert ' / 'revert ',
// 'Reapply ' / 'reapply ', 'amend!', 'fixup!' или 'squash!'.
// ОШИБКИ:
//   type-empty        — type равен null;
//   type-enum         — type не из списка: build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test (если type есть);
//   type-case         — type не в нижнем регистре;
//   subject-empty     — subject равен null или '';
//   subject-case      — subject начинается с БУКВЫ (любого алфавита, \p{L}), и после удаления из subject кусков в
//                       обратных кавычках, "двойных" и 'одинарных' кавычках и обрезки пробелов он НЕ пустой, НЕ
//                       начинается с цифры и его первый символ — заглавная буква;
//   subject-full-stop — заголовок оканчивается точкой, но не многоточием '...' (даже если заголовок не разобран);
//   header-max-length — заголовок длиннее 100 символов;
//   header-trim       — заголовок начинается или оканчивается пробелом.
// ПРЕДУПРЕЖДЕНИЕ:
//   body-leading-blank — у сообщения есть тело, а вторая строка сообщения не пустая.
function lintCommit(message) {
  return { valid: true, errors: [], warnings: [] };
}
`,
  solution: String.raw`${PARSE_COMMIT_CODE}${LINT_COMMIT_CODE}`,
  tests: String.raw`
const run = (msg) => lintCommit(msg);

it('правильные сообщения', () => {
  for (const msg of ['feat: add login', 'feat(auth): add login', 'fix(ui-kit): button focus', 'feat!: drop node 18', 'feat(api)!: remove v1', 'docs: update readme']) {
    expect(run(msg)).toEqual({ valid: true, errors: [], warnings: [] });
  }
});

it('нет type: заголовок не по формату', () => {
  expect(run('fixed stuff')).toEqual({ valid: false, errors: ['subject-empty', 'type-empty'], warnings: [] });
  expect(run('feat:add login').errors).toEqual(['subject-empty', 'type-empty']);
});

it('type не из списка и регистр', () => {
  expect(run('wip: stuff').errors).toEqual(['type-enum']);
  expect(run('Feat: add login').errors).toEqual(['type-case', 'type-enum']);
});

it('scope конфигурация conventional не проверяет вовсе', () => {
  expect(run('feat(Auth): x')).toEqual({ valid: true, errors: [], warnings: [] });
  expect(run('feat(a,b): x').valid).toBe(true);
  expect(run('feat(): x').valid).toBe(true);
});

it('subject: заглавная буква запрещена, строчная нет', () => {
  expect(run('feat: Add login').errors).toEqual(['subject-case']);
  expect(run('feat: ADD LOGIN').errors).toEqual(['subject-case']);
  expect(run('feat: Добавить вход').errors).toEqual(['subject-case']);
  expect(run('feat: добавить вход').valid).toBe(true);
  expect(run('feat: add API support').valid).toBe(true);
});

it('subject: цифра в начале и текст в кавычках правилом не считаются', () => {
  expect(run('feat: 2fa support').valid).toBe(true);
  expect(run('refactor: ' + String.fromCharCode(96) + 'Eslint' + String.fromCharCode(96) + ' config').valid).toBe(true);
  expect(run('fix: ' + String.fromCharCode(96) + 'Foo' + String.fromCharCode(96) + ' crash').valid).toBe(true);
  expect(run('feat: "Quoted" start').errors).toEqual([]);
});

it('subject: точка в конце', () => {
  expect(run('feat: add login.').errors).toEqual(['subject-full-stop']);
  expect(run('feat: add login...').errors).toEqual([]);
  expect(run('feat: wait for it . .').errors).toEqual(['subject-full-stop']);
});

it('пустой subject и пробел в конце заголовка', () => {
  expect(run('feat: ').errors).toEqual(['header-trim', 'subject-empty']);
  expect(run('feat: add login ').errors).toEqual(['header-trim']);
});

it('длина заголовка: 100 можно, 101 нельзя', () => {
  expect(run('feat: ' + 'x'.repeat(94)).valid).toBe(true);
  expect(run('feat: ' + 'x'.repeat(95)).errors).toEqual(['header-max-length']);
});

it('тело без пустой строки после заголовка — предупреждение, а не ошибка', () => {
  expect(run('feat: a\nbody')).toEqual({ valid: true, errors: [], warnings: ['body-leading-blank'] });
  expect(run('feat: a\n\nbody')).toEqual({ valid: true, errors: [], warnings: [] });
  expect(run('feat: a\n\nBREAKING CHANGE: b').warnings).toEqual([]);
});

it('предупреждения не отменяют ошибок', () => {
  expect(run('oops\nbody')).toEqual({ valid: false, errors: ['subject-empty', 'type-empty'], warnings: ['body-leading-blank'] });
});

it('несколько ошибок — по алфавиту', () => {
  expect(run('Wip: Stuff.').errors).toEqual(['subject-case', 'subject-full-stop', 'type-case', 'type-enum']);
});

it('служебные коммиты git не проверяются', () => {
  for (const msg of ["Merge branch 'main' into feature", 'Revert "feat: x"', 'revert the thing', 'fixup! feat: x', 'squash! fix: y']) {
    expect(run(msg)).toEqual({ valid: true, errors: [], warnings: [] });
  }
});

it('revert как type (с двоеточием) проверяется как обычный', () => {
  expect(run('revert: feat: add login').valid).toBe(true);
  expect(run('revert: Feat: add login').errors).toEqual(['subject-case']);
});

it('переводы строк Windows', () => {
  expect(run('feat: a\r\n\r\nbody')).toEqual({ valid: true, errors: [], warnings: [] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Хук `commit-msg` берёт файл с сообщением и прогоняет его через набор правил. Сами правила — это маленькие функции «условие → название ошибки». Вы повторите несколько правил настоящего `@commitlint/config-conventional`, чтобы понимать, откуда берутся сообщения вроде `subject may not be empty [subject-empty]`.' },
      { title: 'Ошибки и предупреждения — два списка', text: 'У каждого правила есть уровень: ошибка блокирует коммит, предупреждение только печатается. Собирайте их в два массива и в конце отсортируйте — commitlint печатает по алфавиту.' },
      { title: 'type и scope', text: 'Пустой `type` — отдельная ошибка. Непустой проверяется дважды: входит ли в список и в нижнем ли регистре (`Feat` нарушает обе, поэтому их две). На `scope` в этом наборе правил нет вообще (в своём конфиге можно добавить, например, `scope-enum` со списком допустимых областей) — так что `scope` вы разобрали в предыдущей задаче, а здесь он не понадобится.' },
      { title: 'Правило subject-case, самое хитрое', text: 'Проверяется, только если `subject` начинается с буквы. Из него выбрасываются куски в кавычках (там часто имена собственные: «refactor: `Eslint` config»), остаток обрезается; если он пустой или начинается с цифры — всё в порядке. Иначе первый символ не должен быть заглавным. Проверка «заглавная ли буква» — `first === first.toUpperCase()`.' },
      { title: 'Заголовок целиком', text: 'Длина (больше 100 — ошибка), пробелы по краям (`header !== header.trim()`) и пустая строка между заголовком и телом — последняя только предупреждение: `lines[1] !== ""` при непустом теле.' },
    ],
    mistakes: [
      'Проверять регистр у всего `subject`, а не только у первого символа: `feat: add API support` корректно, хотя в нём есть заглавные буквы.',
      'Не выбрасывать куски в кавычках: subject «`Eslint` config» начинается с обратной кавычки и корректен, а если кавычки не убрать, проверка увидит заглавную E.',
      'Считать `body-leading-blank` ошибкой: коммит пройдёт, это только предупреждение.',
      'Не отсортировать массивы: тесты и сам commitlint ждут алфавитного порядка.',
      'Проверять служебные коммиты (`Merge branch …`): `git merge` создал бы коммит, который хук тут же забраковал бы.',
    ],
  },
  hints: [
    'Начните с `const { type, subject, body } = parseCommit(message)` и пары пустых массивов `errors`, `warnings`. Каждое правило — одна строка вида `if (условие) errors.push("имя")`.',
    '`type-enum` и `type-case` проверяются только когда type не `null`; `subject-case` и `subject-full-stop` — только когда subject не пустой.',
    'Для первой буквы: `/^\\p{L}/u.test(subject)`; для удаления кавычек — `replace(/\\x60.*?\\x60|".*?"|\'.*?\'/g, "")` (`\\x60` — это обратная кавычка).',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const configOrderQuiz = quiz({
  id: 'quality-config-order-quiz',
  level: 'M',
  question: 'Вы собрали eslint.config.js: сначала `prettier` (из eslint-config-prettier), потом `js.configs.recommended`, потом объект `{ rules: { quotes: ["error", "double"] } }`. Prettier в проекте настроен на одинарные кавычки. Что произойдёт при `eslint --fix` и последующем `prettier --check`?',
  options: [
    { text: 'Правило `quotes` из последнего объекта снова включится, потому что в flat config побеждает объект, стоящий ниже. `eslint --fix` заменит кавычки на двойные, а `prettier --check` начнёт ругаться. Конфиг Prettier нужно ставить последним.', correct: true, explain: 'Верно, мы видели это в лабе. eslint-config-prettier не «удаляет» правила навсегда, он лишь ставит им уровень off в своём объекте. Любой объект ниже может включить их заново. Поэтому он идёт в конце массива.' },
    { text: 'Ничего: объект `prettier` стоит первым, значит его выключения имеют приоритет над остальными.', explain: 'Приоритет в flat config обратный: чем ниже объект, тем он главнее. Первым ставят общие настройки, самым последним — то, что должно переопределить всё.' },
    { text: 'ESLint выдаст ошибку «правило quotes объявлено дважды».', explain: 'Дубликаты не ошибка: объекты сливаются, а повторное упоминание правила просто заменяет уровень (и настройки, если они указаны).' },
    { text: 'Prettier проигнорирует двойные кавычки из ESLint: форматтер всегда побеждает линтер, это зашито в оба инструмента.', explain: 'Инструменты друг о друге не знают. Именно поэтому нужны общие договорённости: либо отключить пересекающиеся правила (eslint-config-prettier), либо запускать только один из них на форматирование.' },
  ],
});

export const noVerifyQuiz = quiz({
  id: 'quality-no-verify-quiz',
  level: 'M',
  question: 'В проекте настроены husky, lint-staged и commitlint. Разработчик торопится и делает `git commit --no-verify -m "wip"`, а затем `git push`. Что в этой схеме на самом деле гарантирует, что код с нарушениями не попадёт в основную ветку?',
  options: [
    { text: 'Только проверка на сервере: CI (lint, format:check, тесты) как обязательный статус для слияния в защищённую ветку. Хуки на машине разработчика — удобство и быстрая обратная связь, а не защита.', correct: true, explain: 'Верно: хук живёт в клонированной папке, и его можно пропустить (`--no-verify`, переменная `HUSKY=0`, свежий клон без `npm install`, другой клиент git). Единственное, что нельзя обойти локально, — сервер, который не даст слить красный pull request.' },
    { text: 'Сам husky: он перехватывает `git commit` на уровне системы и флаг `--no-verify` не работает.', explain: 'Флаг работает: git просто не запускает хуки `pre-commit` и `commit-msg`. В лабе мы так закоммитили плохой код.' },
    { text: 'Скрипт `prepare` в package.json: он при каждом `git push` переустанавливает хуки.', explain: '`prepare` запускается при `npm install`, а не при `git push`, и только устанавливает хуки. Запуск хуков он не гарантирует.' },
    { text: 'Достаточно добавить хук `pre-push` с теми же проверками: его `--no-verify` не отключает.', explain: '`git push --no-verify` отключает и хук `pre-push`. Любой локальный хук — это договорённость, а не гарантия.' },
  ],
});

export const linterOrFormatterQuiz = quiz({
  id: 'quality-linter-or-formatter-quiz',
  level: 'J',
  question: 'Какие из этих проблем должен находить именно линтер (ESLint), а не форматтер (Prettier)?',
  options: [
    { text: 'Переменная объявлена, но нигде не используется.', correct: true, explain: 'Это про смысл программы, а не про внешний вид: такую переменную нельзя «отформатировать», её нужно удалить или использовать. Правило `no-unused-vars` входит в рекомендованный набор ESLint.' },
    { text: 'Внутри условия стоит присваивание: `if (user = null)`.', correct: true, explain: 'Почти наверняка опечатка вместо `===`. Форматтер перенесёт строку, но не заметит, что код делает не то. Ловит правило `no-cond-assign`.' },
    { text: 'В новом коде есть импорт из старой папки `src/legacy`, которую решили не использовать.', correct: true, explain: 'Архитектурное ограничение команды. Для него в ESLint есть `no-restricted-imports` (или `no-restricted-paths`); форматтер про такое ничего не знает.' },
    { text: 'В файле перемешаны табы и пробелы для отступов.', explain: 'Чисто внешний вид: Prettier за один прогон перепишет все отступы одинаково. Правило на отступы в ESLint только мешало бы Prettier.' },
    { text: 'Не хватает точки с запятой в конце строки.', explain: 'Тоже внешний вид. Prettier расставит (или уберёт, если так настроено) точки с запятой сам, не споря с человеком.' },
    { text: 'Строка длиннее 100 символов.', explain: 'Длиной строк занимается форматтер (`printWidth`): он сам перенесёт код. Правило `max-len` в ESLint только ругалось бы на то, что Prettier не умеет переносить (например, длинную строку).' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const qualityLab = lab({
  id: 'quality-hooks-lab',
  title: 'Три слоя защиты: Prettier, ESLint, хук коммита и commitlint',
  level: 'M',
  goal: 'собрать на пустом проекте всю цепочку: форматирование Prettier, проверки ESLint 10 (flat config), конфликт между ними и его устранение через eslint-config-prettier, хук pre-commit (husky + lint-staged), проверку сообщений коммитов (commitlint), обход хуков через --no-verify и «последний рубеж» — те же проверки скриптами для CI; в конце сравнить с Biome.',
  requires: ['Node.js 20+', 'npm', 'git', 'терминал bash или zsh', 'доступ в интернет (пакеты скачиваются)'],
  steps: [
    {
      title: 'Пустой проект и инструменты',
      text: 'Создаём папку, репозиторий git и проект Node. `npm pkg set type=module` включает в проекте современные `import`/`export` в файлах `.js` — ESLint 10 и наш конфиг написаны в этом формате. Последние две команды печатают версии: так мы убеждаемся, что обе программы поставились. Локальный `git config user.email` нужен, чтобы коммиты ниже работали, даже если глобально имя не задано; к вашему настоящему профилю он не относится.',
      commands: `
mkdir quality-lab
cd quality-lab
git init -b main
git config user.email "you@example.com"
git config user.name "You"
npm init -y
npm pkg set type=module
npm install --save-dev eslint @eslint/js globals prettier eslint-config-prettier
npx eslint --version
npx prettier --version
`,
      expected: 'две последние строки — номера версий: у ESLint с буквой `v` (например `v10.14.0`), у Prettier без неё (`3.9.10`).',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух последних команд (версии ESLint и Prettier):',
        rules: [
          { re: '^v\\d+\\.\\d+\\.\\d+', fail: 'Нет строки с версией ESLint вида `v10.14.0`. Проверь, что `npm install` завершился без ошибок.' },
          { re: '^\\d+\\.\\d+\\.\\d+$', fail: 'Нет строки с версией Prettier вида `3.9.10`.' },
        ],
        reject: [{ re: 'ERR!|command not found', fail: 'Установка не удалась — прочитай первую строку с `ERR!` выше.' }],
        sample: `
v10.14.0
3.9.10
`,
      },
      hints: ['Если `git init -b main` не знает ключ `-b` (старый git), выполни `git init`, затем `git branch -M main`.', 'Сообщение npm «moderate severity vulnerabilities» после установки — не ошибка: это отчёт `npm audit` о зависимостях, для лабы он не важен.'],
    },
    {
      title: 'Грязный код и проверка Prettier',
      text: 'Положим два файла «как пишут в спешке»: смесь кавычек, нет точек с запятой, отступ в четыре пробела, `var`, `==`, неиспользуемая переменная, `console.log`. Заодно сохраним копию в папку `../messy` — она пригодится в конце, для сравнения с Biome. `prettier --check` ничего не меняет, только отвечает «все ли файлы уже в нужном виде»: именно эта команда пойдёт в CI. Конфига ещё нет, Prettier работает со своими настройками по умолчанию.',
      commands: `
mkdir src
cat > src/app.js <<'EOF'
import { total } from "./utils.js"

var items = [{name:"tea",price:3},{name:"cake",price:5}]
const unused = 42

function show(list){
  console.log("Total: "+total(list))
  if (list.length == 0) { return }
}

show(items)
EOF
cat > src/utils.js <<'EOF'
export function total(list) {
    let sum = 0
    for (const item of list) { sum += item.price }
    return sum
}
EOF
mkdir ../messy
cp src/*.js ../messy/
npx prettier --check src
echo "exit=$?"
`,
      expected: 'Prettier перечисляет оба файла с пометкой `[warn]`, пишет `Code style issues found in 2 files`, и код выхода — 1.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx prettier --check src` и строки `exit=…`:',
        rules: [
          { re: '\\[warn\\] src/app\\.js', fail: 'Нет предупреждения про `src/app.js`. Проверь, что файлы созданы командами выше.' },
          { re: 'Code style issues found in 2 files', fail: 'Prettier должен найти проблемы в двух файлах.' },
          { re: '^exit=1$', fail: 'Код выхода должен быть 1: именно так `--check` «роняет» CI, когда формат нарушен.' },
        ],
        sample: `
Checking formatting...
[warn] src/app.js
[warn] src/utils.js
[warn] Code style issues found in 2 files. Run Prettier with --write to fix.
exit=1
`,
      },
      hints: ['Вставка нескольких heredoc подряд иногда съедает последнюю строку `EOF` — если терминал «ждёт», нажми Enter и проверь `cat src/utils.js`.'],
    },
    {
      title: 'Prettier переписывает файлы',
      text: 'Конфиг Prettier — файл `.prettierrc` в формате JSON; мы просим одинарные кавычки (`singleQuote`). `.prettierignore` работает как `.gitignore`: что в нём — Prettier не трогает. Затем `--write` перезаписывает файлы. Запустите его **дважды**: второй раз Prettier ничего не меняет и пишет `(unchanged)` — форматтер **идемпотентен**: результат применения к уже отформатированному коду тот же. Это главное свойство, на котором стоит «формат по сохранению» в редакторе и хук коммита.',
      commands: `
cat > .prettierrc <<'EOF'
{ "singleQuote": true }
EOF
printf 'node_modules\\ndist\\n' > .prettierignore
npx prettier --write src
npx prettier --write src
cat src/app.js
`,
      expected: 'первый запуск перечисляет файлы с временем (`src/app.js 26ms`), второй — те же файлы с пометкой `(unchanged)`. В `src/app.js` — одинарные кавычки, точки с запятой, массив из двух объектов столбиком.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод этого шага:',
        rules: [
          { re: 'src/app\\.js \\d+ms \\(unchanged\\)', fail: 'Нет строки `src/app.js … (unchanged)`: второй `--write` ничего не должен менять. Если её нет — запусти `npx prettier --write src` ещё раз.' },
          { re: "import \\{ total \\} from './utils\\.js';", fail: 'В `src/app.js` ожидаются одинарные кавычки и точка с запятой в импорте. Проверь `.prettierrc`.' },
          { re: "\\{ name: 'cake', price: 5 \\},", fail: 'Массив `items` должен лежать столбиком: по объекту на строку. Проверь вывод `cat src/app.js`.' },
        ],
        sample: `
src/app.js 12ms
src/utils.js 1ms
src/app.js 12ms (unchanged)
src/utils.js 1ms (unchanged)
import { total } from './utils.js';

var items = [
  { name: 'tea', price: 3 },
  { name: 'cake', price: 5 },
];
const unused = 42;

function show(list) {
  console.log('Total: ' + total(list));
  if (list.length == 0) {
    return;
  }
}

show(items);
`,
      },
      hints: ['Пустой вывод и `[error]` — Prettier не видит `.prettierrc` из-за опечатки в JSON (двойные кавычки у ключа обязательны).'],
    },
    {
      title: 'ESLint: flat config',
      text: 'Конфиг ESLint — файл `eslint.config.js`, который экспортирует **массив объектов**. По порядку: `{ ignores: [...] }` (единственный ключ — это глобальное игнорирование: dist и сам конфиг не проверяем); `js.configs.recommended` — готовый набор «безусловно полезных» правил от команды ESLint; `languageOptions.globals` — какие глобальные имена считать известными (`console`, `process` в Node; без этого правило `no-undef` ругалось бы на них); и наши правила. Намеренно добавим `quotes: double` — это правило **про оформление**, и оно скоро поссорится с Prettier. Код выхода `exit=1`: ESLint, нашедший ошибки, тоже «роняет» CI.',
      commands: `
cat > eslint.config.js <<'EOF'
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'eslint.config.js'] },
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': 'warn',
      quotes: ['error', 'double'],
    },
  },
];
EOF
npx eslint .
echo "exit=$?"
`,
      expected: 'для `src/app.js` — список: `quotes`, `no-var`, `no-unused-vars`, `no-console` (предупреждение), `eqeqeq`; в конце `✖ … problems (… errors, 1 warning)`, `exit=1`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx eslint .` и строку `exit=…`:',
        rules: [
          { re: 'no-var', fail: 'Нет правила `no-var`: в `app.js` должна остаться `var items`. Проверь, что шаг 3 выполнен до конца.' },
          { re: 'eqeqeq', fail: 'Нет `eqeqeq`: строка `list.length == 0` должна быть найдена.' },
          { re: 'quotes', fail: 'Нет `quotes`: Prettier поставил одинарные кавычки, а правило требует двойные.' },
          { re: 'no-unused-vars', fail: 'Нет `no-unused-vars` для `unused` — это правило из `js.configs.recommended`.' },
          { re: '^exit=1$', fail: 'Код выхода должен быть 1.' },
        ],
        sample: `
/work/quality-lab/src/app.js
   1:23  error    Strings must use doublequote                 quotes
   3:1   error    Unexpected var, use let or const instead     no-var
   4:11  error    Strings must use doublequote                 quotes
   5:11  error    Strings must use doublequote                 quotes
   7:7   error    'unused' is assigned a value but never used  no-unused-vars
  10:3   warning  Unexpected console statement                 no-console
  10:15  error    Strings must use doublequote                 quotes
  11:19  error    Expected '===' and instead saw '=='          eqeqeq

✖ 8 problems (7 errors, 1 warning)
  5 errors and 0 warnings potentially fixable with the \`--fix\` option.

exit=1
`,
      },
      hints: ['`Cannot find package \'@eslint/js\'` — не выполнился `npm install` в шаге 1 или вы вышли из папки `quality-lab`.'],
    },
    {
      title: 'Спор двух инструментов',
      text: '`eslint --fix` умеет исправлять часть замечаний сам (кавычки, `var` → `const`). Запустим его, а затем спросим Prettier, всё ли в порядке. Смотрите на первые строки `app.js`: ESLint **вернул двойные кавычки**, как просило его правило, и теперь форматтер недоволен. Если ничего не делать, `eslint --fix` и `prettier --write` в хуке будут переписывать файл туда-сюда.',
      commands: `
npx eslint src --fix
npx prettier --check src
head -3 src/app.js
`,
      expected: 'Prettier снова пишет `[warn] src/app.js`; в первых строках `app.js` — `import { total } from "./utils.js";` с двойными кавычками, `var items` уже заменён на `const items`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод трёх команд (ошибки ESLint можно не копировать):',
        rules: [
          { re: '\\[warn\\] src/app\\.js', fail: 'Prettier должен пожаловаться на `src/app.js`. Если нет — `eslint --fix` не вернул двойные кавычки; проверь правило `quotes` в конфиге.' },
          { re: 'from "\\./utils\\.js"', fail: 'В первых строках `app.js` ожидаются двойные кавычки после `eslint --fix`.' },
        ],
        sample: `
/work/quality-lab/src/app.js
   7:7   error    'unused' is assigned a value but never used  no-unused-vars
  10:3   warning  Unexpected console statement                 no-console
  11:19  error    Expected '===' and instead saw '=='          eqeqeq

✖ 3 problems (2 errors, 1 warning)

Checking formatting...
[warn] src/app.js
[warn] Code style issues found in the above file. Run Prettier with --write to fix.
import { total } from "./utils.js";

const items = [
`,
      },
    },
    {
      title: 'Почему так, и кто прав',
      text: 'Остановимся и ответим на вопрос.',
      check: {
        type: 'question',
        question: 'Почему форматтер и линтер «подрались» из-за кавычек, и как это решают на практике?',
        options: [
          { text: 'У ESLint есть правило оформления `quotes`, которое пересекается с работой Prettier. Решение: отдать оформление одному инструменту — Prettier — и выключить правила ESLint, которые с ним конфликтуют (это делает пакет eslint-config-prettier).', correct: true, explain: 'Верно. Линтер ищет ошибки, форматтер отвечает за вид. Правила оформления в ESLint либо не нужны, либо должны быть выключены.' },
          { text: 'Prettier устарел, а ESLint умеет всё то же самое; нужно удалить Prettier.', explain: 'Нет. ESLint не умеет перепечатывать код целиком по ширине строки; вы уже видели, как Prettier решает, что влезет в строку. Без него пришлось бы вручную настраивать десятки правил оформления.' },
          { text: 'Это ошибка в одной из программ; нужно подождать исправления.', explain: 'Ошибки нет: оба инструмента честно выполняют разные, но пересекающиеся инструкции.' },
          { text: 'Нужно запускать их в разном порядке: сначала Prettier, потом ESLint, и конфликт исчезнет.', explain: 'Порядок только меняет, кто «победит» в этот раз. Пока правила противоречат друг другу, победитель — последний запущенный, а проверка `--check` для другого всё равно будет падать.' },
        ],
      },
    },
    {
      title: 'eslint-config-prettier',
      text: 'Пакет `eslint-config-prettier` — это объект flat config, который **выключает** (`off`) все правила ESLint, пересекающиеся с оформлением. Ставим его **последним** в массиве (в flat config побеждает нижний объект: если бы он был выше нашего `quotes`, наше правило включилось бы заново). Мы перепишем конфиг, отформатируем код и проверим результат двумя способами: `eslint --print-config` покажет итоговую настройку `quotes` для файла (уровень 0 — выключено, настройка `"double"` осталась, но не действует), а команда `eslint-config-prettier` из этого же пакета проверяет конфиг на конфликты.',
      commands: `
cat > eslint.config.js <<'EOF'
import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default [
  { ignores: ['dist/', 'eslint.config.js'] },
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': 'warn',
      quotes: ['error', 'double'],
    },
  },
  prettier,
];
EOF
npx prettier --write src
npx eslint .
npx eslint --print-config src/app.js | grep -A3 '"quotes"'
npx eslint-config-prettier src/app.js
`,
      expected: 'в выводе `npx eslint .` больше нет `quotes`: остались `no-unused-vars`, `no-console`, `eqeqeq`. `--print-config` показывает `"quotes": [ 0, "double" ]`, последняя команда пишет `No rules that are unnecessary or conflict with Prettier were found.`',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага (достаточно последних строк: список ESLint, `"quotes"` и ответ eslint-config-prettier):',
        rules: [
          { re: '"quotes": \\[\\s*0,\\s*"double"', fail: 'Итоговое правило `quotes` должно быть `[0, "double"]` — выключено, настройка сохранилась. Если нет — `prettier` стоит не последним в массиве.' },
          { re: 'No rules that are unnecessary or conflict with Prettier were found', fail: 'Проверка пакета нашла конфликты: возможно, `prettier` поставлен не в конец массива.' },
          { re: 'eqeqeq', fail: 'В списке ESLint ожидается `eqeqeq` — это правило осталось в силе.' },
        ],
        reject: [{ re: 'Strings must use doublequote', fail: 'Правило `quotes` всё ещё работает: подключи `prettier` последним объектом массива.' }],
        sample: `
src/app.js 12ms
src/utils.js 1ms (unchanged)

/work/quality-lab/src/app.js
   7:7   error    'unused' is assigned a value but never used  no-unused-vars
  10:3   warning  Unexpected console statement                 no-console
  11:19  error    Expected '===' and instead saw '=='          eqeqeq

✖ 3 problems (2 errors, 1 warning)

    "quotes": [
      0,
      "double"
    ],
No rules that are unnecessary or conflict with Prettier were found.
`,
      },
    },
    {
      title: 'Чистый код и скрипты для CI',
      text: '`--fix` уже заменил `var` на `const`, а оставшееся нужно решить **человеку**: удалить неиспользуемую переменную, убрать `console.log` (в этом проекте это предупреждение; `--max-warnings 0` превращает любое предупреждение в провал), заменить `==` на `===` (`eqeqeq` ESLint сам не исправляет: поведение у `==` и `===` разное, автозамена могла бы сломать код — важный принцип: **автоисправление допустимо только там, где смысл не меняется**). Перепишем `app.js` целиком и заведём два скрипта: `lint` и `format:check`. Именно их запускает CI.',
      commands: `
cat > src/app.js <<'EOF'
import { total } from './utils.js';

const items = [
  { name: 'tea', price: 3 },
  { name: 'cake', price: 5 },
];

function show(list) {
  if (list.length === 0) {
    return 'empty';
  }
  return 'Total: ' + total(list);
}

export { items, show };
EOF
npm pkg set scripts.lint="eslint . --max-warnings 0"
npm pkg set scripts.format="prettier --write ."
npm pkg set "scripts.format:check=prettier --check ."
npm run lint && npm run format:check
echo "exit=$?"
`,
      expected: 'оба скрипта проходят молча (Prettier пишет `All matched files use Prettier code style!`), в конце `exit=0`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага целиком:',
        rules: [
          { re: 'All matched files use Prettier code style!', fail: 'Prettier нашёл неотформатированные файлы. Выполни `npm run format` и повтори.' },
          { re: '^exit=0$', fail: 'Хотя бы один скрипт упал. Прочитай сообщение ESLint или Prettier над строкой `exit=…`.' },
        ],
        reject: [{ re: 'problems? \\(', fail: 'ESLint ещё находит замечания. Сравни свой `src/app.js` с кодом в шаге.' }],
        sample: `
> quality-lab@1.0.0 lint
> eslint . --max-warnings 0


> quality-lab@1.0.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
exit=0
`,
      },
      hints: ['`npm pkg set "scripts.format:check=…"` — кавычки вокруг ключа обязательны: двоеточие внутри имени.'],
    },
    {
      title: 'Хук коммита: husky и lint-staged',
      text: 'Теперь проверка запускается сама. **husky** — маленькая программа, которая направляет git на папку `.husky`: `husky init` создаёт её и записывает в `package.json` скрипт `prepare` (npm запускает его после каждого `npm install`, так хуки ставятся у каждого, кто клонирует проект). **lint-staged** запускает команды не на всём проекте, а только на файлах, добавленных в коммит (`git add`), и этим экономит время. Мы заменяем стандартный `npm test` в `.husky/pre-commit` на `npx lint-staged` и задаём в конфиге: для JS — `eslint --max-warnings 0 --no-warn-ignored --fix`, затем `prettier --write`; для JSON/Markdown/CSS — `prettier --write`. Ключ `--no-warn-ignored` нужен потому, что lint-staged передаёт ESLint все добавленные в коммит файлы, в том числе `eslint.config.js`, а он у нас в `ignores`: без ключа ESLint напишет об игнорируемом файле предупреждение, и `--max-warnings 0` провалит коммит (мы проверили это на себе). `git config core.hooksPath` показывает, куда теперь смотрит git.',
      commands: `
npm install --save-dev husky lint-staged
npx husky init
echo "npx lint-staged" > .husky/pre-commit
cat > lint-staged.config.js <<'EOF'
export default {
  '*.{js,jsx,ts,tsx}': ['eslint --max-warnings 0 --no-warn-ignored --fix', 'prettier --write'],
  '*.{json,md,css}': 'prettier --write',
};
EOF
printf 'node_modules\\n' > .gitignore
git config core.hooksPath
cat .husky/pre-commit
`,
      expected: '`.husky/_` (папка с заглушками, которые вызывают ваши скрипты) и `npx lint-staged`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух последних команд:',
        rules: [
          { re: '^\\.husky/_$', fail: '`core.hooksPath` должен быть `.husky/_`. Если пусто — `npx husky init` не выполнился: проверь, что это папка с git-репозиторием и в `package.json` есть `"prepare": "husky"`.' },
          { re: '^npx lint-staged$', fail: 'В `.husky/pre-commit` должна быть одна строка `npx lint-staged`.' },
        ],
        sample: `
.husky/_
npx lint-staged
`,
      },
      hints: ['Если `core.hooksPath` пуст, выполни `npx husky` (без аргументов) — он пропишет путь.'],
    },
    {
      title: 'Первый коммит с хуком',
      text: 'Коммитим всё. Перед созданием коммита git запустит `pre-commit`, тот — `lint-staged`. Вы увидите, какие шаблоны сработали, сколько файлов в каждом и какие команды выполняются; задачи **одного** шаблона идут по очереди (ESLint, потом Prettier), а **разные** шаблоны — параллельно. Предупреждение про «backup» нормально для самого первого коммита: нет прежней версии, чтобы откатываться, если что-то пойдёт не так. Сообщение `chore: init` — по формату Conventional Commits, пригодится в следующих шагах.',
      commands: `
git add -A
git commit -m "chore: init"
git log --oneline
`,
      expected: 'в выводе видно `*.{js,jsx,ts,tsx} — N files`, команды `eslint --max-warnings 0 --no-warn-ignored --fix` и `prettier --write`, затем строка `[main …] chore: init` и в журнале один коммит.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага (достаточно середины и конца):',
        rules: [
          { re: 'eslint --max-warnings 0 --no-warn-ignored --fix', fail: 'Хук не запустился: в выводе нет команды lint-staged. Проверь `git config core.hooksPath` и файл `.husky/pre-commit`.' },
          { re: '\\[main (\\(root-commit\\) )?[0-9a-f]+\\] chore: init', fail: 'Коммит не создан. Если хук упал — прочитай ошибку ESLint выше, исправь файл и повтори.' },
        ],
        sample: `
⚠ Skipping backup because there’s no initial commit yet. This might result in data loss.

⋯ Preparing lint-staged…
✔ Done preparing lint-staged!
⋯ Running tasks for staged files…
    *.{js,jsx,ts,tsx} — 4 files
      ⋯ eslint --max-warnings 0 --no-warn-ignored --fix
      ⋯ prettier --write
    *.{json,md,css} — 2 files
      ⋯ prettier --write

✔ prettier --write
✔ eslint --max-warnings 0 --no-warn-ignored --fix
✔ prettier --write

✔ Done running tasks for staged files!
⋯ Staging changes from tasks…
✔ Done staging changes from tasks!
[main (root-commit) 66d78db] chore: init
 10 files changed, 1213 insertions(+)
 create mode 100644 .gitignore
 create mode 100644 .husky/pre-commit
 create mode 100644 .prettierignore
 create mode 100644 .prettierrc
 create mode 100644 eslint.config.js
 create mode 100644 lint-staged.config.js
 create mode 100644 package-lock.json
 create mode 100644 package.json
 create mode 100644 src/app.js
 create mode 100644 src/utils.js
66d78db chore: init
`,
      },
    },
    {
      title: 'Плохой код не проходит',
      text: 'Допишем в `utils.js` функцию с `==` (ESLint её не исправит сам, а предупреждения запрещены) и попробуем закоммитить. Хук должен остановить коммит: команда `eslint` завершится с ошибкой, `lint-staged` отменит все остальные задачи и вернёт состояние файлов, а git прервёт `git commit`. После этого откатим изменение: `git reset --hard` вернёт рабочую папку к последнему коммиту.',
      commands: `
echo "export const isFive = (a) => a == 5;" >> src/utils.js
git add -A
git commit -m "feat: add isFive"
echo "exit=$?"
git reset --hard HEAD
`,
      expected: 'сообщение `Expected \'===\' and instead saw \'==\'` от ESLint, `husky - pre-commit script failed (code 1)`, `exit=1`; после `reset` — `HEAD is now at … chore: init`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: 'eqeqeq', fail: 'В выводе нет замечания `eqeqeq`: ESLint не проверил файл. Убедись, что хук включён (шаг 9).' },
          { re: 'pre-commit script failed', fail: 'Нет строки `husky - pre-commit script failed`: коммит прошёл? Тогда хук не сработал.' },
          { re: '^exit=1$', fail: '`git commit` должен вернуть код 1 — коммит отменён.' },
        ],
        sample: `
⋯ Backing up original state…
✔ Done backing up original state (27300a9)!
⋯ Running tasks for staged files…
    *.{js,jsx,ts,tsx} — 1 file
      ⋯ eslint --max-warnings 0 --no-warn-ignored --fix
      ⋯ prettier --write

✖ eslint --max-warnings 0 --no-warn-ignored --fix
↓ prettier --write

✖ Failed to run tasks for staged files!
↓ Skipped staging changes from tasks…
⋯ Reverting to original state because of errors…
✔ Done reverting to original state!
⋯ Cleaning up temporary files…
✔ Done cleaning up temporary files!

✖ eslint --max-warnings 0 --no-warn-ignored --fix:

/work/quality-lab/src/utils.js
  8:32  error  Expected '===' and instead saw '=='  eqeqeq

✖ 1 problem (1 error, 0 warnings)
husky - pre-commit script failed (code 1)
exit=1
HEAD is now at 66d78db chore: init
`,
      },
      hints: ['Коммит прошёл? Значит хук не включён; вернись к шагу 9 и проверь `git config core.hooksPath`.'],
    },
    {
      title: 'commitlint: проверка сообщений',
      text: '**commitlint** проверяет само сообщение коммита по правилам Conventional Commits (`type(scope): subject`). Хук `commit-msg` получает путь к файлу сообщения первым аргументом (`$1`) и передаёт его в `commitlint --edit`. Правила берём из готового пакета `@commitlint/config-conventional`. Сделаем небольшое изменение и попробуем два коммита: с плохим сообщением и с хорошим.',
      commands: `
npm install --save-dev @commitlint/cli @commitlint/config-conventional
cat > commitlint.config.js <<'EOF'
export default { extends: ['@commitlint/config-conventional'] };
EOF
echo 'npx --no -- commitlint --edit "$1"' > .husky/commit-msg
echo "// note" >> src/utils.js
git add -A
git commit -m "fixed stuff"
echo "exit=$?"
git commit -m "fix: add note to utils"
`,
      expected: 'первый коммит отклонён: `subject may not be empty [subject-empty]` и `type may not be empty [type-empty]`, `exit=1`; второй проходит (`[main …] fix: add note to utils`).',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага (последние строки каждого коммита):',
        rules: [
          { re: 'subject may not be empty \\[subject-empty\\]', fail: 'Нет ошибки `subject-empty`: commitlint не проверил сообщение «fixed stuff». Проверь `.husky/commit-msg` и `commitlint.config.js`.' },
          { re: 'type may not be empty \\[type-empty\\]', fail: 'Нет ошибки `type-empty`.' },
          { re: '^exit=1$', fail: 'Первый коммит должен быть отклонён.' },
          { re: '\\[main [0-9a-f]+\\] fix: add note to utils', fail: 'Второй коммит (с правильным сообщением) не создан.' },
        ],
        sample: `
⋯ Backing up original state…
✔ Done backing up original state (070cdc9)!
⋯ Running tasks for staged files…
    *.{js,jsx,ts,tsx} — 2 files
      ⋯ eslint --max-warnings 0 --no-warn-ignored --fix
      ⋯ prettier --write
    *.{json,md,css} — 2 files
      ⋯ prettier --write

✔ prettier --write
✔ eslint --max-warnings 0 --no-warn-ignored --fix
✔ prettier --write

✔ Done running tasks for staged files!
⋯ Staging changes from tasks…
✔ Done staging changes from tasks!
⋯ Cleaning up temporary files…
✔ Done cleaning up temporary files!
⧗   --- input ---
fixed stuff
✖   subject may not be empty [subject-empty]
✖   type may not be empty [type-empty]

✖   found 2 problems, 0 warnings
ⓘ   Get help: https://github.com/conventional-changelog/commitlint/#what-is-commitlint

husky - commit-msg script failed (code 1)
exit=1
⋯ Backing up original state…
✔ Done backing up original state (d7d6343)!
⋯ Running tasks for staged files…
    *.{js,jsx,ts,tsx} — 2 files
      ⋯ eslint --max-warnings 0 --no-warn-ignored --fix
      ⋯ prettier --write
    *.{json,md,css} — 2 files
      ⋯ prettier --write

✔ prettier --write
✔ eslint --max-warnings 0 --no-warn-ignored --fix
✔ prettier --write

✔ Done running tasks for staged files!
⋯ Staging changes from tasks…
✔ Done staging changes from tasks!
⋯ Cleaning up temporary files…
✔ Done cleaning up temporary files!
[main c6bbde6] fix: add note to utils
 5 files changed, 941 insertions(+)
 create mode 100644 .husky/commit-msg
 create mode 100644 commitlint.config.js
`,
      },
      hints: ['Первый коммит прошёл? Файл `.husky/commit-msg` не создан или в нём нет `"$1"`.'],
    },
    {
      title: '--no-verify и «последний рубеж»',
      text: 'Любой локальный хук можно обойти. Ключ `--no-verify` пропускает `pre-commit` и `commit-msg`. Закоммитим заведомо плохой код с плохим сообщением и затем запустим те же проверки, что делает CI: `npm run lint`. Они упадут — и на сервере запрет слияния сработает независимо от того, что сделал разработчик у себя.',
      commands: `
echo "export const isFive = (a) => a == 5;" >> src/utils.js
git add -A
git commit --no-verify -m "wip stuff"
git log --oneline
npm run lint
echo "exit=$?"
`,
      expected: 'коммит `wip stuff` создан без единой проверки; `npm run lint` печатает замечание `eqeqeq` и `exit=1`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: 'wip stuff', fail: 'Коммит `wip stuff` не создан: `--no-verify` должен был пропустить хуки.' },
          { re: 'eqeqeq', fail: '`npm run lint` должен найти `==`.' },
          { re: '^exit=1$', fail: 'Скрипт lint должен завершиться кодом 1.' },
        ],
        sample: `
[main 9bab6b1] wip stuff
 1 file changed, 1 insertion(+)
9bab6b1 wip stuff
c6bbde6 fix: add note to utils
66d78db chore: init

> quality-lab@1.0.0 lint
> eslint . --max-warnings 0


/work/quality-lab/src/utils.js
  9:32  error  Expected '===' and instead saw '=='  eqeqeq

✖ 1 problem (1 error, 0 warnings)

exit=1
`,
      },
    },
    {
      title: 'Что гарантирует чистую ветку',
      text: 'Подведём итог слоёв.',
      check: {
        type: 'question',
        question: 'Хуки обошли, плохой коммит в истории. Что из перечисленного не даст ему попасть в main?',
        options: [
          { text: 'CI запускает `npm run lint` и `npm run format:check` (и тесты) для каждого pull request, а слияние в main разрешено только при зелёном CI (защита ветки в настройках репозитория).', correct: true, explain: 'Верно: сервер — единственное место, которое разработчик не может отключить у себя. Хуки и редактор ловят большую часть ошибок раньше, CI — все.' },
          { text: 'Договорённость в README «не используйте --no-verify».', explain: 'Договорённость полезна, но это не механизм: в спешке её нарушают. Правило должно быть проверяемым.' },
          { text: 'Сам `lint-staged`: он блокирует `git push` с неотформатированными файлами.', explain: '`lint-staged` запускается только в `pre-commit`; на `push` он не влияет, а `--no-verify` его отключает.' },
          { text: 'Ничего: если хуки обошли, плохой код всё равно попадёт в main.', explain: 'Попадёт, только если на сервере нет проверки. С обязательным CI — нет.' },
        ],
      },
    },
    {
      title: 'Бонус: то же одним инструментом — Biome',
      text: '**Biome** — линтер и форматтер в одной программе (написана на Rust, поэтому очень быстрая). Попробуем на исходном «грязном» коде из `../messy`. `biome check` проверяет формат и правила, `--write` применяет **безопасные** исправления и форматирование; «небезопасные» (которые могут изменить поведение: `unused`, `==`) оставляет вам. Конфиг — один файл `biome.json`. Обратите внимание: отформатированный Biome код почти совпадает с результатом Prettier.',
      commands: `
cd ..
mkdir biome-try
cd biome-try
npm init -y
npm pkg set type=module
npm install --save-dev --save-exact @biomejs/biome
cp -r ../messy src
cat > biome.json <<'EOF'
{
  "formatter": { "indentStyle": "space" },
  "javascript": { "formatter": { "quoteStyle": "single" } }
}
EOF
npx biome check src 2>&1 | grep -E "^src|Checked|Found"
npx biome check --write src 2>&1 | grep -E "^src|Checked|Found"
`,
      expected: 'первый запуск: ошибки форматирования (`src/app.js format`) и правила (`noDoubleEquals`, `noUnusedVariables`, `useTemplate`); после `--write`: `Fixed 2 files`, остаются только те, что Biome не решился исправить сам.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух последних команд:',
        rules: [
          { re: 'lint/suspicious/noDoubleEquals', fail: 'Biome должен был найти `==` (правило `noDoubleEquals`).' },
          { re: 'Fixed 2 files', fail: 'Нет строки `Fixed 2 files`: `--write` не применил форматирование к обоим файлам.' },
        ],
        sample: `
src/app.js:7:15 lint/style/useTemplate  FIXABLE  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
src/app.js:4:7 lint/correctness/noUnusedVariables  FIXABLE  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
src/app.js:8:19 lint/suspicious/noDoubleEquals  FIXABLE  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
src/app.js format ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
src/utils.js format ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Checked 2 files in 10ms. No fixes applied.
Found 3 errors.
Found 1 warning.
Found 1 info.
src/app.js:10:15 lint/style/useTemplate  FIXABLE  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
src/app.js:7:7 lint/correctness/noUnusedVariables  FIXABLE  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
src/app.js:11:19 lint/suspicious/noDoubleEquals  FIXABLE  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Checked 2 files in 1932µs. Fixed 2 files.
Found 1 error.
Found 1 warning.
Found 1 info.
`,
      },
    },
  ],
  cleanup: `
cd ..
rm -rf quality-lab biome-try messy
`,
});
