import { exercise, playground, quiz } from '../../src/data/types';

// Приложение урока — заявка на кредит в четыре шага: личные данные → доход → документы → проверка и отправка.
// Отправка — `api.applications.create` (422 «Доход ниже минимального (20 000 ₽)», если доход < 20 000).
// Все задачи — `env: 'react'`: настоящие react-hook-form 7.92 + zod 4 + @hookform/resolvers.

// ── Общая часть кода всех задач: схема на шаг, общая схема, список шагов и поля шагов ────────────────────
const PREAMBLE = `
import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, ApiError } from '@academy/api';

// ── features/loan/model/schema.js — схема на каждый шаг и общая схема ─────────────────────────
const personalStep = z.object({
  fullName: z.string().min(2, 'Введите имя и фамилию'),
  email: z.email('Похоже на опечатку в email'),
});
const incomeStep = z.object({
  income: z.coerce.number().positive('Введите доход'),
  employer: z.string().min(1, 'Укажите работодателя'),
});
const docsStep = z.object({
  passport: z.string().regex(/^\\d{10}$/, 'Серия и номер — 10 цифр'),
  consent: z.literal(true, { error: 'Нужно согласие' }),
});
// Общая схема собрана из полей шагов (.shape) — правила не дублируются.
const fullSchema = z.object({ ...personalStep.shape, ...incomeStep.shape, ...docsStep.shape });
const DEFAULTS = { fullName: '', email: '', income: '', employer: '', passport: '', consent: false };

// ── features/loan/model/steps.js — шаги: заголовок и схема шага ───────────────────────────────
const STEPS = [
  { id: 'personal', title: 'Личные данные', schema: personalStep },
  { id: 'income', title: 'Доход', schema: incomeStep },
  { id: 'docs', title: 'Документы', schema: docsStep },
  { id: 'review', title: 'Проверка' },
];
// Какие поля у шага index: ключи его схемы. У шага «Проверка» схемы нет — полей нет.
const fieldsOf = (index) => Object.keys(STEPS[index].schema?.shape ?? {});
// На каком шаге лежит поле: нужно, чтобы показать ошибку сервера там, где её можно исправить.
const stepOf = (field) => STEPS.findIndex((s) => s.schema && field in s.schema.shape);

// ── features/loan/ui/StepFields.jsx — поля шагов (показывается только текущий шаг) ───────────
function Field({ label, error, children }) {
  return (
    <div>
      <label>{label}{children}</label>
      {error && <small role="alert">{error.message}</small>}
    </div>
  );
}
function StepFields({ id, register, errors }) {
  if (id === 'personal') {
    return (
      <>
        <Field label="Имя и фамилия" error={errors.fullName}><input {...register('fullName')} /></Field>
        <Field label="Email" error={errors.email}><input {...register('email')} /></Field>
      </>
    );
  }
  if (id === 'income') {
    return (
      <>
        <Field label="Доход в месяц, ₽" error={errors.income}><input inputMode="numeric" {...register('income')} /></Field>
        <Field label="Работодатель" error={errors.employer}><input {...register('employer')} /></Field>
      </>
    );
  }
  if (id === 'docs') {
    return (
      <>
        <Field label="Паспорт (10 цифр)" error={errors.passport}><input {...register('passport')} /></Field>
        <div>
          <label><input type="checkbox" {...register('consent')} />Согласен на обработку данных</label>
          {errors.consent && <small role="alert">{errors.consent.message}</small>}
        </div>
      </>
    );
  }
  return null;
}
`;

// Готовые значения всех шагов — для тестов, которые начинают с шага «Проверка».
const VALID_TESTS = `
const VALID = { fullName: 'Анна Смирнова', email: 'anna@shop.test', income: '80000', employer: 'ООО Ромашка', passport: '1234567890', consent: true };
const see = (text) => screen.findByText(text, {}, { timeout: 600 });
const title = () => screen.getByRole('heading', { level: 2 }).textContent;
afterEach(async () => {
  await waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 800 });
});
`;

// Мастер из шагов (общий каркас задач): часть кода подставляется — то, что отличает задачи друг от друга.
const GENERIC_ERROR = `setError('root.serverError', { type: 'server', message: 'Не удалось отправить. Попробуйте ещё раз.' });`;
const wizard = (p: { opts?: string; next: string; onSubmit: string; send: string }) => `
export default function Wizard({ defaults = DEFAULTS, initialStep = 0 }) {
  const [step, setStep] = useState(initialStep);
  const [sentId, setSentId] = useState(null);
  const { register, trigger, getValues, handleSubmit, setError, formState: { errors } } = useForm({
    resolver: zodResolver(fullSchema),
    defaultValues: defaults,${p.opts ?? ''}
  });
  const last = step === STEPS.length - 1;

  async function next() {
${p.next}
  }

  function onSubmit(event) {
${p.onSubmit}
  }

  async function send(values) {
${p.send}
  }

  if (sentId !== null) return <p>Заявка №{sentId} принята</p>;
  const values = getValues();
  return (
    <form onSubmit={onSubmit} noValidate>
      <h2>Шаг {step + 1} из {STEPS.length}: {STEPS[step].title}</h2>
      <StepFields key={STEPS[step].id} id={STEPS[step].id} register={register} errors={errors} />
      {last && (
        <ul>
          <li>{values.fullName}, {values.email}</li>
          <li>Доход: {values.income} ₽, {values.employer}</li>
          <li>Паспорт: {values.passport}</li>
        </ul>
      )}
      {errors.root?.serverError && <p role="alert">{errors.root.serverError.message}</p>}
      <button type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Назад</button>
      <button type="submit">{last ? 'Отправить' : 'Далее'}</button>
    </form>
  );
}
`;

const NEXT_OK = `    if (await trigger(fieldsOf(step))) setStep((s) => s + 1);`;
const SUBMIT_OK = `    if (last) return handleSubmit(send)(event);
    event.preventDefault();
    next();`;
const SEND_PLAIN = `    try {
      const application = await api.applications.create(values);
      setSentId(application.id);
    } catch (error) {
      ${GENERIC_ERROR}
    }`;
