import { exercise, quiz } from '../../src/data/types';

export const subscribeForm = exercise({
  id: 'action-state-form',
  title: 'Форма на useActionState',
  env: 'react',
  level: 'S',
  starter: `
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

// SubscribeForm({ subscribe }) — subscribe(email) → Promise<{ ok: true } | { ok: false, error: string }>
// - <form action={…}> на useActionState, поле name="email" с подписью «Email»
// - пока идёт запрос — кнопка disabled и с текстом «Отправка…» (в отдельном компоненте через useFormStatus)
// - ошибка сервера — <p role="alert"> с текстом ошибки, введённый email ОСТАЁТСЯ в поле
// - успех — <p role="status">Готово! Проверьте почту</p>, поле пустое
function SubscribeForm({ subscribe }) {
  const [message, setMessage] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await subscribe(new FormData(e.currentTarget).get('email'));
        setMessage('Готово! Проверьте почту');
      }}
    >
      <label>
        Email <input name="email" type="email" />
      </label>
      <button>Подписаться</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
`,
  solution: `
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? 'Отправка…' : 'Подписаться'}</button>;
}

function SubscribeForm({ subscribe }) {
  const [state, formAction] = useActionState(
    async (prev, formData) => {
      const email = String(formData.get('email') ?? '');
      const result = await subscribe(email);
      // при ошибке возвращаем email: после action форма сбрасывается к defaultValue
      return result.ok ? { status: 'done', email: '' } : { status: 'error', error: result.error, email };
    },
    { status: 'idle', email: '' },
  );

  return (
    <form action={formAction}>
      <label>
        Email <input name="email" type="email" defaultValue={state.email} />
      </label>
      <SubmitButton />
      {state.status === 'error' && <p role="alert">{state.error}</p>}
      {state.status === 'done' && <p role="status">Готово! Проверьте почту</p>}
    </form>
  );
}
`,
  tests: `
function server() {
  let finish;
  const subscribe = vi.fn(() => new Promise((r) => (finish = r)));
  return { subscribe, reply: (value) => act(async () => finish(value)) };
}

it('кнопка заблокирована, пока идёт запрос', async () => {
  const s = server();
  const user = userEvent.setup();
  render(<SubscribeForm subscribe={s.subscribe} />);
  await user.type(screen.getByLabelText('Email'), 'a@b.ru');
  await user.click(screen.getByRole('button', { name: 'Подписаться' }));
  expect(s.subscribe).toHaveBeenCalledWith('a@b.ru');
  expect(screen.getByRole('button')).toBeDisabled();
  expect(screen.getByRole('button')).toHaveTextContent('Отправка…');
  await s.reply({ ok: true });
  expect(screen.getByRole('button')).toBeEnabled();
});
it('успех: сообщение и пустое поле', async () => {
  const s = server();
  const user = userEvent.setup();
  render(<SubscribeForm subscribe={s.subscribe} />);
  await user.type(screen.getByLabelText('Email'), 'a@b.ru');
  await user.click(screen.getByRole('button', { name: 'Подписаться' }));
  await s.reply({ ok: true });
  expect(screen.getByRole('status')).toHaveTextContent('Готово! Проверьте почту');
  expect(screen.getByLabelText('Email')).toHaveValue('');
});
it('ошибка: alert и введённый email сохранён', async () => {
  const s = server();
  const user = userEvent.setup();
  render(<SubscribeForm subscribe={s.subscribe} />);
  await user.type(screen.getByLabelText('Email'), 'taken@b.ru');
  await user.click(screen.getByRole('button', { name: 'Подписаться' }));
  await s.reply({ ok: false, error: 'Этот email уже подписан' });
  expect(screen.getByRole('alert')).toHaveTextContent('Этот email уже подписан');
  expect(screen.getByLabelText('Email')).toHaveValue('taken@b.ru');
  expect(screen.queryByRole('status')).toBeNull();
});
`,
  hints: [
    '`const [state, formAction] = useActionState(async (prevState, formData) => newState, initialState)` и `<form action={formAction}>`.',
    'useFormStatus работает только в **дочернем** компоненте формы — вынеси кнопку в SubmitButton.',
    'После action React сбрасывает неконтролируемые поля к defaultValue. Верни email в state при ошибке и поставь `defaultValue={state.email}`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Action вместо onSubmit', text: 'В React 19 `<form action={fn}>` принимает функцию. React сам отменяет перезагрузку страницы, собирает FormData и выполняет функцию внутри перехода (transition).', code: '<form action={formAction}>' },
      { title: 'useActionState — редьюсер для отправки', text: 'Хук хранит результат последней отправки. Функция получает прошлое состояние и FormData и возвращает новое — как редьюсер, но асинхронный.', code: "const [state, formAction] = useActionState(\n  async (prev, formData) => { … return newState; },\n  { status: 'idle', email: '' },\n);" },
      { title: 'Ожидание — через useFormStatus', text: '`useFormStatus()` возвращает `pending` ближайшей родительской формы. Поэтому кнопку выносим в отдельный компонент внутри формы — в самом SubscribeForm хук не увидит свою же форму.', code: 'function SubmitButton() {\n  const { pending } = useFormStatus();\n  return <button disabled={pending}>…</button>;\n}' },
      { title: 'Не потерять ввод при ошибке', text: 'После action React сбрасывает форму: неконтролируемые поля возвращаются к defaultValue. При ошибке возвращаем email в state и делаем его defaultValue — сброс вернёт введённое значение.', code: "return result.ok\n  ? { status: 'done', email: '' }\n  : { status: 'error', error: result.error, email };\n…\n<input name=\"email\" defaultValue={state.email} />" },
      { title: 'Сообщения для скринридера', text: '`role="alert"` зачитывается сразу (ошибка), `role="status"` — вежливо, когда пользователь освободится (успех).' },
    ],
    mistakes: [
      'Вызвать useFormStatus в том же компоненте, где форма, — pending всегда false.',
      'Не возвращать введённые данные при ошибке — пользователь набирает всё заново.',
      'Ставить `value` вместо `defaultValue` — поле становится контролируемым, и без onChange в него нельзя печатать.',
    ],
  },
});

