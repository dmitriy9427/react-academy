import { exercise, playground, quiz } from '../../src/data/types';

// Приложение урока — анкета нового сотрудника: личные данные, телефоны (массив), места работы (массив с вложенными
// полями), отправка на «сервер» `api.employees.create` (422 «Этот email уже занят» для user1@shop.test).
// Все задачи — `env: 'react'` на настоящем react-hook-form 7.92 (и zod 4 + @hookform/resolvers в последней).

export const watchQuiz = quiz({
  id: 'rhf-watch-quiz',
  level: 'M',
  question:
    'В анкете 40 полей. Справа от формы нужно показывать заголовок «Анкета: Анна Смирнова» — он собирается из полей «имя» и «фамилия». Как сделать, чтобы набор текста в остальных 38 полях не перерисовывал ни форму, ни заголовок?',
  options: [
    {
      text: 'Вынести заголовок в отдельный компонент и читать в нём `useWatch({ control, name: [\'firstName\', \'lastName\'] })`',
      correct: true,
      explain:
        '`useWatch` подписывает **только тот компонент, где его вызвали**. Набираешь «город» — заголовок не просыпается, потому что подписан на два других поля. Форма в корне при этом тоже не перерисовывается.',
    },
    {
      text: 'Вызвать `watch(\'firstName\')` и `watch(\'lastName\')` прямо в компоненте формы',
      explain:
        '`watch` в компоненте формы перерисовывает **всю форму** на каждое изменение наблюдаемого поля (в опыте урока: три буквы в «имени» — три рендера формы). Для остальных полей рендеров не будет, но при каждой букве в имени перерисуется и все 40 полей.',
    },
    {
      text: 'Вызвать `watch()` без аргументов — он вернёт все значения, а нужные поля выберем сами',
      explain:
        '`watch()` без аргументов подписывает на **каждое** изменение любого поля: форма перерисовывается на каждую букву в каждом из 40 полей. Это худший вариант.',
    },
    {
      text: 'Хранить имя и фамилию в `useState` и обновлять его в `onChange` каждого из двух полей',
      explain:
        'Состояние в корне формы перерисует корень на каждую букву в этих двух полях. А поля к тому же перестанут быть «неуправляемыми»: теперь ты ведёшь два значения (`useState` и RHF) и они могут разойтись.',
    },
  ],
});