const SEND_SERVER = `    try {
      const application = await api.applications.create(values);
      setSentId(application.id);
    } catch (error) {
      const fieldErrors = error instanceof ApiError && error.status === 422 ? error.data?.fieldErrors : null;
      const fields = Object.keys(fieldErrors ?? {});
      for (const field of fields) setError(field, { type: 'server', message: fieldErrors[field] });
      const steps = fields.map(stepOf).filter((index) => index >= 0);
      if (steps.length > 0) setStep(Math.min(...steps));
      else ${GENERIC_ERROR}
    }`;

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const triggerQuiz = quiz({
  id: 'wizard-trigger-quiz',
  level: 'M',
  question:
    'Форма подключена к общей схеме: `useForm({ resolver: zodResolver(fullSchema) })`. Человек на первом шаге нажал «Далее» с пустыми полями, а мы вызвали `trigger([\'fullName\', \'email\'])`. Поля второго и третьего шагов тоже пусты. Что произойдёт?',
  options: [
    {
      text: 'Ошибки появятся только у `fullName` и `email`, `trigger` вернёт `false`; ошибок второго и третьего шагов в `errors` не будет',
      correct: true,
      explain:
        'С резолвером `trigger(имена)` прогоняет **всю** схему, но записывает в `errors` и учитывает в ответе только перечисленные поля (проверено запуском: в `errors` ровно `fullName` и `email`). Поэтому одной общей схемы достаточно — отдельный резолвер на шаг не нужен.',
    },
    {
      text: 'Ошибки появятся у всех шести полей — схема общая, значит и ошибки общие',
      explain:
        'Так было бы при `handleSubmit`: он проверяет всю форму. А `trigger` с именами показывает ошибки только перечисленных полей — иначе на первом шаге вылезли бы красные подписи полей, которых человек ещё не видел.',
    },
    {
      text: '`trigger` вернёт `true`, потому что поля второго и третьего шагов не зарегистрированы (их нет на экране)',
      explain:
        'Регистрация тут ни при чём: схема проверяет **значения** из `defaultValues`, а не то, что сейчас на экране. Если бы пустые поля первого шага прошли, человек шёл бы дальше с пустым именем.',
    },
    {
      text: 'Ничего: `trigger` с резолвером игнорирует список имён и проверяет форму целиком — сообщения не появятся, пока не будет отправки',
      explain: 'Список имён работает и с резолвером: `trigger([\'email\'])` проверяет и показывает ошибку именно этого поля.',
    },
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const stepValidation = exercise({
  id: 'wizard-step-validation',
  title: 'Кнопка «Далее» проверяет только свой шаг',
  level: 'M',
  env: 'react',
  starter:
    PREAMBLE +
    `
// Мастер из шагов. Допиши:
//   «Далее» проверяет ТОЛЬКО поля текущего шага — fieldsOf(step), через trigger. Есть ошибка — остаёмся на шаге;
//   всё хорошо — переходим. Ошибок полей следующих шагов до их открытия быть не должно.
//   «Далее» и «Отправить» — одна кнопка type="submit": клик и Enter в поле ведут в onSubmit. На шагах 1–3 onSubmit не
//   должен отправлять форму (поля других шагов ещё пусты и невидимы) — он вызывает next(). На шаге «Проверка» —
//   настоящая отправка всей формы (handleSubmit, схема fullSchema).
//   «Назад» ничего не проверяет и не теряет введённое.
` +
    wizard({
      next: `    // TODO: trigger(fieldsOf(step)); переходим дальше, только если всё хорошо
    setStep((s) => s + 1);`,
      onSubmit: `    // TODO: на последнем шаге — handleSubmit(send)(event); на остальных — не отправлять, а перейти дальше
    handleSubmit(send)(event);`,
      send: SEND_PLAIN,
    }),
  solution: PREAMBLE + wizard({ next: NEXT_OK, onSubmit: SUBMIT_OK, send: SEND_PLAIN }),
  tests:
    VALID_TESTS +
    `
const user = userEvent.setup();
const typeInto = (label, text) => user.type(screen.getByLabelText(label), text);
const clickNext = () => user.click(screen.getByText('Далее'));
async function fillPersonal() {
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test');
}
async function fillIncome() {
  await typeInto('Доход в месяц, ₽', '80000');
  await typeInto('Работодатель', 'ООО Ромашка');
}

it('пустой шаг: «Далее» не пускает и показывает ошибки только этого шага', async () => {
  render(<Wizard />);
  await clickNext();
  await see('Введите имя и фамилию');
  await see('Похоже на опечатку в email');
  expect(title()).toBe('Шаг 1 из 4: Личные данные');
  expect(screen.queryByText('Введите доход')).toBeNull();
  expect(screen.queryByText('Серия и номер — 10 цифр')).toBeNull();
});

it('исправил поля — «Далее» пускает; на новом шаге красных подписей нет', async () => {
  render(<Wizard />);
  await clickNext();
  await see('Введите имя и фамилию');
  await fillPersonal();
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  expect(screen.queryByText('Введите доход')).toBeNull();
  expect(screen.queryByText('Укажите работодателя')).toBeNull();
  expect(screen.queryByText('Введите имя и фамилию')).toBeNull();
});

it('одно поле шага верно, другое нет — шаг не пройден', async () => {
  render(<Wizard />);
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna');
  await clickNext();
  await see('Похоже на опечатку в email');
  expect(screen.queryByText('Введите имя и фамилию')).toBeNull();
  expect(title()).toBe('Шаг 1 из 4: Личные данные');
});

it('Enter в поле — это «Далее», а не отправка формы', async () => {
  render(<Wizard />);
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test{Enter}');
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  expect(api.log.length).toBe(0);
  // Enter в пустом шаге: остаёмся, ошибка видна
  await user.type(screen.getByLabelText('Работодатель'), '{Enter}');
  await see('Введите доход');
  expect(title()).toBe('Шаг 2 из 4: Доход');
});

it('отправка формы на шагах 1–3 отменена (страница не перезагружается)', async () => {
  const { container } = render(<Wizard />);
  expect(fireEvent.submit(container.querySelector('form'))).toBe(false);
  await see('Введите имя и фамилию');
  expect(api.log.length).toBe(0);
});

it('«Назад» с третьего шага ведёт на второй', async () => {
  render(<Wizard defaults={VALID} initialStep={2} />);
  await user.click(screen.getByText('Назад'));
  expect(title()).toBe('Шаг 2 из 4: Доход');
  await user.click(screen.getByText('Назад'));
  expect(title()).toBe('Шаг 1 из 4: Личные данные');
});

it('«Назад» не теряет введённое, «Далее» после возврата снова проверяет шаг', async () => {
  render(<Wizard />);
  await fillPersonal();
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await typeInto('Доход в месяц, ₽', '80000');
  await user.click(screen.getByText('Назад'));
  expect(screen.getByLabelText('Имя и фамилия').value).toBe('Анна Смирнова');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  expect(screen.getByLabelText('Доход в месяц, ₽').value).toBe('80000');
  await clickNext();
  await see('Укажите работодателя');
  expect(title()).toBe('Шаг 2 из 4: Доход');
});

it('весь путь: проверка показывает введённое, «Отправить» отправляет заявку', async () => {
  render(<Wizard />);
  await fillPersonal();
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await fillIncome();
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 3 из 4: Документы'));
  await typeInto('Паспорт (10 цифр)', 'abc');
  await user.click(screen.getByLabelText('Согласен на обработку данных'));
  await clickNext();
  await see('Серия и номер — 10 цифр');
  expect(title()).toBe('Шаг 3 из 4: Документы');
  await user.clear(screen.getByLabelText('Паспорт (10 цифр)'));
  await typeInto('Паспорт (10 цифр)', '1234567890');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 4 из 4: Проверка'));
  expect(screen.getByText(/Анна Смирнова, anna@shop.test/)).toBeTruthy();
  expect(screen.getByText(/Доход: 80000 ₽, ООО Ромашка/)).toBeTruthy();
  await user.click(screen.getByText('Отправить'));
  await see('Заявка №1 принята');
  expect(api.log.length).toBe(1);
});

it('не поставил галочку согласия — дальше нельзя', async () => {
  render(<Wizard defaults={{ ...VALID, consent: false }} initialStep={2} />);
  await clickNext();
  await see('Нужно согласие');
  expect(title()).toBe('Шаг 3 из 4: Документы');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Проблема: форма одна, а видно только часть',
        text: 'В мастере все шесть полей живут в одной форме с одной схемой, а на экране в каждый момент — два-три. Если проверить форму целиком (как делает `handleSubmit`), ошибки придут и у полей, которых человек ещё не видел: подсветить нечего, а идти дальше нельзя — ему непонятно, почему.',
      },
      {
        title: 'trigger(список полей) — проверка части формы',
        text: '`trigger([\'fullName\', \'email\'])` проверяет только перечисленные поля, записывает ошибки только этих полей и возвращает `true`, если всё хорошо. Поля шага берём из схемы шага: `Object.keys(personalStep.shape)` — список не нужно писать руками, и он не разойдётся со схемой. Резолвер у формы один (общая схема) — `trigger` сам отфильтрует ответ по именам.',
        code: `if (await trigger(fieldsOf(step))) setStep((s) => s + 1);`,
      },
      {
        title: '«Далее» — это кнопка отправки формы',
        text: 'Кнопка `type="submit"` и клавиша Enter в поле запускают одно и то же событие `submit` формы. Если в `onSubmit` сразу вызвать `handleSubmit`, на шаге 1 проверятся все шесть полей, а ошибки получат невидимые поля — человек увидит, что «ничего не произошло». Поэтому на шагах 1–3 `onSubmit` отменяет отправку (`event.preventDefault()`) и вызывает `next()`; на последнем шаге — настоящая отправка. Так клик и Enter работают одинаково.',
        code: `if (last) return handleSubmit(send)(event);\nevent.preventDefault();\nnext();`,
      },
      {
        title: 'Почему введённое не теряется при «Назад»',
        text: 'Поля шага размонтируются, когда шаг закрыт. Но по умолчанию (`shouldUnregister: false`) форма **помнит значения** убранных полей и подставляет их, когда поле появится снова. Именно поэтому общая форма удобнее, чем «форма на шаг»: данные не нужно переносить руками. (Что будет, если включить `shouldUnregister: true` — в задаче про потерянные данные.)',
      },
    ],
    mistakes: [
      'Проверять шаг через `handleSubmit`: он проверит все шесть полей, а «Далее» не должен ругаться на шаги впереди.',
      'Перечислить поля шага руками в `trigger([...])`: добавили поле в схему и забыли в списке — оно пропускается без проверки.',
      'Сделать «Далее» кнопкой `type="button"` и отдельно вешать `handleSubmit` на форму: Enter и клик пойдут разными путями — Enter «отправит» форму с ошибками в невидимых полях.',
      'Менять шаг до `await trigger(...)`: переход происходит раньше проверки.',
    ],
  },
  hints: [
    '`trigger` асинхронный и возвращает `true` или `false`: `const ok = await trigger(fieldsOf(step));`.',
    '`fieldsOf(step)` уже написан в заготовке — отдаёт список полей шага из его схемы.',
    'В `onSubmit`: `if (last) return handleSubmit(send)(event);` — иначе `event.preventDefault(); next();`. Кнопка «Далее» — `type="submit"`, отдельный `onClick` не нужен.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const DRAFT_API = `
const DRAFT_KEY = 'loan-draft';
const DRAFT_VERSION = 2;
`;
const DRAFT_SOLUTION = `
// Черновик лежит в localStorage как JSON { version, values }.
export function loadDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return draft && draft.version === DRAFT_VERSION ? draft.values : null;
  } catch {
    return null;
  }
}
export function saveDraft(values) {
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: DRAFT_VERSION, values }));
}
export function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

