import { exercise, quiz } from '../../src/data/types';

export const controlledQuiz = quiz({
  id: 'controlled',
  question: 'Чем controlled-поле отличается от uncontrolled?',
  options: [
    {
      text: 'Controlled: значение живёт в state React (`value` + `onChange`). Uncontrolled: значение живёт в DOM, читается по `ref` или из FormData при отправке',
      correct: true,
      explain: 'Controlled нужен, когда значение используется во время ввода: валидация на лету, маски, зависимые поля. Uncontrolled проще и быстрее для больших форм — так работает React Hook Form.',
    },
    { text: 'Controlled-поля нельзя редактировать', explain: 'Можно, если обрабатывать onChange. Без onChange — да, поле «замёрзнет».' },
    { text: 'Uncontrolled — устаревший подход', explain: 'Нет, в React 19 с actions и FormData он снова в моде.' },
  ],
});

export const signup = exercise({
  id: 'signup',
  title: 'Форма регистрации с валидацией',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// SignupForm({ onSubmit })
// Поля (с label): «Email», «Пароль», «Повтор пароля».
// Ошибки показываются ПОСЛЕ попытки отправки (role="alert" у каждой):
//   - «Некорректный email»            — нет символа @
//   - «Пароль минимум 8 символов»
//   - «Пароли не совпадают»
// Если ошибок нет — вызвать onSubmit({ email, password }) и не перезагружать страницу.
export default function SignupForm({ onSubmit }) {
  return (
    <form>
      <button type="submit">Зарегистрироваться</button>
    </form>
  );
}
`,
  solution: `
import { useState } from 'react';

function validate({ email, password, confirm }) {
  const errors = [];
  if (!email.includes('@')) errors.push('Некорректный email');
  if (password.length < 8) errors.push('Пароль минимум 8 символов');
  if (password !== confirm) errors.push('Пароли не совпадают');
  return errors;
}

export default function SignupForm({ onSubmit }) {
  const [values, setValues] = useState({ email: '', password: '', confirm: '' });
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validate(values) : [];

  const field = (name) => ({
    name,
    value: values[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    if (validate(values).length === 0) {
      onSubmit({ email: values.email, password: values.password });
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label>
        Email <input type="email" {...field('email')} />
      </label>
      <label>
        Пароль <input type="password" {...field('password')} />
      </label>
      <label>
        Повтор пароля <input type="password" {...field('confirm')} />
      </label>
      {errors.map((err) => (
        <p key={err} role="alert">
          {err}
        </p>
      ))}
      <button type="submit">Зарегистрироваться</button>
    </form>
  );
}
`,
  tests: `
async function fill(user, email, password, confirm) {
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Пароль'), password);
  if (confirm) await user.type(screen.getByLabelText('Повтор пароля'), confirm);
  await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
}

it('ошибки не показываются до отправки', async () => {
  render(<SignupForm onSubmit={vi.fn()} />);
  expect(screen.queryAllByRole('alert')).toHaveLength(0);
});
it('показывает все ошибки после отправки', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<SignupForm onSubmit={onSubmit} />);
  await fill(user, 'не-почта', '123', '1234');
  expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual([
    'Некорректный email',
    'Пароль минимум 8 символов',
    'Пароли не совпадают',
  ]);
  expect(onSubmit).not.toHaveBeenCalled();
});
it('ошибки исчезают по мере исправления', async () => {
  const user = userEvent.setup();
  render(<SignupForm onSubmit={vi.fn()} />);
  await fill(user, 'a@b.c', 'short', 'short');
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  await user.type(screen.getByLabelText('Пароль'), '12345');
  expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(['Пароли не совпадают']);
});
it('отправляет корректные данные', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<SignupForm onSubmit={onSubmit} />);
  await fill(user, 'ann@mail.ru', 'supersecret', 'supersecret');
  expect(onSubmit).toHaveBeenCalledWith({ email: 'ann@mail.ru', password: 'supersecret' });
  expect(screen.queryAllByRole('alert')).toHaveLength(0);
});
`,
  hints: [
    'Ошибки — производное значение: функция `validate(values)`, вызываемая в рендере. Флаг `submitted` решает, показывать ли их.',
    'Одно состояние-объект для всех полей и помощник `field(name)`, возвращающий `value` и `onChange`.',
    '`e.preventDefault()` в onSubmit, иначе браузер перезагрузит страницу. `noValidate` на форме отключит встроенные подсказки браузера.',
  ],
});