export const modeQuiz = quiz({
  id: 'rhf-mode-quiz',
  level: 'M',
  question:
    'Кнопка «Отправить» должна быть неактивной, пока форма невалидна, и включаться, как только все поля стали верными. Что для этого нужно?',
  options: [
    {
      text: 'Прочитать `formState.isValid` в рендере и поставить кнопке `disabled={!isValid}`',
      correct: true,
      explain:
        '`isValid` — это «форма сейчас верна». Он пересчитывается по правилам формы и меняет кнопку, когда форма стала верной (проверено в версии 7.92: в режиме по умолчанию `false` сменился на `true` после ввода). Читать его надо в рендере: `formState` — Proxy, подписка появляется на то, что прочитали.',
    },
    {
      text: 'Читать `formState.isDirty`: «грязная» форма — значит, её уже заполнили',
      explain:
        '`isDirty` отвечает на другой вопрос: «значения отличаются от `defaultValues`». Форма может быть «грязной» и невалидной (ввели пол-email) или чистой и валидной (все `defaultValues` верны).',
    },
    {
      text: 'Читать `formState.errors` и блокировать кнопку, если там что-то есть',
      explain:
        'При `mode: \'onSubmit\'` (по умолчанию) ошибок нет до первой отправки, поэтому пустая форма выглядела бы «верной», а кнопка была бы активна. `errors` показывает то, что **уже проверили и показали**, а не то, что верно сейчас.',
    },
    {
      text: 'Вызывать `trigger()` в `useEffect` на каждое изменение `watch()`',
      explain:
        'Это велосипед с лишними рендерами: `watch()` без аргументов перерисовывает форму на каждую букву, а `isValid` уже даёт нужное значение без эффекта.',
    },
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const employeeForm = exercise({
  id: 'rhf-employee-form',
  title: 'Секция «Личные данные»: register и правила',
  level: 'M',
  env: 'react',
  starter: `
import { useForm } from 'react-hook-form';

// Секция «Личные данные» анкеты. onSave(values) вызывается, только когда все поля верны.
// Нужно подключить поля через register и описать правила:
//   firstName — обязательное ('Введите имя'), не короче 2 букв ('Минимум 2 буквы');
//   email     — обязательное ('Введите email'), по форме a@b.c: pattern /^\\S+@\\S+\\.\\S+$/ ('Похоже на опечатку в email');
//   age       — число (valueAsNumber), от 18 ('Только с 18 лет'), до 99 ('Проверьте возраст').
// Ошибка поля показывается под ним в <p role="alert">.
export default function PersonalSection({ onSave }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { firstName: '', email: '', age: '' } });

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate>
      <label>
        Имя
        <input />
      </label>
      <label>
        Email
        <input />
      </label>
      <label>
        Возраст
        <input />
      </label>
      <button>Сохранить</button>
    </form>
  );
}
`,
  solution: `
import { useForm } from 'react-hook-form';

export default function PersonalSection({ onSave }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { firstName: '', email: '', age: '' } });

  return (
    <form onSubmit={handleSubmit((values) => onSave(values))} noValidate>
      <label>
        Имя
        <input
          {...register('firstName', {
            required: 'Введите имя',
            minLength: { value: 2, message: 'Минимум 2 буквы' },
          })}
        />
      </label>
      {errors.firstName && <p role="alert">{errors.firstName.message}</p>}
      <label>
        Email
        <input
          {...register('email', {
            required: 'Введите email',
            pattern: { value: /^\\S+@\\S+\\.\\S+$/, message: 'Похоже на опечатку в email' },
          })}
        />
      </label>
      {errors.email && <p role="alert">{errors.email.message}</p>}
      <label>
        Возраст
        <input
          {...register('age', {
            valueAsNumber: true,
            min: { value: 18, message: 'Только с 18 лет' },
            max: { value: 99, message: 'Проверьте возраст' },
          })}
        />
      </label>
      {errors.age && <p role="alert">{errors.age.message}</p>}
      <button>Сохранить</button>
    </form>
  );
}
`,
  tests: `
const see = (text) => screen.findByText(text, {}, { timeout: 500 });
const field = (name) => screen.getByLabelText(name);

it('пустая форма: три сообщения, onSave не вызван', async () => {
  const saved = [];
  render(<PersonalSection onSave={(v) => saved.push(v)} />);
  await userEvent.setup().click(screen.getByText('Сохранить'));
  await see('Введите имя');
  await see('Введите email');
  expect(saved).toEqual([]);
});

it('до первой отправки ошибок нет, даже пока человек печатает', async () => {
  const user = userEvent.setup();
  render(<PersonalSection onSave={() => {}} />);
  await user.type(field('Имя'), 'А');
  await user.tab();
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByText('Минимум 2 буквы')).toBeNull();
});

it('короткое имя: «Минимум 2 буквы»', async () => {
  const user = userEvent.setup();
  render(<PersonalSection onSave={() => {}} />);
  await user.type(field('Имя'), 'А');
  await user.click(screen.getByText('Сохранить'));
  await see('Минимум 2 буквы');
});

it('email без точки и собаки — «Похоже на опечатку»', async () => {
  const user = userEvent.setup();
  render(<PersonalSection onSave={() => {}} />);
  await user.type(field('Email'), 'anna@shop');
  await user.click(screen.getByText('Сохранить'));
  await see('Похоже на опечатку в email');
});

it('возраст: 17 и 100 — разные сообщения, 18 и 99 проходят', async () => {
  const user = userEvent.setup();
  const saved = [];
  render(<PersonalSection onSave={(v) => saved.push(v)} />);
  await user.type(field('Имя'), 'Анна');
  await user.type(field('Email'), 'anna@shop.test');
  await user.type(field('Возраст'), '17');
  await user.click(screen.getByText('Сохранить'));
  await see('Только с 18 лет');
  await user.clear(field('Возраст'));
  await user.type(field('Возраст'), '100');
  await see('Проверьте возраст');
  await user.clear(field('Возраст'));
  await user.type(field('Возраст'), '99');
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(saved.length).toBe(1), { timeout: 500 });
  expect(saved[0].age).toBe(99);
});

it('после первой отправки ошибка уходит, как только поле исправлено', async () => {
  const user = userEvent.setup();
  render(<PersonalSection onSave={() => {}} />);
  await user.type(field('Имя'), 'А');
  await user.click(screen.getByText('Сохранить'));
  await see('Минимум 2 буквы');
  await user.type(field('Имя'), 'нна');
  await waitFor(() => expect(screen.queryByText('Минимум 2 буквы')).toBeNull(), { timeout: 500 });
});

it('верная форма: onSave получает возраст числом', async () => {
  const user = userEvent.setup();
  const saved = [];
  render(<PersonalSection onSave={(v) => saved.push(v)} />);
  await user.type(field('Имя'), 'Анна');
  await user.type(field('Email'), 'anna@shop.test');
  await user.type(field('Возраст'), '30');
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(saved.length).toBe(1), { timeout: 500 });
  expect(saved[0]).toEqual({ firstName: 'Анна', email: 'anna@shop.test', age: 30 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'register возвращает четыре пропса — их надо раскрыть в поле',
        text: '`register(\'firstName\', правила)` возвращает объект `{ name, onChange, onBlur, ref }`. Чтобы поле заработало, его раскрывают в элемент: `<input {...register(\'firstName\', …)} />`. Через `ref` RHF получает сам `<input>` и читает значение, когда оно нужно, поэтому состояния в `useState` не требуется.',
        code: `<input {...register('firstName', { required: 'Введите имя' })} />`,
      },
      {
        title: 'Правила — объект; сообщение — строка или { value, message }',
        text: '`required: \'текст\'` — короткая форма: правило включено, текст — сообщение. Для правил со значением (`minLength`, `min`, `max`, `pattern`) пишут `{ value, message }`: `value` — граница или регулярное выражение, `message` — что показать. Если написать `minLength: 2`, правило сработает, но сообщения не будет (`errors.firstName.message` останется пустым).',
        code: `minLength: { value: 2, message: 'Минимум 2 буквы' }`,
      },
      {
        title: 'valueAsNumber: возраст — число, а не строка',
        text: 'Значение `<input>` всегда строка: `\'30\'`. Без `valueAsNumber: true` в `onSave` пришло бы `age: \'30\'`, а сравнение `min`/`max` шло бы по строкам. С флагом RHF превращает значение в число до проверки. Пустое поле при этом даёт `NaN`, а не `0`; правила `min`/`max` на пустом поле молчат (проверка «обязательно» — отдельное правило `required`).',
        code: `register('age', { valueAsNumber: true, min: { value: 18, message: 'Только с 18 лет' } })`,
      },
      {
        title: 'handleSubmit: сначала проверка, потом твоя функция',
        text: '`handleSubmit(onValid)` возвращает обработчик для `<form onSubmit>`. Он сам делает `preventDefault`, проверяет все поля и вызывает `onValid(values)`, **только если ошибок нет**. Есть ошибки — обновляет `formState.errors`, переводит фокус на первое неверное поле, а твоя функция не вызывается. По умолчанию (`mode: \'onSubmit\'`) до первой отправки ошибок нет, после неё — исправление поля проверяет его заново на каждую букву (`reValidateMode: \'onChange\'`).',
        code: `<form onSubmit={handleSubmit((values) => onSave(values))} noValidate>`,
      },
    ],
    mistakes: [
      'Забыть `{...}`-раскрытие: `register(\'name\')` без `{...}` ничего не подключает — поле остаётся «глухим».',
      'Писать `minLength: 2`, когда нужно сообщение: без `{ value, message }` ошибка будет, а текста нет.',
      'Брать `errors.age` без `?.` там, где родитель может быть пустым (для вложенных полей: `errors.jobs?.[0]?.company`).',
      'Сравнивать `age` как строку: `\'9\' > \'18\'` — истина. Нужен `valueAsNumber`.',
      'Оставить `<form>` без `noValidate`: браузер покажет свои «пузыри» вместо твоих сообщений.',
    ],
  },
  hints: [
    '`<input {...register(\'firstName\', { required: \'Введите имя\' })} />` — ключ в `errors` называется так же, как имя поля.',
    'У правил со значением вид `{ value: 2, message: \'…\' }`; `pattern` принимает регулярное выражение в `value`.',
    'Форме нужен `onSubmit={handleSubmit(…)}` вместо заглушки с `preventDefault`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const phonesArray = exercise({
  id: 'rhf-phones-array',
  title: 'Телефоны: useFieldArray — добавить, удалить, не больше трёх',
  level: 'M',
  env: 'react',
  starter: `
import { useForm, useFieldArray } from 'react-hook-form';

// Контакты: от 1 до 3 телефонов. Каждая строка — поле «Телефон N» и кнопка «Удалить телефон N».
//   Правила номера: обязательный ('Введите номер'), только цифры, 10–12 штук, можно с «+» в начале:
//   pattern /^\\+?\\d{10,12}$/ ('Только цифры, 10–12 штук').
//   Кнопка «Удалить» выключена, если строка единственная. «Добавить телефон» выключена на третьей строке.
//   Ошибка номера — под своей строкой в <p role="alert">.
const MAX = 3;

export default function PhonesForm({ onSave }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { phones: [{ number: '' }] } });

  // TODO: взять fields, append, remove из useFieldArray
  const fields = [];

  return (
    <form onSubmit={handleSubmit((values) => onSave(values))} noValidate>
      {fields.map((field, i) => (
        <div key={i}>
          <input aria-label={'Телефон ' + (i + 1)} />
          <button type="button">Удалить телефон {i + 1}</button>
        </div>
      ))}
      <button type="button">Добавить телефон</button>
      <button>Сохранить</button>
    </form>
  );
}
`,
  solution: `
import { useForm, useFieldArray } from 'react-hook-form';

const MAX = 3;

export default function PhonesForm({ onSave }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { phones: [{ number: '' }] } });

  const { fields, append, remove } = useFieldArray({ control, name: 'phones' });

  return (
    <form onSubmit={handleSubmit((values) => onSave(values))} noValidate>
      {fields.map((field, i) => (
        <div key={field.id}>
          <input
            aria-label={'Телефон ' + (i + 1)}
            {...register('phones.' + i + '.number', {
              required: 'Введите номер',
              pattern: { value: /^\\+?\\d{10,12}$/, message: 'Только цифры, 10–12 штук' },
            })}
          />
          <button type="button" disabled={fields.length === 1} onClick={() => remove(i)}>
            Удалить телефон {i + 1}
          </button>
          {errors.phones?.[i]?.number && <p role="alert">{errors.phones[i].number.message}</p>}
        </div>
      ))}
      <button type="button" disabled={fields.length >= MAX} onClick={() => append({ number: '' })}>
        Добавить телефон
      </button>
      <button>Сохранить</button>
    </form>
  );
}
`,
  tests: `
const inputs = () => screen.queryAllByLabelText(/^Телефон \\d$/);
const see = (text) => screen.findByText(text, {}, { timeout: 500 });

it('сначала одна строка, кнопка «Удалить» у неё выключена', () => {
  render(<PhonesForm onSave={() => {}} />);
  expect(inputs().length).toBe(1);
  expect(screen.getByText('Удалить телефон 1').disabled).toBe(true);
});

it('«Добавить телефон» добавляет строки до трёх, потом выключается', async () => {
  const user = userEvent.setup();
  render(<PhonesForm onSave={() => {}} />);
  await user.click(screen.getByText('Добавить телефон'));
  await user.click(screen.getByText('Добавить телефон'));
  expect(inputs().length).toBe(3);
  expect(screen.getByText('Добавить телефон').disabled).toBe(true);
});

it('удаление первой строки не смешивает значения остальных', async () => {
  const user = userEvent.setup();
  render(<PhonesForm onSave={() => {}} />);
  await user.type(inputs()[0], '+79990000001');
  await user.click(screen.getByText('Добавить телефон'));
  await user.type(inputs()[1], '+79990000002');
  await user.click(screen.getByText('Добавить телефон'));
  await user.type(inputs()[2], '+79990000003');
  await user.click(screen.getByText('Удалить телефон 1'));
  expect(inputs().map((i) => i.value)).toEqual(['+79990000002', '+79990000003']);
});

it('onSave получает массив телефонов', async () => {
  const user = userEvent.setup();
  const saved = [];
  render(<PhonesForm onSave={(v) => saved.push(v)} />);
  await user.type(inputs()[0], '89990000001');
  await user.click(screen.getByText('Добавить телефон'));
  await user.type(inputs()[1], '+79990000002');
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(saved.length).toBe(1), { timeout: 500 });
  expect(saved[0]).toEqual({ phones: [{ number: '89990000001' }, { number: '+79990000002' }] });
});

it('ошибка стоит под своей строкой: пустой номер и буквы', async () => {
  const user = userEvent.setup();
  const saved = [];
  render(<PhonesForm onSave={(v) => saved.push(v)} />);
  await user.type(inputs()[0], '89990000001');
  await user.click(screen.getByText('Добавить телефон'));
  await user.click(screen.getByText('Сохранить'));
  await see('Введите номер');
  expect(screen.getAllByRole('alert').length).toBe(1);
  await user.type(inputs()[1], 'abc');
  await see('Только цифры, 10–12 штук');
  await user.clear(inputs()[1]);
  await user.type(inputs()[1], '1234567890123');
  await see('Только цифры, 10–12 штук');
  expect(saved).toEqual([]);
});

it('удаление последней и средней строк убирает именно их', async () => {
  const user = userEvent.setup();
  render(<PhonesForm onSave={() => {}} />);
  await user.type(inputs()[0], '1111111111');
  await user.click(screen.getByText('Добавить телефон'));
  await user.type(inputs()[1], '2222222222');
  await user.click(screen.getByText('Добавить телефон'));
  await user.type(inputs()[2], '3333333333');
  await user.click(screen.getByText('Удалить телефон 3'));
  expect(inputs().map((i) => i.value)).toEqual(['1111111111', '2222222222']);
  await user.click(screen.getByText('Добавить телефон'));
  await user.type(inputs()[2], '4444444444');
  await user.click(screen.getByText('Удалить телефон 2'));
  expect(inputs().map((i) => i.value)).toEqual(['1111111111', '4444444444']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'useFieldArray ведёт список полей',
        text: '`useFieldArray({ control, name: \'phones\' })` берёт массив `phones` из формы и возвращает `fields` (что рисовать) и методы `append`, `remove`, `insert`, `move`, `swap`, `update`, `replace`. Нужен `control` из `useForm`: через него массив связан с остальной формой. Имя массива совпадает с ключом в `defaultValues`.',
        code: `const { fields, append, remove } = useFieldArray({ control, name: 'phones' });`,
      },
      {
        title: 'Ключ — field.id, а не индекс',
        text: 'Каждый элемент `fields` получает от RHF уникальный `id`. По нему React понимает, какая строка какая, когда одну удалили. С `key={i}` строки «переезжают» (React переиспользует компонент с тем же индексом), и всё, что в строке не принадлежит RHF (локальное состояние, неуправляемые поля), достаётся не тому. Подробно — в задаче про 🐞.',
        code: `<div key={field.id}>…</div>`,
      },
      {
        title: 'Имя вложенного поля — путь через точку',
        text: 'Поле телефона зарегистрировано как `phones.0.number`, следующее — `phones.1.number`. Строка склеивается из индекса `i`. Значения придут в `onSave` вложенными: `{ phones: [{ number: … }, …] }`. Ошибки лежат по тому же пути: `errors.phones[i].number.message` (поэтому обязательно `?.` — до первой отправки `errors.phones` пуст).',
        code: `register('phones.' + i + '.number', { required: 'Введите номер' })`,
      },
      {
        title: 'append и remove работают с формой, а не с копией',
        text: '`append({ number: \'\' })` добавляет строку в конец с пустым номером (в объект обязательно положить все поля строки, иначе новые поля начнутся с `undefined`). `remove(i)` убирает строку и сдвигает остальные. Границы (минимум 1, максимум 3) — твоя забота: проверяют длину `fields` и выключают кнопки.',
        code: `<button type="button" disabled={fields.length >= MAX} onClick={() => append({ number: '' })}>`,
      },
    ],
    mistakes: [
      '`key={index}` у строк массива: после удаления первой значения и локальное состояние строк съезжают.',
      '`append()` без аргумента или `append(\'\')`: строка массива должна быть объектом той же формы, что и в `defaultValues`.',
      'Забыть `type="button"` у кнопок «Добавить» и «Удалить»: внутри `<form>` кнопка по умолчанию отправляет форму.',
      'Брать значения из `fields` вместо `getValues`: `fields` — снимок на момент рендера и не обновляется на каждую букву.',
    ],
  },
  hints: [
    '`const { fields, append, remove } = useFieldArray({ control, name: \'phones\' });` — вместо заглушки `const fields = []`.',
    'У каждой строки: `key={field.id}`, имя поля — `\'phones.\' + i + \'.number\'`.',
    'Кнопке «Удалить» — `onClick={() => remove(i)}`; выключается при `fields.length === 1`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const serverErrors = exercise({
  id: 'rhf-server-errors',
  title: 'Ошибки сервера в форме: setError и root.serverError',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api, ApiError } from '@academy/api';

// Форма «Новый сотрудник»: имя и email уходят в api.employees.create(values).
//   Клиентские правила: имя и email обязательны ('Введите имя', 'Введите email').
//   Ответ сервера:
//     успех       → показать «Сохранено: №{id}» (id в ответе);
//     422 (ApiError, error.data.fieldErrors = { email: 'Этот email уже занят' })
//                 → сообщение под полем, к которому оно относится: setError(поле, { type: 'server', message });
//     любая другая ошибка (500, «нет сети»)
//                 → одно общее сообщение над кнопкой: 'Не удалось сохранить. Попробуйте ещё раз.' (errors.root.serverError)
//   Пока идёт запрос, кнопка выключена и показывает «Сохраняем…».
export default function NewEmployee() {
  const [savedId, setSavedId] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { name: '', email: '' } });

  async function onSubmit(values) {
    // TODO: вызвать api.employees.create и разобрать ответ
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label>
        Имя
        <input {...register('name')} />
      </label>
      <label>
        Email
        <input {...register('email')} />
      </label>
      <button>Сохранить</button>
      {savedId !== null && <p>Сохранено: №{savedId}</p>}
    </form>
  );
}
`,
  solution: `
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api, ApiError } from '@academy/api';