// Подписка на значения формы: сохраняем через delay мс после последней правки.
function useDraftAutosave(watch, delay) {
  useEffect(() => {
    let timer;
    const subscription = watch((values, { name }) => {
      clearTimeout(timer);
      if (!name) return; // reset() и подобные — это не правка человека, и ждущее сохранение уже отменено
      timer = setTimeout(() => saveDraft(values), delay);
    });
    return () => {
      subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, [watch, delay]);
}
`;

export const draftAutosave = exercise({
  id: 'wizard-draft-autosave',
  title: 'Черновик: автосохранение с задержкой и восстановление',
  level: 'M',
  env: 'react',
  starter:
    PREAMBLE +
    DRAFT_API +
    `
// Черновик заявки в localStorage (ключ DRAFT_KEY), формат: JSON { version: DRAFT_VERSION, values }.
//   loadDraft()   → values или null (записи нет / это не JSON / другая version — формат старого приложения);
//   saveDraft(v)  → записать; clearDraft() → удалить.
//   useDraftAutosave(watch, delay): после delay мс ТИШИНЫ (каждая новая правка откладывает сохранение) —
//     saveDraft(значения формы). reset() — не правка: сохранение не планировать и ждущее отменить.
//     При размонтировании — отписаться и отменить таймер (иначе запись «из прошлого» после ухода).
export function loadDraft() {
  // TODO
  return null;
}
export function saveDraft(values) {
  // TODO
}
export function clearDraft() {
  // TODO
}

function useDraftAutosave(watch, delay) {
  // TODO: watch((values, { name }) => ...) возвращает подписку с unsubscribe()
}

// Компонент готов: все поля на одной странице, восстановление из черновика, очистка после отправки.
export default function LoanDraft({ delay = 300 }) {
  const [sent, setSent] = useState(false);
  const { register, watch, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(fullSchema),
    defaultValues: { ...DEFAULTS, ...loadDraft() },
  });
  useDraftAutosave(watch, delay);

  async function onSubmit(values) {
    await api.applications.create(values);
    clearDraft();
    reset(DEFAULTS);
    setSent(true);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <StepFields id="personal" register={register} errors={errors} />
      <StepFields id="income" register={register} errors={errors} />
      <StepFields id="docs" register={register} errors={errors} />
      <button>Отправить</button>
      {sent && <p>Заявка отправлена</p>}
    </form>
  );
}
`,
  solution:
    PREAMBLE +
    DRAFT_API +
    DRAFT_SOLUTION +
    `
export default function LoanDraft({ delay = 300 }) {
  const [sent, setSent] = useState(false);
  const { register, watch, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(fullSchema),
    defaultValues: { ...DEFAULTS, ...loadDraft() },
  });
  useDraftAutosave(watch, delay);

  async function onSubmit(values) {
    await api.applications.create(values);
    clearDraft();
    reset(DEFAULTS);
    setSent(true);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <StepFields id="personal" register={register} errors={errors} />
      <StepFields id="income" register={register} errors={errors} />
      <StepFields id="docs" register={register} errors={errors} />
      <button>Отправить</button>
      {sent && <p>Заявка отправлена</p>}
    </form>
  );
}
`,
  tests: `
