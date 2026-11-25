import { exercise, playground, quiz } from '../../src/data/types';

// Приложение урока — комментарии к статье и форма настроек профиля на Actions React 19 (без библиотек форм).
// Комментарий отправляет `api.comments.create` (400, если после обрезки пробелов в тексте меньше 2 символов).
// Все задачи — `env: 'react'`: настоящие react 19 (`useActionState`, `useOptimistic`) и react-dom (`useFormStatus`) + zod 4.

// ── Общая часть кода задач про комментарии: схема, начальное состояние, кнопка ─────────────────────────
const COMMENTS_MODEL = `
import { useState, useEffect, useActionState, useOptimistic, startTransition } from 'react';
import { useFormStatus } from 'react-dom';
import { z } from 'zod';
import { api } from '@academy/api';

// ── features/comments/model/schema.js ─────────────────────────────────────────────────────────
const commentSchema = z.object({
  author: z.string().trim().min(1, 'Представьтесь'),
  text: z.string().trim().min(2, 'Напишите хотя бы 2 символа'),
});
const FAIL_MESSAGE = 'Не удалось отправить. Попробуйте ещё раз.';
// Состояние формы: что показать и что подставить в поля после ответа.
const INITIAL = { status: 'idle', message: '', fieldErrors: {}, values: { author: 'Гость', text: '' } };
`;

const SUBMIT_BUTTON = `
// ── ui/SubmitButton.jsx — кнопка отправки: сама знает, идёт ли отправка своей формы ───────────
function SubmitButton({ children, pendingText }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending ? 'true' : undefined}>
      {pending ? pendingText : children}
    </button>
  );
}
`;

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const ACTION_STARTER = `// ── features/comments/model/actions.js — action: принимает прошлое состояние и данные формы ─────
//   Допиши postComment(prev, formData). Что делает:
//   1. Берёт из formData поля 'author' и 'text' (строкой; если поля нет — пустая строка).
//   2. Проверяет их схемой commentSchema. Не прошли — возвращает
//        { status: 'error', message: '', fieldErrors: { author, text }, values }
//      где fieldErrors — первое сообщение на поле (z.flattenError(error).fieldErrors), values — то, что ввёл человек.
//      Запрос в этом случае НЕ отправляется.
//   3. Прошли — отправляет api.comments.create(parsed.data) и возвращает
//        { status: 'success', message: 'Комментарий опубликован', fieldErrors: {}, values: { author, text: '' } }
//      (имя оставляем, текст очищаем — человек напишет следующий комментарий).
//   4. Сервер ответил ошибкой — { status: 'error', message: FAIL_MESSAGE, fieldErrors: {}, values } с тем, что ввёл человек.
export async function postComment(prev, formData) {
  // TODO
  return prev;
}
`;

const ACTION_SOLUTION = `// ── features/comments/model/actions.js ──────────────────────────────────────────────────────────
export async function postComment(prev, formData) {
  const values = {
    author: String(formData.get('author') ?? ''),
    text: String(formData.get('text') ?? ''),
  };
  const parsed = commentSchema.safeParse(values);
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error).fieldErrors;
    return { status: 'error', message: '', fieldErrors: { author: flat.author?.[0], text: flat.text?.[0] }, values };
  }
  try {
    await api.comments.create(parsed.data);
    return { status: 'success', message: 'Комментарий опубликован', fieldErrors: {}, values: { author: parsed.data.author, text: '' } };
  } catch {
    return { status: 'error', message: FAIL_MESSAGE, fieldErrors: {}, values };
  }
}
`;

const COMMENT_FORM = `
// ── ui/CommentForm.jsx — форма подключает action и показывает ответ ───────────────────────────
export default function CommentForm() {
  const [state, formAction, isPending] = useActionState(postComment, INITIAL);
  return (
    <form action={formAction} noValidate>
      <label>
        Имя <input name="author" defaultValue={state.values.author} aria-invalid={state.fieldErrors.author ? 'true' : undefined} />
      </label>
      {state.fieldErrors.author && <p role="alert">{state.fieldErrors.author}</p>}
      <label>
        Комментарий <textarea name="text" defaultValue={state.values.text} aria-invalid={state.fieldErrors.text ? 'true' : undefined} />
      </label>
      {state.fieldErrors.text && <p role="alert">{state.fieldErrors.text}</p>}
      {state.message && <p role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
      <button type="submit" disabled={isPending}>Отправить</button>
    </form>
  );
}
`;