export default function NewEmployee() {
  const [savedId, setSavedId] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { name: '', email: '' } });

  async function onSubmit(values) {
    setSavedId(null);
    try {
      const employee = await api.employees.create(values);
      setSavedId(employee.id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        for (const [field, message] of Object.entries(error.data?.fieldErrors ?? {})) {
          setError(field, { type: 'server', message });
        }
      } else {
        setError('root.serverError', { type: 'network', message: 'Не удалось сохранить. Попробуйте ещё раз.' });
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label>
        Имя
        <input {...register('name', { required: 'Введите имя' })} />
      </label>
      {errors.name && <p role="alert">{errors.name.message}</p>}
      <label>
        Email
        <input {...register('email', { required: 'Введите email' })} />
      </label>
      {errors.email && <p role="alert">{errors.email.message}</p>}
      {errors.root?.serverError && <p role="alert">{errors.root.serverError.message}</p>}
      <button disabled={isSubmitting}>{isSubmitting ? 'Сохраняем…' : 'Сохранить'}</button>
      {savedId !== null && <p>Сохранено: №{savedId}</p>}
    </form>
  );
}
`,
  tests: `
const see = (text) => screen.findByText(text, {}, { timeout: 600 });
async function fill(user, email = 'new@shop.test') {
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.type(screen.getByLabelText('Email'), email);
}
afterEach(async () => {
  await waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 800 });
});

it('клиентские правила: пустая форма не уходит на сервер', async () => {
  render(<NewEmployee />);
  await userEvent.setup().click(screen.getByText('Сохранить'));
  await see('Введите имя');
  await see('Введите email');
  expect(api.log.length).toBe(0);
});

it('успех: «Сохранено: №1», запрос один', async () => {
  const user = userEvent.setup();
  render(<NewEmployee />);
  await fill(user);
  await user.click(screen.getByText('Сохранить'));
  await see('Сохранено: №1');
  expect(api.log.length).toBe(1);
});