const KEY = 'loan-draft';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const draft = () => JSON.parse(localStorage.getItem(KEY));
const user = userEvent.setup();
beforeEach(() => localStorage.clear());
afterEach(async () => {
  await waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 800 });
  localStorage.clear();
});

it('без правок ничего не пишется', async () => {
  render(<LoanDraft delay={60} />);
  await wait(150);
  expect(localStorage.getItem(KEY)).toBeNull();
});

it('запись появляется через delay после правки: версия и значения всей формы', async () => {
  render(<LoanDraft delay={150} />);
  await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна');
  expect(localStorage.getItem(KEY)).toBeNull();
  await waitFor(() => expect(localStorage.getItem(KEY)).not.toBeNull(), { timeout: 800 });
  const saved = draft();
  expect(saved.version).toBe(2);
  expect(saved.values.fullName).toBe('Анна');
  expect(saved.values.employer).toBe('');
  expect(saved.values.consent).toBe(false);
});

it('пока человек печатает, сохранение откладывается (отсчёт — от последней правки)', async () => {
  render(<LoanDraft delay={150} />);
  await user.type(screen.getByLabelText('Имя и фамилия'), 'Ан');
  await wait(90);
  expect(localStorage.getItem(KEY)).toBeNull();
  await user.type(screen.getByLabelText('Имя и фамилия'), 'на');
  await wait(90);
  expect(localStorage.getItem(KEY)).toBeNull();
  await waitFor(() => expect(draft()?.values.fullName).toBe('Анна'), { timeout: 800 });
});

it('после «перезагрузки» поля заполнены из черновика', async () => {
  const first = render(<LoanDraft delay={40} />);
  await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна');
  await user.type(screen.getByLabelText('Работодатель'), 'Ромашка');
  await user.click(screen.getByLabelText('Согласен на обработку данных'));
  await waitFor(() => expect(draft()?.values.consent).toBe(true), { timeout: 800 });
  first.unmount();
  render(<LoanDraft delay={40} />);
  expect(screen.getByLabelText('Имя и фамилия').value).toBe('Анна');
  expect(screen.getByLabelText('Работодатель').value).toBe('Ромашка');
  expect(screen.getByLabelText('Согласен на обработку данных').checked).toBe(true);
  expect(screen.getByLabelText('Email').value).toBe('');
});

it('чужая версия и мусор в хранилище игнорируются', async () => {
  localStorage.setItem(KEY, JSON.stringify({ version: 1, values: { fullName: 'Из старого приложения' } }));
  const first = render(<LoanDraft delay={40} />);
  expect(screen.getByLabelText('Имя и фамилия').value).toBe('');
  first.unmount();
  localStorage.setItem(KEY, 'не json{');
  render(<LoanDraft delay={40} />);
  expect(screen.getByLabelText('Имя и фамилия').value).toBe('');
  localStorage.setItem(KEY, 'null');
});

it('успешная отправка удаляет черновик, и ждущее сохранение его не возвращает', async () => {
  render(<LoanDraft delay={800} />);
  await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна Смирнова');
  await user.type(screen.getByLabelText('Email'), 'anna@shop.test');
  await user.type(screen.getByLabelText('Доход в месяц, ₽'), '80000');
  await user.type(screen.getByLabelText('Работодатель'), 'ООО Ромашка');
  await user.type(screen.getByLabelText('Паспорт (10 цифр)'), '1234567890');
  await user.click(screen.getByLabelText('Согласен на обработку данных'));
  await user.click(screen.getByText('Отправить'));
  await screen.findByText('Заявка отправлена', {}, { timeout: 800 });
  await wait(900);
  expect(localStorage.getItem(KEY)).toBeNull();
});

