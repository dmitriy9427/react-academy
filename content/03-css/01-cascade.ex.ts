import { exercise, quiz } from '../../src/data/types';

export const cascadeOrder = quiz({
  id: 'cascade-order',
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
  hints: [
    'Удобный приём: последовательно «вырезать» из строки уже посчитанные части регулярками — тогда теги не перепутаются с именами классов.',
    'Порядок важен: сначала разверни `:where/:not/:is`, потом id, псевдоэлементы `::`, затем классы/атрибуты/псевдоклассы, и в самом конце — теги.',
  ],
});