export const commentAction = exercise({
  id: 'actions-comment-action',
  title: 'Action комментария: FormData → проверка → сервер → состояние',
  level: 'M',
  env: 'react',
  starter: COMMENTS_MODEL + ACTION_STARTER + COMMENT_FORM,
  solution: COMMENTS_MODEL + ACTION_SOLUTION + COMMENT_FORM,
  tests: `
const user = userEvent.setup();
const tForm = (author, text) => {
  const fd = new FormData();
  fd.set('author', author);
  fd.set('text', text);
  return fd;
};
const tPosts = () => api.log.filter((r) => r.method === 'POST').length;
const tSee = (text) => screen.findByText(text, {}, { timeout: 500 });

it('пустой текст: ошибка поля text, запрос не отправляется', async () => {
  const state = await postComment(INITIAL, tForm('Анна', '   '));
  expect(state.status).toBe('error');
  expect(state.fieldErrors.text).toBe('Напишите хотя бы 2 символа');
  expect(state.fieldErrors.author).toBeUndefined();
  expect(tPosts()).toBe(0);
});

it('пустое имя: ошибка поля author', async () => {
  const state = await postComment(INITIAL, tForm('', 'Привет'));
  expect(state.status).toBe('error');
  expect(state.fieldErrors.author).toBe('Представьтесь');
  expect(state.fieldErrors.text).toBeUndefined();
  expect(tPosts()).toBe(0);
});

it('при ошибке проверки введённое возвращается в values', async () => {
  const state = await postComment(INITIAL, tForm('Анна', 'а'));
  expect(state.values).toEqual({ author: 'Анна', text: 'а' });
});

it('верный комментарий: один запрос, пробелы обрезаны, имя остаётся, текст очищается', async () => {
  const state = await postComment(INITIAL, tForm('Анна', '  Привет!  '));
  expect(tPosts()).toBe(1);
  const list = await api.comments.list();
  expect(list.at(-1)).toMatchObject({ author: 'Анна', text: 'Привет!' });
  expect(state.status).toBe('success');
  expect(state.message).toBe('Комментарий опубликован');
  expect(state.fieldErrors).toEqual({});
  expect(state.values).toEqual({ author: 'Анна', text: '' });
});

it('на сервер уходит обрезанный текст (сам сервер пробелы тоже срежет, поэтому смотрим на тело запроса)', async () => {
  const original = api.comments.create;
  const bodies = [];
  api.comments.create = (body, options) => {
    bodies.push(body);
    return original(body, options);
  };
  try {
    await postComment(INITIAL, tForm('  Анна ', '  Привет!  '));
  } finally {
    api.comments.create = original;
  }
  expect(bodies).toEqual([{ author: 'Анна', text: 'Привет!' }]);
});

it('сервер упал: общее сообщение, введённый текст не потерян', async () => {
  api.failNext(1, 500);
  const state = await postComment(INITIAL, tForm('Анна', 'Привет'));
  expect(state.status).toBe('error');
  expect(state.message).toBe('Не удалось отправить. Попробуйте ещё раз.');
  expect(state.values).toEqual({ author: 'Анна', text: 'Привет' });
});

it('в форме: после ошибки проверки текст остаётся в поле (форма сбросилась, но defaultValue взят из состояния)', async () => {
  render(<CommentForm />);
  await user.clear(screen.getByLabelText('Имя'));
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.type(screen.getByLabelText('Комментарий'), 'а');
  await user.click(screen.getByText('Отправить'));
  await tSee('Напишите хотя бы 2 символа');
  expect(screen.getByLabelText('Комментарий').value).toBe('а');
  expect(screen.getByLabelText('Имя').value).toBe('Анна');
});

it('в форме: успех очищает комментарий и оставляет имя', async () => {
  render(<CommentForm />);
  await user.clear(screen.getByLabelText('Имя'));
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.type(screen.getByLabelText('Комментарий'), 'Привет');
  await user.click(screen.getByText('Отправить'));
  await tSee('Комментарий опубликован');
  expect(screen.getByLabelText('Комментарий').value).toBe('');
  expect(screen.getByLabelText('Имя').value).toBe('Анна');
  expect(tPosts()).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что приходит в action',
        text: 'Функцию, которую отдают в `useActionState`, React вызывает с двумя аргументами: **прошлое состояние** (`prev`) и **`FormData`** — набор полей формы, собранный браузером по атрибутам `name`. Поле достают так: `formData.get(\'text\')`. Значение — всегда строка (или `File`, или `null`, если поля нет), поэтому оборачиваем в `String(... ?? \'\')`.',
        code: `const values = {\n  author: String(formData.get('author') ?? ''),\n  text: String(formData.get('text') ?? ''),\n};`,
      },
      {
        title: 'Проверка схемой без запроса',
        text: '`safeParse` не бросает исключение, а возвращает `{ success, data }` или `{ success: false, error }`. Не прошло — отдаём ответ-состояние и **выходим до запроса**: сервер не нужно беспокоить заведомо плохими данными. `z.flattenError(error).fieldErrors` превращает список проблем в `{ поле: [сообщения] }`; берём первое сообщение на поле.',
        code: `if (!parsed.success) {\n  const flat = z.flattenError(parsed.error).fieldErrors;\n  return { status: 'error', message: '', fieldErrors: { author: flat.author?.[0], text: flat.text?.[0] }, values };\n}`,
      },
      {
        title: 'Отправка и ошибка сервера',
        text: 'Верные данные — `await api.comments.create(parsed.data)` (в `parsed.data` уже обрезанные пробелы: `.trim()` в схеме). Падение запроса ловим `try/catch` и **возвращаем** состояние с сообщением, а не бросаем исключение: брошенное исключение уходит в Error Boundary (запасной экран) и ломает страницу вместо подписи у формы.',
      },
      {
        title: 'Зачем values в ответе',
        text: 'После action React сбрасывает неуправляемые поля формы, даже если action вернул ошибку проверки. Чтобы введённое не пропало, поля берут `defaultValue` из `state.values`. После успеха мы отдаём `text: \'\'` — поле очищается, а имя остаётся.',
      },
    ],
    mistakes: [
      'Бросить исключение при ошибке проверки или сервера: оно уходит в Error Boundary, а форма с подписью исчезает.',
      'Забыть `values` в ответе: после сброса формы человек теряет набранный комментарий при любой ошибке.',
      'Проверять `formData.get(\'text\')` без `String(...)`: значение бывает `File` или `null`, а `.trim()` у них нет.',
      'Отправить запрос и только потом проверять схему: лишний запрос на заведомо плохие данные.',
    ],
  },
  hints: [
    'Схема уже есть: `commentSchema.safeParse(values)` вернёт `success`, `data` или `error`.',
    'Ошибки по полям — `z.flattenError(parsed.error).fieldErrors`, это `{ text: [\'…\'] }`; берите первый элемент `?.[0]`.',
    'Сервер в try/catch: `await api.comments.create(parsed.data)`; в `catch` верните состояние с `FAIL_MESSAGE` и `values`, а не бросайте ошибку.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const PROFILE_BASE = `
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
globalThis.__saves = [];

// ── features/profile/model/actions.js — «сохранение» занимает 120 мс ──────────────────────────
async function saveProfile(prev, formData) {
  globalThis.__saves.push({ name: String(formData.get('name')), notify: formData.get('notify') === 'on' });
  await wait(120);
  return { saved: true, name: String(formData.get('name')) };
}

// ── ui/ProfileForm.jsx ─────────────────────────────────────────────────────────────────────────
export default function ProfileForm() {
  const [state, formAction] = useActionState(saveProfile, { saved: false, name: 'Анна' });
  return (
    <form action={formAction}>
      <label>
        Имя <input name="name" defaultValue={state.name} />
      </label>
      <label>
        <input type="checkbox" name="notify" /> Присылать новости
      </label>
      <SubmitButton pendingText="Сохраняем…">Сохранить</SubmitButton>
      {state.saved && <p role="status">Сохранено</p>}
    </form>
  );
}
`;

export const submitButton = exercise({
  id: 'actions-submit-button',
  title: 'SubmitButton: кнопка сама блокируется, пока идёт отправка',
  level: 'M',
  env: 'react',
  starter:
    `// Допиши SubmitButton — переиспользуемую кнопку отправки.
//   Пока форма, в которой кнопка стоит, отправляется (идёт её action):
//     • кнопка disabled — повторное нажатие не запустит второе сохранение;
//     • вместо children показан pendingText;
//     • у кнопки aria-busy="true" (скринридер скажет, что идёт загрузка); когда не отправляется — атрибута нет.
//   Узнавать про отправку нужно через useFormStatus() из react-dom. Не передавай pending пропсом от формы.
` +
    `
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

function SubmitButton({ children, pendingText }) {
  // TODO
  return <button type="submit">{children}</button>;
}
` +
    PROFILE_BASE.replace(/^\nimport[^\n]*\nimport[^\n]*\n/, '\n'),
  solution:
    `
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

function SubmitButton({ children, pendingText }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending ? 'true' : undefined}>
      {pending ? pendingText : children}
    </button>
  );
}
` + PROFILE_BASE.replace(/^\nimport[^\n]*\nimport[^\n]*\n/, '\n'),
  tests: `