it('размонтирование отменяет ждущее сохранение', async () => {
  const view = render(<LoanDraft delay={120} />);
  await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна');
  view.unmount();
  await wait(300);
  expect(localStorage.getItem(KEY)).toBeNull();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранить и зачем номер версии',
        text: 'В черновике лежат значения формы. Рядом — `version`: через месяц форму поменяют (переименуют поле), а у людей в браузере останется старый черновик. Если подставить его как есть, форма получит поля, которых больше нет. Поэтому при чтении сравниваем версию и чужой формат выбрасываем.',
        code: `return draft && draft.version === DRAFT_VERSION ? draft.values : null;`,
      },
      {
        title: 'Чтение не должно ронять приложение',
        text: '`localStorage` — внешние данные: туда могли записать что угодно (другая вкладка, старая версия, ручная правка). `JSON.parse` на мусоре бросает исключение, `JSON.parse(null)` даёт `null`. Оборачиваем в `try/catch`, и на любую неожиданность возвращаем `null` — форма начнёт с пустых значений.',
      },
      {
        title: 'watch(callback): подписка на любые изменения',
        text: '`watch((values, info) => …)` вызывает функцию при каждом изменении значения (в отличие от `watch(\'поле\')`, который перерисовывает компонент). Возвращает подписку — её `unsubscribe()` нужен в очистке эффекта. В `info.name` лежит имя изменённого поля; у `reset()` его нет — это не правка человека.',
      },
      {
        title: 'Debounce: ждём тишины и не оставляем «хвостов»',
        text: 'На каждую правку: `clearTimeout(timer)` и новый `setTimeout(save, delay)` — получилось «сохранить через `delay` после **последней** правки». В очистке эффекта таймер тоже отменяем. А при `reset()` ждущий таймер тоже нужно отменить: иначе после «Отправить» старый таймер сработает и вернёт черновик, который мы только что удалили.',
        code: `clearTimeout(timer);\nif (!name) return;\ntimer = setTimeout(() => saveDraft(values), delay);`,
      },
    ],
    mistakes: [
      'Писать в `localStorage` на каждую букву (без задержки): 40 записей в секунду на каждую форму.',
      'Читать черновик без `try/catch` и без проверки версии: одна битая запись — белый экран.',
      'Забыть отписаться (`unsubscribe`) в очистке эффекта: после ухода со страницы подписка живёт и пишет.',
      'Не отменить таймер при `reset()`: после успешной отправки черновик «воскресает».',
    ],
  },
  hints: [
    '`loadDraft`: `try { JSON.parse(localStorage.getItem(DRAFT_KEY)) … } catch { return null }`; проверь, что запись есть и `version` совпадает.',
    'Внутри эффекта: `let timer;`, подписка `watch((values, { name }) => …)`; в очистке — `subscription.unsubscribe()` и `clearTimeout(timer)`.',
    'В колбэке: сначала `clearTimeout(timer)`, потом `if (!name) return;`, потом `timer = setTimeout(…)`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const serverErrorStep = exercise({
  id: 'wizard-server-error-step',
  title: 'Ошибка сервера: перейти на шаг, где её можно исправить',
  level: 'S',
  env: 'react',
  starter:
    PREAMBLE +
    `
// Мастер из прошлой задачи (шаги, «Далее» с trigger, Enter) уже готов; допиши обработку ответа сервера в send():
//   успех → «Заявка №{id} принята» (setSentId);
//   422 с error.data.fieldErrors (поле → текст) → записать каждый текст в ошибку своего поля (setError) и перейти на
//     шаг, где лежит поле (stepOf(поле)); если полей несколько — на ПЕРВЫЙ по порядку шагов, а не по порядку ключей;
//   любая другая ошибка (500, «нет сети») или поля, которых нет в форме → общее сообщение
//     'Не удалось отправить. Попробуйте ещё раз.' на шаге «Проверка» (errors.root.serverError), шаг не меняем.
` +
    wizard({
      next: NEXT_OK,
      onSubmit: SUBMIT_OK,
      send: `    try {
      const application = await api.applications.create(values);
      setSentId(application.id);
    } catch (error) {
      // TODO: 422 → ошибки по полям и переход на нужный шаг
      ${GENERIC_ERROR}
    }`,
    }),
  solution: PREAMBLE + wizard({ next: NEXT_OK, onSubmit: SUBMIT_OK, send: SEND_SERVER }),
  tests:
    VALID_TESTS +
    `
const user = userEvent.setup();
const MESSAGE = 'Не удалось отправить. Попробуйте ещё раз.';
const send = () => user.click(screen.getByText('Отправить'));
async function withCreate(fake, run) {
  const original = api.applications.create;
  api.applications.create = fake;
  try { await run(); } finally { api.applications.create = original; }
}

it('422 от сервера: открывается шаг «Доход», сообщение у поля, введённое на месте', async () => {
  render(<Wizard defaults={{ ...VALID, income: '15000' }} initialStep={3} />);
  await send();
  await see('Доход ниже минимального (20 000 ₽)');
  expect(title()).toBe('Шаг 2 из 4: Доход');
  expect(screen.getByLabelText('Доход в месяц, ₽').value).toBe('15000');
  expect(screen.getByLabelText('Работодатель').value).toBe('ООО Ромашка');
  expect(screen.queryByText(MESSAGE)).toBeNull();
  expect(screen.queryByText(/принята/)).toBeNull();
});

it('исправил доход, прошёл шаги до проверки и отправил — заявка принята', async () => {
  render(<Wizard defaults={{ ...VALID, income: '15000' }} initialStep={3} />);
  await send();
  await see('Доход ниже минимального (20 000 ₽)');
  await user.clear(screen.getByLabelText('Доход в месяц, ₽'));
  await user.type(screen.getByLabelText('Доход в месяц, ₽'), '50000');
  await user.click(screen.getByText('Далее'));
  await waitFor(() => expect(title()).toBe('Шаг 3 из 4: Документы'));
  expect(screen.queryByText('Доход ниже минимального (20 000 ₽)')).toBeNull();
  await user.click(screen.getByText('Далее'));
  await waitFor(() => expect(title()).toBe('Шаг 4 из 4: Проверка'));
  await send();
  await see('Заявка №1 принята');
  expect(api.log.length).toBe(2);
});

it('ошибки нескольких шагов: открывается самый ранний шаг, а не первый ключ ответа', async () => {
  await withCreate(
    async () => { throw new ApiError(422, { message: 'Проверьте поля', fieldErrors: { passport: 'Паспорт недействителен', email: 'Такой email в чёрном списке' } }); },
    async () => {
      render(<Wizard defaults={VALID} initialStep={3} />);
      await send();
      await see('Такой email в чёрном списке');
      expect(title()).toBe('Шаг 1 из 4: Личные данные');
      await user.click(screen.getByText('Далее')); // email верен для клиентской схемы — ошибка сервера снимается проверкой
      await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
    },
  );
});

it('500: остаёмся на «Проверке», одно общее сообщение; повтор проходит и сообщение пропадает', async () => {
  render(<Wizard defaults={VALID} initialStep={3} />);
  api.failNext(1, 500);
  await send();
  await see(MESSAGE);
  expect(title()).toBe('Шаг 4 из 4: Проверка');
  await send();
  await see('Заявка №1 принята');
  expect(screen.queryByText(MESSAGE)).toBeNull();
});

it('обрыв сети (нет ответа) — тоже общее сообщение', async () => {
  render(<Wizard defaults={VALID} initialStep={3} />);
  api.failNext(1, 0);
  await send();
  await see(MESSAGE);
  expect(title()).toBe('Шаг 4 из 4: Проверка');
});

it('не 422 и не ApiError — поля из ответа не трогаем, общее сообщение', async () => {
  await withCreate(
    async () => { throw new ApiError(409, { message: 'Конфликт', fieldErrors: { email: 'Не должно появиться' } }); },
    async () => {
      const view = render(<Wizard defaults={VALID} initialStep={3} />);
      await send();
      await see(MESSAGE);
      expect(screen.queryByText('Не должно появиться')).toBeNull();
      expect(title()).toBe('Шаг 4 из 4: Проверка');
      view.unmount();
    },
  );
  await withCreate(
    async () => { throw { status: 422, data: { fieldErrors: { email: 'Не должно появиться' } } }; },
    async () => {
      render(<Wizard defaults={VALID} initialStep={3} />);
      await send();
      await see(MESSAGE);
      expect(title()).toBe('Шаг 4 из 4: Проверка');
    },
  );
});

it('поле, которого нет в форме: общее сообщение, шаг не меняется', async () => {
  await withCreate(
    async () => { throw new ApiError(422, { message: 'Проверьте поля', fieldErrors: { region: 'Регион не обслуживается' } }); },
    async () => {
      render(<Wizard defaults={VALID} initialStep={3} />);
      await send();
      await see(MESSAGE);
      expect(title()).toBe('Шаг 4 из 4: Проверка');
    },
  );
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сервер знает то, чего не знает схема',
        text: 'Схема проверяет форму, а «доход ниже минимального» знает только сервер (правило может меняться без релиза фронтенда). Он отвечает 422 и текстами по полям: `error.data.fieldErrors`. Задача формы — положить их туда же, куда кладёт свои ошибки: в `errors`. Тогда под полем появится то же красное сообщение, что и от схемы.',
        code: `setError(field, { type: 'server', message: fieldErrors[field] });`,
      },
      {
        title: 'Показать ошибку там, где её можно исправить',
        text: 'Человек сейчас на шаге «Проверка», а поле «Доход» — на втором. Если только записать ошибку, он не поймёт, что случилось: поля на экране нет. Поэтому по имени поля находим шаг (`stepOf(поле)`) и переключаемся на него. Поля остаются заполненными, потому что форма хранит значения всех шагов.',
        code: `const steps = fields.map(stepOf).filter((index) => index >= 0);\nif (steps.length > 0) setStep(Math.min(...steps));`,
      },
      {
        title: 'Несколько ошибок — на самый ранний шаг',
        text: 'Порядок ключей в ответе сервера ничего не значит. Человек идёт по шагам сверху вниз, поэтому открываем самый ранний шаг с ошибкой: `Math.min` по номерам шагов. Остальные ошибки лежат в `errors` и покажутся, когда он дойдёт до своих шагов (кнопка «Далее» заново проверит шаг и снимет ошибку, если значение теперь верно).',
      },
      {
        title: 'Всё остальное — общее сообщение',
        text: '500, обрыв сети, неизвестное нам поле — никакое поле тут не поможет. Пишем в `\'root.serverError\'` и показываем над кнопкой. Оно снимется следующей отправкой.',
        code: `setError('root.serverError', { type: 'server', message: 'Не удалось отправить…' });`,
      },
    ],
    mistakes: [
      'Показать ошибку сервера отдельным `useState` + `<p>`: у формы два источника ошибок, а фокус и `aria-invalid` про второй не знают.',
      'Записать ошибку в `errors`, но остаться на шаге «Проверка»: поле на экране не показано, человек видит «ничего не произошло».',
      'Переходить на шаг по первому ключу `fieldErrors`: порядок ключей зависит от сервера.',
      'Положить сетевую ошибку под какое-нибудь поле: человек будет искать, что в нём исправить.',
    ],
  },
  hints: [
    'Ошибка сервера: `error instanceof ApiError && error.status === 422`; тексты — в `error.data.fieldErrors` (объект «поле → текст»).',
    '`Object.keys(fieldErrors)` → для каждого `setError(поле, { type: \'server\', message })`; номера шагов — `fields.map(stepOf)` (у неизвестного поля будет −1).',
    'Шаг: `Math.min(...steps)`, но только если после фильтра `index >= 0` остался хотя бы один номер; иначе — `root.serverError`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const lostDataBug = exercise({
  id: 'wizard-lost-data-bug',
  title: '🐞 «Отправить» ничего не делает: куда пропали значения',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter:
    PREAMBLE +
    `
// Баг: на шаге «Проверка» пусто, «Назад» возвращает пустые поля, а кнопка «Отправить» молчит.
// Найди причину в useForm и исправь (одна строка).
` +
    wizard({ opts: `\n    shouldUnregister: true,`, next: NEXT_OK, onSubmit: SUBMIT_OK, send: SEND_PLAIN }),
  solution: PREAMBLE + wizard({ next: NEXT_OK, onSubmit: SUBMIT_OK, send: SEND_PLAIN }),
  tests:
    VALID_TESTS +
    `
const user = userEvent.setup();
const typeInto = (label, text) => user.type(screen.getByLabelText(label), text);
const clickNext = () => user.click(screen.getByText('Далее'));

it('«Назад» возвращает то, что человек ввёл на шаге', async () => {
  render(<Wizard />);
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await user.click(screen.getByText('Назад'));
  expect(screen.getByLabelText('Имя и фамилия').value).toBe('Анна Смирнова');
  expect(screen.getByLabelText('Email').value).toBe('anna@shop.test');
});

it('на шаге «Проверка» видно всё, что вводили на прошлых шагах', async () => {
  render(<Wizard defaults={VALID} initialStep={0} />);
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 3 из 4: Документы'));
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 4 из 4: Проверка'));
  expect(screen.getByText(/Анна Смирнова, anna@shop.test/)).toBeTruthy();
  expect(screen.getByText(/Доход: 80000 ₽, ООО Ромашка/)).toBeTruthy();
  expect(screen.getByText(/Паспорт: 1234567890/)).toBeTruthy();
});

it('«Отправить» отправляет заявку', async () => {
  render(<Wizard />);
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await typeInto('Доход в месяц, ₽', '80000');
  await typeInto('Работодатель', 'ООО Ромашка');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 3 из 4: Документы'));
  await typeInto('Паспорт (10 цифр)', '1234567890');
  await user.click(screen.getByLabelText('Согласен на обработку данных'));
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 4 из 4: Проверка'));
  await user.click(screen.getByText('Отправить'));
  await see('Заявка №1 принята');
  expect(api.log.length).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизвести',
        text: 'Заполнить первый шаг, нажать «Далее», вернуться «Назад»: поля пусты. Дойти до «Проверки»: пусто. Нажать «Отправить»: тишина, запроса нет. Три симптома — одна причина: значения прошлых шагов исчезли.',
      },
      {
        title: 'Что делает shouldUnregister',
        text: 'Когда поле пропадает с экрана, форма может либо **сохранить** его значение (по умолчанию, `shouldUnregister: false`), либо **удалить** вместе со значением и правилами (`shouldUnregister: true`). Для формы с условными полями второе иногда нужно. Для мастера — наоборот: поля закрытых шагов «пропадают с экрана» каждый раз при нажатии «Далее».',
        code: `useForm({ resolver, defaultValues, shouldUnregister: true }) // ← причина`,
      },
      {
        title: 'Почему «Отправить» молчит',
        text: 'После удаления значений в форме остались только поля текущего шага. `handleSubmit` прогоняет общую схему по **всем** шести полям: пять из них теперь `undefined`, ошибок полно, но поля на шаге «Проверка» нет — показать их негде. Запрос не уходит, а человек видит, что кнопка «не работает».',
      },
      {
        title: 'Исправление',
        text: 'Убрать `shouldUnregister: true` (или поставить `false`, это значение по умолчанию). Тогда форма хранит все значения, пока не будет `reset()` или размонтирование самой формы. Если же в мастере нужен «сброс» ветки (например, при смене типа дохода очистить поля работодателя) — делай явно: `resetField` или `unregister(\'employer\')` в обработчике, а не глобальным флагом.',
      },
    ],
    mistakes: [
      'Включить `shouldUnregister: true` ради «чистых данных на выходе»: форма «на шаг» лучше сделать явным `unregister` или `reset` нужных полей.',
      'Искать баг в `trigger` или `getValues`: они работают честно, просто данных уже нет.',
      'Чинить копированием значений в `useState` на каждом шаге: форма и так умеет хранить значения.',
    ],
  },
  hints: [
    'Что общего у трёх симптомов — «Назад», «Проверка», «Отправить»? Значения прошлых шагов пропали.',
    'Какая опция `useForm` отвечает за судьбу значений полей, которых нет на экране?',
    'Удали `shouldUnregister: true` — значение по умолчанию `false`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const WIZARD_FULL_SOLUTION = `
export default function Wizard({ delay = 150 }) {
  const [step, setStep] = useState(0);
  const [sentId, setSentId] = useState(null);
  const headingRef = useRef(null);
  const mounted = useRef(false);
  const { register, trigger, getValues, handleSubmit, setError, reset, watch, formState: { errors } } = useForm({
    resolver: zodResolver(fullSchema),
    defaultValues: { ...DEFAULTS, ...loadDraft() },
  });
  useDraftAutosave(watch, delay);
  const last = step === STEPS.length - 1;

  // Смена шага: фокус на заголовок (кроме первого показа), чтобы скринридер прочитал новый шаг.
  useEffect(() => {
    if (mounted.current) headingRef.current?.focus();
    mounted.current = true;
  }, [step]);

  async function next() {
    if (await trigger(fieldsOf(step))) setStep((s) => s + 1);
  }

  function onSubmit(event) {
    if (last) return handleSubmit(send)(event);
    event.preventDefault();
    next();
  }

  async function send(values) {
    try {
      const application = await api.applications.create(values);
      clearDraft();
      reset(DEFAULTS);
      setSentId(application.id);
    } catch (error) {
      const fieldErrors = error instanceof ApiError && error.status === 422 ? error.data?.fieldErrors : null;
      const fields = Object.keys(fieldErrors ?? {});
      for (const field of fields) setError(field, { type: 'server', message: fieldErrors[field] });
      const steps = fields.map(stepOf).filter((index) => index >= 0);
      if (steps.length > 0) setStep(Math.min(...steps));
      else setError('root.serverError', { type: 'server', message: 'Не удалось отправить. Попробуйте ещё раз.' });
    }
  }

  if (sentId !== null) return <p>Заявка №{sentId} принята</p>;
  const values = getValues();
  return (
    <form onSubmit={onSubmit} noValidate>
      <ol aria-label="Шаги">
        {STEPS.map((s, index) => (
          <li key={s.id} aria-current={index === step ? 'step' : undefined}>{s.title}</li>
        ))}
      </ol>
      <h2 ref={headingRef} tabIndex={-1}>Шаг {step + 1} из {STEPS.length}: {STEPS[step].title}</h2>
      <StepFields key={STEPS[step].id} id={STEPS[step].id} register={register} errors={errors} />
      {last && (
        <ul>
          <li>{values.fullName}, {values.email}</li>
          <li>Доход: {values.income} ₽, {values.employer}</li>
          <li>Паспорт: {values.passport}</li>
        </ul>
      )}
      {errors.root?.serverError && <p role="alert">{errors.root.serverError.message}</p>}
      <button type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Назад</button>
      <button type="submit">{last ? 'Отправить' : 'Далее'}</button>
    </form>
  );
}
`;

export const wizardFull = exercise({
  id: 'wizard-full',
  title: '🔧 Заявка на кредит целиком: шаги, черновик, ошибки сервера, доступность',
  level: 'S',
  env: 'react',
  starter:
    PREAMBLE +
    DRAFT_API +
    DRAFT_SOLUTION.replace('// Черновик лежит', '// Готово (задача про черновик): черновик лежит') +
    `
// Собери мастер целиком. Всё нужное уже есть выше: схемы шагов, STEPS, fieldsOf, stepOf, StepFields, loadDraft,
// saveDraft, clearDraft, useDraftAutosave. Требования:
//  1. Один useForm с общей схемой (resolver: zodResolver(fullSchema)); defaultValues — DEFAULTS, поверх которых
//     значения черновика (loadDraft() — объект или null); автосохранение: useDraftAutosave(watch, delay).
//  2. Заголовок <h2> «Шаг N из 4: название». Список шагов <ol aria-label="Шаги">, у текущего <li> —
//     aria-current="step". При смене шага (кроме первого показа) фокус на заголовок (tabIndex={-1}, ref).
//  3. «Далее» — кнопка type="submit": клик и Enter идут в onSubmit. На шагах 1–3 он проверяет поля шага —
//     trigger(fieldsOf(step)) — и переходит только при успехе; на «Проверке» — handleSubmit. «Назад» ничего не
//     проверяет. Введённое при переходах не теряется.
//  4. Шаг «Проверка»: список введённого (как на экране: «имя, email», «Доход: N ₽, работодатель», «Паспорт: …»)
//     и кнопка «Отправить» (handleSubmit).
//  5. Успех: удалить черновик, reset(DEFAULTS), показать «Заявка №{id} принята».
//  6. 422 с fieldErrors: setError по полям + открыть самый ранний шаг с ошибкой (stepOf); иначе общее сообщение
//     'Не удалось отправить. Попробуйте ещё раз.' (errors.root.serverError) над кнопками, шаг не меняется.
export default function Wizard({ delay = 150 }) {
  // TODO
  return null;
}
`,
  solution: PREAMBLE + DRAFT_API + DRAFT_SOLUTION + WIZARD_FULL_SOLUTION,
  tests:
    `
const KEY = 'loan-draft';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const see = (text) => screen.findByText(text, {}, { timeout: 700 });
const title = () => screen.getByRole('heading', { level: 2 }).textContent;
const user = userEvent.setup();
const typeInto = (label, text) => user.type(screen.getByLabelText(label), text);
const clickNext = () => user.click(screen.getByText('Далее'));
const send = () => user.click(screen.getByText('Отправить'));
beforeEach(() => localStorage.clear());
afterEach(async () => {
  await waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 800 });
  localStorage.clear();
});
async function go(income = '80000') {
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await typeInto('Доход в месяц, ₽', income);
  await typeInto('Работодатель', 'ООО Ромашка');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 3 из 4: Документы'));
  await typeInto('Паспорт (10 цифр)', '1234567890');
  await user.click(screen.getByLabelText('Согласен на обработку данных'));
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 4 из 4: Проверка'));
}

