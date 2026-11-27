import { exercise, quiz } from '../../src/data/types';

export const nativeForm = exercise({
  id: 'native-form-validation',
  title: 'Нативная валидация с доступными ошибками',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// SignupForm({ onSubmit }): поля email (type="email", required) и password (required, minLength 8).
// Браузерные пузыри отключены (noValidate) — показываем свои сообщения:
//   valueMissing → «Обязательное поле», typeMismatch → «Неверный email», tooShort → «Минимум 8 символов»
// - ошибка под полем в <p id="…-error">, у поля aria-invalid="true" и aria-describedby на этот id
// - при ошибках фокус на первое неверное поле, onSubmit не вызывается
// - без ошибок onSubmit({ email, password }) — данные из FormData
// Подсказка: input.validity, form.elements. Осторожно: validity.tooShort браузер включает только после
// правки пользователем, а не для значения из кода (и не в тестах) — длину сравни с input.minLength сам.
function SignupForm({ onSubmit }) {
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <label>
        Email <input name="email" type="email" required />
      </label>
      <label>
        Пароль <input name="password" type="password" required minLength={8} />
      </label>
      <button>Зарегистрироваться</button>
    </form>
  );
}
`,
  solution: `
import { useState } from 'react';

// tooShort браузер ставит только после правки пользователем: значение из кода
// (автозаполнение, value из state, тесты) его не включает — длину проверяем сами.
function isTooShort(input) {
  return input.validity.tooShort || (input.minLength > 0 && input.value !== '' && input.value.length < input.minLength);
}

// Текст ошибки или null, если поле в порядке.
function messageFor(input) {
  const v = input.validity;
  if (v.valueMissing) return 'Обязательное поле';
  if (v.typeMismatch) return 'Неверный email';
  if (isTooShort(input)) return \`Минимум \${input.minLength} символов\`;
  if (!v.valid) return input.validationMessage || 'Неверное значение';
  return null;
}

function Field({ label, name, error, ...props }) {
  const errorId = \`\${name}-error\`;
  return (
    <div>
      <label>
        {label}{' '}
        <input name={name} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} {...props} />
      </label>
      {error && <p id={errorId}>{error}</p>}
    </div>
  );
}

function SignupForm({ onSubmit }) {
  const [errors, setErrors] = useState({});

  function handleSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const next = {};
    let firstInvalid = null;
    for (const el of form.elements) {
      const message = el.name ? messageFor(el) : null;
      if (!message) continue;
      next[el.name] = message;
      firstInvalid ??= el;
    }
    setErrors(next);
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    onSubmit(Object.fromEntries(new FormData(form)));
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <Field label="Email" name="email" type="email" required error={errors.email} />
      <Field label="Пароль" name="password" type="password" required minLength={8} error={errors.password} />
      <button>Зарегистрироваться</button>
    </form>
  );
}
`,
  tests: `
const submit = () => screen.getByRole('button', { name: 'Зарегистрироваться' });

it('пустая форма: сообщения, aria и фокус на первом поле', async () => {
  const onSubmit = vi.fn();
  render(<SignupForm onSubmit={onSubmit} />);
  await userEvent.setup().click(submit());
  const email = screen.getByLabelText('Email');
  expect(email).toHaveAttribute('aria-invalid', 'true');
  expect(document.getElementById(email.getAttribute('aria-describedby'))).toHaveTextContent('Обязательное поле');
  expect(email).toHaveFocus();
  expect(onSubmit).not.toHaveBeenCalled();
});
it('неверный email и короткий пароль', async () => {
  const user = userEvent.setup();
  render(<SignupForm onSubmit={() => {}} />);
  await user.type(screen.getByLabelText('Email'), 'anna');
  await user.type(screen.getByLabelText('Пароль'), '123');
  await user.click(submit());
  expect(screen.getByText('Неверный email')).toBeInTheDocument();
  expect(screen.getByText('Минимум 8 символов')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveFocus();
});
it('валидная форма отправляет данные', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<SignupForm onSubmit={onSubmit} />);
  await user.type(screen.getByLabelText('Email'), 'anna@mail.ru');
  await user.type(screen.getByLabelText('Пароль'), 'секретный1');
  await user.click(submit());
  expect(onSubmit).toHaveBeenCalledWith({ email: 'anna@mail.ru', password: 'секретный1' });
  expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid');
});
`,
  hints: [
    'У каждого поля есть `validity` — объект флагов: `valueMissing`, `typeMismatch`, `tooShort`, `valid`. Браузер считает их сам по атрибутам.',
    'Обойди `form.elements`, собери `{ [name]: сообщение }` для невалидных, сохрани в state.',
    'Связь ошибки с полем: `aria-describedby="email-error"` у input и `id="email-error"` у текста ошибки. Фокус — `el.focus()` у первого невалидного.',
  ],
  walkthrough: {
    steps: [
      { title: 'Браузер уже умеет валидировать', text: 'Атрибуты `required`, `type="email"`, `minLength` включают встроенную проверку (Constraint Validation API). У каждого поля появляется `validity` с флагами. Нам не нужно писать регулярку для email.' },
      { title: 'Отключаем стандартные пузыри', text: '`noValidate` на форме отключает браузерные всплывашки (их нельзя стилизовать и перевести), но флаги `validity` продолжают работать. Мы показываем свои сообщения.', code: '<form noValidate onSubmit={handleSubmit}>' },
      { title: 'Собираем ошибки', text: 'При отправке обходим `form.elements` и для каждого невалидного поля переводим флаг в понятный текст.', code: "for (const el of form.elements) {\n  if (el.name && !el.validity.valid) next[el.name] = messageFor(el);\n}" },
      { title: 'Связываем ошибку с полем', text: 'Скринридер должен прочитать ошибку вместе с полем. `aria-invalid` говорит «поле с ошибкой», `aria-describedby` указывает на текст ошибки.', code: '<input aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} />\n{error && <p id={errorId}>{error}</p>}' },
      { title: 'Фокус на первую ошибку', text: 'Пользователь с клавиатурой или скринридером не увидит красную надпись внизу формы. Перенос фокуса сразу приводит его к проблеме.', code: 'firstInvalid.focus();' },
    ],
    mistakes: [
      'Писать свои регулярки для email и длины вместо атрибутов — браузер уже это умеет.',
      'Показывать ошибку только цветом рамки — её не увидят дальтоники и скринридеры.',
      'Оставить `aria-invalid="false"` на всех полях — проще не ставить атрибут, пока ошибки нет.',
    ],
  },
});

