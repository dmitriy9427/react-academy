import { exercise, playground, quiz } from '../../src/data/types';

export const cascadeOrder = quiz({
  id: 'cascade-order',
  level: 'J',
  question: 'В каком порядке каскад решает, какое объявление победит?',
  options: [
    {
      text: 'Происхождение и !important → контекст (Shadow DOM) → inline-стиль → слой (@layer) → специфичность → порядок в коде',
      correct: true,
      explain: 'Специфичность — далеко не первый критерий. Например, стиль из более позднего @layer побеждает селектор с id из более раннего слоя.',
    },
    { text: 'Специфичность → порядок в коде', explain: 'Это только последние два шага каскада.' },
    { text: 'Побеждает последнее объявленное правило', explain: 'Порядок решает, только если всё остальное равно.' },
  ],
});

export const layersQuiz = quiz({
  id: 'layers',
  level: 'M',
  question: 'Что покажет кнопка?',
  code: `
@layer base, components;

@layer components {
  .btn { color: blue; }
}
@layer base {
  #app button.btn { color: red; }
}`,
  options: [
    { text: 'Синий текст', correct: true, explain: 'Слои сравниваются раньше специфичности. components объявлен в списке позже base, значит он сильнее — даже против селектора с id.' },
    { text: 'Красный текст', explain: 'Так было бы без слоёв: (1,1,1) против (0,1,0).' },
  ],
});

export const inheritQuiz = quiz({
  id: 'inherit',
  level: 'M',
  question: 'Какие свойства **наследуются** по умолчанию?',
  options: [
    { text: '`color`, `font-family`, `line-height`', correct: true, explain: 'Типографика и цвет текста наследуются — поэтому их задают на `body`.' },
    { text: '`margin`, `padding`, `border`', explain: 'Геометрия не наследуется. Принудительно: `inherit`.' },
    { text: '`cursor`, `visibility`', correct: true, explain: 'Они тоже наследуемые — `visibility: hidden` на родителе можно «перебить» `visibility: visible` у ребёнка (а вот `display: none` — нельзя).' },
  ],
});

export const specificity = exercise({
  id: 'specificity',
  title: 'Посчитай специфичность',
  level: 'M',
  starter: `
// specificity(selector) возвращает [ids, classes, types] для простого селектора без запятых.
// ids:     #id
// classes: .class, [attr], :pseudo-class (кроме :where, :is, :not — см. ниже)
// types:   tag, ::pseudo-element
// * и комбинаторы (пробел, >, +, ~) не считаются.
// :where(...) — всегда 0; :not(x) и :is(x) — специфичность аргумента x (один аргумент).
function specificity(selector) {
  return [0, 0, 0];
}
`,
  solution: `
function specificity(selector) {
  const result = [0, 0, 0];
  let rest = selector;

  // :where(...) обнуляет, :not(x) и :is(x) заменяем на их аргумент
  rest = rest.replace(/:where\\([^)]*\\)/g, '');
  rest = rest.replace(/:(?:not|is)\\(([^)]*)\\)/g, ' $1 ');

  const add = (re, index) => {
    rest = rest.replace(re, () => {
      result[index]++;
      return ' ';
    });
  };
  add(/#[\\w-]+/g, 0);
  add(/::[\\w-]+/g, 2);
  add(/\\.[\\w-]+|\\[[^\\]]*\\]|:[\\w-]+(\\([^)]*\\))?/g, 1);
  add(/[a-zA-Z][\\w-]*/g, 2);
  return result;
}
`,
  tests: `
const cases = [
  ['li', [0, 0, 1]],
  ['ul li a', [0, 0, 3]],
  ['.btn', [0, 1, 0]],
  ['#nav .item:hover', [1, 2, 0]],
  ['input[type="text"]', [0, 1, 1]],
  ['p::first-line', [0, 0, 2]],
  ['*', [0, 0, 0]],
  ['div > .a + .b ~ span', [0, 2, 2]],
  [':where(#a .b) p', [0, 0, 1]],
  ['a:not(.active)', [0, 1, 1]],
  [':is(#main) h1', [1, 0, 1]],
  ['li:nth-child(2n+1)', [0, 1, 1]],
];
for (const [selector, expected] of cases) {
  it(selector, () => expect(specificity(selector)).toEqual(expected));
}
`,
  walkthrough: {
    steps: [
      { title: 'Что считаем', text: 'Специфичность — три счётчика `[id, классы, теги]`. `#nav .item:hover` даёт `[1, 2, 0]`: один `#nav`, два «класса» (`.item` и псевдокласс `:hover`), тегов нет.' },
      { title: 'Сначала раскрой :where, :not, :is', text: '`:where(...)` вырезаем целиком — он весит 0. В `:not(x)` и `:is(x)` весит аргумент, а не сама скобка: заменяем их на содержимое. Так `a:not(.active)` превращается в `a  .active ` — тег и класс.', code: `rest = rest.replace(/:where\\([^)]*\\)/g, '');\nrest = rest.replace(/:(?:not|is)\\(([^)]*)\\)/g, ' $1 ');` },
      { title: 'Вырезай посчитанное', text: 'Каждый счётчик — регулярка: нашли → прибавили 1 → заменили пробелом, чтобы эту же часть не посчитать второй раз (`.item` не должен стать ещё и «тегом» `item`).', code: `const add = (re, index) => {\n  rest = rest.replace(re, () => { result[index]++; return ' '; });\n};` },
      { title: 'Порядок вырезания', text: 'Сначала `#id`, потом `::псевдоэлементы` (иначе `::first-line` распознается как `:first-line`-псевдокласс), потом `.класс`, `[атрибут]`, `:псевдокласс(...)`, и только в конце — теги.' },
      { title: 'Что не считается', text: 'Звёздочка `*` и комбинаторы (пробел, `>`, `+`, `~`) остаются как мусор и ни под одну регулярку не подходят — их вес 0.' },
    ],
    mistakes: [
      'Считать теги раньше классов: слово `item` из `.item` превратится в лишний тег.',
      'Считать `:not` и `:is` как обычный псевдокласс (+1 класс): весит аргумент — для `:is(#main)` это id.',
      'Забыть, что `::first-line` — псевдоэлемент (разряд тегов), а `:hover` — псевдокласс (разряд классов).',
      'Сравнивать тройки как число: `[0, 11, 0]` не больше `[1, 0, 0]` — сравнивают по разрядам слева направо.',
    ],
  },
  hints: [
    'Удобный приём: последовательно «вырезать» из строки уже посчитанные части регулярками — тогда теги не перепутаются с именами классов.',
    'Порядок важен: сначала разверни `:where/:not/:is`, потом id, псевдоэлементы `::`, затем классы/атрибуты/псевдоклассы, и в самом конце — теги.',
  ],
});

