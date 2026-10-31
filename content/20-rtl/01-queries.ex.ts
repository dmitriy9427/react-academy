import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const loginFormTests = exercise({
  id: 'login-form-queries',
  title: 'Тест формы через роли и подписи',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
// <LoginForm onSubmit={fn} />:
//   поле «Email» и поле «Пароль» (с подписями), кнопка «Войти»
//   пустой email при отправке → текст «Введите email» (role="alert"), onSubmit не вызывается
//   иначе onSubmit({ email, password })
//
// Тест ищет элементы по id и data-testid. После редизайна разметка другая — тест падает,
// хотя форма работает. А некоторые баги (например, поле без подписи) он не замечает вовсе.
// Перепиши запросы через getByRole / getByLabelText.
async function testLoginForm(LoginForm) {
  const onSubmit = vi.fn();
  const { container } = render(<LoginForm onSubmit={onSubmit} />);
  const user = userEvent.setup();
  await user.click(screen.getByTestId('submit'));
  expect(container.querySelector('.error').textContent).toBe('Введите email');
  await user.type(container.querySelector('#email'), 'ann@x.io');
  await user.type(container.querySelector('#password'), 'secret');
  await user.click(screen.getByTestId('submit'));
  expect(onSubmit).toHaveBeenCalledWith({ email: 'ann@x.io', password: 'secret' });
}
`,
  solution: `
async function testLoginForm(LoginForm) {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(<LoginForm onSubmit={onSubmit} />);

  const submit = screen.getByRole('button', { name: 'Войти' });
  await user.click(submit);
  expect(screen.getByRole('alert')).toHaveTextContent('Введите email');
  expect(onSubmit).not.toHaveBeenCalled();

  await user.type(screen.getByLabelText('Email'), 'ann@x.io');
  await user.type(screen.getByLabelText('Пароль'), 'secret');
  await user.click(submit);
  expect(onSubmit).toHaveBeenCalledWith({ email: 'ann@x.io', password: 'secret' });
}
`,
  tests: mutationTests({
    react: true,
    fn: 'testLoginForm',
    setup: `
const { useState } = require('react');

const makeForm = (bug = '') =>
  function LoginForm({ onSubmit }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const submit = (e) => {
      e.preventDefault();
      if (!email && bug !== 'no-validation') return setError('Введите email');
      onSubmit(bug === 'swap' ? { email: password, password: email } : { email, password });
    };
    return (
      <form onSubmit={submit}>
        {bug === 'no-label' ? <span>Email</span> : <label htmlFor="email">Email</label>}
        <input id="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Пароль</label>
        <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && bug !== 'silent' && <p className="error" role="alert">{error}</p>}
        {bug === 'div-button' ? (
          <div data-testid="submit" onClick={submit}>Войти</div>
        ) : (
          <button data-testid="submit">Войти</button>
        )}
      </form>
    );
  };

function RedesignedForm({ onSubmit }) {
  const [error, setError] = useState(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        if (!data.email) return setError('Введите email');
        onSubmit({ email: data.email, password: data.password });
      }}
    >
      <label>
        <span>Email</span>
        <input name="email" type="email" />
      </label>
      <label>
        Пароль <input name="password" type="password" />
      </label>
      <div role="alert">{error}</div>
      <button type="submit">
        <span aria-hidden="true">→ </span>Войти
      </button>
    </form>
  );
}
`,
    correct: [
      { name: 'исходная разметка', impl: 'makeForm()' },
      { name: 'после редизайна', impl: 'RedesignedForm' },
    ],
    mutants: [
      { name: 'поле email без связанной подписи', impl: "makeForm('no-label')" },
      { name: 'кнопка — div с onClick', impl: "makeForm('div-button')" },
      { name: 'ошибка не показывается', impl: "makeForm('silent')" },
      { name: 'нет проверки пустого email', impl: "makeForm('no-validation')" },
      { name: 'перепутаны поля', impl: "makeForm('swap')" },
    ],
  }),
  hints: [
    'Кнопка: `screen.getByRole("button", { name: "Войти" })`. Текст внутри aria-hidden не входит в доступное имя.',
    'Поля: `screen.getByLabelText("Email")` — найдёт и label с htmlFor, и label-обёртку. Поле без подписи не найдёт — это баг доступности, и тест прав, что падает.',
    'Ошибка: `screen.getByRole("alert")` и `toHaveTextContent`.',
  ],
});

export const tableTests = exercise({
  id: 'within-table-row',
  title: 'within: кнопка в нужной строке',
  env: 'react',
  level: 'M',
  starter: `