const user = userEvent.setup();
const tButton = () => screen.getByRole('button');
beforeEach(() => {
  globalThis.__saves.length = 0;
});

it('в покое: кнопка «Сохранить», доступна, type="submit", без aria-busy', () => {
  render(<ProfileForm />);
  expect(tButton().textContent).toBe('Сохранить');
  expect(tButton().disabled).toBe(false);
  expect(tButton().getAttribute('type')).toBe('submit');
  expect(tButton().hasAttribute('aria-busy')).toBe(false);
});

it('пока идёт сохранение: «Сохраняем…», disabled, aria-busy="true"', async () => {
  render(<ProfileForm />);
  await user.click(tButton());
  await waitFor(() => expect(tButton().textContent).toBe('Сохраняем…'), { timeout: 100 });
  expect(tButton().disabled).toBe(true);
  expect(tButton().getAttribute('aria-busy')).toBe('true');
});

it('повторный клик во время сохранения не запускает второе', async () => {
  render(<ProfileForm />);
  await user.click(tButton());
  await waitFor(() => expect(tButton().disabled).toBe(true), { timeout: 100 });
  await user.click(tButton());
  await user.click(tButton());
  await screen.findByText('Сохранено', {}, { timeout: 800 });
  expect(globalThis.__saves.length).toBe(1);
});

it('после сохранения кнопка снова «Сохранить» и доступна', async () => {
  render(<ProfileForm />);
  await user.click(tButton());
  await screen.findByText('Сохранено', {}, { timeout: 800 });
  expect(tButton().textContent).toBe('Сохранить');
  expect(tButton().disabled).toBe(false);
  expect(tButton().hasAttribute('aria-busy')).toBe(false);
});