export const winningRule = exercise({
  id: 'winning-rule',
  title: '🔧 Мини-каскад: какое объявление победит',
  level: 'S',
  starter: `
// winningValue(rules, layerOrder) — значение свойства у элемента после каскада.
//
// rules — все объявления ОДНОГО свойства, которые подходят к элементу, в порядке появления в коде:
//   { value: 'red',      // значение
//     spec: [0, 1, 0],   // специфичность [id, классы, теги]
//     layer: 'base',     // имя слоя из layerOrder или null (правило вне слоёв)
//     important: false,  // есть ли !important
//     inline: false }    // из атрибута style="..." (spec и layer у него не нужны)
// layerOrder — имена слоёв по порядку объявления: ['reset', 'base', 'utilities'] (позже = сильнее).
//
// Порядок критериев:
//   1. !important сильнее обычных; 2. inline сильнее не-inline; 3. слой; 4. специфичность; 5. кто позже.
//   Слои: у обычных объявлений вне слоёв — самый сильный, а у !important порядок слоёв ПЕРЕВЁРНУТ:
//   !important из раннего слоя сильнее, !important вне слоёв — самый слабый из !important.
// Если rules пуст — верни undefined.
function winningValue(rules, layerOrder) {
  return null;
}
`,
  solution: `
function winningValue(rules, layerOrder) {
  const N = layerOrder.length;
  const layerRank = (rule) => {
    const index = rule.layer === null || rule.layer === undefined ? N : layerOrder.indexOf(rule.layer);
    return rule.important ? N - index : index; // важное — порядок наоборот
  };
  const key = (rule, order) => [
    rule.important ? 1 : 0,
    rule.inline ? 1 : 0,
    rule.inline ? 0 : layerRank(rule),
    ...(rule.inline ? [0, 0, 0] : rule.spec),
    order,
  ];
  const better = (a, b) => {
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return a[i] > b[i];
    }
    return false;
  };
  let best;
  let bestKey;
  rules.forEach((rule, order) => {
    const k = key(rule, order);
    if (!bestKey || better(k, bestKey)) {
      best = rule;
      bestKey = k;
    }
  });
  return best ? best.value : undefined;
}
`,
  tests: `
const r = (value, o = {}) => ({ value, spec: [0, 0, 0], layer: null, important: false, inline: false, ...o });
const L = ['reset', 'base', 'utilities'];

it('пусто — undefined', () => expect(winningValue([], L)).toBeUndefined());
it('одно правило', () => expect(winningValue([r('red')], L)).toBe('red'));
it('специфичнее побеждает, даже если стоит раньше', () => {
  expect(winningValue([r('red', { spec: [1, 0, 0] }), r('blue', { spec: [0, 5, 0] })], L)).toBe('red');
});
it('одиннадцать классов не побеждают id', () => {
  expect(winningValue([r('id', { spec: [1, 0, 0] }), r('classes', { spec: [0, 11, 0] })], L)).toBe('id');
});
it('при равной специфичности побеждает позднее', () => {
  expect(winningValue([r('a', { spec: [0, 1, 0] }), r('b', { spec: [0, 1, 0] })], L)).toBe('b');
});
it('поздний слой сильнее id из раннего', () => {
  const rules = [r('base', { layer: 'base', spec: [1, 1, 1] }), r('utility', { layer: 'utilities', spec: [0, 1, 0] })];
  expect(winningValue(rules, L)).toBe('utility');
});
it('порядок слоёв — из layerOrder, а не из порядка правил в коде', () => {
  const rules = [r('late', { layer: 'utilities' }), r('early', { layer: 'reset' })];
  expect(winningValue(rules, L)).toBe('late');
});
it('внутри одного слоя решает специфичность', () => {
  const rules = [r('weak', { layer: 'base', spec: [0, 1, 0] }), r('strong', { layer: 'base', spec: [0, 2, 0] })];
  expect(winningValue(rules, L)).toBe('strong');
});
it('вне слоёв сильнее любого слоя', () => {
  const rules = [r('layered', { layer: 'utilities', spec: [1, 0, 0] }), r('plain', { spec: [0, 0, 1] })];
  expect(winningValue(rules, L)).toBe('plain');
});
it('!important из слоя сильнее обычного вне слоёв', () => {
  const rules = [r('important', { layer: 'reset', important: true }), r('plain', { spec: [1, 0, 0] })];
  expect(winningValue(rules, L)).toBe('important');
});
it('два !important: побеждает РАННИЙ слой', () => {
  const rules = [r('early', { layer: 'reset', important: true }), r('late', { layer: 'utilities', important: true })];
  expect(winningValue(rules, L)).toBe('early');
});
it('!important в слое сильнее !important вне слоёв', () => {
  const rules = [r('layered', { layer: 'utilities', important: true }), r('plain', { important: true, spec: [1, 0, 0] })];
  expect(winningValue(rules, L)).toBe('layered');
});
it('inline сильнее слоёв и любой специфичности', () => {
  const rules = [r('id', { spec: [1, 0, 0] }), r('inline', { inline: true }), r('layer', { layer: 'utilities' })];
  expect(winningValue(rules, L)).toBe('inline');
});
it('!important в CSS сильнее обычного inline', () => {
  expect(winningValue([r('css', { important: true }), r('inline', { inline: true })], L)).toBe('css');
});
it('inline !important сильнее !important в CSS', () => {
  const rules = [r('css', { important: true, spec: [1, 0, 0] }), r('inline', { inline: true, important: true })];
  expect(winningValue(rules, L)).toBe('inline');
});
it('inline !important сильнее !important из слоя', () => {
  const rules = [r('layered', { layer: 'reset', important: true }), r('inline', { inline: true, important: true })];
  expect(winningValue(rules, L)).toBe('inline');
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: у каждого правила — ключ-кортеж', text: 'Каскад — это сравнение по критериям слева направо, пока не найдётся различие. Так же сравниваются слова в словаре. Значит, для каждого правила можно собрать массив-ключ и найти «наибольший».' },
      { title: 'Критерии в порядке силы', text: 'Ключ: `[важное?, inline?, ранг слоя, id, классы, теги, номер в коде]`. Булевы — как 0/1. Первое отличие слева решает всё: например, `!important` (1) сильнее любого обычного (0), каким бы специфичным оно ни было.', code: `[rule.important ? 1 : 0, rule.inline ? 1 : 0, layerRank, ...spec, order]` },
      { title: 'Ранг слоя', text: 'Для обычных: индекс в `layerOrder`, а вне слоёв — `N` (больше любого индекса), то есть сильнее всех. Для `!important` порядок переворачивается: `N − индекс`, поэтому ранний слой сильнее, а правило вне слоёв получает 0 — самое слабое.', code: `const index = rule.layer ? layerOrder.indexOf(rule.layer) : N;\nreturn rule.important ? N - index : index;` },
      { title: 'Сравни ключи по элементам', text: 'Пройди по ключам слева направо: на первом отличии побеждает больший. Если ключи совпали целиком — невозможно, потому что последним стоит номер в коде, он у всех разный.' },
      { title: 'Inline', text: 'У inline нет селектора и слоя — для него подставь нули. Он уже выиграл на втором элементе ключа (если важность равна), так что слой и специфичность не нужны.' },
    ],
    mistakes: [
      'Сравнить специфичность раньше слоя: правило `#id` из раннего слоя ошибочно побеждает класс из позднего.',
      'Не перевернуть порядок слоёв для `!important`: тест «два !important» падает.',
      'Посчитать правило без слоя слабее слоёв: на самом деле для обычных объявлений оно сильнее всех слоёв.',
      'Перебирать `rules` и брать последнее подходящее вместо сравнения ключей: порядок в коде — только последний критерий.',
    ],
  },
  hints: [
    'Соберите для каждого правила массив-ключ и сравнивайте их поэлементно слева направо.',
    'Ранг слоя вне слоёв = число слоёв (больше любого индекса). Для !important возьмите N − индекс.',
    'Не забудьте, что inline сравнивается раньше слоя, но после важности.',
  ],
});