export const wizard = exercise({
  id: 'accessible-wizard',
  title: 'Многошаговая форма: данные, проверка, фокус',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useRef, useState } from 'react';

// Wizard({ onDone }): шаг 1 — «Имя» (обязательно), шаг 2 — «Город» (обязательно), шаг 3 — проверка и «Отправить».
// - заголовок шага <h2> «Шаг N из 3»; при переходе фокус переносится на этот заголовок (tabIndex={-1})
// - «Далее» не пускает дальше, если поле пустое: <p role="alert">Заполните поле</p>
// - «Назад» возвращает на шаг, введённое ранее значение сохранено в поле
// - на шаге 3 видно «Имя: …, город: …»; «Отправить» → onDone({ name, city })
function Wizard({ onDone }) {
  const [step, setStep] = useState(1);
  return (
    <div>
      <h2>Шаг {step} из 3</h2>
      {step === 1 && <label>Имя <input /></label>}
      {step === 2 && <label>Город <input /></label>}
      {step < 3 && <button onClick={() => setStep(step + 1)}>Далее</button>}
    </div>
  );
}
`,
  solution: `
import { useEffect, useRef, useState } from 'react';

const FIELDS = { 1: ['name', 'Имя'], 2: ['city', 'Город'] };

function Wizard({ onDone }) {
  const [step, setStep] = useState(1);
  const [data, setData] = useState({ name: '', city: '' });
  const [error, setError] = useState('');
  const heading = useRef(null);
  const first = useRef(true);

  // Новый шаг — новый контекст: переносим фокус на заголовок, чтобы скринридер его прочитал
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const field = FIELDS[step];

  function next() {
    if (field && !data[field[0]].trim()) {
      setError('Заполните поле');
      return;
    }
    setError('');
    setStep(step + 1);
  }

  return (
    <div>
      <h2 ref={heading} tabIndex={-1}>
        Шаг {step} из 3
      </h2>
      {field && (
        <label>
          {field[1]}{' '}
          <input
            value={data[field[0]]}
            onChange={(e) => setData({ ...data, [field[0]]: e.target.value })}
            aria-invalid={error ? true : undefined}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {step === 3 && (
        <p>
          Имя: {data.name}, город: {data.city}
        </p>
      )}
      {step > 1 && (
        <button
          onClick={() => {
            setError('');
            setStep(step - 1);
          }}
        >
          Назад
        </button>
      )}
      {step < 3 ? <button onClick={next}>Далее</button> : <button onClick={() => onDone(data)}>Отправить</button>}
    </div>
  );
}
`,
  tests: `
it('пустое поле не пускает дальше', async () => {
  const user = userEvent.setup();
  render(<Wizard onDone={() => {}} />);
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Заполните поле');
  expect(screen.getByRole('heading')).toHaveTextContent('Шаг 1 из 3');
});
it('переход переносит фокус на заголовок шага', async () => {
  const user = userEvent.setup();
  render(<Wizard onDone={() => {}} />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  expect(screen.getByRole('heading')).toHaveTextContent('Шаг 2 из 3');
  expect(screen.getByRole('heading')).toHaveFocus();
  expect(screen.queryByRole('alert')).toBeNull();
});
it('назад сохраняет введённое', async () => {
  const user = userEvent.setup();
  render(<Wizard onDone={() => {}} />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  await user.type(screen.getByLabelText('Город'), 'Казань');
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  expect(screen.getByLabelText('Имя')).toHaveValue('Анна');
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  expect(screen.getByLabelText('Город')).toHaveValue('Казань');
});
it('итог и отправка', async () => {
  const user = userEvent.setup();
  const onDone = vi.fn();
  render(<Wizard onDone={onDone} />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  await user.type(screen.getByLabelText('Город'), 'Казань');
  await user.click(screen.getByRole('button', { name: 'Далее' }));
  expect(screen.getByText('Имя: Анна, город: Казань')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(onDone).toHaveBeenCalledWith({ name: 'Анна', city: 'Казань' });
});
`,
  hints: [
    'Данные всех шагов храни в одном объекте **над** шагами — тогда шаг можно размонтировать без потери ввода.',
    'Заголовку дай `tabIndex={-1}` (фокусируемый программно, но не по Tab) и ref; в эффекте по `[step]` вызывай `focus()`, пропуская первый рендер.',
    '«Далее» сначала проверяет поле текущего шага и только потом меняет step.',
  ],
  walkthrough: {
    steps: [
      { title: 'Данные живут выше шагов', text: 'Каждый шаг рендерит только своё поле, а поле предыдущего шага размонтируется. Если хранить значение внутри шага, оно пропадёт. Поэтому один объект data в Wizard.', code: "const [data, setData] = useState({ name: '', city: '' });" },
      { title: 'Проверка перед переходом', text: '«Далее» проверяет поле текущего шага. Ошибка — показываем alert и остаёмся. Нет ошибки — очищаем её и идём дальше.', code: "if (field && !data[field[0]].trim()) {\n  setError('Заполните поле');\n  return;\n}\nsetStep(step + 1);" },
      { title: 'Почему фокус', text: 'Кнопка «Далее», на которой был фокус, исчезла вместе со старым шагом. Фокус падает на body, и пользователь скринридера не узнает, что произошло. Переносим фокус на заголовок нового шага — его прочитают вслух.' },
      { title: 'Фокус на заголовке', text: 'Заголовок по умолчанию не фокусируется. `tabIndex={-1}` разрешает фокус из кода, но не добавляет заголовок в порядок Tab. Эффект по step переносит фокус, пропуская первое монтирование (не уводить фокус при загрузке страницы).', code: "<h2 ref={heading} tabIndex={-1}>Шаг {step} из 3</h2>\n\nuseEffect(() => {\n  if (first.current) { first.current = false; return; }\n  heading.current?.focus();\n}, [step]);" },
    ],
    mistakes: [
      '`tabIndex={0}` у заголовка — он попадёт в обход по Tab, а это не интерактивный элемент.',
      'Фокус при первом рендере — страница «прыгает» к форме при загрузке.',
      'Хранить значения в state каждого шага — «Назад» показывает пустые поля.',
    ],
  },
});

export const statusQuiz = quiz({
  id: 'form-status-placement',
  level: 'M',
  question: 'Почему pending всегда false?',
  code: `function Form() {
  const { pending } = useFormStatus();
  return (
    <form action={save}>
      <button disabled={pending}>Сохранить</button>
    </form>
  );
}`,
  options: [
    { text: 'useFormStatus смотрит на родительскую форму, а здесь форма — дочерний элемент того же компонента', correct: true, explain: 'Хук читает контекст формы, который создаёт `<form>` для своих потомков. Вынеси кнопку в компонент `<SubmitButton />` внутри формы.' },
    { text: 'useFormStatus работает только с Server Actions', explain: 'С клиентскими функциями в action он тоже работает.' },
    { text: 'Нужно передать форму в хук: useFormStatus(formRef)', explain: 'Аргументов у хука нет.' },
  ],
});
