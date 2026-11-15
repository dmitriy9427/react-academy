import { exercise, playground, quiz } from '../../src/data/types';

export const triggers = quiz({
  id: 'triggers',
  question: 'Что вызывает ре-рендер компонента?',
  options: [
    { text: 'Изменение его state (`setState` с новым значением)', correct: true, explain: 'Основной триггер.' },
    { text: 'Ре-рендер родителя', correct: true, explain: 'По умолчанию React перерендеривает всех потомков, **даже если их props не изменились**. Это не баг: рендер обычно дешёвый, а DOM обновится только там, где есть разница.' },
    { text: 'Изменение контекста, который компонент читает', correct: true, explain: 'useContext подписывает компонент на провайдер — он перерендерится даже внутри memo.' },
    { text: 'Изменение props', explain: 'Сами по себе props не «меняются» — новые props приходят, только когда перерендеривается родитель. Это следствие второго пункта, а не отдельный триггер.' },
    { text: 'Изменение `ref.current`', explain: 'Изменение ref не вызывает рендер — для этого ref и нужен.' },
  ],
});

export const renderLog = playground({
  id: 'render-log',
  env: 'react',
  title: 'Кто рендерится? Смотри в консоль',
  code: `
import { useState, memo } from 'react';

function Child({ label }) {
  console.log('render', label);
  return <li>{label}</li>;
}
const MemoChild = memo(Child);

export default function App() {
  const [count, setCount] = useState(0);
  console.log('render App', count);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>count: {count}</button>
      <button onClick={() => setCount(count)}>set тем же значением</button>
      <ul>
        <Child label="обычный" />
        <MemoChild label="memo" />
        <MemoChild label={'memo, но новый объект ' + count} />
      </ul>
    </div>
  );
}
`,
});