it('шаг 1: заголовок и список шагов с aria-current; при загрузке фокус не перехватывается', async () => {
  render(<Wizard />);
  expect(title()).toBe('Шаг 1 из 4: Личные данные');
  expect(document.activeElement).not.toBe(screen.getByRole('heading', { level: 2 }));
  expect(screen.getByRole('list', { name: 'Шаги' })).toBeTruthy();
  const items = screen.getAllByRole('listitem');
  expect(items.map((li) => li.textContent)).toEqual(['Личные данные', 'Доход', 'Документы', 'Проверка']);
  expect(items.map((li) => li.getAttribute('aria-current'))).toEqual(['step', null, null, null]);
});

it('«Далее» проверяет только свой шаг, ошибки остальных не показаны', async () => {
  render(<Wizard />);
  await clickNext();
  await see('Введите имя и фамилию');
  expect(title()).toBe('Шаг 1 из 4: Личные данные');
  expect(screen.queryByText('Введите доход')).toBeNull();
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test{Enter}');
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  expect(api.log.length).toBe(0);
});

it('при смене шага фокус уходит на заголовок, список шагов обновляется', async () => {
  render(<Wizard />);
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 })));
  expect(screen.getAllByRole('listitem').map((li) => li.getAttribute('aria-current'))).toEqual([null, 'step', null, null]);
  await user.click(screen.getByText('Назад'));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 })));
  expect(screen.getByLabelText('Имя и фамилия').value).toBe('Анна Смирнова');
});

