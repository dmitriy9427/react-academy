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
