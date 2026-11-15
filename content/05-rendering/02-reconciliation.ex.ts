import { exercise, playground, quiz } from '../../src/data/types';

export const positionQuiz = quiz({
  id: 'position',
  question: 'Что будет с введённым текстом при переключении флажка?',
  code: `
function App() {
  const [isAdmin, setIsAdmin] = useState(false);
  return (
    <>
      <Checkbox checked={isAdmin} onChange={setIsAdmin} />
      {isAdmin ? <TextField label="Логин админа" /> : <TextField label="Логин" />}
    </>
  );
}`,
  options: [
    { text: 'Текст сохранится', correct: true, explain: 'Тот же тип компонента в той же позиции дерева — для React это тот же экземпляр, меняются только props. Состояние привязано к позиции, а не к JSX-выражению.' },
    { text: 'Текст сбросится', explain: 'Сбросился бы, если бы типы различались (TextField vs PasswordField) или ключи были бы разными.' },
  ],
});

export const typeQuiz = quiz({
  id: 'nested-component',
  question: 'Почему нельзя объявлять компонент внутри другого компонента?',
  code: `
function Parent() {
  const [n, setN] = useState(0);
  function Child() { return <input />; }   // ✗
  return <><button onClick={() => setN(n + 1)}>+</button><Child /></>;
}`,
  options: [
    { text: 'На каждом рендере Parent создаётся новая функция Child — для React это новый тип, и он пересоздаёт поддерево, теряя состояние и фокус', correct: true, explain: 'Сравнение типов идёт по ссылке. Новая функция ≠ старая функция. Объявляй компоненты на верхнем уровне модуля.' },
    { text: 'Это синтаксическая ошибка', explain: 'Синтаксически всё корректно — ошибка поведенческая.' },
    { text: 'Это медленнее, но работает так же', explain: 'Работает не так же: каждый ре-рендер родителя сбрасывает состояние Child.' },
  ],
});

export const resetDemo = playground({
  id: 'reset-demo',
  env: 'react',
  title: 'Сохранение и сброс состояния',
  code: `
import { useState } from 'react';

function Counter({ name }) {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{name}: {n}</button>;
}

export default function App() {
  const [player, setPlayer] = useState('Анна');
  const toggle = () => setPlayer(player === 'Анна' ? 'Борис' : 'Анна');
  return (
    <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
      <button onClick={toggle}>Сменить игрока</button>
      <div>Та же позиция → счёт «переезжает»: <Counter name={player} /></div>
      <div>key={'{player}'} → у каждого свой счёт: <Counter key={player} name={player} /></div>
    </div>
  );
}
`,
});