it('422: сообщение сервера стоит у поля email, а не общее', async () => {
  const user = userEvent.setup();
  render(<NewEmployee />);
  await fill(user, 'user1@shop.test');
  await user.click(screen.getByText('Сохранить'));
  const message = await see('Этот email уже занят');
  expect(message.getAttribute('role')).toBe('alert');
  expect(screen.queryByText(/Сохранено/)).toBeNull();
  expect(screen.queryByText('Не удалось сохранить. Попробуйте ещё раз.')).toBeNull();
  expect(screen.getByLabelText('Имя').value).toBe('Анна');
});

it('500 и обрыв сети: одно общее сообщение', async () => {
  const user = userEvent.setup();
  render(<NewEmployee />);
  await fill(user);
  api.failNext(1, 500);
  await user.click(screen.getByText('Сохранить'));
  await see('Не удалось сохранить. Попробуйте ещё раз.');
  // общая ошибка не относится к полю: правка поля её не снимает
  await user.type(screen.getByLabelText('Email'), 'x');
  await new Promise((r) => setTimeout(r, 80));
  expect(screen.getByText('Не удалось сохранить. Попробуйте ещё раз.')).toBeTruthy();
  api.failNext(1, 0);
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(api.log.length).toBe(2), { timeout: 800 });
  await see('Не удалось сохранить. Попробуйте ещё раз.');
  expect(screen.queryByText(/Сохранено/)).toBeNull();
});

it('исправил email после 422 — повторная отправка проходит, красной ошибки нет', async () => {
  const user = userEvent.setup();
  render(<NewEmployee />);
  await fill(user, 'user1@shop.test');
  await user.click(screen.getByText('Сохранить'));
  await see('Этот email уже занят');
  await user.clear(screen.getByLabelText('Email'));
  await user.type(screen.getByLabelText('Email'), 'free@shop.test');
  await user.click(screen.getByText('Сохранить'));
  await see('Сохранено: №1');
  expect(screen.queryByText('Этот email уже занят')).toBeNull();
});