it('FormData содержит поля формы: имя и галочку', async () => {
  render(<ProfileForm />);
  await user.clear(screen.getByLabelText('Имя'));
  await user.type(screen.getByLabelText('Имя'), 'Борис');
  await user.click(screen.getByLabelText('Присылать новости'));
  await user.click(tButton());
  await screen.findByText('Сохранено', {}, { timeout: 800 });
  expect(globalThis.__saves).toEqual([{ name: 'Борис', notify: true }]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Кто знает, что форма отправляется',
        text: 'Когда `action` формы запущен, React помечает эту форму как «отправляется» (`pending`). Прочитать пометку можно хуком `useFormStatus()` из `react-dom`. Он возвращает объект `{ pending, data, method, action }`; нам нужен `pending`: `true` — пока action не завершился.',
        code: `const { pending } = useFormStatus();`,
      },
      {
        title: 'Почему не пропсом',
        text: 'Можно было бы в форме взять `isPending` из `useActionState` и передать кнопке. Но тогда каждую кнопку в каждой форме приходится подключать руками. `useFormStatus` читает состояние **ближайшей формы выше по дереву** сам, поэтому `SubmitButton` кладётся в любую форму как есть — удобно для общей библиотеки компонентов.',
      },
      {
        title: 'Блокировка и текст',
        text: '`disabled={pending}` не даёт нажать кнопку второй раз (иначе действия встанут в очередь и сохранение выполнится дважды). `{pending ? pendingText : children}` меняет подпись. `aria-busy="true"` сообщает скринридеру об ожидании; когда отправки нет, передаём `undefined`, и атрибут не выводится.',
        code: `<button type="submit" disabled={pending} aria-busy={pending ? 'true' : undefined}>\n  {pending ? pendingText : children}\n</button>`,
      },
    ],
    mistakes: [
      'Вызвать `useFormStatus` в том же компоненте, где стоит `<form>`: хук читает форму **выше** себя, а своя форма — не выше, `pending` всегда `false` (так в задаче «баг»).',
      '`aria-busy={pending}` без проверки: у `false` React выведет `aria-busy="false"`, атрибут нужно убирать, а не ставить `false`.',
      'Блокировать кнопку только визуально (стиль): клик и Enter всё равно отправят форму; нужен атрибут `disabled`.',
      'Забыть `type="submit"`: внутри формы это и так умолчание, но в общем компоненте лучше указать явно, чтобы кнопку нельзя было случайно сделать обычной.',
    ],
  },
  hints: [
    '`import { useFormStatus } from \'react-dom\'` — он уже есть в заготовке. Вызов: `const { pending } = useFormStatus();`.',
    'Подпись: `{pending ? pendingText : children}`.',
    '`aria-busy={pending ? \'true\' : undefined}` — атрибут есть только во время отправки.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NEWSLETTER_BASE_TOP = `
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
globalThis.__subs = [];

async function subscribe(prev, formData) {
  globalThis.__subs.push(String(formData.get('email')));
  await wait(120);
  return { done: true };
}
`;

export const formStatusBug = exercise({
  id: 'actions-form-status-bug',
  title: 'Кнопка «Подписываем…» не появляется',
  kind: 'bug',
  level: 'M',
  env: 'react',
  starter:
    NEWSLETTER_BASE_TOP +
    `
// Баг: пока идёт подписка, кнопка должна показывать «Подписываем…» и быть disabled. Она всегда «Подписаться»,
// и повторные клики отправляют email несколько раз. Найди причину и исправь.
export default function NewsletterForm() {
  const { pending } = useFormStatus();
  const [state, formAction] = useActionState(subscribe, { done: false });
  return (
    <form action={formAction}>
      <label>
        Email <input name="email" type="email" />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? 'Подписываем…' : 'Подписаться'}
      </button>
      {state.done && <p role="status">Вы подписаны</p>}
    </form>
  );
}
`,
  solution:
    NEWSLETTER_BASE_TOP +
    `
function SubscribeButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Подписываем…' : 'Подписаться'}
    </button>
  );
}

export default function NewsletterForm() {
  const [state, formAction] = useActionState(subscribe, { done: false });
  return (
    <form action={formAction}>
      <label>
        Email <input name="email" type="email" />
      </label>
      <SubscribeButton />
      {state.done && <p role="status">Вы подписаны</p>}
    </form>
  );
}
`,
  tests: `
const user = userEvent.setup();
beforeEach(() => {
  globalThis.__subs.length = 0;
});

it('в покое: «Подписаться», кнопка доступна', () => {
  render(<NewsletterForm />);
  expect(screen.getByRole('button').textContent).toBe('Подписаться');
  expect(screen.getByRole('button').disabled).toBe(false);
});

it('пока идёт подписка: «Подписываем…» и disabled', async () => {
  render(<NewsletterForm />);
  await user.type(screen.getByLabelText('Email'), 'a@b.co');
  await user.click(screen.getByRole('button'));
  await waitFor(() => expect(screen.getByRole('button').textContent).toBe('Подписываем…'), { timeout: 100 });
  expect(screen.getByRole('button').disabled).toBe(true);
});