export const chatReset = exercise({
  id: 'chat-reset',
  title: 'Черновик сообщения «переезжает» к другому контакту',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

function Chat({ contact }) {
  const [draft, setDraft] = useState('');
  return (
    <section>
      <h3>Чат с {contact.name}</h3>
      <label>
        Сообщение <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />
      </label>
    </section>
  );
}

const contacts = [
  { id: 1, name: 'Анна' },
  { id: 2, name: 'Борис' },
];

// Набрал сообщение Анне, переключился на Бориса — черновик остался.
// Почини: при смене контакта черновик должен очищаться. Без useEffect.
export default function Messenger() {
  const [selected, setSelected] = useState(contacts[0]);
  return (
    <div>
      {contacts.map((c) => (
        <button key={c.id} onClick={() => setSelected(c)}>
          {c.name}
        </button>
      ))}
      <Chat contact={selected} />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

function Chat({ contact }) {
  const [draft, setDraft] = useState('');
  return (
    <section>
      <h3>Чат с {contact.name}</h3>
      <label>
        Сообщение <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />
      </label>
    </section>
  );
}

const contacts = [
  { id: 1, name: 'Анна' },
  { id: 2, name: 'Борис' },
];

export default function Messenger() {
  const [selected, setSelected] = useState(contacts[0]);
  return (
    <div>
      {contacts.map((c) => (
        <button key={c.id} onClick={() => setSelected(c)}>
          {c.name}
        </button>
      ))}
      {/* новый key — новый экземпляр Chat со свежим состоянием */}
      <Chat key={selected.id} contact={selected} />
    </div>
  );
}
`,
  tests: `
it('черновик сбрасывается при смене контакта', async () => {
  const user = userEvent.setup();
  render(<Messenger />);
  await user.type(screen.getByLabelText('Сообщение'), 'Привет!');
  await user.click(screen.getByRole('button', { name: 'Борис' }));
  expect(screen.getByRole('heading').textContent).toBe('Чат с Борис');
  expect(screen.getByLabelText('Сообщение').value).toBe('');
});
it('ввод работает', async () => {
  const user = userEvent.setup();
  render(<Messenger />);
  await user.type(screen.getByLabelText('Сообщение'), 'abc');
  expect(screen.getByLabelText('Сообщение').value).toBe('abc');
});
it('без useEffect', () => {
  expect(String(Chat).includes('useEffect')).toBe(false);
});
`,
  hints: ['Состояние привязано к позиции в дереве. Как сказать React, что это «другой» Chat?', 'Поставь Chat `key={selected.id}`.'],
});

export const reconcile = exercise({
  id: 'reconcile',
  title: '🔧 Мини-reconciler: что сделает React со списком',
  level: 'S',
  starter: `
// Дети элемента — массив { type, key? }. Верни список операций.
// 1. Идентичность ребёнка: key, а если key нет (undefined) — его индекс в массиве.
//    Ребёнок нового списка и ребёнок старого — «тот же», если идентичность и type совпали.
// 2. Для каждого нового ребёнка по порядку:
//    - «тот же» не найден → { op: 'create', key }
//    - найден; пусть oldIndex — его индекс в СТАРОМ списке, lastPlaced — наибольший oldIndex среди уже
//      найденных (в начале 0). Если oldIndex < lastPlaced → { op: 'move', key },
//      иначе → { op: 'update', key } и lastPlaced = oldIndex.
// 3. После всех новых — старые, которые никому не достались, по порядку: { op: 'delete', key }.
// В поле key операции кладётся key ребёнка, а если его нет — индекс (в новом списке для create/update/move,
// в старом для delete).
function reconcile(oldKids, newKids) {
  return [];
}
`,
  solution: `
function reconcile(oldKids, newKids) {
  const idOf = (kid, index) => (kid.key !== undefined ? 'k:' + kid.key : 'i:' + index);
  const labelOf = (kid, index) => (kid.key !== undefined ? kid.key : index);
  const byId = new Map();
  oldKids.forEach((kid, index) => byId.set(idOf(kid, index), { kid, index }));

  const used = new Set();
  const ops = [];
  let lastPlaced = 0;
  newKids.forEach((kid, index) => {
    const id = idOf(kid, index);
    const hit = byId.get(id);
    if (!hit || hit.kid.type !== kid.type) {
      ops.push({ op: 'create', key: labelOf(kid, index) });
      return;
    }
    used.add(id);
    if (hit.index < lastPlaced) {
      ops.push({ op: 'move', key: labelOf(kid, index) });
    } else {
      lastPlaced = hit.index;
      ops.push({ op: 'update', key: labelOf(kid, index) });
    }
  });

  oldKids.forEach((kid, index) => {
    if (!used.has(idOf(kid, index))) ops.push({ op: 'delete', key: labelOf(kid, index) });
  });
  return ops;
}
`,
  tests: `
const li = (key) => ({ type: 'li', key });
const keys = (...ks) => ks.map(li);

it('тот же список — одни update', () => {
  expect(reconcile(keys('a', 'b'), keys('a', 'b'))).toEqual([
    { op: 'update', key: 'a' },
    { op: 'update', key: 'b' },
  ]);
});
it('пустые списки', () => {
  expect(reconcile([], [])).toEqual([]);
  expect(reconcile([], keys('a'))).toEqual([{ op: 'create', key: 'a' }]);
  expect(reconcile(keys('a'), [])).toEqual([{ op: 'delete', key: 'a' }]);
});
it('вставка в начало с ключами — одно создание', () => {
  expect(reconcile(keys('a', 'b', 'c'), keys('x', 'a', 'b', 'c'))).toEqual([
    { op: 'create', key: 'x' },
    { op: 'update', key: 'a' },
    { op: 'update', key: 'b' },
    { op: 'update', key: 'c' },
  ]);
});
it('вставка в начало без ключей — обновляются все, создаётся последний', () => {
  const plain = (n) => Array.from({ length: n }, () => ({ type: 'li' }));
  expect(reconcile(plain(3), plain(4))).toEqual([
    { op: 'update', key: 0 },
    { op: 'update', key: 1 },
    { op: 'update', key: 2 },
    { op: 'create', key: 3 },
  ]);
});
it('перестановка: двигаются те, что были левее «опорного»', () => {
  expect(reconcile(keys('a', 'b', 'c'), keys('c', 'a', 'b'))).toEqual([
    { op: 'update', key: 'c' },
    { op: 'move', key: 'a' },
    { op: 'move', key: 'b' },
  ]);
  expect(reconcile(keys('a', 'b', 'c'), keys('b', 'c', 'a'))).toEqual([
    { op: 'update', key: 'b' },
    { op: 'update', key: 'c' },
    { op: 'move', key: 'a' },
  ]);
});
it('удаление из середины с ключами и без', () => {
  expect(reconcile(keys('a', 'b', 'c'), keys('a', 'c'))).toEqual([
    { op: 'update', key: 'a' },
    { op: 'update', key: 'c' },
    { op: 'delete', key: 'b' },
  ]);
  const plain = (n) => Array.from({ length: n }, () => ({ type: 'li' }));
  expect(reconcile(plain(3), plain(2))).toEqual([
    { op: 'update', key: 0 },
    { op: 'update', key: 1 },
    { op: 'delete', key: 2 },
  ]);
});
it('другой type при том же key — создать новый и удалить старый', () => {
  expect(reconcile([{ type: 'input', key: 'f' }], [{ type: 'textarea', key: 'f' }])).toEqual([
    { op: 'create', key: 'f' },
    { op: 'delete', key: 'f' },
  ]);
});
it('смена key при том же type — тоже пересоздание', () => {
  expect(reconcile(keys('1'), keys('2'))).toEqual([
    { op: 'create', key: '2' },
    { op: 'delete', key: '1' },
  ]);
});
it('не меняет входные массивы', () => {
  const a = keys('a', 'b');
  const b = keys('b', 'a');
  reconcile(a, b);
  expect(a.map((k) => k.key)).toEqual(['a', 'b']);
  expect(b.map((k) => k.key)).toEqual(['b', 'a']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идентичность', text: 'Сначала научись отвечать на вопрос «это тот же ребёнок?»: ключ, а без ключа — индекс. Удобно собрать `Map` из идентичностей **старых** детей: тогда поиск пары — одна строка.', code: `const idOf = (kid, index) =>\n  kid.key !== undefined ? 'k:' + kid.key : 'i:' + index;` },
      { title: 'Проход по новым', text: 'Для каждого нового ребёнка ищем пару в `Map`. Нет пары или другой `type` — `create`. Запоминаем, кого из старых использовали: это пригодится для `delete`.' },
      { title: 'update или move', text: 'Нашли пару со старым индексом `oldIndex`. Если он меньше `lastPlaced`, ребёнок в старом списке стоял левее уже поставленного — его нужно переставить (`move`). Иначе он остаётся на месте (`update`), и `lastPlaced` растёт.', code: `if (hit.index < lastPlaced) move\nelse { lastPlaced = hit.index; update }` },
      { title: 'Удаления', text: 'После прохода всё, что осталось в старом списке неиспользованным, — `delete`, в порядке старого списка.' },
    ],
    mistakes: [
      'Класть в `key` операции индекс, когда ключ есть, — в операции должен быть ключ ребёнка.',
      'Сравнивать только key и забыть `type`: тогда `input` с тем же key будет считаться «обновлённым» textarea.',
      'Обновлять `lastPlaced` и для `move`: опорный индекс должен расти только от тех, кто остался на месте.',
    ],
  },
  hints: [
    'Сделай `Map` из старых детей: идентичность → { kid, index }. Поиск пары станет `map.get(id)`.',
    'Для `move` сравни старый индекс найденного ребёнка с `lastPlaced`; обновляй `lastPlaced` только в ветке `update`.',
    'Удаления — отдельный проход по старому списку после основного: что не попало в `used`.',
  ],
});

export const nestedComponentBug = exercise({
  id: 'nested-component-bug',
  title: 'Поле ввода теряет фокус после каждой буквы',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

let mounts = 0; // не удаляй: тест считает, сколько раз поле было создано

export default function Signup() {
  const [name, setName] = useState('');

  // Объявлено внутри Signup, чтобы «достать» name и setName из замыкания
  function NameField() {
    useEffect(() => {
      mounts++;
    }, []);
    return (
      <label>
        Имя <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
    );
  }

  return (
    <form>
      <NameField />
      <p>Привет, {name || 'незнакомец'}!</p>
    </form>
  );
}
`,
  solution: `
import { useEffect, useState } from 'react';

let mounts = 0; // не удаляй: тест считает, сколько раз поле было создано

// Объявлено на верхнем уровне модуля: тип один и тот же на всех рендерах
function NameField({ name, onChange }) {
  useEffect(() => {
    mounts++;
  }, []);
  return (
    <label>
      Имя <input value={name} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export default function Signup() {
  const [name, setName] = useState('');
  return (
    <form>
      <NameField name={name} onChange={setName} />
      <p>Привет, {name || 'незнакомец'}!</p>
    </form>
  );
}
`,
  tests: `
beforeEach(() => { mounts = 0; });

it('можно набрать целое слово, не теряя фокус', async () => {
  const user = userEvent.setup();
  render(<Signup />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  expect(screen.getByLabelText('Имя').value).toBe('Анна');
  expect(document.activeElement).toBe(screen.getByLabelText('Имя'));
});
it('поле создаётся один раз, а не на каждую букву', async () => {
  const user = userEvent.setup();
  render(<Signup />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  expect(mounts).toBe(1);
});
it('приветствие обновляется', async () => {
  const user = userEvent.setup();
  render(<Signup />);
  await user.type(screen.getByLabelText('Имя'), 'Ян');
  expect(screen.getByText('Привет, Ян!')).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'После каждой буквы поле «обнуляется»: фокус пропал, дальше печатать некуда. Значит, элемент `input` на каждое нажатие создаётся заново, а не обновляется.' },
      { title: 'Кто виноват', text: '`setName` перерисовывает `Signup`. Он снова выполняет строку `function NameField() …` — создаётся **новая функция**. React сравнивает `type` старого и нового элемента по ссылке: функции разные → тип другой → старое поддерево размонтировано, новое смонтировано (счётчик `mounts` растёт).' },
      { title: 'Починка', text: 'Вынеси `NameField` на верхний уровень модуля — функция создаётся один раз. То, что она брала из замыкания (`name`, `setName`), передай через props.', code: `function NameField({ name, onChange }) { … }\n<NameField name={name} onChange={setName} />` },
    ],
    mistakes: [
      'Обернуть вложенный компонент в `useCallback(..., [name])`: зависимость `name` меняется на каждую букву, значит, функция (тип) всё равно новая. С пустым списком зависимостей он «застынет» со старым `name`. Правильно — вынести компонент наружу.',
      'Вызывать как функцию `{NameField()}` — фокус перестанет теряться, но это уже не компонент: его хуки становятся хуками `Signup` (вызвать его условно уже нельзя), и React не видит его в дереве. Это обход, а не починка.',
    ],
  },
  hints: [
    'Что происходит со строкой `function NameField() …` каждый раз, когда `Signup` рендерится?',
    'Тип элемента сравнивается по ссылке. Нужна одна функция на всё время жизни приложения.',
    'Вынеси компонент из `Signup`, а `name` и `setName` передай как props.',
  ],
});

export const positionPredict = quiz({
  id: 'position-predict',
  level: 'S',
  question: 'Внутри `Counter` есть `useState(0)`; пока `show` был `true`, пользователь накликал 5 и нажал «Переключить» — `show` стал `false`. В каких вариантах счётчик сбросится в 0?',
  code: `
// A
{show ? <Counter label="а" /> : <Counter label="б" />}
// B
{show ? <div><Counter /></div> : <Counter />}
// C
{show && <Counter />}
// D
<Counter key={show ? 'x' : 'y'} />
// E
{show ? <Counter highlight /> : <Counter />}`,
  options: [
    { text: 'A', explain: 'Тип `Counter` и позиция те же — экземпляр сохранён, изменился только проп `label`.' },
    { text: 'B', correct: true, explain: 'Было `div` с `Counter` внутри, стал сам `Counter`: в этой позиции другой тип, старое поддерево размонтировано, новый `Counter` создан с нуля.' },
    { text: 'C', correct: true, explain: 'При `false` выражение даёт `false`, а не элемент: `Counter` размонтирован, state потерян. Вернётся — создастся заново с нуля.' },
    { text: 'D', correct: true, explain: '`key` сменился с `x` на `y` — другая идентичность, новый экземпляр. Так state сбрасывают намеренно.' },
    { text: 'E', explain: 'Тип и позиция те же — меняется только проп `highlight`, state остаётся.' },
  ],
});