export const whereReset = quiz({
  id: 'where-reset',
  level: 'M',
  question: 'Библиотека стилей подключена **после** вашего CSS. В ней `:where(.btn) { background: gray; }`, в вашем CSS — `button { background: blue; }`. Кнопка `<button class="btn">`. Какого она цвета?',
  options: [
    { text: 'Синяя', correct: true, explain: '`:where(...)` весит `(0,0,0)`, а у `button` — `(0,0,1)`. Специфичность сравнивается раньше порядка в коде, поэтому библиотека, даже подключённая позже, проигрывает. Так и задумано: правила в `:where` переопределяются чем угодно.' },
    { text: 'Серая, потому что библиотека подключена позже', explain: 'Порядок в коде решает, только если все критерии выше равны. Здесь специфичность различается: `(0,0,1)` против `(0,0,0)`.' },
    { text: 'Серая, потому что `.btn` — это класс и он сильнее тега', explain: 'Внутри `:where` класс не считается: `:where` обнуляет специфичность содержимого. Без `:where` было бы `(0,1,0)` — тогда да, серая.' },
  ],
});

export const overrideBug = quiz({
  id: 'override-bug',
  level: 'M',
  question: '🐞 В вёрстке `<button class="ui-button ui-button--primary my-button">`. Библиотека: `.ui-button.ui-button--primary { background: blue; }`. Ваш файл (подключён **позже**): `.my-button { background: red; }`. Кнопка синяя. Какие способы переопределить цвет **без `!important`** сработают? (отметь все)',
  options: [
    { text: 'Подключить стили библиотеки в слое (`@import url(lib.css) layer(lib);`), свой код оставить без слоя', correct: true, explain: 'Правила без слоя сильнее любого слоя при любой специфичности — и впредь не придётся воевать с библиотекой.' },
    { text: 'Поднять специфичность: `.ui-button.my-button { background: red; }`, подключив после библиотеки', correct: true, explain: '`(0,2,0)` против `(0,2,0)` — равны, побеждает позднее. Работает, но это «гонка вооружений»: следующей перебивке снова придётся наращивать специфичность.' },
    { text: 'Поменять местами подключение: свой CSS до библиотеки', explain: 'Ничего не изменится: `(0,1,0)` против `(0,2,0)` — специфичность сравнивается раньше порядка, и порядок подключения здесь не играет роли.' },
    { text: 'Написать `.my-button { background: red; }` ещё раз, ниже в файле', explain: 'Копия имеет ту же специфичность `(0,1,0)` — меньше `(0,2,0)` библиотеки.' },
  ],
});

export const cascadeLive = playground({
  id: 'cascade-live',
  env: 'react',
  title: 'Каскад вживую: кто красит кнопку? Поменяй порядок слоёв и убери !important',
  code: `
// Слои объявлены списком: чем правее, тем сильнее.
const css = \`
@layer lib, app;

@layer lib {
  #root .btn.primary { background: royalblue; color: white; }   /* (1,2,0) */
}
@layer app {
  .btn { background: tomato; }                                  /* (0,1,0) — но слой app позже lib */
}
.btn.special { outline: 3px solid gold; }                       /* вне слоёв */
\`;

export default function App() {
  return (
    <div>
      <style>{css}</style>
      <button className="btn primary special" style={{ padding: '8px 16px', border: 0, borderRadius: 6 }}>
        Кнопка
      </button>
      <p style={{ marginTop: 12 }}>
        Попробуй: поменяй список слоёв на <code>@layer app, lib;</code> — и кнопка станет синей.
        Добавь <code>!important</code> в правило lib — и lib победит, потому что у важного порядок слоёв перевёрнут.
      </p>
    </div>
  );
}
`,
});