it('несколько быстрых кликов — один запрос', async () => {
  render(<NewsletterForm />);
  await user.type(screen.getByLabelText('Email'), 'a@b.co');
  await user.click(screen.getByRole('button'));
  await user.click(screen.getByRole('button'));
  await user.click(screen.getByRole('button'));
  await screen.findByText('Вы подписаны', {}, { timeout: 800 });
  expect(globalThis.__subs).toEqual(['a@b.co']);
});

it('после подписки кнопка снова работает', async () => {
  render(<NewsletterForm />);
  await user.type(screen.getByLabelText('Email'), 'a@b.co');
  await user.click(screen.getByRole('button'));
  await screen.findByText('Вы подписаны', {}, { timeout: 800 });
  expect(screen.getByRole('button').textContent).toBe('Подписаться');
  expect(screen.getByRole('button').disabled).toBe(false);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что видно в симптомах',
        text: 'Кнопка никогда не меняет подпись и не блокируется, хотя в коде написано `disabled={pending}`. Значит, `pending` всегда `false`. Проверка: в заготовке можно вывести `console.log(pending)` — во время отправки там по-прежнему `false`.',
      },
      {
        title: 'Причина: хук читает форму выше себя',
        text: '`useFormStatus` возвращает статус **родительской** формы — той, внутри которой стоит компонент, вызвавший хук. Компонент `NewsletterForm` сам *рисует* `<form>`, а значит, формы над ним нет: хук не находит ни одной и всегда отдаёт `pending: false`. Это не ошибка React, так задумано: состояние берётся из контекста формы, а контекст создаётся самой формой для детей.',
      },
      {
        title: 'Исправление: кнопка — отдельный компонент внутри формы',
        text: 'Выносим кнопку в `SubscribeButton`, а хук вызываем в нём. Теперь `<form>` — предок кнопки, и хук видит её статус. Вся остальная логика (`useActionState`, `formAction`) остаётся в форме.',
        code: `function SubscribeButton() {\n  const { pending } = useFormStatus();\n  return <button type="submit" disabled={pending}>{pending ? 'Подписываем…' : 'Подписаться'}</button>;\n}`,
      },
      {
        title: 'А если нужна форма без отдельной кнопки',
        text: 'Тогда подойдёт третье значение из `useActionState`: `const [state, formAction, isPending] = useActionState(...)` — `isPending` доступен прямо в компоненте формы. Выбор: `useFormStatus` — для переиспользуемых кнопок и индикаторов внутри формы, `isPending` — когда всё уже в одном компоненте.',
      },
    ],
    mistakes: [
      'Решить, что «`useFormStatus` сломан»: он работает, просто вызван не в том месте дерева.',
      'Добавить `useState` с флагом «отправляется» и переключать его руками: это дублирует то, что React уже знает, и забывается при ошибке.',
      'Оставить `useFormStatus` в форме и передавать `pending` через пропсы дочерним компонентам: до них значение не дойдёт, оно всегда `false`.',
    ],
  },
  hints: [
    'Подумай, где в дереве стоит компонент, вызывающий `useFormStatus`, и где — `<form>`.',
    'Нужен отдельный компонент для кнопки: `function SubscribeButton() { const { pending } = useFormStatus(); … }`.',
    'В форме замени `<button …>` на `<SubscribeButton />`; из `NewsletterForm` вызов `useFormStatus` убери.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const resetQuiz = quiz({
  id: 'actions-reset-quiz',
  level: 'M',
  question:
    'Форма комментария: `<form action={formAction}>` и `<textarea name="text" />` без `defaultValue`. Человек написал «а» и нажал «Отправить». Action проверил текст и **вернул** ошибку «Напишите хотя бы 2 символа» (не бросил исключение). Что в поле после ответа?',
  options: [
    {
      text: 'Пусто: React сбрасывает неуправляемые поля после завершения action, даже если он вернул ошибку',
      correct: true,
      explain:
        'Проверено запуском: после завершения action поле `name="text"` пусто, а сообщение об ошибке показано. Сброс — часть работы React по `<form action>`; поэтому введённое возвращают в поле через `defaultValue={state.values.text}`.',
    },
    {
      text: 'Остаётся «а»: сброс происходит только после успешной отправки',
      explain:
        'Для React «успех» — это просто завершение action без исключения. Ошибка, возвращённая значением, — тоже завершение. Сброс случится, и поле опустеет.',
    },
    {
      text: 'Остаётся «а», потому что поле неуправляемое, а сбрасываются только управляемые (`value` + `onChange`)',
      explain: 'Наоборот: управляемые поля React не сбрасывает (значение хранит `useState`, оно не меняется); сбрасываются именно неуправляемые, как у `form.reset()`.',
    },
    {
      text: 'Страница показывает Error Boundary: любая ошибка проверки в action ломает форму',
      explain: 'В Error Boundary попадёт только **брошенное** исключение. Возвращённое значение — обычное состояние; форма остаётся на месте.',
    },
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const OPTIMISTIC_TOP = `
// ── ui/Comments.jsx — список и форма. Допиши по комментариям в коде ───────────────────────────
`;

const COMMENTS_LIST = `      <ul>
        {shown.map((c) => (
          <li key={c.id}>
            {c.author}: {c.text}
            {c.sending ? ' — отправляется…' : ''}
          </li>
        ))}
      </ul>`;

export const optimisticComment = exercise({
  id: 'actions-optimistic-comment',
  title: 'Список комментариев с мгновенным показом нового',
  level: 'S',
  kind: 'code',
  env: 'react',
  starter:
    COMMENTS_MODEL +
    SUBMIT_BUTTON +
    OPTIMISTIC_TOP +
    `// Что должно получиться:
//   1. Человек отправил комментарий — он СРАЗУ появляется в конце списка с пометкой «отправляется…»,
//      пока сервер отвечает (useOptimistic).
//   2. Ответил сервер — вместо временной записи настоящая (из ответа api.comments.create), пометки нет, поле пустое.
//   3. Сервер упал — временная запись исчезает САМА, под формой сообщение FAIL_MESSAGE, текст остался в поле.
//   4. Текст короче 2 символов: ошибка «Напишите хотя бы 2 символа», запрос не уходит, временной записи нет.
// Автор всегда 'Вы'. Список настоящих комментариев хранится в состоянии comments (начальные — из пропса initial).
export default function Comments({ initial = [] }) {
  const [comments, setComments] = useState(initial);

  // TODO: shown = comments + временный комментарий пока идёт отправка (useOptimistic)
  const shown = comments;

  const [state, formAction] = useActionState(async (prev, formData) => {
    const text = String(formData.get('text') ?? '');
    // TODO: проверка commentSchema.shape.text, временная запись, запрос, настоящая запись, ошибка сервера
    return prev;
  }, { error: '', text: '' });

  return (
    <div>
` +
    COMMENTS_LIST +
    `
      <form action={formAction}>
        <label>
          Комментарий <textarea name="text" defaultValue={state.text} />
        </label>
        {state.error && <p role="alert">{state.error}</p>}
        <SubmitButton pendingText="Отправляем…">Отправить</SubmitButton>
      </form>
    </div>
  );
}
`,
  solution:
    COMMENTS_MODEL +
    SUBMIT_BUTTON +
    OPTIMISTIC_TOP +
    `export default function Comments({ initial = [] }) {
  const [comments, setComments] = useState(initial);

  // shown = настоящий список + временный комментарий, пока идёт отправка; по окончании action React сам убирает его
  const [shown, addOptimistic] = useOptimistic(comments, (current, text) => [
    ...current,
    { id: 'sending-' + current.length, author: 'Вы', text, sending: true },
  ]);

  const [state, formAction] = useActionState(async (prev, formData) => {
    const text = String(formData.get('text') ?? '');
    const parsed = commentSchema.shape.text.safeParse(text);
    if (!parsed.success) return { error: parsed.error.issues[0].message, text };

    addOptimistic(parsed.data); // до первого await: мы ещё внутри action
    try {
      const created = await api.comments.create({ author: 'Вы', text: parsed.data });
      startTransition(() => setComments((list) => [...list, created])); // после await — снова в transition
      return { error: '', text: '' };
    } catch {
      return { error: FAIL_MESSAGE, text };
    }
  }, { error: '', text: '' });

  return (
    <div>
` +
    COMMENTS_LIST +
    `
      <form action={formAction}>
        <label>
          Комментарий <textarea name="text" defaultValue={state.text} />
        </label>
        {state.error && <p role="alert">{state.error}</p>}
        <SubmitButton pendingText="Отправляем…">Отправить</SubmitButton>
      </form>
    </div>
  );
}
`,
  tests: `
const user = userEvent.setup();
const tItems = () => [...document.querySelectorAll('li')].map((li) => li.textContent);
const tItem = (part) => [...document.querySelectorAll('li')].find((li) => li.textContent.includes(part));
const tPosts = () => api.log.filter((r) => r.method === 'POST').length;
const T_INITIAL = [{ id: 1, author: 'Анна', text: 'Отличная статья!' }];
// Наблюдатель: запоминает список после каждого изменения страницы, чтобы увидеть и «мигание» на один кадр
const tWatch = () => {
  const frames = [];
  const observer = new MutationObserver(() => frames.push(tItems()));
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return { frames, stop: () => observer.disconnect() };
};

it('короткий текст: ошибка, запрос не уходит, временной записи нет', async () => {
  render(<Comments initial={T_INITIAL} />);
  await user.type(screen.getByLabelText('Комментарий'), 'а');
  await user.click(screen.getByText('Отправить'));
  await screen.findByText('Напишите хотя бы 2 символа', {}, { timeout: 500 });
  expect(tPosts()).toBe(0);
  expect(tItems().length).toBe(1);
  expect(screen.getByLabelText('Комментарий').value).toBe('а');
});

it('новый комментарий виден сразу, пока сервер думает, с пометкой «отправляется…»', async () => {
  api.delay = 250;
  render(<Comments initial={T_INITIAL} />);
  await user.type(screen.getByLabelText('Комментарий'), 'Отличный урок');
  await user.click(screen.getByText('Отправить'));
  await waitFor(() => expect(tItem('Отличный урок')).toBeTruthy(), { timeout: 120 });
  expect(tItem('Отличный урок').textContent).toContain('отправляется');
  expect(tItem('Отличный урок').textContent).toContain('Вы:');
  expect(api.log.some((r) => r.method === 'POST' && r.end === -1)).toBe(true);
  expect(tItems().length).toBe(2);
  expect(tItem('Отличная статья!')).toBeTruthy();
  await waitFor(() => expect(tItem('Отличный урок').textContent).not.toContain('отправляется'), { timeout: 1500 });
});

it('на сервер уходит обрезанный текст от имени «Вы», а в списке — запись из ответа', async () => {
  const original = api.comments.create;
  const bodies = [];
  api.comments.create = (body, options) => {
    bodies.push(body);
    return original(body, options);
  };
  try {
    api.delay = 60;
    render(<Comments initial={T_INITIAL} />);
    await user.type(screen.getByLabelText('Комментарий'), '  Спасибо  ');
    await user.click(screen.getByText('Отправить'));
    await waitFor(() => expect(tItems().length).toBe(2), { timeout: 1500 });
    await waitFor(() => expect(tItem('Спасибо').textContent).not.toContain('отправляется'), { timeout: 1500 });
  } finally {
    api.comments.create = original;
  }
  expect(bodies).toEqual([{ author: 'Вы', text: 'Спасибо' }]);
  expect(tItem('Спасибо').textContent).toContain('Вы:');
});

it('ни в какой момент нет двух одинаковых записей и временной записи для ошибки проверки', async () => {
  api.delay = 80;
  render(<Comments initial={T_INITIAL} />);
  const watch = tWatch();
  await user.type(screen.getByLabelText('Комментарий'), 'а');
  await user.click(screen.getByText('Отправить'));
  await screen.findByText('Напишите хотя бы 2 символа', {}, { timeout: 500 });
  expect(watch.frames.some((f) => f.some((t) => t.includes('отправляется')))).toBe(false);
  await user.clear(screen.getByLabelText('Комментарий'));
  await user.type(screen.getByLabelText('Комментарий'), 'Отличный урок');
  await user.click(screen.getByText('Отправить'));
  await waitFor(() => expect(tItem('Отличный урок').textContent).not.toContain('отправляется'), { timeout: 1500 });
  await waitFor(() => expect(screen.getByLabelText('Комментарий').value).toBe(''), { timeout: 500 });
  watch.stop();
  for (const f of watch.frames) {
    expect(f.filter((t) => t.includes('Отличный урок')).length).toBeLessThan(2);
  }
});

it('после ответа сервера запись одна, настоящая, поле пустое', async () => {
  api.delay = 100;
  render(<Comments initial={T_INITIAL} />);
  await user.type(screen.getByLabelText('Комментарий'), 'Отличный урок');
  await user.click(screen.getByText('Отправить'));
  await waitFor(() => expect(tItem('Отличный урок').textContent).not.toContain('отправляется'), { timeout: 1500 });
  expect(tItems().filter((t) => t.includes('Отличный урок')).length).toBe(1);
  expect(tItems().length).toBe(2);
  expect(tPosts()).toBe(1);
  expect(screen.getByLabelText('Комментарий').value).toBe('');
  const saved = await api.comments.list();
  expect(saved.at(-1).text).toBe('Отличный урок');
});

it('сервер упал: временная запись исчезла, сообщение показано, текст остался в поле', async () => {
  api.delay = 120;
  api.failNext(1, 500);
  render(<Comments initial={T_INITIAL} />);
  await user.type(screen.getByLabelText('Комментарий'), 'Не дойдёт');
  await user.click(screen.getByText('Отправить'));
  await waitFor(() => expect(tItem('Не дойдёт')).toBeTruthy(), { timeout: 80 });
  await screen.findByText('Не удалось отправить. Попробуйте ещё раз.', {}, { timeout: 800 });
  expect(tItem('Не дойдёт')).toBeUndefined();
  expect(tItems().length).toBe(1);
  expect(screen.getByLabelText('Комментарий').value).toBe('Не дойдёт');
});

it('во время отправки кнопка заблокирована и подписана «Отправляем…»', async () => {
  api.delay = 200;
  render(<Comments initial={T_INITIAL} />);
  await user.type(screen.getByLabelText('Комментарий'), 'Привет');
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  await waitFor(() => expect(screen.getByRole('button').textContent).toBe('Отправляем…'), { timeout: 100 });
  expect(screen.getByRole('button').disabled).toBe(true);
  await waitFor(() => expect(screen.getByRole('button').textContent).toBe('Отправить'), { timeout: 1500 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два списка: настоящий и «показанный»',
        text: '`comments` — то, что подтвердил сервер. `useOptimistic(comments, reducer)` возвращает второй список `shown`: пока ничего не отправляется, он равен `comments`; пока action работает, — `comments` плюс временная запись, которую строит `reducer(текущий, значение)`. Как только action завершился, React выбрасывает временное и снова показывает «настоящее» значение. Вторым результатом идёт функция `addOptimistic(значение)` — по ней и строится временная запись.',
        code: `const [shown, addOptimistic] = useOptimistic(comments, (current, text) => [\n  ...current,\n  { id: 'sending-' + current.length, author: 'Вы', text, sending: true },\n]);`,
      },
      {
        title: 'Когда звать addOptimistic',
        text: 'Внутри action и **до первого `await`**: проверили текст (быстро, без сети) → `addOptimistic(text)` → запрос. Так человек видит комментарий мгновенно. Ошибки проверки идут раньше: для них временную запись не создаём.',
      },
      {
        title: 'Подтверждение: настоящее значение через startTransition',
        text: 'Ответ пришёл → кладём настоящую запись в `comments`. Это происходит **после `await`**, где мы уже вне action, поэтому обновление оборачиваем в `startTransition`: тогда оно попадёт в тот же переход, что и снятие временной записи, и на экране не будет кадра с двумя одинаковыми комментариями.',
        code: `const created = await api.comments.create({ author: 'Вы', text: parsed.data });\nstartTransition(() => setComments((list) => [...list, created]));`,
      },
      {
        title: 'Откат ошибки — бесплатно',
        text: 'Если сервер упал, мы **ничего не откатываем руками**: в `comments` запись не попала, а временная запись исчезает вместе с завершением action. Нужно только вернуть состояние с сообщением и `text`, чтобы набранное осталось в поле (форма сбрасывается после action, `defaultValue` берётся из состояния).',
      },
    ],
    mistakes: [
      'Вызвать `addOptimistic` вне action (например, в `onClick`): временная запись показывается и тут же исчезает, ведь «завершения action» для отката нет — нужен переход.',
      'Не обернуть `setComments` после `await` в `startTransition`: на кадр появляются сразу и временная запись, и настоящая — «дубль».',
      'Откатывать неудачу вручную (убирать запись из `comments` в `catch`): записи там не было, лишний код и новые баги.',
      'Забыть вернуть `text` при ошибке: форма сбросится, и человек потеряет набранное.',
    ],
  },
  hints: [
    '`const [shown, addOptimistic] = useOptimistic(comments, (current, text) => [...current, { id: \'sending-\' + current.length, author: \'Вы\', text, sending: true }]);`',
    'В action порядок: `safeParse` → ошибка и `return` → `addOptimistic(text)` → `try { await api.comments.create(...) }` → `catch { return { error: FAIL_MESSAGE, text } }`.',
    'После `await`: `startTransition(() => setComments((list) => [...list, created]))` — `startTransition` уже импортирован в заготовке.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const commentsDemo = playground({
  id: 'actions-comments-demo',
  env: 'react',
  title: 'Комментарии на Actions: проверка, pending, оптимистичный показ и откат',
  code:
    COMMENTS_MODEL +
    SUBMIT_BUTTON +
    `
api.delay = 1200; // чтобы успеть увидеть «отправляется…»

// ── ui/Comments.jsx ────────────────────────────────────────────────────────────────────────────
function Comments({ initial }) {
  const [comments, setComments] = useState(initial);
  const [shown, addOptimistic] = useOptimistic(comments, (current, text) => [
    ...current,
    { id: 'sending-' + current.length, author: 'Вы', text, sending: true },
  ]);
  const [state, formAction] = useActionState(async (prev, formData) => {
    const text = String(formData.get('text') ?? '');
    const parsed = commentSchema.shape.text.safeParse(text);
    if (!parsed.success) return { error: parsed.error.issues[0].message, text };
    addOptimistic(parsed.data);
    try {
      const created = await api.comments.create({ author: 'Вы', text: parsed.data });
      startTransition(() => setComments((list) => [...list, created]));
      return { error: '', text: '' };
    } catch {
      return { error: FAIL_MESSAGE, text };
    }
  }, { error: '', text: '' });

  return (
    <div>
      <ul>
        {shown.map((c) => (
          <li key={c.id} style={{ opacity: c.sending ? 0.5 : 1 }}>
            <b>{c.author}</b>: {c.text}
            {c.sending ? ' — отправляется…' : ''}
          </li>
        ))}
      </ul>
      <form action={formAction}>
        <label>
          Комментарий <textarea name="text" defaultValue={state.text} rows={2} style={{ width: '100%' }} />
        </label>
        {state.error && <p role="alert" style={{ color: 'crimson', margin: '4px 0' }}>{state.error}</p>}
        <SubmitButton pendingText="Отправляем…">Отправить</SubmitButton>
      </form>
    </div>
  );
}

// ── Рядом с формой: сбой и журнал запросов (только для обучения) ───────────────────────────────
export default function App() {
  const [calls, setCalls] = useState([]);
  useEffect(() => {
    const id = setInterval(() => setCalls(api.log.map((r) => r.method + ' ' + r.url + ' → ' + (r.end === -1 ? '…' : r.status))), 200);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 12, fontSize: 13 }}>
      <div>
        <Comments initial={[{ id: 1, author: 'Анна', text: 'Отличная статья!' }, { id: 2, author: 'Борис', text: 'А можно пример с формой?' }]} />
        <p>
          <button type="button" onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>
        </p>
        <small>Напиши один символ — ошибка без запроса. Нажми «Сломать» и отправь — комментарий появится и исчезнет.</small>
      </div>
      <pre style={{ fontSize: 11, margin: 0, whiteSpace: 'pre-wrap' }}>{'запросы к API:\\n' + (calls.length ? calls.join('\\n') : '(пока нет)')}</pre>
    </div>
  );
}
`,
});
