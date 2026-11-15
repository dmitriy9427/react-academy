import { exercise, playground, quiz } from '../../src/data/types';

// ───────────────────────── песочница ─────────────────────────
// WGSL и TSL в песочнице не запускаются (нужен WebGPU), поэтому живой шейдер здесь — GLSL-версия того же рисунка,
// который в уроке записан на TSL и на WGSL: кольца, бегущие от центра.

export const rippleDemo = playground({
  id: 'tsl-ripple-glsl-demo',
  title: 'Кольца от центра (GLSL): тот же рисунок, который в уроке записан на TSL и WGSL',
  env: 'glsl',
  aspect: 2,
  code: `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях
uniform float uTime;      // секунды с начала
uniform float uFreq;      // @range 2 40 20 1
uniform float uSpeed;     // @range 0 10 4 0.5
out vec4 fragColor;

// Это функция ripple из урока: d — расстояние от центра, sin даёт кольца, 0.5 * … + 0.5 сдвигает -1..1 в 0..1.
float ripple(vec2 p, float t) {
  float d = length(p - 0.5);
  return sin(d * uFreq - t * uSpeed) * 0.5 + 0.5;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  fragColor = vec4(ripple(uv, uTime), 0.2, 0.9, 1.0);
}
`,
});

// ───────────────────────── квизы ─────────────────────────

export const jsIfQuiz = quiz({
  id: 'tsl-js-if-quiz',
  level: 'M',
  question: 'В TSL-коде написано обычное JavaScript-`if` от ноды. Что произойдёт?',
  code: `const x = uniform(0.2);

const color = Fn(() => {
  const c = vec3(0, 0, 0).toVar();
  if (x.greaterThan(0.5)) {   // обычный JS-if, не If из TSL
    c.assign(vec3(1, 0, 0));
  }
  return c;
});`,
  options: [
    { text: 'Ничего хорошего: условие JS вычисляется один раз при сборке шейдера, а нода — объект, то есть «истина»; присваивание попадёт в шейдер безусловно', correct: true, explain: 'JS не знает, что внутри ноды будет число на видеокарте. `x.greaterThan(0.5)` — это объект-нода, а объект в `if` всегда «истина». Поэтому тело выполняется при сборке, и в шейдер попадает `c = vec3(1, 0, 0)` без всякого условия. Для условия на видеокарте нужны `If(...)`, `select(...)` или `mix(...)`.' },
    { text: 'В шейдере появится настоящий `if (x > 0.5)`, JS это перехватит', explain: 'JS не умеет перехватывать `if`. Настоящее условие делает только `If(...)` из TSL — функция с большой буквы.' },
    { text: 'Будет ошибка «condition is not boolean»', explain: 'JS спокойно принимает любой объект как условие, ошибки не будет — а значит, баг останется незамеченным.' },
    { text: 'Тело `if` не выполнится никогда, потому что 0.2 < 0.5', explain: '0.2 лежит в uniform на видеокарте и в момент сборки шейдера JS его не сравнивает; сравнивать нечем — перед JS лежит объект-нода.' },
  ],
});

export const wgslConvQuiz = quiz({
  id: 'wgsl-implicit-quiz',
  level: 'M',
  question: 'В WGSL объявлены `var a: i32 = 2;` и `var b: f32 = 1.5;`. Какие строки скомпилируются? (Неявные преобразования между конкретными числовыми типами в WGSL не делаются.)',
  options: [
    { text: '`let c = f32(a) * b;`', correct: true, explain: 'Явное преобразование `f32(a)` превращает целое в дробное; дальше f32 * f32.' },
    { text: '`let c = b * 2;`', correct: true, explain: 'Число `2` без суффикса — «абстрактное» целое: компилятор сам подгоняет его под тип f32. Неявно подгоняются только такие литералы, а не переменные.' },
    { text: '`let c = a * b;`', explain: '`a` — это i32, `b` — f32. Два разных конкретных типа без явного преобразования — ошибка компиляции.' },
    { text: '`let c: f32 = a;`', explain: 'Присваивание i32 в f32 — то же самое смешение типов. Нужно `f32(a)`.' },
  ],
});