it('весь путь: проверка показывает введённое, заявка отправляется, черновика не остаётся', async () => {
  render(<Wizard delay={60} />);
  await go();
  expect(screen.getByText(/Анна Смирнова, anna@shop.test/)).toBeTruthy();
  expect(screen.getByText(/Доход: 80000 ₽, ООО Ромашка/)).toBeTruthy();
  expect(screen.getByText(/Паспорт: 1234567890/)).toBeTruthy();
  await send();
  await see('Заявка №1 принята');
  expect(api.log.length).toBe(1);
  await wait(200);
  expect(localStorage.getItem(KEY)).toBeNull();
});

it('черновик: после «перезагрузки» поля заполнены, шаг — первый', async () => {
  const first = render(<Wizard delay={40} />);
  await typeInto('Имя и фамилия', 'Анна Смирнова');
  await typeInto('Email', 'anna@shop.test');
  await waitFor(() => expect(JSON.parse(localStorage.getItem(KEY))?.values.email).toBe('anna@shop.test'), { timeout: 800 });
  first.unmount();
  render(<Wizard delay={40} />);
  expect(title()).toBe('Шаг 1 из 4: Личные данные');
  expect(screen.getByLabelText('Имя и фамилия').value).toBe('Анна Смирнова');
  expect(screen.getByLabelText('Email').value).toBe('anna@shop.test');
});

