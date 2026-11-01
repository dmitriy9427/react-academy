import { exercise, quiz } from '../../src/data/types';

export const portQuiz = quiz({
  id: 'bw-rn-port-quiz',
  level: 'M',
  question: 'Что из веб-приложения на React можно переиспользовать в React Native почти без изменений? (несколько ответов)',
  options: [
    { text: 'Хуки, состояние (Redux, Zustand, TanStack Query), бизнес-логику, валидацию, типы и работу с API', correct: true, explain: 'Это обычный JavaScript/TypeScript и React без привязки к DOM. Именно поэтому общий пакет с логикой в монорепозитории — частая схема веб + мобильное приложение.' },
    { text: 'JSX с `<div>`, `<span>` и `<img>`', explain: 'В React Native нет DOM: вместо этого `View`, `Text`, `Image`. Любой текст обязан лежать внутри `<Text>`.' },
    { text: 'CSS-файлы, медиазапросы, псевдоклассы и каскад', explain: 'Стили задаются JS-объектами (`StyleSheet`), каскада нет, наследование только у `Text` внутри `Text`. Раскладка — Flexbox, по умолчанию `flexDirection: "column"`.' },
    { text: 'React Router и `window.location`', explain: 'Нет ни `window`, ни URL-строки: навигация — React Navigation или Expo Router (файловая маршрутизация, как в Next.js, с экранами вместо страниц).' },
  ],
});

export const archQuiz = quiz({
  id: 'bw-rn-arch-quiz',
  level: 'S',
  question: 'Что изменила «новая архитектура» React Native (JSI, Fabric, TurboModules) по сравнению со старым мостом (bridge)?',
  options: [
    { text: 'JavaScript вызывает нативный код напрямую через JSI (C++-интерфейс), без асинхронной сериализации JSON через мост; Fabric рендерит дерево синхронно, а TurboModules подгружаются лениво', correct: true, explain: 'Старый мост передавал только JSON-сообщения асинхронно: тяжело синхронно измерить раскладку, большие данные дороги. JSI даёт хост-объекты, на которые JS ссылается напрямую.' },
    { text: 'Приложение теперь компилируется в чистый Swift/Kotlin без JavaScript', explain: 'JavaScript остаётся: его исполняет движок Hermes (байт-код компилируется на этапе сборки). Меняется способ связи JS с нативной частью, не язык приложения.' },
    { text: 'React Native теперь рисует интерфейс в WebView, как гибридные приложения', explain: 'React Native создаёт настоящие нативные `UIView`/`android.view.View`, а не веб-страницу в WebView — поэтому прокрутка и жесты нативные. Рисует сам (Skia) Flutter и `react-native-skia`.' },
    { text: 'Код на React теперь можно запускать только на iOS', explain: 'Поддерживаются iOS и Android; через React Native for Web, Windows и macOS — другие платформы.' },
  ],
});

