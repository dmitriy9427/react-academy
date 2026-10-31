import { exercise, playground, quiz } from '../../src/data/types';

export const slots = playground({
  id: 'slots-playground',
  env: 'react',
  title: 'Слоты вместо prop drilling',
  code: `
import { useState } from 'react';

// Layout ничего не знает про пользователя: он только раскладывает переданные куски.
function Layout({ header, sidebar, children }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 8, fontFamily: 'sans-serif' }}>
      <header style={{ gridColumn: '1 / -1', padding: 8, background: '#ececfe' }}>{header}</header>
      <aside style={{ padding: 8, background: '#f3f3f7' }}>{sidebar}</aside>
      <main style={{ padding: 8 }}>{children}</main>
    </div>
  );
}

function Avatar({ user }) {
  return <strong>{user.name}</strong>;
}

export default function App() {
  const [user, setUser] = useState({ name: 'Анна' });
  // user передаётся прямо туда, где нужен, — минуя Layout и любые промежуточные уровни
  return (
    <Layout
      header={<>Привет, <Avatar user={user} /></>}
      sidebar={<button onClick={() => setUser({ name: user.name === 'Анна' ? 'Борис' : 'Анна' })}>Сменить</button>}
    >
      Лента пользователя <Avatar user={user} />
    </Layout>
  );
}
`,
});

export const switchQuiz = quiz({
  id: 'uncontrolled-to-controlled',
  level: 'M',
  question: 'Откуда предупреждение «A component is changing an uncontrolled input to be controlled»?',
  code: `const [form, setForm] = useState({});
<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />`,
  options: [
    {
      text: 'Сначала `form.email` равен undefined — React считает поле неконтролируемым, а после ввода value становится строкой',
      correct: true,
      explain: 'Режим определяется на первом рендере: `value === undefined` значит «неконтролируемый». Дай начальное значение `""` или используй `value={form.email ?? ""}`.',
    },
    { text: 'onChange нельзя писать стрелочной функцией', explain: 'Стрелочная функция тут ни при чём.' },
    { text: 'Нужен атрибут defaultValue вместе с value', explain: 'Наоборот: value и defaultValue вместе — ошибка, React предупредит и об этом.' },
  ],
});

export const controllable = exercise({
  id: 'use-controllable-state',
  title: 'useControllableState',
  env: 'react',
  level: 'S',
  starter: `
import { useCallback, useRef, useState } from 'react';

// useControllableState({ value, defaultValue, onChange }) → [current, setValue]
// - value !== undefined → контролируемый режим: текущее значение — value, свой state не меняется
// - иначе — неконтролируемый: начальное значение defaultValue, дальше внутренний state
// - setValue(next | (prev) => next): вызывает onChange(next) в обоих режимах
// - если значение не изменилось (Object.is) — onChange не вызывается
// - setValue стабилен между рендерами, но всегда зовёт свежий onChange
function useControllableState({ value, defaultValue, onChange }) {
  const [state, setState] = useState(value ?? defaultValue);
  const setValue = (next) => {
    setState(next);
    onChange?.(next);
  };
  return [state, setValue];
}
`,
  solution: `
import { useCallback, useRef, useState } from 'react';

function useControllableState({ value, defaultValue, onChange }) {
  const [inner, setInner] = useState(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : inner;

  // Свежие значения для стабильного setValue
  const latest = useRef({ current, isControlled, onChange });
  latest.current = { current, isControlled, onChange };

  const setValue = useCallback((next) => {
    const l = latest.current;
    const resolved = typeof next === 'function' ? next(l.current) : next;
    if (Object.is(resolved, l.current)) return;
    // два вызова подряд в одном обработчике должны видеть друг друга
    l.current = resolved;
    if (!l.isControlled) setInner(resolved);
    l.onChange?.(resolved);
  }, []);

  return [current, setValue];
}
`,
  tests: `
it('неконтролируемый режим: defaultValue и свой state', () => {
  const onChange = vi.fn();
  const { result } = renderHook(() => useControllableState({ defaultValue: 1, onChange }));
  expect(result.current[0]).toBe(1);
  act(() => result.current[1](5));
  expect(result.current[0]).toBe(5);
  expect(onChange).toHaveBeenCalledWith(5);
});
it('контролируемый режим: значение диктует родитель', () => {
  const onChange = vi.fn();
  const { result, rerender } = renderHook(({ value }) => useControllableState({ value, onChange }), {
    initialProps: { value: 'a' },
  });
  act(() => result.current[1]('b'));
  expect(onChange).toHaveBeenCalledWith('b');
  expect(result.current[0]).toBe('a');
  rerender({ value: 'c' });
  expect(result.current[0]).toBe('c');
});
it('функциональное обновление считает от текущего значения', () => {
  const onChange = vi.fn();
  const { result } = renderHook(() => useControllableState({ value: 10, onChange }));
  act(() => result.current[1]((n) => n + 1));
  expect(onChange).toHaveBeenCalledWith(11);
});
it('два функциональных обновления подряд', () => {
  const { result } = renderHook(() => useControllableState({ defaultValue: 0 }));
  act(() => {
    result.current[1]((n) => n + 1);
    result.current[1]((n) => n + 1);
  });
  expect(result.current[0]).toBe(2);
});
it('то же значение — onChange не вызывается', () => {
  const onChange = vi.fn();
  const { result } = renderHook(() => useControllableState({ defaultValue: 'x', onChange }));
  act(() => result.current[1]('x'));
  expect(onChange).not.toHaveBeenCalled();
});
it('setValue стабилен и зовёт свежий onChange', () => {
  const first = vi.fn();
  const second = vi.fn();
  const { result, rerender } = renderHook(({ onChange }) => useControllableState({ defaultValue: 0, onChange }), {
    initialProps: { onChange: first },
  });
  const setValue = result.current[1];
  rerender({ onChange: second });
  expect(result.current[1]).toBe(setValue);
  act(() => result.current[1](1));
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledWith(1);
});
`,
  hints: [
    'Режим определяется каждый рендер: `const isControlled = value !== undefined`, текущее значение — `isControlled ? value : inner`.',
    'Свой state меняй только в неконтролируемом режиме, onChange зови всегда.',
    'Стабильность: `useCallback(..., [])`, а value, режим и onChange читай из ref, который обновляется каждый рендер.',
  ],
});