it('после успешной отправки ждущее автосохранение черновик не возвращает', async () => {
  const draft = { fullName: 'Анна Смирнова', email: 'anna@shop.test', income: '80000', employer: 'ООО Ромашка', passport: '1234567890', consent: true };
  localStorage.setItem(KEY, JSON.stringify({ version: 2, values: draft }));
  render(<Wizard delay={800} />);
  await typeInto('Имя и фамилия', '!');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 2 из 4: Доход'));
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 3 из 4: Документы'));
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 4 из 4: Проверка'));
  await send();
  await see('Заявка №1 принята');
  await wait(950);
  expect(localStorage.getItem(KEY)).toBeNull();
});

it('422: открывается шаг «Доход», сообщение у поля; после исправления заявка принимается', async () => {
  render(<Wizard delay={60} />);
  await go('15000');
  await send();
  await see('Доход ниже минимального (20 000 ₽)');
  expect(title()).toBe('Шаг 2 из 4: Доход');
  expect(screen.getByLabelText('Доход в месяц, ₽').value).toBe('15000');
  await user.clear(screen.getByLabelText('Доход в месяц, ₽'));
  await typeInto('Доход в месяц, ₽', '50000');
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 3 из 4: Документы'));
  await clickNext();
  await waitFor(() => expect(title()).toBe('Шаг 4 из 4: Проверка'));
  await send();
  await see('Заявка №1 принята');
});

it('500: общее сообщение на шаге «Проверка», введённое на месте, повтор проходит', async () => {
  render(<Wizard delay={60} />);
  await go();
  api.failNext(1, 500);
  await send();
  await see('Не удалось отправить. Попробуйте ещё раз.');
  expect(title()).toBe('Шаг 4 из 4: Проверка');
  expect(screen.getByText(/Анна Смирнова, anna@shop.test/)).toBeTruthy();
  await send();
  await see('Заявка №1 принята');
  expect(screen.queryByText('Не удалось отправить. Попробуйте ещё раз.')).toBeNull();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Каркас: одна форма, общая схема, шаг в useState',
        text: 'Один `useForm` на весь мастер: `resolver: zodResolver(fullSchema)`, `defaultValues` — пустые значения и поверх них черновик. Номер шага — обычный `useState`. Форма хранит значения всех шагов сама, поэтому «Назад» ничего не теряет.',
        code: `defaultValues: { ...DEFAULTS, ...loadDraft() },`,
      },
      {
        title: '«Далее» и Enter',
        text: '`next()` — `await trigger(fieldsOf(step))` и переход при успехе. Кнопка «Далее» — `type="submit"`, поэтому клик и Enter приходят в `onSubmit` формы: на последнем шаге он делает настоящую отправку, на остальных отменяет её и вызывает `next()`.',
        code: `if (last) return handleSubmit(send)(event);\nevent.preventDefault();\nnext();`,
      },
      {
        title: 'Доступность: прогресс и фокус',
        text: 'Скринридер не видит, что шаг сменился: экран «перерисовался», а фокус остался на нажатой кнопке (которой уже может не быть). Поэтому при смене шага фокус переносится на заголовок (`tabIndex={-1}` — чтобы его можно было сфокусировать программно, но не табом), а в списке шагов текущий помечен `aria-current="step"`. Первый показ не трогаем — иначе страница «перехватит» фокус при загрузке.',
        code: `useEffect(() => {\n  if (mounted.current) headingRef.current?.focus();\n  mounted.current = true;\n}, [step]);`,
      },
      {
        title: 'Отправка: успех, 422, остальное',
        text: 'Успех: `clearDraft()`, `reset(DEFAULTS)`, запоминаем номер заявки. 422: `setError` по каждому полю и переход на самый ранний шаг с ошибкой. Всё остальное — `root.serverError`. Обработка та же, что в задаче про ошибки сервера; черновик удаляется **до** `reset`, а `reset` заодно отменяет ждущее автосохранение.',
      },
    ],
    mistakes: [
      'Сохранять в черновик номер шага вместе с данными и открывать мастер на «Проверке» через месяц: шаг лучше держать в адресе (`?step=`) — об этом в уроке.',
      'Забыть `clearDraft()` после успеха: завтра форма откроется заполненной старой заявкой.',
      'Фокус на заголовок при первом показе: страница «перехватывает» фокус при загрузке.',
      '`aria-current` на всех шагах или ни на одном: скринридеру нечего зачитать.',
    ],
  },
  hints: [
    'Начни с `useForm` и шагов 1–2 из требований; черновик и ошибки сервера добавляй потом. Основа — задачи про «Далее» и про ошибки сервера.',
    'Фокус: `const headingRef = useRef(null)`, у `<h2>` — `ref={headingRef} tabIndex={-1}`, в `useEffect` по `[step]` — `headingRef.current?.focus()`, кроме первого запуска (флаг в `useRef`).',
    'Список шагов: `STEPS.map((s, index) => <li key={s.id} aria-current={index === step ? \'step\' : undefined}>…)`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const wizardDemo = playground({
  id: 'wizard-demo',
  env: 'react',
  title: 'Заявка на кредит: мастер, черновик и ошибки сервера',
  code:
    PREAMBLE +
    DRAFT_API +
    DRAFT_SOLUTION +
    WIZARD_FULL_SOLUTION.replace('export default function Wizard({ delay = 150 })', 'function LoanWizard({ delay = 400 })') +
    `
// ── Рядом с мастером: что лежит в черновике и какие запросы ушли (только для обучения) ─────────
export default function App() {
  const [key, setKey] = useState(0);
  const [raw, setRaw] = useState(null);
  const [calls, setCalls] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setRaw(localStorage.getItem(DRAFT_KEY));
      setCalls(api.log.length);
    }, 200);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 12, fontSize: 13 }}>
      <div>
        <LoanWizard key={key} />
        <p style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>
          <button type="button" onClick={() => { localStorage.removeItem(DRAFT_KEY); setKey((k) => k + 1); }}>Начать заново</button>
          <button type="button" onClick={() => setKey((k) => k + 1)}>Перезагрузить страницу</button>
        </p>
        <small>Доход меньше 20 000 ₽ — сервер ответит 422 и мастер вернёт на шаг «Доход».</small>
      </div>
      <pre style={{ fontSize: 11, margin: 0, whiteSpace: 'pre-wrap' }}>
        {'localStorage[' + DRAFT_KEY + ']:\\n' + (raw ? JSON.stringify(JSON.parse(raw), null, 1) : '(пусто)') + '\\n\\nзапросов к API: ' + calls}
      </pre>
    </div>
  );
}
`,
});