export const workgroupQuiz = quiz({
  id: 'tsl-compute-workgroup-quiz',
  level: 'S',
  question: 'В TSL записано `Fn(...)().compute(1000)`, а размер рабочей группы по умолчанию — 64. Сколько групп запустит Three (как в коде `WebGPUBackend`: `Math.ceil(count / size)`) и зачем в сгенерированном WGSL строка `if (instanceIndex >= count) { return; }`?',
  options: [
    { text: '16 групп = 1024 запуска; последние 24 запуска получили номер ≥ 1000 и выходят по проверке, чтобы не писать за границу буфера', correct: true, explain: '1000 / 64 = 15,6 → вверх до 16. Запусков 16 × 64 = 1024, а данных 1000. Лишние 24 потока обязаны выйти, иначе запишут за границу массива.' },
    { text: '15 групп = 960 запусков; 40 элементов остаются необработанными', explain: 'Округление идёт вверх, а не вниз; иначе хвост данных всегда оставался бы нетронутым.' },
    { text: '1000 групп по одному потоку; проверка нужна для безопасности, но срабатывает редко', explain: 'Размер группы — 64, а не 1; при размере 1 видеокарта работала бы очень неэффективно.' },
    { text: '16 групп, но проверка нужна только отладчику и в готовом шейдере не обязательна', explain: 'Нужна всегда: размер данных редко кратен размеру группы, а запись за границу буфера — ошибка или мусор.' },
  ],
});

// ───────────────────────── задачи ─────────────────────────

export const wgslTypeTask = exercise({
  id: 'wgsl-type-map',
  title: 'Типы GLSL → типы WGSL',
  level: 'J',
  starter: `
// wgslType(glslType, short = false) → строка с типом WGSL.
//   float → f32, int → i32, uint → u32, bool → bool
//   vec2/3/4   → vec3<f32>       (короткая запись, short = true: vec3f)
//   ivecN      → vecN<i32>       (короткая: vecNi)
//   uvecN      → vecN<u32>       (короткая: vecNu)
//   bvecN      → vecN<bool>      (короткой записи нет — всегда длинная)
//   mat2/3/4   → matNxN<f32>     (короткая: matNxNf)
// Неизвестный тип (например sampler2D) — бросить Error с текстом \`unknown type: <тип>\`.
function wgslType(glslType, short = false) {
  return glslType;
}
`,
  solution: `
const SCALARS = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool' };
const PREFIX = { vec: ['f32', 'f'], ivec: ['i32', 'i'], uvec: ['u32', 'u'], bvec: ['bool', null] };

function wgslType(glslType, short = false) {
  if (SCALARS[glslType]) return SCALARS[glslType];
  let m = /^(vec|ivec|uvec|bvec)([234])$/.exec(glslType);
  if (m) {
    const [elem, letter] = PREFIX[m[1]];
    return short && letter ? 'vec' + m[2] + letter : 'vec' + m[2] + '<' + elem + '>';
  }
  m = /^mat([234])$/.exec(glslType);
  if (m) {
    const n = m[1];
    return short ? 'mat' + n + 'x' + n + 'f' : 'mat' + n + 'x' + n + '<f32>';
  }
  throw new Error('unknown type: ' + glslType);
}
`,
  tests: `
it('скаляры', () => {
  expect(wgslType('float')).toBe('f32');
  expect(wgslType('int')).toBe('i32');
  expect(wgslType('uint')).toBe('u32');
  expect(wgslType('bool')).toBe('bool');
});

it('векторы: длинная запись', () => {
  expect(wgslType('vec2')).toBe('vec2<f32>');
  expect(wgslType('vec4')).toBe('vec4<f32>');
  expect(wgslType('ivec3')).toBe('vec3<i32>');
  expect(wgslType('uvec2')).toBe('vec2<u32>');
  expect(wgslType('bvec4')).toBe('vec4<bool>');
});

it('векторы: короткая запись', () => {
  expect(wgslType('vec3', true)).toBe('vec3f');
  expect(wgslType('ivec2', true)).toBe('vec2i');
  expect(wgslType('uvec4', true)).toBe('vec4u');
  expect(wgslType('bvec3', true)).toBe('vec3<bool>');
});

it('матрицы', () => {
  expect(wgslType('mat4')).toBe('mat4x4<f32>');
  expect(wgslType('mat3', true)).toBe('mat3x3f');
});

it('скаляры не меняются от short', () => {
  expect(wgslType('float', true)).toBe('f32');
});

it('неизвестный тип — ошибка с именем', () => {
  expect(() => wgslType('sampler2D')).toThrow('unknown type: sampler2D');
  expect(() => wgslType('vec5')).toThrow('unknown type: vec5');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем таблица', text: 'Почти весь перенос шейдера GLSL → WGSL — это замена типов и синтаксиса. Типы в WGSL пишутся «с параметром»: `vec3<f32>` — вектор из трёх `f32`. Для частых случаев есть короткие имена: `vec3f`, `vec2i`, `mat4x4f`.' },
      { title: 'Скаляры — словарь', text: 'Четыре имени переводятся один к одному.', code: `const SCALARS = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool' };` },
      { title: 'Векторы — регулярка', text: 'Название вектора состоит из приставки (`vec`, `ivec`, `uvec`, `bvec`) и размера. Приставка задаёт тип элементов. У `bvec` короткой записи нет, поэтому у него в таблице `null` вместо буквы.', code: `const m = /^(vec|ivec|uvec|bvec)([234])$/.exec(glslType);` },
      { title: 'Матрицы', text: 'Квадратная `mat3` в GLSL — `mat3x3<f32>` в WGSL (в WGSL у матрицы всегда два размера: столбцы × строки).' },
    ],
    mistakes: [
      'Для `ivec3` вернуть `vec3<f32>`: тип элементов теряется, и целые станут дробными.',
      'Дать короткую запись `vec3b` для `bvec3`: такой записи в WGSL нет.',
      'Вместо `throw` вернуть `undefined` для неизвестного типа: ошибка всплывёт позже и в другом месте.',
    ],
  },
  hints: [
    'Скаляры лучше хранить в объекте-словаре, а векторы и матрицы разбирать регулярками с двумя группами: приставка и число.',
    'Для вектора нужны две вещи: тип элементов (`f32`, `i32`, …) и буква для короткой записи (`f`, `i`, `u`).',
    'Если ни одно правило не подошло — `throw new Error(\'unknown type: \' + glslType)`.',
  ],
});