export const resetWithKey = exercise({
  id: 'reset-with-key',
  title: 'Форма не сбрасывается при смене пользователя',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

function EditForm({ user, onSave }) {
  const [name, setName] = useState(user.name);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...user, name });
      }}
    >
      <label>
        Имя <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit">Сохранить</button>
    </form>
  );
}

// Баг: выбрал «Борис» — а в поле осталось «Анна». Почини, не добавляя эффектов.
function Profiles({ users, onSave }) {
  const [id, setId] = useState(users[0].id);
  const user = users.find((u) => u.id === id);
  return (
    <>
      {users.map((u) => (
        <button key={u.id} type="button" onClick={() => setId(u.id)}>
          {u.name}
        </button>
      ))}
      <EditForm user={user} onSave={onSave} />
    </>
  );
}
`,
  solution: `
import { useState } from 'react';

function EditForm({ user, onSave }) {
  const [name, setName] = useState(user.name);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...user, name });
      }}
    >
      <label>
        Имя <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit">Сохранить</button>
    </form>
  );
}

function Profiles({ users, onSave }) {
  const [id, setId] = useState(users[0].id);
  const user = users.find((u) => u.id === id);
  return (
    <>
      {users.map((u) => (
        <button key={u.id} type="button" onClick={() => setId(u.id)}>
          {u.name}
        </button>
      ))}
      {/* другой key — другой экземпляр: state формы создаётся заново */}
      <EditForm key={user.id} user={user} onSave={onSave} />
    </>
  );
}
`,
  tests: `
const users = [
  { id: 1, name: 'Анна' },
  { id: 2, name: 'Борис' },
];

it('смена пользователя подставляет его имя', async () => {
  const user = userEvent.setup();
  render(<Profiles users={users} onSave={() => {}} />);
  await user.click(screen.getByRole('button', { name: 'Борис' }));
  expect(screen.getByRole('textbox', { name: 'Имя' })).toHaveValue('Борис');
});
it('черновик не утекает к другому пользователю', async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  render(<Profiles users={users} onSave={onSave} />);
  await user.type(screen.getByRole('textbox', { name: 'Имя' }), '!!!');
  await user.click(screen.getByRole('button', { name: 'Борис' }));
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  expect(onSave).toHaveBeenCalledWith({ id: 2, name: 'Борис' });
});
it('правки внутри одного пользователя сохраняются', async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  render(<Profiles users={users} onSave={onSave} />);
  const input = screen.getByRole('textbox', { name: 'Имя' });
  await user.clear(input);
  await user.type(input, 'Аня');
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  expect(onSave).toHaveBeenCalledWith({ id: 1, name: 'Аня' });
});
`,
  hints: [
    '`useState(user.name)` читает аргумент только при монтировании. Новый проп не попадает в state.',
    'Эффект «синхронизировать state с пропом» даст лишний рендер со старым значением. Есть способ проще.',
    'Дай EditForm `key={user.id}`: для React это другой компонент, его state создаётся заново.',
  ],
});