export const moveStateDown = exercise({
  id: 'move-state-down',
  title: 'Медленный ввод: спусти состояние вниз',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

let expensiveRenders = 0; // не удаляй — по нему тесты считают рендеры

function ExpensiveChart() {
  expensiveRenders++;
  // представь тут тяжёлый график на 50 мс
  return <div>📈 График</div>;
}

// Каждая буква в поле перерисовывает тяжёлый график, хотя он не зависит от текста.
// Почини без memo: перестрой компоненты так, чтобы график не рендерился при вводе.
export default function Dashboard() {
  const [query, setQuery] = useState('');
  return (
    <div>
      <label>
        Поиск <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <p>Ищем: {query}</p>
      <ExpensiveChart />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

let expensiveRenders = 0;

function ExpensiveChart() {
  expensiveRenders++;
  return <div>📈 График</div>;
}

// Состояние поиска нужно только полю и подписи — выносим их в отдельный компонент
function SearchBox() {
  const [query, setQuery] = useState('');
  return (
    <>
      <label>
        Поиск <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <p>Ищем: {query}</p>
    </>
  );
}

export default function Dashboard() {
  return (
    <div>
      <SearchBox />
      <ExpensiveChart />
    </div>
  );
}
`,
  tests: `
it('ввод работает', async () => {
  const user = userEvent.setup();
  render(<Dashboard />);
  await user.type(screen.getByLabelText('Поиск'), 'react');
  expect(screen.getByText('Ищем: react')).toBeTruthy();
});
it('график рендерится один раз', async () => {
  const user = userEvent.setup();
  expensiveRenders = 0;
  render(<Dashboard />);
  await user.type(screen.getByLabelText('Поиск'), 'hooks');
  expect(expensiveRenders).toBe(1);
});
it('без memo', () => {
  expect(String(ExpensiveChart).includes('memo')).toBe(false);
  expect(typeof ExpensiveChart).toBe('function');
});
`,
  walkthrough: {
    steps: [
      { title: 'Найди владельца state', text: 'State `query` объявлен в `Dashboard`. Каждая буква → `setQuery` → React вызывает `Dashboard` заново → а вместе с ним, по умолчанию, **всех его детей**, включая `ExpensiveChart`. Тому не нужен `query`, но он «попадает под раздачу» просто потому, что стоит ниже.' },
      { title: 'Раздели: кто читает state', text: 'State читают только поле ввода и подпись «Ищем». График его не читает. Значит, state должен жить в компоненте, который содержит **только тех, кому он нужен**.' },
      { title: 'Вынеси в SearchBox', text: 'Создай `SearchBox` со своим `useState` и перенеси в него `label`, `input` и `p`.', code: `function SearchBox() {\n  const [query, setQuery] = useState('');\n  return <>...</>;\n}` },
      { title: 'Dashboard без state', text: '`Dashboard` теперь только собирает `SearchBox` и `ExpensiveChart`. State у него нет, а значит и ре-рендеров от ввода нет: `setQuery` перерисовывает только `SearchBox`. График рендерится один раз — при первом показе.' },
    ],
    mistakes: ['Обернуть `ExpensiveChart` в `memo` — тест это запрещает, и вообще это лечение симптома: график остаётся «под раздачей», просто его вызов отсекается сравнением props.', 'Оставить `query` в `Dashboard` и передавать вниз `setQuery` — владельцем state остаётся `Dashboard`, ре-рендеры те же.'],
  },
  hints: [
    'Кто владеет state, тот и перерендеривается вместе со всеми детьми. Сейчас владелец — Dashboard, а он рисует график.',
    'Вынеси поле и подпись в отдельный компонент со своим state. Dashboard станет без состояния и перестанет перерендериваться.',
  ],
});

export const renderCountPredict = quiz({
  id: 'render-count-predict',
  level: 'M',
  question: 'Пользователь один раз нажал кнопку «go». Функции каких компонентов вызовет React?',
  code: `function Header() { console.log('Header'); return <header />; }
function Badge({ open }) { console.log('Badge'); return <i>{String(open)}</i>; }
const Footer = memo(function Footer() { console.log('Footer'); return <footer />; });

function Shell({ children }) {
  const [open, setOpen] = useState(false);
  console.log('Shell');
  return (
    <div>
      <button onClick={() => setOpen(!open)}>go</button>
      <Badge open={open} />
      <Footer />
      {children}
    </div>
  );
}

export default function App() {
  console.log('App');
  return <Shell><Header /></Shell>;
}`,
  options: [
    { text: 'Shell и Badge', correct: true, explain: 'State изменился в `Shell` → он вызывается. `Badge` создаётся внутри `Shell` в этом самом рендере (с новым `open`) → вызывается. `Footer` под `memo`, props нет → пропущен. `Header` создан в `App`, а `App` не перерисовывался: React получает **ту же самую** ссылку на элемент `children` и не заходит внутрь. `App` вообще не при чём: state не его.' },
    { text: 'App, Shell, Badge, Header, Footer — всё дерево', explain: 'Так было бы, если бы state жил в `App`. Но он в `Shell`, а рендер идёт **вниз** от владельца state, а не вверх.' },
    { text: 'Shell, Badge, Header', explain: '`Header` создан в `App` и передан как `children`. `App` не рендерился, значит элемент `<Header />` тот же объект, что и в прошлый раз, — React пропускает его (это и есть трюк с `children`).' },
    { text: 'Shell, Badge, Footer', explain: '`Footer` обёрнут в `memo`, а props у него нет — сравнивать нечего, они «равны» → пропущен.' },
    { text: 'Только Shell', explain: '`Badge` — обычный компонент внутри `Shell`, без `memo`. Раз `Shell` вызвался, он вернул новый элемент `<Badge open={true} />`, и `Badge` вызывается тоже.' },
  ],
});

export const sameStateBailout = quiz({
  id: 'same-state-bailout',
  level: 'M',
  question: 'В state лежит объект. Какие из обработчиков заставят React перерисовать компонент?',
  code: `const [user, setUser] = useState({ name: 'Аня' });

// A
setUser({ name: 'Аня' });
// B
setUser(user);
// C
user.name = 'Боря';
setUser(user);
// D
setUser((u) => u);
// E
setUser({ ...user });`,
  options: [
    { text: 'A — новый объект с теми же данными', correct: true, explain: '`Object.is({}, {})` — `false`: это два разных объекта в памяти. Для React это «новое значение», хотя содержимое одинаково.' },
    { text: 'E — копия через spread', correct: true, explain: '`{ ...user }` создаёт новый объект → `Object.is` даёт `false` → рендер. Так и надо обновлять объекты в state.' },
    { text: 'B — тот же объект', explain: 'Ссылка та же, `Object.is(user, user)` — `true` → React пропускает обновление.' },
    { text: 'C — мутация и тот же объект', explain: 'Классический баг: данные в памяти уже изменились, но ссылка прежняя → рендера нет, экран показывает «Аня». Потом любой другой рендер внезапно покажет «Борю».' },
    { text: 'D — функция, возвращающая то же значение', explain: 'Функция получает текущий state и возвращает его же → то же самое сравнение `Object.is` → пропуск.' },
  ],
});

export const childrenTrick = exercise({
  id: 'children-trick',
  title: 'Переключатель темы вокруг тяжёлого отчёта',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

let heavyRenders = 0; // не удаляй — по нему тесты считают рендеры

function HeavyReport() {
  heavyRenders++;
  // представь тут тяжёлую таблицу на 100 мс
  return <p>Отчёт за квартал</p>;
}

// Кнопка меняет класс у внешнего div, и отчёт перерисовывается зря.
// Спустить state ниже нельзя: он управляет div, внутри которого лежит отчёт.
// Почини без memo: пусть отчёт приходит в обёртку через children.
export default function Page() {
  const [dark, setDark] = useState(false);
  return (
    <div data-testid="box" className={dark ? 'dark' : 'light'}>
      <button onClick={() => setDark(!dark)}>Тема</button>
      <HeavyReport />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

let heavyRenders = 0;

function HeavyReport() {
  heavyRenders++;
  return <p>Отчёт за квартал</p>;
}

// Обёртка владеет state, но отчёт ей передаёт тот, кто выше
function ThemeBox({ children }) {
  const [dark, setDark] = useState(false);
  return (
    <div data-testid="box" className={dark ? 'dark' : 'light'}>
      <button onClick={() => setDark(!dark)}>Тема</button>
      {children}
    </div>
  );
}

// Page state не имеет и не перерисовывается, поэтому <HeavyReport /> остаётся тем же элементом
export default function Page() {
  return (
    <ThemeBox>
      <HeavyReport />
    </ThemeBox>
  );
}
`,
  tests: `
it('тема переключается', async () => {
  const user = userEvent.setup();
  render(<Page />);
  const box = screen.getByTestId('box');
  expect(box.className).toBe('light');
  await user.click(screen.getByRole('button', { name: 'Тема' }));
  expect(box.className).toBe('dark');
  await user.click(screen.getByRole('button', { name: 'Тема' }));
  expect(box.className).toBe('light');
});
it('отчёт рендерится один раз, сколько ни переключай', async () => {
  const user = userEvent.setup();
  heavyRenders = 0;
  render(<Page />);
  await user.click(screen.getByRole('button', { name: 'Тема' }));
  await user.click(screen.getByRole('button', { name: 'Тема' }));
  await user.click(screen.getByRole('button', { name: 'Тема' }));
  expect(screen.getByText('Отчёт за квартал')).toBeTruthy();
  expect(heavyRenders).toBe(1);
});
it('без memo', () => {
  expect(String(HeavyReport).includes('memo')).toBe(false);
  expect(typeof HeavyReport).toBe('function');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему здесь не помогает «спусти state»', text: 'State `dark` управляет классом **внешнего** div, а отчёт лежит внутри него. Если вынести state в отдельный компонент, ему всё равно придётся рисовать этот div вместе с отчётом внутри. Нужен другой приём.' },
      { title: 'Кто создаёт элемент', text: '`<HeavyReport />` — это вызов `React.createElement(HeavyReport)`, который возвращает **объект-описание**. Пока `Page` не вызывается заново, этот объект не создаётся заново. Если React видит в `children` ту же ссылку, что и в прошлый рендер, он не заходит в этот компонент.' },
      { title: 'Раздели: «кто владеет state» и «кто создаёт отчёт»', text: 'Сделай компонент `ThemeBox({ children })` со state и кнопкой. А `<HeavyReport />` пусть создаёт `Page`, у которого state нет.', code: `<ThemeBox>\n  <HeavyReport />\n</ThemeBox>` },
      { title: 'Что происходит при клике', text: '`setDark` → вызывается `ThemeBox` (владелец state). Он возвращает div с `{children}`, а `children` — **тот же самый** объект, который в прошлый раз передала `Page`. `Page` не перерисовывался. Значит, React пропускает `HeavyReport`.' },
    ],
    mistakes: ['Написать `memo(HeavyReport)` — тест запрещает; здесь есть путь без мемоизации, который стабильнее: ссылка на элемент не меняется, и сравнивать нечего.', 'Создать `<HeavyReport />` внутри `ThemeBox` и передать пропсом `report` — элемент снова создаётся внутри рендера `ThemeBox`, трюк не работает. Важно, **где** написан JSX.'],
  },
  hints: [
    'Если JSX `<HeavyReport />` написан внутри компонента со state, то при каждом его рендере создаётся новый элемент. Нужно, чтобы элемент создавал кто-то, у кого state нет.',
    'Сделай обёртку `ThemeBox({ children })`: state и кнопка в ней, а `{children}` она просто вставляет в div.',
  ],
});

export const whoRenders = exercise({
  id: 'who-renders',
  title: '🔧 Мини-React: кто перерендерится',
  level: 'S',
  starter: `
// Дерево компонентов — обычные объекты:
//   { name: 'App', children: [...], memo?: true, usesContext?: true }
// changed — имя компонента, у которого сменился state.
// options.contextChanged — сменилось ли значение контекста.
//
// Верни массив имён компонентов, которые React вызовет заново, в порядке обхода сверху вниз.
// Компонент перерендерится, если:
//   1) у него сменился state (name === changed), ИЛИ
//   2) перерендерился родитель и сам он НЕ memo (props в модели считаем неизменными), ИЛИ
//   3) он читает контекст (usesContext) и контекст сменился — даже внутри memo.
function whoRenders(tree, changed, options = {}) {
  return [];
}
`,
  solution: `
function whoRenders(tree, changed, options = {}) {
  const { contextChanged = false } = options;
  const result = [];
  function walk(node, parentRendered) {
    const rendered =
      node.name === changed ||
      (parentRendered && !node.memo) ||
      (contextChanged && Boolean(node.usesContext));
    if (rendered) result.push(node.name);
    for (const child of node.children ?? []) walk(child, rendered);
  }
  walk(tree, false);
  return result;
}
`,
  tests: `
const page = {
  name: 'Page',
  children: [
    { name: 'Header', memo: true, children: [{ name: 'Avatar', usesContext: true }] },
    { name: 'List', children: [{ name: 'Item1' }, { name: 'Item2', memo: true, children: [{ name: 'Price' }] }] },
  ],
};
it('state в корне — рендерится всё, кроме memo-веток', () => {
  expect(whoRenders(page, 'Page')).toEqual(['Page', 'List', 'Item1']);
});
it('state в листе — только лист', () => {
  expect(whoRenders(page, 'Item1')).toEqual(['Item1']);
});
it('state в узле — он сам и потомки', () => {
  expect(whoRenders(page, 'List')).toEqual(['List', 'Item1']);
});
it('memo сам не пропускает свой state', () => {
  expect(whoRenders(page, 'Item2')).toEqual(['Item2', 'Price']);
});
it('state внутри memo-ветки: родитель не рендерился, а сам узел — да', () => {
  expect(whoRenders(page, 'Price')).toEqual(['Price']);
});
it('контекст пробивает memo', () => {
  expect(whoRenders(page, 'List', { contextChanged: true })).toEqual(['Avatar', 'List', 'Item1']);
});
it('контекст без usesContext никого не трогает', () => {
  expect(whoRenders({ name: 'A', children: [{ name: 'B', memo: true }] }, 'A', { contextChanged: true })).toEqual(['A']);
});
it('потомок читателя контекста внутри memo рендерится вслед за ним', () => {
  const tree = { name: 'Root', children: [{ name: 'M', memo: true, usesContext: true, children: [{ name: 'Leaf' }] }] };
  expect(whoRenders(tree, 'Root', { contextChanged: true })).toEqual(['Root', 'M', 'Leaf']);
  expect(whoRenders(tree, 'Root')).toEqual(['Root']);
});
it('неизвестное имя — ничего', () => {
  expect(whoRenders(page, 'Nope')).toEqual([]);
});
it('не мутирует дерево', () => {
  const copy = JSON.stringify(page);
  whoRenders(page, 'Page', { contextChanged: true });
  expect(JSON.stringify(page)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: рендер идёт сверху вниз от владельца state', text: 'React не смотрит вверх. Он берёт компонент, у которого сменился state, вызывает его, а потом решает для каждого ребёнка: вызывать или нет. Это решение ты и запишешь.' },
      { title: 'Обход в глубину с флагом «родитель отрендерился»', text: 'Функция `walk(node, parentRendered)` решает про один узел, потом вызывает себя для детей, передавая **результат** этого решения. Для корня `parentRendered = false`: над ним никого нет.', code: `function walk(node, parentRendered) {\n  const rendered = ...;\n  if (rendered) result.push(node.name);\n  for (const child of node.children ?? []) walk(child, rendered);\n}` },
      { title: 'Три причины рендериться', text: 'Условие из трёх частей через `||`: свой state (`node.name === changed`); родитель рендерился и узел не `memo`; читает контекст и контекст сменился. Проверь на дереве из теста: `Price` под `Item2` (memo) при state в `Page` не рендерится, потому что `Item2` пропущен и `parentRendered` для `Price` — `false`.' },
      { title: 'Порядок результата', text: 'Имя кладём в массив **до** обхода детей — так получается порядок «сверху вниз», как в консоли React.' },
    ],
    mistakes: ['Забыть, что `memo` не защищает от собственного state и контекста — проверяй `name === changed` и `usesContext` отдельно.', 'Передавать детям `true` всегда, когда родитель «есть» в дереве, а не `rendered`: пропущенный `memo`-узел тогда «заразит» детей рендером.', 'Мутировать дерево (например, ставить флаг `rendered` на узел) — тест на неизменность упадёт.'],
  },
  hints: [
    'Нужна рекурсивная функция с двумя параметрами: узел и «рендерился ли родитель». Для корня второй — `false`.',
    'Решение про узел: `node.name === changed || (parentRendered && !node.memo) || (contextChanged && node.usesContext)`.',
    'Детям передавай не «есть ли родитель», а **итог решения о родителе**: пропущенный узел не заставляет детей рендериться.',
  ],
});
