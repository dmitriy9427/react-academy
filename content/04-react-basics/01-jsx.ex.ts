import { exercise, playground, quiz } from '../../src/data/types';

export const first = playground({
  id: 'first-component',
  env: 'react',
  title: 'Твой первый компонент',
  code: `
function Badge({ label, tone = 'info' }) {
  const colors = { info: '#5b5bf6', ok: '#158a52', warn: '#a96500' };
  return (
    <span style={{ background: colors[tone], color: 'white', padding: '2px 10px', borderRadius: 99, marginRight: 6 }}>
      {label}
    </span>
  );
}

export default function App() {
  const skills = ['JS', 'React', 'TypeScript'];
  return (
    <div>
      <h2>Привет, React!</h2>
      <p>Сейчас {new Date().getFullYear()} год, а навыков: {skills.length}</p>
      {skills.map((s) => (
        <Badge key={s} label={s} tone={s === 'React' ? 'ok' : 'info'} />
      ))}
    </div>
  );
}
`,
});

export const jsxRules = quiz({
  id: 'jsx-rules',
  question: 'Что из этого — **ошибка** в JSX?',
  options: [
    { text: '`return <h1>A</h1><p>B</p>;`', correct: true, explain: 'Компонент возвращает одно выражение — `jsx(...)` не может вернуть два. Оберни во фрагмент `<>…</>`.' },
    { text: '`<div class="card">`', correct: true, explain: 'В JSX атрибут называется `className` (и `htmlFor` вместо `for`), потому что это свойства DOM, а `class` — зарезервированное слово JS. React 19 выведет предупреждение.' },
    { text: '`<input disabled />`', explain: 'Корректно: атрибут без значения равен `true`.' },
    { text: '`{isOpen ? <Modal /> : null}`', explain: 'Корректно: внутри `{}` — любое выражение JS.' },
    { text: '`{if (isOpen) <Modal />}`', correct: true, explain: 'В `{}` можно только выражения, а `if` — инструкция. Используй тернарник, `&&` или вынеси логику выше `return`.' },
  ],
});

export const componentNames = quiz({
  id: 'component-names',
  question: 'Почему компоненты обязаны начинаться с заглавной буквы?',
  options: [
    { text: 'Компилятор JSX превращает `<button>` в строку `"button"`, а `<Button>` — в ссылку на переменную `Button`', correct: true, explain: 'Посмотри в визуализации выше: строчные теги становятся строками (DOM-элементы), заглавные — функциями.' },
    { text: 'Это соглашение ESLint', explain: 'Это правило компилятора, а не линтера.' },
    { text: 'Так быстрее рендерится', explain: 'На скорость не влияет.' },
  ],
});

export const userCard = exercise({
  id: 'user-card',
  title: 'Карточка пользователя',
  env: 'react',
  level: 'J',
  starter: `
// UserCard({ name, role, avatarUrl, skills })
// - заголовок h3 с именем
// - роль в параграфе; если роль 'admin' — текст «Администратор», иначе «Пользователь»
// - картинка аватара с alt = имя, только если avatarUrl передан
// - список навыков <ul><li>; если навыков нет — текст «Навыки не указаны»
export default function UserCard({ name, role, avatarUrl, skills }) {
  return <div>{name}</div>;
}
`,
  solution: `
export default function UserCard({ name, role, avatarUrl, skills = [] }) {
  return (
    <article>
      {avatarUrl && <img src={avatarUrl} alt={name} width={48} height={48} />}
      <h3>{name}</h3>
      <p>{role === 'admin' ? 'Администратор' : 'Пользователь'}</p>
      {skills.length > 0 ? (
        <ul>
          {skills.map((skill) => (
            <li key={skill}>{skill}</li>
          ))}
        </ul>
      ) : (
        <p>Навыки не указаны</p>
      )}
    </article>
  );
}
`,
  tests: `
it('заголовок с именем', () => {
  render(<UserCard name="Анна" role="user" skills={[]} />);
  expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Анна');
});
it('роль', () => {
  render(<UserCard name="Анна" role="admin" skills={[]} />);
  expect(screen.getByText('Администратор')).toBeTruthy();
});
it('аватар только если передан', () => {
  const { rerender } = render(<UserCard name="Анна" role="user" skills={[]} />);
  expect(screen.queryByRole('img')).toBeNull();
  rerender(<UserCard name="Анна" role="user" skills={[]} avatarUrl="/a.png" />);
  expect(screen.getByRole('img', { name: 'Анна' })).toBeTruthy();
});
it('список навыков', () => {
  render(<UserCard name="Анна" role="user" skills={['React', 'CSS']} />);
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['React', 'CSS']);
});
it('пустой список — текст, а не «0»', () => {
  render(<UserCard name="Анна" role="user" skills={[]} />);
  expect(screen.getByText('Навыки не указаны')).toBeTruthy();
  expect(screen.queryByRole('list')).toBeNull();
  expect(document.body.textContent).not.toContain('0');
});
`,
  hints: [
    'Условный рендер: `{avatarUrl && <img … />}` и тернарник для роли.',
    'Для пустого массива не пиши `{skills.length && …}` — отрендерится `0`. Используй `skills.length > 0 ? … : …`.',
    'У каждого `<li>` нужен `key`.',
  ],
});