export const modBugTask = exercise({
  id: 'wgsl-mod-bug',
  title: '🐞 mod из GLSL: почему нельзя просто написать %',
  level: 'M',
  kind: 'bug',
  starter: `
// modToWgsl(x, y) получает два выражения-строки (например 'a + b' и '3.0') и возвращает строку WGSL,
// которая считает то же, что GLSL mod(x, y): x - y * floor(x / y).
// Результат mod в GLSL всегда имеет знак y (при y > 0 — неотрицательный): mod(-1.0, 3.0) = 2.0.
// Сейчас функция пишет оператор %, а у него другой смысл. Исправь, не забыв про скобки вокруг выражений.
function modToWgsl(x, y) {
  return '(' + x + ') % (' + y + ')';
}
`,
  solution: `
function modToWgsl(x, y) {
  return '(' + x + ') - (' + y + ') * floor((' + x + ') / (' + y + '))';
}
`,
  tests: `
// Выполняем сгенерированную строку как JavaScript: floor и имена переменных передаём как аргументы.
function run(expr, vars) {
  const names = Object.keys(vars);
  return new Function('floor', ...names, 'return ' + expr)(Math.floor, ...names.map((n) => vars[n]));
}

it('положительные числа', () => {
  expect(run(modToWgsl('5.5', '2.0'), {})).toBeCloseTo(1.5);
});

it('отрицательное x: результат положительный, как в GLSL', () => {
  expect(run(modToWgsl('-1.0', '3.0'), {})).toBeCloseTo(2);
  expect(run(modToWgsl('-7.5', '2.0'), {})).toBeCloseTo(0.5);
});

it('выражения в аргументах берутся в скобки', () => {
  // mod(a + b, c) при a = -1, b = 0.5, c = 3 равен mod(-0.5, 3) = 2.5
  expect(run(modToWgsl('a + b', 'c'), { a: -1, b: 0.5, c: 3 })).toBeCloseTo(2.5);
  // mod(a, b - c) при a = 7, b = 5, c = 2 равен mod(7, 3) = 1
  expect(run(modToWgsl('a', 'b - c'), { a: 7, b: 5, c: 2 })).toBeCloseTo(1);
});

it('используется floor, а не оператор %', () => {
  const s = modToWgsl('x', 'y');
  expect(s).toContain('floor(');
  expect(s).not.toContain('%');
});
`,
  walkthrough: {
    steps: [
      { title: 'Две разные операции', text: 'В GLSL `mod(x, y)` = `x - y * floor(x / y)`. Для `x = -1`, `y = 3`: `floor(-1/3) = floor(-0.33) = -1`, значит `-1 - 3 * (-1) = 2`. В WGSL оператор `%` работает иначе: он «отрезает» дробную часть частного к нулю, как в JavaScript, и `-1 % 3` даёт `-1`.' },
      { title: 'Почему это важно', text: 'Повторяющиеся узоры и тайлинг (урок 09) делаются через `mod` или `fract`: с отрицательными координатами `%` даёт зеркальный узор или разрыв по оси. Three, когда переводит TSL-`mod` в WGSL, не использует `%`, а вставляет функцию `tsl_mod_float`.', code: `fn tsl_mod_float( x : f32, y : f32 ) -> f32 { return x - y * floor( x / y ); }` },
      { title: 'Скобки', text: 'Аргументы приходят строками: `\'a + b\'`. Без скобок `a + b - c * floor(a + b / c)` посчитает совсем другое. Поэтому каждый вставляемый кусок заворачиваем в `( … )`.' },
    ],
    mistakes: [
      'Оставить `%` и проверить только на положительных числах: расхождение видно только при отрицательном `x`.',
      'Забыть скобки вокруг аргументов: `a + b / c` вместо `(a + b) / c`.',
      'Заменить на `fract(x / y) * y`: для отрицательных чисел работает, но даёт ошибки округления и меняет результат у границ.',
    ],
  },
  hints: [
    'Формула: x - y * floor(x / y). Подставь x = -1, y = 3 вручную и убедись, что получается 2.',
    'Каждый аргумент вставляй в строку в скобках: \'(\' + x + \')\'.',
    'Выражение x используется дважды — просто подставь его в строку два раза.',
  ],
});