// <UsersTable users={[{ id, name }]} onDelete={fn} /> — таблица: имя и кнопка «Удалить» в каждой строке.
// Клик «Удалить» в строке пользователя → onDelete(его id).
// Кнопок «Удалить» много, getByRole('button', { name: 'Удалить' }) бросит ошибку «multiple elements».
// Найди строку Bob и кнопку внутри неё через within.
async function testUsersTable(UsersTable) {
  const onDelete = vi.fn();
  const users = [{ id: 'u1', name: 'Ann' }, { id: 'u2', name: 'Bob' }, { id: 'u3', name: 'Cid' }];
  render(<UsersTable users={users} onDelete={onDelete} />);
  await userEvent.setup().click(screen.getAllByRole('button', { name: 'Удалить' })[0]);
  expect(onDelete).toHaveBeenCalled();
}
`,
  solution: `
async function testUsersTable(UsersTable) {
  const onDelete = vi.fn();
  const user = userEvent.setup();
  const users = [{ id: 'u1', name: 'Ann' }, { id: 'u2', name: 'Bob' }, { id: 'u3', name: 'Cid' }];
  render(<UsersTable users={users} onDelete={onDelete} />);

  expect(screen.getAllByRole('row')).toHaveLength(users.length + 1); // + строка заголовка

  const bobRow = screen.getByRole('row', { name: /Bob/ });
  await user.click(within(bobRow).getByRole('button', { name: 'Удалить' }));
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(onDelete).toHaveBeenCalledWith('u2');

  const cidRow = screen.getByRole('row', { name: /Cid/ });
  await user.click(within(cidRow).getByRole('button', { name: 'Удалить' }));
  expect(onDelete).toHaveBeenLastCalledWith('u3');
}
`,
  tests: mutationTests({
    react: true,
    fn: 'testUsersTable',
    setup: `
const makeTable = (bug = '') =>
  function UsersTable({ users, onDelete }) {
    const shown = bug === 'drop-last' ? users.slice(0, -1) : users;
    return (
      <table>
        <thead>
          <tr><th>Имя</th><th /></tr>
        </thead>
        <tbody>
          {shown.map((u, i) => (
            <tr key={u.id}>
              <td>{u.name}</td>
              <td>
                <button
                  onClick={() =>
                    onDelete(bug === 'first' ? users[0].id : bug === 'shift' ? users[Math.min(i + 1, users.length - 1)].id : u.id)
                  }
                >
                  Удалить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

function GridTable({ users, onDelete }) {
  return (
    <div role="table" aria-label="Пользователи">
      <div role="row"><span role="columnheader">Имя</span></div>
      {users.map((u) => (
        <div role="row" key={u.id}>
          <span role="cell">{u.name}</span>
          <span role="cell"><button type="button" onClick={() => onDelete(u.id)}>Удалить</button></span>
        </div>
      ))}
    </div>
  );
}
`,
    correct: [
      { name: '<table>', impl: 'makeTable()' },
      { name: 'div с ролями', impl: 'GridTable' },
    ],
    mutants: [
      { name: 'всегда удаляет первого', impl: "makeTable('first')" },
      { name: 'id соседней строки', impl: "makeTable('shift')" },
      { name: 'последняя строка не рисуется', impl: "makeTable('drop-last')" },
    ],
  }),
  hints: [
    'Строка таблицы — роль row, её доступное имя складывается из текста ячеек: `getByRole("row", { name: /Bob/ })`.',
    'Внутри строки: `within(row).getByRole("button", { name: "Удалить" })`.',
    'Проверь и количество строк — `getAllByRole("row")` — так ловится пропавшая строка.',
  ],
});

export const findByQuiz = quiz({
  id: 'query-variants',
  question: 'Нужно проверить, что после закрытия тоста его больше нет на экране. Какой запрос?',
  options: [
    { text: "expect(screen.queryByRole('status')).not.toBeInTheDocument()", correct: true, explain: 'queryBy возвращает null, если элемента нет, — единственный вариант для проверки отсутствия. Если тост исчезает с анимацией — waitForElementToBeRemoved.' },
    { text: "expect(screen.getByRole('status')).not.toBeInTheDocument()", explain: 'getBy бросит ошибку раньше, чем дойдёт до expect: элемента ведь нет.' },
    { text: "expect(await screen.findByRole('status')).toBeNull()", explain: 'findBy ждёт ПОЯВЛЕНИЯ и отклоняется, если элемента нет.' },
  ],
});