it('пока идёт запрос, кнопка выключена, второй клик ничего не отправляет', async () => {
  const user = userEvent.setup();
  render(<NewEmployee />);
  await fill(user);
  api.delay = 150;
  await user.click(screen.getByText('Сохранить'));
  const busy = await see('Сохраняем…');
  expect(busy.disabled).toBe(true);
  await user.click(busy);
  await see('Сохранено: №1');
  expect(api.log.length).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сервер знает то, чего не знает форма',
        text: 'Клиентские правила проверяют форму. А «email занят» знает только сервер: проверить это без запроса нельзя. Поэтому сервер отвечает ошибкой 422 с текстами по полям, а форма должна положить эти тексты туда же, куда кладёт свои — в `errors`. Тогда интерфейс один: сообщение под полем, фокус, `aria-invalid`.',
      },
      {
        title: 'setError(поле, { type, message })',
        text: '`setError(\'email\', { type: \'server\', message })` записывает ошибку в `formState.errors.email`, как будто её выдало правило. `type` — произвольная метка (`\'server\'`, `\'422\'`), её можно прочитать в `errors.email.type`. Ошибка исчезнет, когда человек правит поле (поле перепроверяется с нуля по правилам) или при следующей отправке.',
        code: `setError(field, { type: 'server', message });`,
      },
      {
        title: 'root.serverError — ошибка не про поле',
        text: 'Если ошибка касается формы целиком («сервер недоступен», 500), у неё нет поля. Для таких есть специальное имя `\'root.serverError\'` (вместо `serverError` можно любое слово после `root.`): читается как `errors.root?.serverError?.message`. Опыт: она не пропадает от правки полей, а исчезает при следующей отправке.',
        code: `setError('root.serverError', { type: 'network', message: 'Не удалось сохранить…' });`,
      },
      {
        title: 'isSubmitting: пока handleSubmit ждёт промис, форма «отправляется»',
        text: 'Если `onSubmit` — `async`-функция, `handleSubmit` дожидается её завершения; всё это время `formState.isSubmitting` равно `true`. Им выключают кнопку, чтобы нельзя было отправить дважды. `isSubmitting` вернётся в `false` само, когда промис завершится, даже если он завершился ошибкой (поэтому `try/catch` внутри `onSubmit` обязателен: иначе исключение уйдёт наружу).',
        code: `<button disabled={isSubmitting}>{isSubmitting ? 'Сохраняем…' : 'Сохранить'}</button>`,
      },
    ],
    mistakes: [
      'Показывать ошибку сервера через `useState` и отдельный `<p>`: теперь у формы два места для ошибок, и фокус/`aria-invalid` их не знают.',
      'Не обернуть `await api…` в `try/catch`: при 500 `handleSubmit` пробросит исключение, а форма останется «в ошибке» без сообщения.',
      'Класть сообщение обрыва сети под конкретное поле: человек не поймёт, что править.',
      'Забыть `isSubmitting`: нетерпеливый пользователь отправит форму два раза.',
    ],
  },
  hints: [
    'В `catch`: `error instanceof ApiError && error.status === 422` — ошибка от сервера с полями; их тексты в `error.data.fieldErrors`.',
    '`Object.entries(error.data.fieldErrors)` → для каждой пары `setError(поле, { type: \'server\', message })`.',
    'Остальные ошибки — `setError(\'root.serverError\', { message })`, показ — `errors.root?.serverError?.message`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const controllerSelect = exercise({
  id: 'rhf-controller-select',
  title: 'Свой компонент в форме: Controller',
  level: 'M',
  env: 'react',
  starter: `
import { useForm, Controller } from 'react-hook-form';

// Готовый компонент «звёзды»: ничего не знает про формы. Получает value и onChange, ref у него нет —
// поэтому register здесь не подойдёт.
function StarRating({ value, onChange, onBlur }) {
  return (
    <div role="group" aria-label="Уровень">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={'Оценка ' + n}
          aria-pressed={value === n}
          onClick={() => onChange(n)}
          onBlur={onBlur}
        >
          {n <= value ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
}

// Секция анкеты «Навыки»: поле level (число 1–5) выбирается звёздами.
//   Сначала оценка не выбрана (level = 0). Правило: нужно выбрать оценку, 0 не годится — сообщение 'Оцените уровень'
//   (под звёздами, role="alert").
//   onSave(values) получает { level }.
export default function SkillsSection({ onSave }) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { level: 0 } });

  return (
    <form onSubmit={handleSubmit((values) => onSave(values))} noValidate>
      <StarRating value={0} onChange={() => {}} />
      <button type="submit">Сохранить</button>
    </form>
  );
}
`,
  solution: `
import { useForm, Controller } from 'react-hook-form';

function StarRating({ value, onChange, onBlur }) {
  return (
    <div role="group" aria-label="Уровень">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={'Оценка ' + n}
          aria-pressed={value === n}
          onClick={() => onChange(n)}
          onBlur={onBlur}
        >
          {n <= value ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
}

export default function SkillsSection({ onSave }) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { level: 0 } });

  return (
    <form onSubmit={handleSubmit((values) => onSave(values))} noValidate>
      <Controller
        control={control}
        name="level"
        rules={{ validate: (value) => value > 0 || 'Оцените уровень' }}
        render={({ field }) => <StarRating value={field.value} onChange={field.onChange} onBlur={field.onBlur} />}
      />
      {errors.level && <p role="alert">{errors.level.message}</p>}
      <button type="submit">Сохранить</button>
    </form>
  );
}
`,
  tests: `
const pressed = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('aria-label'));
const see = (text) => screen.findByText(text, {}, { timeout: 500 });

it('сначала ничего не выбрано, ошибок нет', () => {
  render(<SkillsSection onSave={() => {}} />);
  expect(pressed()).toEqual([]);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('клик по звезде записывает значение в форму', async () => {
  const user = userEvent.setup();
  const saved = [];
  render(<SkillsSection onSave={(v) => saved.push(v)} />);
  await user.click(screen.getByLabelText('Оценка 4'));
  expect(pressed()).toEqual(['Оценка 4']);
  await user.click(screen.getByLabelText('Оценка 5'));
  expect(pressed()).toEqual(['Оценка 5']);
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(saved.length).toBe(1), { timeout: 500 });
  expect(saved[0]).toEqual({ level: 5 });
});

it('без выбора: «Оцените уровень», onSave не вызван', async () => {
  const user = userEvent.setup();
  const saved = [];
  render(<SkillsSection onSave={(v) => saved.push(v)} />);
  await user.click(screen.getByText('Сохранить'));
  await see('Оцените уровень');
  expect(saved).toEqual([]);
});

it('после ошибки выбрали оценку — сообщение уходит, форма отправляется', async () => {
  const user = userEvent.setup();
  const saved = [];
  render(<SkillsSection onSave={(v) => saved.push(v)} />);
  await user.click(screen.getByText('Сохранить'));
  await see('Оцените уровень');
  await user.click(screen.getByLabelText('Оценка 2'));
  await waitFor(() => expect(screen.queryByText('Оцените уровень')).toBeNull(), { timeout: 500 });
  await user.click(screen.getByText('Сохранить'));
  await waitFor(() => expect(saved).toEqual([{ level: 2 }]), { timeout: 500 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Когда register не подходит',
        text: '`register` отдаёт `ref`: RHF сам читает значение из DOM-элемента. Свой компонент `StarRating` не имеет одного `<input>`: у него кнопки, а значение — число, которое он получает пропсом. Для таких компонентов (сторонний `Select`, календарь, слайдер, редактор) RHF даёт `Controller`: он берёт значение из формы и передаёт в компонент пропсами `value` и `onChange`.',
      },
      {
        title: 'render получает field: value, onChange, onBlur, ref, name',
        text: '`<Controller control={control} name="level" render={({ field }) => … } />`. В `field` лежит всё нужное: `field.value` — текущее значение, `field.onChange(новоеЗначение)` — записать его в форму (можно передать сразу число или объект, не только событие), `field.onBlur` — отметить поле «тронутым», `field.ref` — чтобы форма могла перевести фокус на компонент при ошибке (если компонент умеет отдавать ref).',
        code: `render={({ field }) => <StarRating value={field.value} onChange={field.onChange} onBlur={field.onBlur} />}`,
      },
      {
        title: 'Правила — в rules, а не в register',
        text: 'У `Controller` нет `register`; те же правила (`required`, `validate`…) описывают в `rules`. Здесь `validate` возвращает `true` (всё хорошо) или строку с сообщением: `value > 0 || \'Оцените уровень\'`. Ошибка читается как у любого поля: `errors.level.message`.',
        code: `rules={{ validate: (value) => value > 0 || 'Оцените уровень' }}`,
      },
      {
        title: 'Подписан только этот компонент',
        text: 'Значение `level` читает `Controller`, а не корневой компонент формы. Выбор звезды перерисовывает `Controller` и `StarRating`, остальная форма не рендерится. Именно поэтому «контролируемый» сторонний компонент в RHF не убивает быстродействие всей формы.',
      },
    ],
    mistakes: [
      'Передать `{...register(\'level\')}` в компонент без `ref`: значение не доходит, в консоли предупреждение про ref.',
      'Забыть `defaultValues` для поля `Controller`: значение `undefined` → React ругается на переход «неуправляемый → управляемый».',
      'Положить правила в `register` и ждать, что они сработают у `Controller`: нужен `rules` у самого `Controller`.',
      'Не пробросить `onBlur`: `touchedFields` и режим `onTouched` перестанут работать.',
    ],
  },
  hints: [
    '`<Controller control={control} name="level" render={({ field }) => … } />` — вместо заглушки `<StarRating value={0} … />`.',
    '`field.value` → в `value`, `field.onChange` → в `onChange` (оно принимает сразу число), `field.onBlur` → в `onBlur`.',
    'Правило: `rules={{ validate: (value) => value > 0 || \'Оцените уровень\' }}`; ошибку показывай из `errors.level`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const fieldKeyBug = exercise({
  id: 'rhf-field-key-bug',
  title: 'Тикет: «удалил первое место работы — в оставшемся чужая заметка»',
  kind: 'bug',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';

// Места работы в анкете. У каждой строки: название компании (в форме), кнопка «Подробности»
// (раскрывает панель — это локальное состояние строки) и «Заметка для себя» (черновое поле, в форму не входит).
// Баг из тикета: удаляешь первое место — у оставшегося строка показывает заметку и раскрытую панель удалённого.
function JobRow({ index, field, register, onRemove }) {
  const [open, setOpen] = useState(false);
  return (
    <div role="group" aria-label={'Место ' + (index + 1)}>
      <input aria-label={'Компания ' + (index + 1)} {...register('jobs.' + index + '.company')} />
      <textarea aria-label={'Заметка ' + (index + 1)} defaultValue={field.note} />
      <button type="button" onClick={() => setOpen(!open)}>
        Подробности {index + 1}
      </button>
      {open && <p>Подробности открыты</p>}
      <button type="button" onClick={onRemove}>
        Удалить {index + 1}
      </button>
    </div>
  );
}

export default function JobsForm() {
  const { register, control } = useForm({
    defaultValues: {
      jobs: [
        { company: 'Альфа', note: 'про Альфу' },
        { company: 'Бета', note: 'про Бету' },
        { company: 'Гамма', note: 'про Гамму' },
      ],
    },
  });
  const { fields, remove } = useFieldArray({ control, name: 'jobs' });

  return (
    <form>
      {fields.map((field, index) => (
        <JobRow key={index} index={index} field={field} register={register} onRemove={() => remove(index)} />
      ))}
    </form>
  );
}
`,
  solution: `
import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';

function JobRow({ index, field, register, onRemove }) {
  const [open, setOpen] = useState(false);
  return (
    <div role="group" aria-label={'Место ' + (index + 1)}>
      <input aria-label={'Компания ' + (index + 1)} {...register('jobs.' + index + '.company')} />
      <textarea aria-label={'Заметка ' + (index + 1)} defaultValue={field.note} />
      <button type="button" onClick={() => setOpen(!open)}>
        Подробности {index + 1}
      </button>
      {open && <p>Подробности открыты</p>}
      <button type="button" onClick={onRemove}>
        Удалить {index + 1}
      </button>
    </div>
  );
}

export default function JobsForm() {
  const { register, control } = useForm({
    defaultValues: {
      jobs: [
        { company: 'Альфа', note: 'про Альфу' },
        { company: 'Бета', note: 'про Бету' },
        { company: 'Гамма', note: 'про Гамму' },
      ],
    },
  });
  const { fields, remove } = useFieldArray({ control, name: 'jobs' });

  return (
    <form>
      {fields.map((field, index) => (
        <JobRow key={field.id} index={index} field={field} register={register} onRemove={() => remove(index)} />
      ))}
    </form>
  );
}
`,
  tests: `
const companies = () => screen.getAllByLabelText(/^Компания \\d$/).map((i) => i.value);
const notes = () => screen.getAllByLabelText(/^Заметка \\d$/).map((i) => i.value);

it('сначала три места по порядку', () => {
  render(<JobsForm />);
  expect(companies()).toEqual(['Альфа', 'Бета', 'Гамма']);
  expect(notes()).toEqual(['про Альфу', 'про Бету', 'про Гамму']);
});

it('удалили первое: компании и заметки остальных на своих местах', async () => {
  const user = userEvent.setup();
  render(<JobsForm />);
  await user.click(screen.getByText('Удалить 1'));
  expect(companies()).toEqual(['Бета', 'Гамма']);
  expect(notes()).toEqual(['про Бету', 'про Гамму']);
});

it('раскрытая панель удалённой строки не переезжает к соседней', async () => {
  const user = userEvent.setup();
  render(<JobsForm />);
  await user.click(screen.getByText('Подробности 1'));
  expect(screen.getAllByText('Подробности открыты').length).toBe(1);
  await user.click(screen.getByText('Удалить 1'));
  expect(screen.queryByText('Подробности открыты')).toBeNull();
});

it('панель раскрытой строки остаётся у неё, когда удалили другую', async () => {
  const user = userEvent.setup();
  render(<JobsForm />);
  await user.click(screen.getByText('Подробности 3'));
  await user.click(screen.getByText('Удалить 1'));
  const gamma = screen.getByRole('group', { name: 'Место 2' });
  expect(within(gamma).getByText('Подробности открыты')).toBeTruthy();
  expect(within(screen.getByRole('group', { name: 'Место 1' })).queryByText('Подробности открыты')).toBeNull();
});

it('правка заметки остаётся у своей строки после удаления выше', async () => {
  const user = userEvent.setup();
  render(<JobsForm />);
  await user.type(screen.getByLabelText('Заметка 3'), '!');
  await user.click(screen.getByText('Удалить 2'));
  expect(notes()).toEqual(['про Альфу', 'про Гамму!']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизведи: что именно «съехало»',
        text: 'Удали первое место: поля «Компания» показывают правильные значения (Бета, Гамма), а «Заметка 1» показывает «про Альфу», хотя строка уже Бета. Если до удаления открыть «Подробности» у Альфы, панель окажется открытой у Беты. Ломается то, что **не принадлежит RHF**: у `<textarea defaultValue>` и `useState` в строке своё хранилище.',
      },
      {
        title: 'Почему поле компании не сломалось, а заметка — да',
        text: 'Для полей, зарегистрированных через `register`, RHF сам после изменения массива заново записывает значение в DOM-элемент: путь `jobs.0.company` теперь указывает на Бету, и в `<input>` попадает «Бета». Атрибут `defaultValue` React читает **только при создании** элемента, потом игнорирует. А `useState` живёт в «экземпляре» компонента, который React привязывает по `key`.',
      },
      {
        title: 'Что делает key={index}',
        text: 'Ключ говорит React, «кто есть кто» между рендерами. Было три строки с ключами 0, 1, 2. Удалили первую — остались данные Беты и Гаммы, и им достались ключи 0 и 1. Для React это строки 0 и 1, которые были и раньше: он их **не пересоздаёт**, а только обновляет пропсы. Экземпляр с ключом 0 (с его `open` и его `defaultValue` Альфы) теперь показывает Бету. Сам же экземпляр с ключом 2 (Гамма) React удаляет — хотя удаляли Альфу.',
      },
      {
        title: 'Исправление: key={field.id}',
        text: 'RHF выдаёт каждому элементу `fields` стабильный `id`, который переживает удаления и перестановки. С `key={field.id}` удалённый элемент уходит вместе со своим экземпляром компонента, остальные не пересоздаются и ничего не теряют.',
        code: `<JobRow key={field.id} index={index} field={field} … />`,
      },
    ],
    mistakes: [
      'Решить, что «с index всё работает, значения же верные»: поля RHF маскируют баг, он вылезает на локальном состоянии, `defaultValue`, фокусе и анимациях.',
      'Взять в ключ данные строки (`key={field.company}`): при правке названия ключ меняется, строка пересоздаётся, и поле теряет фокус на каждой букве.',
      'Придумать свой `id` при каждом рендере (`key={Math.random()}`): все строки пересоздаются на каждый рендер.',
    ],
  },
  hints: [
    'Откуда берётся значение, которое «поехало»: `defaultValue` и `useState` не принадлежат RHF и привязаны к экземпляру компонента.',
    'Экземпляр компонента React определяет по `key`. Что будет с ключами 0, 1, 2 после удаления первой строки?',
    'У каждого элемента `fields` есть стабильный `id`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const fullEmployeeForm = exercise({
  id: 'rhf-full-employee-form',
  title: '🔧 Вся анкета: FormProvider, zodResolver, массив мест работы, ошибки сервера',
  level: 'S',
  env: 'react',
  starter: `
import { useState } from 'react';
import { useForm, useFieldArray, FormProvider, useFormContext } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, ApiError } from '@academy/api';

// Схема готова (zod разбирается в уроке 11/05). Читай её как список правил анкеты.
const schema = z.object({
  firstName: z.string().min(2, 'Минимум 2 буквы'),
  email: z.email('Похоже на опечатку в email'),
  age: z.coerce.number().min(18, 'Только с 18 лет'),
  jobs: z
    .array(
      z
        .object({
          company: z.string().min(1, 'Укажите компанию'),
          from: z.string().min(1, 'Укажите начало'),
          to: z.string(),
        })
        .refine((job) => !job.to || job.to >= job.from, { path: ['to'], message: 'Окончание раньше начала' }),
    )
    .min(1, 'Добавьте хотя бы одно место работы'),
});

const EMPTY_JOB = { company: '', from: '', to: '' };
const DEFAULTS = { firstName: '', email: '', age: '', jobs: [EMPTY_JOB] };

// Нужно собрать анкету из двух секций и общей отправки.
//
// 1. Форма: useForm с resolver: zodResolver(schema) и DEFAULTS; всё дерево — внутри <FormProvider {...methods}>.
// 2. PersonalSection: поля «Имя», «Email», «Возраст» (register из useFormContext), ошибка каждого — под ним в <p role="alert">.
// 3. JobsSection: useFieldArray по 'jobs' (control из useFormContext, key={field.id});
//    у каждого места группа role="group" aria-label={'Место ' + (i + 1)} с полями «Компания», «Начало», «Окончание»
//    (подписи вида «Компания 1»), кнопкой «Удалить место i» и ошибками под полями;
//    кнопка «Добавить место работы» (append(EMPTY_JOB)); ошибка всего массива — errors.jobs?.root?.message.
// 4. Отправка: api.employees.create(values).
//      успех  → reset() (форма как новая) и «Анкета №{id} отправлена»;
//      422    → setError для каждого поля из error.data.fieldErrors (форма остаётся заполненной);
//      иное   → errors.root.serverError: 'Не удалось отправить. Попробуйте ещё раз.'
//    Кнопка «Отправить» выключена, пока идёт запрос.
function PersonalSection() {
  return null;
}

function JobsSection() {
  return null;
}

export default function EmployeeForm() {
  const [sentId, setSentId] = useState(null);
  return (
    <form noValidate>
      <PersonalSection />
      <JobsSection />
      <button>Отправить</button>
      {sentId !== null && <p>Анкета №{sentId} отправлена</p>}
    </form>
  );
}
`,
  solution: `
import { useState } from 'react';
import { useForm, useFieldArray, FormProvider, useFormContext } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, ApiError } from '@academy/api';

const schema = z.object({
  firstName: z.string().min(2, 'Минимум 2 буквы'),
  email: z.email('Похоже на опечатку в email'),
  age: z.coerce.number().min(18, 'Только с 18 лет'),
  jobs: z
    .array(
      z
        .object({
          company: z.string().min(1, 'Укажите компанию'),
          from: z.string().min(1, 'Укажите начало'),
          to: z.string(),
        })
        .refine((job) => !job.to || job.to >= job.from, { path: ['to'], message: 'Окончание раньше начала' }),
    )
    .min(1, 'Добавьте хотя бы одно место работы'),
});

const EMPTY_JOB = { company: '', from: '', to: '' };
const DEFAULTS = { firstName: '', email: '', age: '', jobs: [EMPTY_JOB] };

function Error({ error }) {
  return error ? <p role="alert">{error.message}</p> : null;
}

function PersonalSection() {
  const {
    register,
    formState: { errors },
  } = useFormContext();
  return (
    <fieldset>
      <legend>Личные данные</legend>
      <label>
        Имя
        <input {...register('firstName')} />
      </label>
      <Error error={errors.firstName} />
      <label>
        Email
        <input {...register('email')} />
      </label>
      <Error error={errors.email} />
      <label>
        Возраст
        <input {...register('age')} />
      </label>
      <Error error={errors.age} />
    </fieldset>
  );
}

function JobsSection() {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext();
  const { fields, append, remove } = useFieldArray({ control, name: 'jobs' });
  return (
    <fieldset>
      <legend>Опыт работы</legend>
      {fields.map((field, i) => (
        <div key={field.id} role="group" aria-label={'Место ' + (i + 1)}>
          <label>
            {'Компания ' + (i + 1)}
            <input {...register('jobs.' + i + '.company')} />
          </label>
          <Error error={errors.jobs?.[i]?.company} />
          <label>
            {'Начало ' + (i + 1)}
            <input {...register('jobs.' + i + '.from')} />
          </label>
          <Error error={errors.jobs?.[i]?.from} />
          <label>
            {'Окончание ' + (i + 1)}
            <input {...register('jobs.' + i + '.to')} />
          </label>
          <Error error={errors.jobs?.[i]?.to} />
          <button type="button" onClick={() => remove(i)}>
            Удалить место {i + 1}
          </button>
        </div>
      ))}
      <Error error={errors.jobs?.root} />
      <button type="button" onClick={() => append(EMPTY_JOB)}>
        Добавить место работы
      </button>
    </fieldset>
  );
}

export default function EmployeeForm() {
  const [sentId, setSentId] = useState(null);
  const methods = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
  const {
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = methods;

  async function onSubmit(values) {
    setSentId(null);
    try {
      const employee = await api.employees.create(values);
      setSentId(employee.id);
      reset();
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        for (const [field, message] of Object.entries(error.data?.fieldErrors ?? {})) {
          setError(field, { type: 'server', message });
        }
      } else {
        setError('root.serverError', { type: 'network', message: 'Не удалось отправить. Попробуйте ещё раз.' });
      }
    }
  }

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <PersonalSection />
        <JobsSection />
        <Error error={errors.root?.serverError} />
        <button disabled={isSubmitting}>Отправить</button>
        {sentId !== null && <p>Анкета №{sentId} отправлена</p>}
      </form>
    </FormProvider>
  );
}
`,
  tests: `
const see = (text) => screen.findByText(text, {}, { timeout: 700 });
const field = (name) => screen.getByLabelText(name);
afterEach(async () => {
  await waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 800 });
});
async function fillValid(user, email = 'new@shop.test') {
  await user.type(field('Имя'), 'Анна');
  await user.type(field('Email'), email);
  await user.type(field('Возраст'), '30');
  await user.type(field('Компания 1'), 'Альфа');
  await user.type(field('Начало 1'), '2019-01');
}

it('сначала пустая анкета с одним местом работы', () => {
  render(<EmployeeForm />);
  expect(field('Имя').value).toBe('');
  expect(screen.getAllByRole('group', { name: /^Место/ }).length).toBe(1);
  expect(screen.getByText('Отправить').disabled).toBe(false);
});

it('пустая отправка: ошибки всех обязательных полей, запроса нет', async () => {
  render(<EmployeeForm />);
  await userEvent.setup().click(screen.getByText('Отправить'));
  await see('Минимум 2 буквы');
  await see('Похоже на опечатку в email');
  await see('Только с 18 лет');
  await see('Укажите компанию');
  await see('Укажите начало');
  expect(api.log.length).toBe(0);
});

it('«Окончание раньше начала» — под полем окончания нужной строки', async () => {
  const user = userEvent.setup();
  render(<EmployeeForm />);
  await fillValid(user);
  await user.type(field('Окончание 1'), '2018-05');
  await user.click(screen.getByText('Отправить'));
  const message = await see('Окончание раньше начала');
  expect(within(screen.getByRole('group', { name: 'Место 1' })).getByText('Окончание раньше начала')).toBe(message);
  expect(api.log.length).toBe(0);
});

it('добавление и удаление мест: значения остальных не смешиваются', async () => {
  const user = userEvent.setup();
  render(<EmployeeForm />);
  await user.type(field('Компания 1'), 'Альфа');
  await user.click(screen.getByText('Добавить место работы'));
  await user.type(field('Компания 2'), 'Бета');
  await user.click(screen.getByText('Добавить место работы'));
  await user.type(field('Компания 3'), 'Гамма');
  expect(screen.getAllByRole('group', { name: /^Место/ }).length).toBe(3);
  await user.click(screen.getByText('Удалить место 1'));
  expect(field('Компания 1').value).toBe('Бета');
  expect(field('Компания 2').value).toBe('Гамма');
});

it('удалили все места: «Добавьте хотя бы одно место работы»', async () => {
  const user = userEvent.setup();
  render(<EmployeeForm />);
  await user.click(screen.getByText('Удалить место 1'));
  await user.click(screen.getByText('Отправить'));
  await see('Добавьте хотя бы одно место работы');
});

it('успех: на сервер уходят числа и массив, форма очищается', async () => {
  const user = userEvent.setup();
  const sent = [];
  const original = api.employees.create;
  api.employees.create = (values, options) => {
    sent.push(values);
    return original(values, options);
  };
  try {
    render(<EmployeeForm />);
    await fillValid(user);
    await user.click(screen.getByText('Добавить место работы'));
    await user.type(field('Компания 2'), 'Бета');
    await user.type(field('Начало 2'), '2021-03');
    await user.type(field('Окончание 2'), '2022-04');
    await user.click(screen.getByText('Отправить'));
    await see('Анкета №1 отправлена');
  } finally {
    api.employees.create = original;
  }
  expect(sent.length).toBe(1);
  expect(sent[0].age).toBe(30);
  expect(sent[0].jobs).toEqual([
    { company: 'Альфа', from: '2019-01', to: '' },
    { company: 'Бета', from: '2021-03', to: '2022-04' },
  ]);
  expect(field('Имя').value).toBe('');
  expect(screen.getAllByRole('group', { name: /^Место/ }).length).toBe(1);
  expect(field('Компания 1').value).toBe('');
});

it('422: «Этот email уже занят» у поля, остальные значения на месте', async () => {
  const user = userEvent.setup();
  render(<EmployeeForm />);
  await fillValid(user, 'user1@shop.test');
  await user.click(screen.getByText('Отправить'));
  await see('Этот email уже занят');
  expect(field('Имя').value).toBe('Анна');
  expect(field('Компания 1').value).toBe('Альфа');
  expect(screen.queryByText(/Анкета №/)).toBeNull();
});

it('после успеха новая неудачная отправка прячет «Анкета отправлена»', async () => {
  const user = userEvent.setup();
  render(<EmployeeForm />);
  await fillValid(user);
  await user.click(screen.getByText('Отправить'));
  await see('Анкета №1 отправлена');
  await fillValid(user, 'other@shop.test');
  api.failNext(1, 500);
  await user.click(screen.getByText('Отправить'));
  await see('Не удалось отправить. Попробуйте ещё раз.');
  expect(screen.queryByText(/Анкета №/)).toBeNull();
});

it('500: одно общее сообщение, форма не очищена', async () => {
  const user = userEvent.setup();
  render(<EmployeeForm />);
  await fillValid(user);
  api.failNext(1, 500);
  await user.click(screen.getByText('Отправить'));
  await see('Не удалось отправить. Попробуйте ещё раз.');
  expect(field('Имя').value).toBe('Анна');
});

it('пока идёт запрос, кнопка выключена', async () => {
  const user = userEvent.setup();
  render(<EmployeeForm />);
  await fillValid(user);
  api.delay = 150;
  await user.click(screen.getByText('Отправить'));
  await waitFor(() => expect(screen.getByText('Отправить').disabled).toBe(true), { timeout: 100 });
  await see('Анкета №1 отправлена');
  expect(api.log.length).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один useForm наверху, секции берут его из контекста',
        text: 'Анкета разбита на компоненты, а форма одна. `useForm` вызывают один раз в корне, результат раскрывают в `<FormProvider {...methods}>`. Любая секция внутри достаёт `register`, `control`, `formState` через `useFormContext()` — без передачи пропсов через три уровня.',
        code: `const methods = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
<FormProvider {...methods}> … </FormProvider>`,
      },
      {
        title: 'zodResolver: правила живут в схеме, а не в register',
        text: '`resolver` заменяет правила `register(…, { required… })`: при проверке RHF отдаёт схеме **все значения формы** и получает назад список ошибок по путям (`jobs.0.company`, `email`). Поэтому `register(\'email\')` теперь без правил. Выгода: схему можно использовать и на сервере, и для типов (`z.infer`).',
      },
      {
        title: 'Ошибки вложенных путей и массива',
        text: 'Ошибка поля места работы лежит по пути `errors.jobs[i].company`; ошибка «refine» с `path: [\'to\']` — в `errors.jobs[i].to`. Ошибка **всего массива** («Добавьте хотя бы одно место работы», срабатывает, когда массив пуст) лежит в `errors.jobs.root` (проверено запуском), а не в `errors.jobs.message`.',
        code: `<Error error={errors.jobs?.root} />`,
      },
      {
        title: 'Отправка: успех → reset(), 422 → setError, остальное → root.serverError',
        text: 'После успеха `reset()` без аргументов возвращает форму к `defaultValues` (одно пустое место работы). При 422 значения остаются, ошибка ложится под нужное поле. При остальных ошибках — общее сообщение. Весь `await` в `try/catch`: `handleSubmit` сам ошибки не ловит.',
      },
    ],
    mistakes: [
      'Вызвать `useForm()` в каждой секции: у секций получатся разные формы, а `handleSubmit` в корне увидит пустоту.',
      'Оставить правила в `register` рядом с `resolver`: когда задан `resolver`, встроенные правила `register` не используются.',
      'Показывать ошибку массива из `errors.jobs.message`: с `useFieldArray` она лежит в `errors.jobs.root.message`.',
      'Не положить в `EMPTY_JOB` все поля: `append({})` создаёт строку с `undefined`, и схема ругается на тип, а не на «пусто».',
      'Забыть `reset()` после успеха: человек видит свою анкету и отправляет её второй раз.',
    ],
  },
  hints: [
    '`const methods = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULTS })`, а в корне `<FormProvider {...methods}>` вокруг `<form>`.',
    'В секциях: `const { register, control, formState: { errors } } = useFormContext();` и `useFieldArray({ control, name: \'jobs\' })`.',
    'Отправку сначала сделай как в задаче «Ошибки сервера»; после успеха добавь `reset()`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const employeeFormDemo = playground({
  id: 'rhf-employee-demo',
  env: 'react',
  title: 'Анкета сотрудника целиком: форма слева, «внутренности» справа',
  code: `
import { useState } from 'react';
import { useForm, useFieldArray, useWatch, useFormState, FormProvider, useFormContext } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, ApiError } from '@academy/api';

// ── features/employee/model/schema.js — правила анкеты (общие для клиента и сервера) ─────────
const schema = z.object({
  firstName: z.string().min(2, 'Минимум 2 буквы'),
  email: z.email('Похоже на опечатку в email'),
  age: z.coerce.number().min(18, 'Только с 18 лет').max(99, 'Проверьте возраст'),
  country: z.string().min(1, 'Выберите страну'),
  region: z.string().min(1, 'Выберите регион'),
  phones: z.array(z.object({ number: z.string().regex(/^\\+?\\d{10,12}$/, 'Только цифры, 10–12 штук') })).min(1, 'Нужен телефон'),
  jobs: z.array(
    z.object({ company: z.string().min(1, 'Укажите компанию'), from: z.string().min(1, 'Укажите начало'), to: z.string() })
      .refine((j) => !j.to || j.to >= j.from, { path: ['to'], message: 'Окончание раньше начала' }),
  ),
});
const DEFAULTS = { firstName: '', email: '', age: '', country: '', region: '', phones: [{ number: '' }], jobs: [] };

// Счётчики рендеров: показывают, кто перерисовывается при вводе.
const renders = {};
const count = (name) => { renders[name] = (renders[name] ?? 0) + 1; };

// ── features/employee/ui/Field.jsx — подпись + поле + ошибка ───────────────────────────────
function Field({ label, error, children }) {
  return (
    <label className="rhf-field">
      <span>{label}</span>
      {children}
      {error && <small role="alert" style={{ color: '#d33' }}>{error.message}</small>}
    </label>
  );
}

// ── features/employee/ui/PersonalSection.jsx ────────────────────────────────────────────────
function PersonalSection() {
  count('PersonalSection');
  const { register, control, resetField, formState: { errors } } = useFormContext();
  const country = useWatch({ control, name: 'country' }); // подписан только этот компонент
  const [countries, setCountries] = useState([]);
  const [regions, setRegions] = useState([]);
  useState(() => { api.geo.countries().then(setCountries); });
  const onCountry = (e) => {
    resetField('region', { defaultValue: '' });
    setRegions([]);
    if (e.target.value) api.geo.regions(e.target.value).then(setRegions);
  };
  return (
    <fieldset>
      <legend>Личные данные</legend>
      <Field label="Имя" error={errors.firstName}><input {...register('firstName')} /></Field>
      <Field label="Email" error={errors.email}><input {...register('email')} /></Field>
      <Field label="Возраст" error={errors.age}><input inputMode="numeric" {...register('age')} /></Field>
      <Field label="Страна" error={errors.country}>
        <select {...register('country', { onChange: onCountry })}>
          <option value="">—</option>
          {countries.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </Field>
      <Field label="Регион" error={errors.region}>
        <select disabled={!country} {...register('region')}>
          <option value="">—</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </Field>
    </fieldset>
  );
}

// ── features/employee/ui/PhonesField.jsx ───────────────────────────────────────────────────
function PhonesField() {
  count('PhonesField');
  const { register, control, formState: { errors } } = useFormContext();
  const { fields, append, remove } = useFieldArray({ control, name: 'phones' });
  return (
    <fieldset>
      <legend>Телефоны</legend>
      {fields.map((f, i) => (
        <div key={f.id} style={{ display: 'flex', gap: 6 }}>
          <Field label={'Телефон ' + (i + 1)} error={errors.phones?.[i]?.number}>
            <input {...register('phones.' + i + '.number')} />
          </Field>
          <button type="button" disabled={fields.length === 1} onClick={() => remove(i)}>✕</button>
        </div>
      ))}
      <button type="button" disabled={fields.length >= 3} onClick={() => append({ number: '' })}>+ телефон</button>
    </fieldset>
  );
}

// ── features/employee/ui/JobsField.jsx ─────────────────────────────────────────────────────
function JobsField() {
  count('JobsField');
  const { register, control, formState: { errors } } = useFormContext();
  const { fields, append, remove, move } = useFieldArray({ control, name: 'jobs' });
  return (
    <fieldset>
      <legend>Опыт работы</legend>
      {fields.map((f, i) => (
        <div key={f.id} style={{ borderTop: '1px solid #8883', paddingTop: 6 }}>
          <Field label={'Компания ' + (i + 1)} error={errors.jobs?.[i]?.company}><input {...register('jobs.' + i + '.company')} /></Field>
          <Field label="Начало (гггг-мм)" error={errors.jobs?.[i]?.from}><input {...register('jobs.' + i + '.from')} /></Field>
          <Field label="Окончание" error={errors.jobs?.[i]?.to}><input {...register('jobs.' + i + '.to')} /></Field>
          <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
          <button type="button" onClick={() => remove(i)}>Удалить</button>
        </div>
      ))}
      <button type="button" onClick={() => append({ company: '', from: '', to: '' })}>+ место работы</button>
    </fieldset>
  );
}

// ── features/employee/ui/Inspector.jsx — что знает форма (только для обучения) ─────────────
function Inspector() {
  count('Inspector');
  const { control } = useFormContext();
  const values = useWatch({ control });
  const { isDirty, dirtyFields, touchedFields, isSubmitting, isSubmitSuccessful, submitCount, errors } = useFormState({ control });
  const flat = (o) => Object.keys(o ?? {}).filter((k) => o[k] && (typeof o[k] !== 'object' || JSON.stringify(o[k]).includes('true')));
  return (
    <pre style={{ fontSize: 11, margin: 0, whiteSpace: 'pre-wrap' }}>
      {'isDirty: ' + isDirty + '\\nisSubmitting: ' + isSubmitting + '\\nisSubmitSuccessful: ' + isSubmitSuccessful + '\\nsubmitCount: ' + submitCount +
        '\\ndirtyFields: ' + flat(dirtyFields).join(', ') + '\\ntouchedFields: ' + flat(touchedFields).join(', ') +
        '\\nerrors: ' + Object.keys(errors).join(', ') + '\\n\\nvalues:\\n' + JSON.stringify(values, null, 1) +
        '\\n\\nрендеры: ' + JSON.stringify(renders)}
    </pre>
  );
}

// ── features/employee/ui/EmployeeForm.jsx — сборка и отправка ──────────────────────────────
export default function App() {
  count('EmployeeForm');
  const [sent, setSent] = useState(null);
  const methods = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
  const { handleSubmit, setError, reset, setValue, formState: { errors, isSubmitting } } = methods;

  async function onSubmit(values) {
    setSent(null);
    try {
      const employee = await api.employees.create(values);
      setSent(employee.id);
      reset();
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        for (const [field, message] of Object.entries(error.data?.fieldErrors ?? {})) setError(field, { type: 'server', message });
      } else {
        setError('root.serverError', { type: 'network', message: 'Не удалось отправить. Попробуйте ещё раз.' });
      }
    }
  }

  return (
    <FormProvider {...methods}>
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 12, fontSize: 13 }}>
        <form onSubmit={handleSubmit(onSubmit)} noValidate style={{ display: 'grid', gap: 8 }}>
          <PersonalSection />
          <PhonesField />
          <JobsField />
          {errors.root?.serverError && <p role="alert" style={{ color: '#d33' }}>{errors.root.serverError.message}</p>}
          {sent !== null && <p>Анкета №{sent} отправлена</p>}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button disabled={isSubmitting}>{isSubmitting ? 'Отправляем…' : 'Отправить'}</button>
            <button type="button" onClick={() => setValue('email', 'user1@shop.test', { shouldDirty: true })}>Занять email</button>
            <button type="button" onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>
            <button type="button" onClick={() => reset()}>Сбросить</button>
          </div>
        </form>
        <Inspector />
      </div>
    </FormProvider>
  );
}
`,
});