export const uniformBlockTask = exercise({
  id: 'wgsl-uniform-block',
  title: 'Uniform-ы GLSL → структура и привязка WGSL',
  level: 'M',
  starter: `
// В GLSL uniform-ы объявляют по одному: uniform float uTime; uniform vec2 uResolution;
// В WGSL их собирают в структуру и привязывают к «слоту» (группа, номер):
//
//   struct Uniforms {
//     time: f32,
//     resolution: vec2<f32>,
//   }
//   @group(0) @binding(0) var<uniform> u: Uniforms;
//
// uniformBlock(list, group = 0, binding = 0) принимает массив { name, type } (type — тип GLSL) и возвращает
// такой текст. Типы переводит функция wgslType (уже написана). Каждое поле — «имя: тип,» с запятой в конце.
// Если список пустой — вернуть пустую строку (структура без полей в WGSL недопустима).
function wgslType(t) {
  const map = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool', vec2: 'vec2<f32>', vec3: 'vec3<f32>', vec4: 'vec4<f32>', mat4: 'mat4x4<f32>' };
  if (!map[t]) throw new Error('unknown type: ' + t);
  return map[t];
}

function uniformBlock(list, group = 0, binding = 0) {
  return '';
}
`,
  solution: `
function wgslType(t) {
  const map = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool', vec2: 'vec2<f32>', vec3: 'vec3<f32>', vec4: 'vec4<f32>', mat4: 'mat4x4<f32>' };
  if (!map[t]) throw new Error('unknown type: ' + t);
  return map[t];
}

function uniformBlock(list, group = 0, binding = 0) {
  if (list.length === 0) return '';
  const fields = list.map((u) => '  ' + u.name + ': ' + wgslType(u.type) + ',').join('\\n');
  return (
    'struct Uniforms {\\n' + fields + '\\n}\\n' +
    '@group(' + group + ') @binding(' + binding + ') var<uniform> u: Uniforms;'
  );
}
`,
  tests: `
const norm = (s) => s.replace(/\\s+/g, ' ').trim();

it('структура с полями и привязка', () => {
  const out = uniformBlock([
    { name: 'time', type: 'float' },
    { name: 'resolution', type: 'vec2' },
  ]);
  expect(norm(out)).toBe(
    'struct Uniforms { time: f32, resolution: vec2<f32>, } @group(0) @binding(0) var<uniform> u: Uniforms;',
  );
});

it('группа и номер привязки берутся из аргументов', () => {
  const out = uniformBlock([{ name: 'mvp', type: 'mat4' }], 1, 3);
  expect(out).toContain('@group(1) @binding(3) var<uniform> u: Uniforms;');
  expect(out).toContain('mvp: mat4x4<f32>,');
});

it('порядок полей сохраняется', () => {
  const out = uniformBlock([
    { name: 'a', type: 'int' },
    { name: 'b', type: 'bool' },
    { name: 'c', type: 'vec4' },
  ]);
  expect(out.indexOf('a: i32')).toBeLessThan(out.indexOf('b: bool'));
  expect(out.indexOf('b: bool')).toBeLessThan(out.indexOf('c: vec4<f32>'));
});

it('пустой список — пустая строка', () => {
  expect(uniformBlock([])).toBe('');
});

it('неизвестный тип — ошибка', () => {
  expect(() => uniformBlock([{ name: 'tex', type: 'sampler2D' }])).toThrow('unknown type');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем структура', text: 'В WebGPU значения для шейдера лежат в буферах. Один буфер — один «слот» привязки (`@group(g) @binding(b)`), а внутри буфера значения идут подряд, как поля структуры. Поэтому несколько uniform-ов GLSL превращаются в одну `struct`. Именно такой код Three и сгенерировал в нашем примере (`struct renderStruct { … }`).' },
      { title: 'Поля', text: 'Каждый uniform — строка «имя: тип,». `map` по списку и `join` по переводу строки.', code: `const fields = list.map((u) => '  ' + u.name + ': ' + wgslType(u.type) + ',').join('\\n');` },
      { title: 'Привязка', text: 'Строка `@group(0) @binding(0) var<uniform> u: Uniforms;` объявляет переменную `u`, живущую в uniform-буфере. В шейдере поле читают как `u.time`.' },
      { title: 'Пустой список', text: 'Структура без полей — ошибка WGSL, поэтому сначала проверяем длину и возвращаем пустую строку.' },
    ],
    mistakes: [
      'Поставить `;` после каждого поля вместо `,`: в WGSL поля структуры разделяются запятыми.',
      'Забыть `var<uniform>`: без `<uniform>` переменная не будет привязана к uniform-буферу.',
      'Сменить порядок полей: буфер заполняется по порядку, и значения поедут не в те поля.',
    ],
  },
  hints: [
    'Сначала проверь пустой список. Потом собери поля через map(…).join("\\n").',
    'Тип каждого поля — wgslType(u.type); ошибку для неизвестного типа функция уже бросает сама.',
    'Привязка собирается строкой: \'@group(\' + group + \') @binding(\' + binding + \') var<uniform> u: Uniforms;\'.',
  ],
});

export const translateTask = exercise({
  id: 'wgsl-translate-glsl',
  title: 'Мини-переводчик GLSL → WGSL',
  level: 'M',
  starter: `
// glslToWgsl(src) переводит текст GLSL построчно. Нужно уметь пять вещей:
//  1. заголовок функции:      float wave(float x, vec2 p) {   →   fn wave(x: f32, p: vec2<f32>) -> f32 {
//     (у void-функции стрелки -> нет);
//  2. объявление переменной:  float k = 3.0;     →   var k: f32 = 3.0;
//     константы:              const int N = 4;   →   const N: i32 = 4;
//  3. конструкторы:           vec3(…) → vec3<f32>(…),  float(…) → f32(…),  int(…) → i32(…)
//  4. цикл:                   for (int i = 0; …  →  for (var i: i32 = 0; …
//  5. atan с двумя аргументами:  atan(a, b) → atan2(a, b)  (atan с одним остаётся atan).
// Отступы строк сохраняются. wgslType уже написана.
function wgslType(t) {
  const map = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool', vec2: 'vec2<f32>', vec3: 'vec3<f32>', vec4: 'vec4<f32>', mat3: 'mat3x3<f32>', mat4: 'mat4x4<f32>' };
  if (!map[t]) throw new Error('unknown type: ' + t);
  return map[t];
}

function glslToWgsl(src) {
  return src;
}
`,
  solution: `
function wgslType(t) {
  const map = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool', vec2: 'vec2<f32>', vec3: 'vec3<f32>', vec4: 'vec4<f32>', mat3: 'mat3x3<f32>', mat4: 'mat4x4<f32>' };
  if (!map[t]) throw new Error('unknown type: ' + t);
  return map[t];
}

const TYPE = '(float|int|uint|bool|vec[234]|mat[34])';

function fixAtan(line) {
  let out = '';
  let i = 0;
  while (i < line.length) {
    const at = line.indexOf('atan(', i);
    if (at === -1) { out += line.slice(i); break; }
    let depth = 1;
    let j = at + 5;
    let comma = false;
    while (j < line.length && depth > 0) {
      const ch = line[j];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === ',' && depth === 1) comma = true;
      j++;
    }
    out += line.slice(i, at) + (comma ? 'atan2(' : 'atan(');
    i = at + 5;
  }
  return out;
}

function glslToWgsl(src) {
  return src
    .split('\\n')
    .map((line) => {
      let m = new RegExp('^(\\\\s*)' + TYPE + '\\\\s+(\\\\w+)\\\\s*\\\\(([^)]*)\\\\)\\\\s*\\\\{\\\\s*$').exec(line);
      if (m) {
        const params = m[4].trim() === '' ? '' : m[4].split(',').map((p) => {
          const [t, n] = p.trim().split(/\\s+/);
          return n + ': ' + wgslType(t);
        }).join(', ');
        return m[1] + 'fn ' + m[3] + '(' + params + ') -> ' + wgslType(m[2]) + ' {';
      }
      m = /^(\\s*)void\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*\\{\\s*$/.exec(line);
      if (m) {
        const params = m[3].trim() === '' ? '' : m[3].split(',').map((p) => {
          const [t, n] = p.trim().split(/\\s+/);
          return n + ': ' + wgslType(t);
        }).join(', ');
        return m[1] + 'fn ' + m[2] + '(' + params + ') {';
      }
      m = new RegExp('^(\\\\s*)(const\\\\s+)?' + TYPE + '\\\\s+(\\\\w+)\\\\s*=\\\\s*(.*)$').exec(line);
      if (m) {
        line = m[1] + (m[2] ? 'const ' : 'var ') + m[4] + ': ' + wgslType(m[3]) + ' = ' + m[5];
      }
      line = line.replace(/for\\s*\\(\\s*(int|uint)\\s+(\\w+)\\s*=/, (_x, t, n) => 'for (var ' + n + ': ' + wgslType(t) + ' =');
      line = line.replace(new RegExp('\\\\b' + TYPE + '\\\\(', 'g'), (_x, t) => wgslType(t) + '(');
      return fixAtan(line);
    })
    .join('\\n');
}
`,
  tests: `
it('заголовок функции с параметрами', () => {
  expect(glslToWgsl('float wave(float x, vec2 p) {')).toBe('fn wave(x: f32, p: vec2<f32>) -> f32 {');
});

it('void-функция без стрелки', () => {
  expect(glslToWgsl('void tick() {')).toBe('fn tick() {');
  expect(glslToWgsl('void tick(float t, vec2 p) {')).toBe('fn tick(t: f32, p: vec2<f32>) {');
});

it('объявления переменных и констант', () => {
  expect(glslToWgsl('  float k = 3.0;')).toBe('  var k: f32 = 3.0;');
  expect(glslToWgsl('  const int N = 4;')).toBe('  const N: i32 = 4;');
});

it('конструкторы заменяются везде в строке', () => {
  expect(glslToWgsl('  vec3 c = vec3(x, k, float(N));')).toBe('  var c: vec3<f32> = vec3<f32>(x, k, f32(N));');
  expect(glslToWgsl('return vec4(vec2(0.0), 0.0, 1.0);')).toBe('return vec4<f32>(vec2<f32>(0.0), 0.0, 1.0);');
});

it('цикл for', () => {
  expect(glslToWgsl('for (int i = 0; i < 4; i++) {')).toBe('for (var i: i32 = 0; i < 4; i++) {');
});

it('atan с двумя аргументами — atan2, с одним — atan', () => {
  expect(glslToWgsl('  float a = atan(p.y, p.x);')).toBe('  var a: f32 = atan2(p.y, p.x);');
  expect(glslToWgsl('return atan(x);')).toBe('return atan(x);');
  expect(glslToWgsl('return atan(max(a, b));')).toBe('return atan(max(a, b));');
  expect(glslToWgsl('return atan(f(a, b), x);')).toBe('return atan2(f(a, b), x);');
});

it('целая функция', () => {
  const glsl = [
    'float wave(float x, vec2 p) {',
    '  float k = 3.0;',
    '  vec3 c = vec3(x, k, float(4));',
    '  float a = atan(p.y, p.x);',
    '  return sin(a) * c.x;',
    '}',
  ].join('\\n');
  const wgsl = [
    'fn wave(x: f32, p: vec2<f32>) -> f32 {',
    '  var k: f32 = 3.0;',
    '  var c: vec3<f32> = vec3<f32>(x, k, f32(4));',
    '  var a: f32 = atan2(p.y, p.x);',
    '  return sin(a) * c.x;',
    '}',
  ].join('\\n');
  expect(glslToWgsl(glsl)).toBe(wgsl);
});

it('строки без нужных конструкций не меняются', () => {
  expect(glslToWgsl('  return sin(a) * 2.0;')).toBe('  return sin(a) * 2.0;');
  expect(glslToWgsl('}')).toBe('}');
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Настоящий переводчик (Naga, Tint, glslang) строит дерево программы. Нам хватит построчной замены по правилам: каждая строка проверяется на «заголовок функции», «объявление», «цикл», а потом в ней заменяются конструкторы.' },
      { title: 'Заголовок и параметры', text: 'Регулярка берёт отступ, тип результата, имя и список параметров в скобках. Параметры `float x` и `vec2 p` меняются местами на `x: f32`, `p: vec2<f32>` — в WGSL имя идёт первым, тип после двоеточия.', code: `return n + ': ' + wgslType(t);` },
      { title: 'Объявление', text: 'WGSL требует слова `var` (изменяемая переменная) или `const`, а тип пишется после имени: `var k: f32 = 3.0;`.' },
      { title: 'atan', text: 'В GLSL одна функция `atan` с одним или двумя аргументами, в WGSL — две: `atan(x)` и `atan2(y, x)`. Различаем по запятой **на верхнем уровне** скобок: у `atan(max(a, b))` запятая внутри вложенных скобок, и это одноаргументный `atan`.' },
    ],
    mistakes: [
      'Заменять `atan(` на `atan2(` по наличию любой запятой в строке: `atan(max(a, b))` превратится в ошибку.',
      'Заменять `float(` простым `replace`: заденет имена вроде `myfloat(`; нужна граница слова `\\b`.',
      'Забыть применить замену конструкторов после замены объявлений: правая часть `vec3 c = vec3(…)` останется без `<f32>`.',
    ],
  },
  hints: [
    'Разбей текст на строки (split), обработай каждую, склей (join).',
    'Порядок такой: заголовок функции → объявление → цикл for → конструкторы → atan. Первые два правила возвращают строку сразу.',
    'Для atan пройди по скобкам счётчиком глубины: запятая при глубине 1 означает два аргумента.',
  ],
});

export const miniTslTask = exercise({
  id: 'tsl-mini-compile',
  title: '🔧 Мини-TSL: одно дерево — два языка',
  level: 'S',
  starter: `
// Идея TSL: шейдер описывают не строкой, а деревом объектов-«нод», а потом дерево превращают в текст
// на нужном языке. Здесь — крошечная версия.
//
// Строители нод (НЕ МЕНЯТЬ):
const float = (value) => ({ op: 'float', value });             // число
const vec = (size, ...args) => ({ op: 'vec', size, args });    // vec(3, a, b, c) — вектор из size компонентов
const uniform = (name) => ({ op: 'uniform', name });           // значение, которое задаёт JS
const uv = () => ({ op: 'uv' });                               // координаты на поверхности
const bin = (sym, a, b) => ({ op: 'bin', sym, a, b });         // бинарный оператор: '+', '-', '*', '>'
const call = (fn, ...args) => ({ op: 'call', fn, args });      // функция: 'sin', 'mix', …
const select = (cond, a, b) => ({ op: 'select', cond, a, b }); // «если cond, то a, иначе b»

// compile(node, target) → строка выражения. target — 'glsl' или 'wgsl' (другое — бросить Error \`unknown target\`).
//  float:    число с десятичной точкой всегда: 1 → 1.0, 0.5 → 0.5, -2 → -2.0
//  vec:      GLSL  vec3(1.0, 0.0, 0.5)           WGSL  vec3<f32>(1.0, 0.0, 0.5)   (компоненты через ", ")
//  uniform:  GLSL  имя как есть (time)           WGSL  u.имя (u.time)
//  uv:       GLSL  vUv                           WGSL  in.uv
//  bin:      в обоих языках  (a + b)  — всегда в круглых скобках, как у Three
//  call:     в обоих языках  sin(x),  mix(a, b, t)
//  select:   GLSL  (cond ? a : b)                WGSL  select(b, a, cond)   ← порядок аргументов другой!
// Неизвестный op — бросить Error \`unknown op: <op>\`.
function compile(node, target) {
  return '';
}
`,
  solution: `
const float = (value) => ({ op: 'float', value });
const vec = (size, ...args) => ({ op: 'vec', size, args });
const uniform = (name) => ({ op: 'uniform', name });
const uv = () => ({ op: 'uv' });
const bin = (sym, a, b) => ({ op: 'bin', sym, a, b });
const call = (fn, ...args) => ({ op: 'call', fn, args });
const select = (cond, a, b) => ({ op: 'select', cond, a, b });

function compile(node, target) {
  if (target !== 'glsl' && target !== 'wgsl') throw new Error('unknown target: ' + target);
  const c = (n) => compile(n, target);
  switch (node.op) {
    case 'float':
      return Number.isInteger(node.value) ? node.value.toFixed(1) : String(node.value);
    case 'vec': {
      const name = target === 'glsl' ? 'vec' + node.size : 'vec' + node.size + '<f32>';
      return name + '(' + node.args.map(c).join(', ') + ')';
    }
    case 'uniform':
      return target === 'glsl' ? node.name : 'u.' + node.name;
    case 'uv':
      return target === 'glsl' ? 'vUv' : 'in.uv';
    case 'bin':
      return '(' + c(node.a) + ' ' + node.sym + ' ' + c(node.b) + ')';
    case 'call':
      return node.fn + '(' + node.args.map(c).join(', ') + ')';
    case 'select':
      return target === 'glsl'
        ? '(' + c(node.cond) + ' ? ' + c(node.a) + ' : ' + c(node.b) + ')'
        : 'select(' + c(node.b) + ', ' + c(node.a) + ', ' + c(node.cond) + ')';
    default:
      throw new Error('unknown op: ' + node.op);
  }
}
`,
  tests: `
it('числа всегда с десятичной точкой', () => {
  expect(compile(float(1), 'glsl')).toBe('1.0');
  expect(compile(float(0.5), 'wgsl')).toBe('0.5');
  expect(compile(float(-2), 'glsl')).toBe('-2.0');
  expect(compile(float(0), 'wgsl')).toBe('0.0');
});

it('вектор: GLSL и WGSL пишут тип по-разному', () => {
  const v = vec(3, float(1), float(0), float(0.5));
  expect(compile(v, 'glsl')).toBe('vec3(1.0, 0.0, 0.5)');
  expect(compile(v, 'wgsl')).toBe('vec3<f32>(1.0, 0.0, 0.5)');
  expect(compile(vec(2, float(1), float(2)), 'wgsl')).toBe('vec2<f32>(1.0, 2.0)');
});

it('uniform и uv', () => {
  expect(compile(uniform('time'), 'glsl')).toBe('time');
  expect(compile(uniform('time'), 'wgsl')).toBe('u.time');
  expect(compile(uv(), 'glsl')).toBe('vUv');
  expect(compile(uv(), 'wgsl')).toBe('in.uv');
});

it('операторы всегда в скобках, функции вкладываются', () => {
  const n = call('sin', bin('+', uniform('time'), float(1)));
  expect(compile(n, 'glsl')).toBe('sin((time + 1.0))');
  expect(compile(n, 'wgsl')).toBe('sin((u.time + 1.0))');
});

it('select: в WGSL порядок аргументов другой', () => {
  const n = select(bin('>', uniform('x'), float(0.5)), float(1), float(0));
  expect(compile(n, 'glsl')).toBe('((x > 0.5) ? 1.0 : 0.0)');
  expect(compile(n, 'wgsl')).toBe('select(0.0, 1.0, (u.x > 0.5))');
});

it('целый шейдер из одного дерева', () => {
  const wave = call('sin', bin('*', uniform('time'), float(2)));
  const n = call('mix', vec(3, float(0), float(0), float(1)), vec(3, float(1), float(0.5), float(0)), wave);
  expect(compile(n, 'glsl')).toBe('mix(vec3(0.0, 0.0, 1.0), vec3(1.0, 0.5, 0.0), sin((time * 2.0)))');
  expect(compile(n, 'wgsl')).toBe('mix(vec3<f32>(0.0, 0.0, 1.0), vec3<f32>(1.0, 0.5, 0.0), sin((u.time * 2.0)))');
});

it('неизвестная цель и неизвестная нода — ошибки', () => {
  expect(() => compile(float(1), 'hlsl')).toThrow('unknown target');
  expect(() => compile({ op: 'wat' }, 'glsl')).toThrow('unknown op: wat');
  expect(() => compile(bin('+', float(1), { op: 'wat' }), 'wgsl')).toThrow('unknown op: wat');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что мы моделируем', text: 'Когда в TSL пишут `sin(time.add(1))`, JavaScript не считает синус: он строит объект-ноду «sin от (time + 1)». Только при сборке материала Three обходит дерево и печатает текст на языке видеокарты. Наш `compile` — такой обход: на каждую ноду своя строка.' },
      { title: 'Рекурсия', text: 'У ноды `bin` есть дочерние `a` и `b`; сначала компилируем детей тем же `compile`, потом склеиваем. Чтобы не передавать `target` каждый раз, делаем короткую `c = (n) => compile(n, target)`.', code: `const c = (n) => compile(n, target);` },
      { title: 'Где языки расходятся', text: 'Всё общее (скобки у операторов, `sin`, `mix`) пишется один раз. Различия ровно в трёх местах: имя типа вектора (`vec3` / `vec3<f32>`), доступ к uniform (`time` / `u.time`) и условие (`?:` / `select` с другим порядком). Это и есть причина, по которой один код TSL работает на обоих бэкендах.' },
      { title: 'Число', text: '`1` в JavaScript и `1.0` в шейдере — разные вещи: без точки GLSL увидит целое число. `Number.isInteger(v) ? v.toFixed(1) : String(v)` добавляет точку целым.', code: `Number.isInteger(node.value) ? node.value.toFixed(1) : String(node.value)` },
    ],
    mistakes: [
      'Оставить `select(a, b, cond)` в порядке GLSL: в WGSL первым идёт значение для **ложного** условия.',
      'Выводить `1` вместо `1.0`: на GLSL это уже целое, и `vec3(1, 0, 0)` в строгих компиляторах не пройдёт.',
      'Не вкладывать `compile` в аргументы: тогда `sin(bin)` напечатает `[object Object]`.',
    ],
  },
  hints: [
    'Один `switch (node.op)`, в каждом `case` — одна строка результата. Детей компилируй тем же `compile` с тем же `target`.',
    'Целое число 1 надо превратить в \'1.0\': у числа есть метод toFixed(1).',
    'Различия языков — в трёх ветках: vec, uniform/uv и select. Остальное одинаково.',
  ],
});