export const styleExercise = exercise({
  id: 'bw-flatten-style',
  title: 'flattenStyle: массив стилей в один объект',
  level: 'J',
  starter: `
// В React Native style часто пишут массивом: <View style={[styles.box, active && styles.active, props.style]} />.
// flattenStyle(style) -> один объект
//   • style — объект, массив (в том числе вложенный) из объектов и «пустых» значений (false, null, undefined, 0, '');
//   • пустые значения пропускаются;
//   • при совпадении свойств побеждает более поздний элемент массива (как у каскада, но без специфичности);
//   • результат — новый объект, исходные не меняются; вместо пустого style вернуть {}.
function flattenStyle(style) {
  return {};
}
`,
  solution: `
function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) {
    return style.reduce((acc, s) => Object.assign(acc, flattenStyle(s)), {});
  }
  return { ...style };
}
`,
  tests: `
it('объект возвращается копией', () => {
  const s = { color: 'red' };
  const out = flattenStyle(s);
  expect(out).toEqual({ color: 'red' });
  expect(out).not.toBe(s);
});

it('массив объединяется, поздние значения побеждают', () => {
  expect(flattenStyle([{ color: 'red', padding: 8 }, { color: 'blue' }])).toEqual({ color: 'blue', padding: 8 });
});

it('пустые значения пропускаются (условные стили)', () => {
  const active = false;
  expect(flattenStyle([{ flex: 1 }, active && { opacity: 0.5 }, null, undefined, 0, ''])).toEqual({ flex: 1 });
});

it('вложенные массивы', () => {
  expect(flattenStyle([{ a: 1 }, [{ b: 2 }, [{ a: 3 }]]])).toEqual({ a: 3, b: 2 });
});

it('пустой style — {}; входные данные не меняются', () => {
  expect(flattenStyle(undefined)).toEqual({});
  const base = { a: 1 };
  flattenStyle([base, { a: 2 }]);
  expect(base).toEqual({ a: 1 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем массивы', text: 'В вебе стили комбинируют классами и каскадом. В React Native стиль — обычный JS-объект, а комбинировать их удобнее массивом: базовый стиль, стиль состояния, стиль из пропсов. Нативная сторона получает один сплющенный объект — в RN для этого есть `StyleSheet.flatten`.' },
      { title: 'Рекурсия', text: 'Элементом массива может быть и другой массив (стиль пришёл из пропсов дочернего компонента, где он тоже собран массивом). Поэтому функция вызывает себя для каждого элемента и сливает результаты.', code: `style.reduce((acc, s) => Object.assign(acc, flattenStyle(s)), {})` },
      { title: 'Порядок и пустые значения', text: 'Побеждает последний — поэтому `props.style` ставят в конец массива, и родитель может переопределить базовый вид. Пустые значения (`active && styles.active` при `active = false`) должны молча пропускаться.' },
    ],
    mistakes: [
      'Мутировать первый объект через `Object.assign(style[0], …)`: общий `styles.box` испортится для всех компонентов.',
      'Обработать только один уровень массива: вложенные стили потеряются.',
      'Ставить пользовательский `style` в начало массива: он не сможет переопределить базовый.',
    ],
  },
  hints: [
    'Пустое значение: `if (!style) return {}`.',
    'Для массива вызовите `flattenStyle` на каждом элементе и объедините результаты слева направо.',
    'Для объекта верните копию: `{ ...style }`.',
  ],
});

export const resolveExercise = exercise({
  id: 'bw-resolve-module',
  title: 'Платформенные файлы: как Metro выбирает модуль',
  level: 'M',
  starter: `
// Metro (сборщик React Native) подбирает файл под платформу: import './Button' на iOS берёт Button.ios.tsx,
// если его нет — Button.native.tsx, иначе Button.tsx.
// resolveModule(request, platform, files) -> имя файла из files или null
//   request — './Button' (с префиксом './'); platform — 'ios' | 'android' | 'web'; files — список имён файлов в папке.
//   • суффиксы по приоритету: для ios/android — [платформа, 'native', ''], для web — ['web', ''];
//   • расширения по приоритету: tsx, ts, jsx, js; имя файла: <base>[.<суффикс>].<расширение>;
//   • сначала перебираются суффиксы (внешний цикл), затем расширения (внутренний): Button.ios.js важнее Button.tsx;
//   • если файла нет, пробуется папка: <base>/index с теми же правилами; ничего не нашли — null.
function resolveModule(request, platform, files) {
  return null;
}
`,
  solution: `
function resolveModule(request, platform, files) {
  const exts = ['tsx', 'ts', 'jsx', 'js'];
  const suffixes = platform === 'web' ? ['web', ''] : [platform, 'native', ''];
  const base = request.replace(/^\\.\\//, '');
  const tryBase = (b) => {
    for (const s of suffixes) {
      for (const e of exts) {
        const file = b + (s ? '.' + s : '') + '.' + e;
        if (files.includes(file)) return file;
      }
    }
    return null;
  };
  return tryBase(base) ?? tryBase(base + '/index');
}
`,
  tests: `
const files = ['Button.tsx', 'Button.ios.tsx', 'Button.native.tsx', 'Card.tsx', 'Card.native.tsx', 'Card.web.tsx', 'Badge.js'];

it('платформенный файл важнее общего', () => {
  expect(resolveModule('./Button', 'ios', files)).toBe('Button.ios.tsx');
});

it('android берёт .native, если .android нет', () => {
  expect(resolveModule('./Button', 'android', files)).toBe('Button.native.tsx');
});

it('web не видит .native и .ios', () => {
  expect(resolveModule('./Button', 'web', files)).toBe('Button.tsx');
  expect(resolveModule('./Card', 'web', files)).toBe('Card.web.tsx');
  expect(resolveModule('./Card', 'ios', files)).toBe('Card.native.tsx');
});

it('общий файл, расширения по приоритету', () => {
  expect(resolveModule('./Badge', 'ios', files)).toBe('Badge.js');
  expect(resolveModule('./Badge', 'ios', ['Badge.js', 'Badge.ts'])).toBe('Badge.ts');
});

it('более узкий суффикс побеждает более широкое расширение', () => {
  expect(resolveModule('./X', 'ios', ['X.tsx', 'X.ios.js'])).toBe('X.ios.js');
});

it('папка с index; нет модуля — null', () => {
  expect(resolveModule('./Menu', 'ios', ['Menu/index.ios.tsx', 'Menu/index.tsx'])).toBe('Menu/index.ios.tsx');
  expect(resolveModule('./Menu', 'android', ['Menu/index.tsx'])).toBe('Menu/index.tsx');
  expect(resolveModule('./Nope', 'ios', files)).toBeNull();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем платформенные файлы', text: 'Большая часть кода общая, но отдельные куски отличаются: у iOS и Android разные компоненты выбора даты, у веба — свой `Dropdown`. Вместо `if (Platform.OS === …)` по всему коду кладут рядом `Picker.ios.tsx`, `Picker.android.tsx`, `Picker.web.tsx` — импорт остаётся одинаковым: `import { Picker } from "./Picker"`.' },
      { title: 'Цепочка приоритетов', text: 'Metro пробует суффиксы от узкого к широкому: платформа → `native` (общее для iOS и Android) → без суффикса. Для веба (React Native for Web, Expo) `native` не подходит. Все расширения перебираются внутри суффикса, поэтому `X.ios.js` побеждает `X.tsx`.', code: `for (const s of suffixes) for (const e of exts) …` },
      { title: 'Папка', text: 'Если файла `Menu.*` нет, ищется `Menu/index.*` по тем же правилам — так устроено и разрешение модулей в Node и сборщиках ([урок про сборщики](/learn/29-nodejs/02-modules-process)).' },
    ],
    mistakes: [
      'Перепутать вложенность циклов: общий `Button.tsx` окажется приоритетнее `Button.ios.js`.',
      'Дать вебу суффикс `native`: в браузер попадёт код с импортами из `react-native`, и сборка сломается.',
      'Проверять `Platform.OS` внутри компонента там, где можно положить отдельный файл: сборщик тогда упаковывает код всех платформ.',
    ],
  },
  hints: [
    'Суффиксы: для `web` — `[\'web\', \'\']`, иначе `[platform, \'native\', \'\']`.',
    'Имя файла собирается как `base + (суффикс ? "." + суффикс : "") + "." + расширение`.',
    'Сначала проверьте base, затем `base + "/index"`.',
  ],
});

export const diffExercise = exercise({
  id: 'bw-diff-tree',
  title: '🔧 diffTree: из дерева элементов в команды для нативного хоста',
  level: 'S',
  starter: `
// React Native не работает с DOM: отрисовщик (renderer) сравнивает старое дерево с новым и отдаёт хосту список команд
// (создать вид, обновить свойства, удалить). Напишите упрощённый diff.
// Узел: { type: 'View' | 'Text' | …, props: {…}, children: [узел | строка] }. Строка-потомок — текст:
//   считается узлом { type: 'raw-text', props: { text: строка }, children: [] }.
// diffTree(prev, next, path = 'root') -> массив команд (родитель раньше потомков, потомки по индексу):
//   • prev пуст, next есть        → { op: 'create', path, type, props } и затем те же команды для потомков (пути path.0, path.1…);
//   • prev есть, next пуст        → { op: 'remove', path } (потомков отдельно не удаляют);
//   • типы различаются            → { op: 'remove', path }, затем всё как при создании;
//   • типы одинаковы              → если свойства изменились, { op: 'update', path, props }, где props — только изменённые и добавленные
//                                    значения, а удалённое свойство получает null; затем сравнение потомков попарно по индексу;
//   • значения свойств сравниваются глубоко (JSON.stringify достаточно); если всё совпало — команд нет.
function diffTree(prev, next, path = 'root') {
  return [];
}
`,
  solution: `
function diffTree(prev, next, path = 'root') {
  const norm = (n) => (typeof n === 'string' ? { type: 'raw-text', props: { text: n }, children: [] } : n);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function create(node, p) {
    const out = [{ op: 'create', path: p, type: node.type, props: node.props }];
    (node.children ?? []).forEach((c, i) => out.push(...create(norm(c), p + '.' + i)));
    return out;
  }

  function walk(a, b, p) {
    a = a == null ? a : norm(a);
    b = b == null ? b : norm(b);
    if (a == null && b == null) return [];
    if (a == null) return create(b, p);
    if (b == null) return [{ op: 'remove', path: p }];
    if (a.type !== b.type) return [{ op: 'remove', path: p }, ...create(b, p)];

    const out = [];
    const changed = {};
    for (const k of Object.keys(b.props ?? {})) {
      if (!(k in (a.props ?? {})) || !same(a.props[k], b.props[k])) changed[k] = b.props[k];
    }
    for (const k of Object.keys(a.props ?? {})) {
      if (!(k in (b.props ?? {}))) changed[k] = null;
    }
    if (Object.keys(changed).length > 0) out.push({ op: 'update', path: p, props: changed });

    const ac = a.children ?? [];
    const bc = b.children ?? [];
    for (let i = 0; i < Math.max(ac.length, bc.length); i++) {
      out.push(...walk(ac[i], bc[i], p + '.' + i));
    }
    return out;
  }

  return walk(prev, next, path);
}
`,
  tests: `
const view = (props, ...children) => ({ type: 'View', props, children });
const text = (...children) => ({ type: 'Text', props: {}, children });

it('создание поддерева, строка становится raw-text', () => {
  const tree = view({ flex: 1 }, text('Hi'));
  expect(diffTree(null, tree)).toEqual([
    { op: 'create', path: 'root', type: 'View', props: { flex: 1 } },
    { op: 'create', path: 'root.0', type: 'Text', props: {} },
    { op: 'create', path: 'root.0.0', type: 'raw-text', props: { text: 'Hi' } },
  ]);
});

it('одинаковые деревья — нет команд', () => {
  const a = view({ style: { padding: 8 } }, text('x'));
  const b = view({ style: { padding: 8 } }, text('x'));
  expect(diffTree(a, b)).toEqual([]);
});

it('update содержит только изменённое и добавленное; удалённое — null', () => {
  expect(diffTree(view({ a: 1, b: 2 }), view({ a: 1, b: 3, c: 4 }))).toEqual([
    { op: 'update', path: 'root', props: { b: 3, c: 4 } },
  ]);
  expect(diffTree(view({ a: 1, b: 2 }), view({ a: 1 }))).toEqual([
    { op: 'update', path: 'root', props: { b: null } },
  ]);
});

it('изменение текста потомка', () => {
  expect(diffTree(view({}, text('a')), view({}, text('b')))).toEqual([
    { op: 'update', path: 'root.0.0', props: { text: 'b' } },
  ]);
});

it('смена типа — remove и create на том же пути', () => {
  const prev = view({}, { type: 'Text', props: {}, children: [] });
  const next = view({}, { type: 'Image', props: { uri: 'a.png' }, children: [] });
  expect(diffTree(prev, next)).toEqual([
    { op: 'remove', path: 'root.0' },
    { op: 'create', path: 'root.0', type: 'Image', props: { uri: 'a.png' } },
  ]);
});

it('добавление и удаление потомков по индексу', () => {
  const two = view({}, text('a'), text('b'));
  const one = view({}, text('a'));
  expect(diffTree(one, two)).toEqual([
    { op: 'create', path: 'root.1', type: 'Text', props: {} },
    { op: 'create', path: 'root.1.0', type: 'raw-text', props: { text: 'b' } },
  ]);
  expect(diffTree(two, one)).toEqual([{ op: 'remove', path: 'root.1' }]);
});

it('вложенные объекты в props сравниваются по значению', () => {
  const a = view({ style: { color: 'red' } });
  const b = view({ style: { color: 'red' } });
  const c = view({ style: { color: 'blue' } });
  expect(diffTree(a, b)).toEqual([]);
  expect(diffTree(a, c)).toEqual([{ op: 'update', path: 'root', props: { style: { color: 'blue' } } }]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Хост и отрисовщик', text: 'React сам не знает про DOM: он вычисляет, что изменилось, а **отрисовщик** (react-dom, react-native, react-three-fiber) превращает это в операции своего «хоста». В React Native хост — менеджер видов (`UIView`, `android.view.View`); операции — создать вид, обновить свойства, добавить/удалить. Здесь вы пишете миниатюру этого сравнения.' },
      { title: 'Пути вместо ссылок', text: 'Вместо идентификаторов нативных видов используем пути `root.0.1` — позицию в дереве. Так команды получаются чистыми данными, и их легко проверять тестом.' },
      { title: 'Четыре случая', text: '`null → узел` — create всего поддерева; `узел → null` — remove (вместе с ним уйдут потомки); разные типы — remove и create заново (состояние старого вида не переносится); одинаковые типы — разница свойств и попарное сравнение потомков.', code: `if (a.type !== b.type) return [{ op: 'remove', path: p }, ...create(b, p)]` },
      { title: 'Что упрощено', text: 'Настоящий React сопоставляет потомков по `key`, а не по индексу — иначе вставка в начало списка пересоздаёт все элементы ([урок про рендеринг](/learn/05-rendering/02-reconciliation)). Остальное — те же идеи: сравнить, выдать минимальный набор команд.' },
    ],
    mistakes: [
      'Выдавать `update` со всеми свойствами, а не только изменёнными: на нативную границу летят лишние данные.',
      'Забыть `null` для удалённого свойства: на экране останется старое значение.',
      'Сравнивать объекты `style` через `===`: пересозданный объект с теми же значениями вызовет лишний update.',
    ],
  },
  hints: [
    'Сделайте вспомогательную `create(node, path)`: сама команда и рекурсия по потомкам.',
    'Строки-потомки нормализуйте в узел `raw-text`.',
    'Свойства: пройдите по ключам `next` (новые/изменённые), затем по ключам `prev` (удалённые → `null`).',
    'Потомков сравнивайте циклом по индексу до `max(длина)`, рекурсивно с путём `path.i`.',
  ],
});