export const miniRegister = exercise({
  id: 'mini-use-form',
  title: 'Мини React Hook Form: register без рендеров',
  env: 'react',
  level: 'S',
  starter: `
import { useRef, useState } from 'react';

// const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues })
// register(name, rules) → props для <input>: { name, defaultValue, onChange, ref }
//   rules: required: 'сообщение', minLength: { value, message }, pattern: { value: RegExp, message },
//          validate: (value, allValues) => true | 'сообщение'
// - ввод НЕ перерисовывает форму: значения хранятся в ref
// - handleSubmit(onValid)(event): preventDefault, проверка всех полей; ошибки → errors, иначе onValid(values)
// - после первой отправки поле перепроверяется при каждом вводе (ошибка исчезает, как только исправлено);
//   перерисовка — только если ошибка поля изменилась
// - errors.<name> = { type, message }
function useForm({ defaultValues = {} } = {}) {
  const [values, setValues] = useState(defaultValues);
  return {
    register: (name) => ({
      name,
      value: values[name] ?? '',
      onChange: (e) => setValues({ ...values, [name]: e.target.value }),
    }),
    handleSubmit: (onValid) => (e) => {
      e.preventDefault();
      onValid(values);
    },
    formState: { errors: {} },
  };
}
`,
  solution: `
import { useRef, useState } from 'react';

function check(value, rules, all) {
  if (rules.required && value === '') {
    return { type: 'required', message: typeof rules.required === 'string' ? rules.required : 'Обязательное поле' };
  }
  if (rules.minLength && value.length < rules.minLength.value) return { type: 'minLength', message: rules.minLength.message };
  if (rules.pattern && value !== '' && !rules.pattern.value.test(value)) return { type: 'pattern', message: rules.pattern.message };
  if (rules.validate) {
    const result = rules.validate(value, all);
    if (result !== true) return { type: 'validate', message: result || 'Неверное значение' };
  }
  return undefined;
}

function useForm({ defaultValues = {} } = {}) {
  const values = useRef({ ...defaultValues });
  const rules = useRef({});
  const submitted = useRef(false);
  const [errors, setErrorsState] = useState({});
  // Копия ошибок в ref: сравниваем до setState, чтобы не будить React зря
  const errorsRef = useRef(errors);
  const setErrors = (next) => {
    errorsRef.current = next;
    setErrorsState(next);
  };

  const validate = (name) => check(values.current[name] ?? '', rules.current[name] ?? {}, values.current);

  const setFieldError = (name, error) => {
    const prev = errorsRef.current;
    if (prev[name]?.message === error?.message) return; // та же ошибка — рендер не нужен
    const next = { ...prev };
    if (error) next[name] = error;
    else delete next[name];
    setErrors(next);
  };

  const register = (name, fieldRules = {}) => {
    rules.current[name] = fieldRules;
    if (values.current[name] === undefined) values.current[name] = '';
    return {
      name,
      defaultValue: defaultValues[name],
      onChange: (e) => {
        values.current[name] = e.target.value;
        if (submitted.current) setFieldError(name, validate(name));
      },
      ref: () => {},
    };
  };

  const handleSubmit = (onValid) => (e) => {
    e?.preventDefault();
    submitted.current = true;
    const next = {};
    for (const name of Object.keys(rules.current)) {
      const error = validate(name);
      if (error) next[name] = error;
    }
    setErrors(next);
    if (Object.keys(next).length === 0) onValid({ ...values.current });
  };

  return { register, handleSubmit, formState: { errors } };
}
`,
  tests: `
let renders = 0;
function Signup({ onValid }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { city: 'Казань' } });
  renders++;
  return (
    <form onSubmit={handleSubmit(onValid)} noValidate>
      <label>Имя <input {...register('name', { required: 'Введите имя', minLength: { value: 2, message: 'Минимум 2 буквы' } })} /></label>
      {errors.name && <p role="alert">{errors.name.message}</p>}
      <label>Email <input {...register('email', { pattern: { value: /@/, message: 'Нужен @' } })} /></label>
      {errors.email && <p role="alert">{errors.email.message}</p>}
      <label>Город <input {...register('city', { validate: (v) => v !== 'Атлантида' || 'Такого города нет' })} /></label>
      {errors.city && <p role="alert">{errors.city.message}</p>}
      <button>Отправить</button>
    </form>
  );
}
beforeEach(() => {
  renders = 0;
});

it('ввод не перерисовывает форму', async () => {
  render(<Signup onValid={() => {}} />);
  await userEvent.setup().type(screen.getByLabelText('Имя'), 'Анна');
  expect(renders).toBe(1);
  expect(screen.getByLabelText('Город')).toHaveValue('Казань');
});
it('ошибки при отправке', async () => {
  const user = userEvent.setup();
  const onValid = vi.fn();
  render(<Signup onValid={onValid} />);
  await user.type(screen.getByLabelText('Email'), 'anna');
  await user.clear(screen.getByLabelText('Город'));
  await user.type(screen.getByLabelText('Город'), 'Атлантида');
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  const alerts = screen.getAllByRole('alert').map((a) => a.textContent);
  expect(alerts).toEqual(['Введите имя', 'Нужен @', 'Такого города нет']);
  expect(onValid).not.toHaveBeenCalled();
});
it('после отправки ошибка исчезает при исправлении', async () => {
  const user = userEvent.setup();
  render(<Signup onValid={() => {}} />);
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Введите имя');
  await user.type(screen.getByLabelText('Имя'), 'А');
  expect(screen.getByRole('alert')).toHaveTextContent('Минимум 2 буквы');
  const before = renders;
  await user.type(screen.getByLabelText('Имя'), 'н');
  expect(screen.queryByRole('alert')).toBeNull();
  await user.type(screen.getByLabelText('Имя'), 'на');
  expect(renders).toBe(before + 1);
});
it('валидные данные уходят в onValid', async () => {
  const user = userEvent.setup();
  const onValid = vi.fn();
  render(<Signup onValid={onValid} />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.type(screen.getByLabelText('Email'), 'a@b.ru');
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(onValid).toHaveBeenCalledWith({ name: 'Анна', email: 'a@b.ru', city: 'Казань' });
});
`,
  hints: [
    'Значения — в `useRef({ ...defaultValues })`. onChange записывает в ref и ничего не рендерит. Поле неконтролируемое: `defaultValue` вместо `value`.',
    'Правила тоже сохраняй в ref при каждом вызове register — handleSubmit пройдёт по ним все.',
    'Флаг «уже отправляли» в ref. После отправки onChange перепроверяет поле и вызывает setState, только если сообщение изменилось (сравнивай с копией ошибок в ref).',
  ],
  walkthrough: {
    steps: [
      { title: 'Поля неконтролируемые', text: 'Главная идея React Hook Form: браузер хранит значение в самом input, а мы только узнаём о нём. Поэтому `defaultValue`, а не `value`, и никакого state на каждое нажатие.', code: "return { name, defaultValue: defaultValues[name], onChange, ref };" },
      { title: 'Значения в ref', text: 'onChange записывает значение в объект внутри useRef. Запись в ref не вызывает рендер — форма из сотни полей не тормозит.', code: "onChange: (e) => {\n  values.current[name] = e.target.value;\n}" },
      { title: 'Правила запоминаем при регистрации', text: 'register вызывается каждый рендер, и правила могут измениться. Кладём их в ref — handleSubmit проверит все зарегистрированные поля.', code: 'rules.current[name] = fieldRules;' },
      { title: 'Проверка по порядку', text: 'Одна функция проходит правила по очереди и возвращает первую ошибку: required, minLength, pattern, validate. Пустое необязательное поле pattern не проверяет.', code: "if (rules.required && value === '') return { type: 'required', message: … };" },
      { title: 'Отправка', text: 'handleSubmit проверяет все поля, кладёт ошибки в state (это единственный рендер) и вызывает onValid только без ошибок. Флаг submitted включает живую перепроверку.', code: "submitted.current = true;\nsetErrors(next);\nif (Object.keys(next).length === 0) onValid({ ...values.current });" },
      { title: 'Живая перепроверка без лишних рендеров', text: 'После отправки каждый ввод перепроверяет поле. Если сообщение то же, вообще не вызываем setState. Текущие ошибки держим копией в ref, чтобы сравнить до вызова: даже `setState(prev => prev)` иногда стоит React одного вызова компонента.', code: 'const prev = errorsRef.current;\nif (prev[name]?.message === error?.message) return;' },
    ],
    mistakes: [
      '`value` + useState — каждая буква рендерит всю форму, как в левой половине визуализации.',
      'Всегда создавать новый объект errors — каждая буква снова рендерит форму, и пропадает смысл неконтролируемых полей.',
      'Проверять pattern у пустого необязательного поля — пользователь получит ошибку там, где ничего не обязан вводить.',
    ],
  },
});

export const rhfQuiz = quiz({
  id: 'rhf-watch',
  level: 'M',
  question: 'В форме на 50 полей нужно показывать под полем «Пароль» индикатор надёжности. Как не перерисовывать всю форму на каждую букву?',
  options: [
    { text: 'Вынести индикатор в отдельный компонент с useWatch({ name: "password" })', correct: true, explain: 'useWatch подписывает на одно поле и перерисовывает только компонент, где вызван. `watch()` в корне формы перерисовал бы всю форму.' },
    { text: 'Сделать поле пароля контролируемым через useState в корне формы', explain: 'Тогда каждая буква рендерит все 50 полей.' },
    { text: 'Обернуть форму в memo', explain: 'memo не поможет: рендер вызывает state самой формы.' },
  ],
});
