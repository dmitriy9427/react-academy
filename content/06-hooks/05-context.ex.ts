import { exercise, quiz } from '../../src/data/types';

export const providerValueQuiz = quiz({
  id: 'context-provider-value',
  level: 'J',
  question: 'Что получит `Button` из `useContext(ThemeContext)`?',
  code: `const ThemeContext = createContext('light');

function Button() {
  const theme = useContext(ThemeContext);
  return <button>{String(theme)}</button>;
}

function App() {
  return (
    <ThemeContext value="dark">
      <ThemeContext value={undefined}>
        <Button />
      </ThemeContext>
    </ThemeContext>
  );
}`,
  options: [
    { text: '`undefined` (кнопка с текстом «undefined»)', correct: true, explain: 'Ближайший провайдер — внутренний, и его `value` равно `undefined`. Значение по умолчанию (`light`) работает только когда провайдера над компонентом нет совсем.' },
    { text: '`light`', explain: 'Значение по умолчанию берётся, только если провайдера нет вообще. Здесь он есть.' },
    { text: '`dark`', explain: 'Внешний провайдер перекрыт внутренним: побеждает ближайший.' },
  ],
});

export const contextRerender = quiz({
  id: 'context-rerender',
  level: 'M',
  question: 'В провайдер передаётся `value={{ user, setUser }}`. Что не так?',
  options: [
    { text: 'Объект создаётся заново на каждом рендере провайдера — все потребители перерендерятся, даже если user не менялся', correct: true, explain: 'React сравнивает value через Object.is. Стабилизируй через useMemo или раздели контекст на «данные» и «действия».' },
    { text: 'В контекст нельзя класть функции', explain: 'Можно. Проблема в ссылке на объект.' },
    { text: 'Ничего, React сравнит объект глубоко', explain: 'Глубокого сравнения нет.' },
  ],
});

export const contextVsState = quiz({
  id: 'context-vs-store',
  level: 'M',
  question: 'Подходит ли контекст для часто меняющегося глобального состояния (например, позиции курсора или большого списка с фильтрами)?',
  options: [
    { text: 'Не очень: при каждом изменении value перерендерятся все потребители, выборочно подписаться на часть значения нельзя', correct: true, explain: 'Контекст — механизм **передачи** значения сквозь дерево, а не стор. Для частых обновлений с селекторами берут Zustand, Jotai, Redux (они подписываются через useSyncExternalStore).' },
    { text: 'Да, контекст оптимизирован для этого', explain: 'Селекторов у useContext нет.' },
  ],
});

export const themeProvider = exercise({
  id: 'theme-provider',
  title: 'ThemeProvider и хук useTheme',
  env: 'react',
  level: 'M',
  starter: `
import { createContext, useContext, useState } from 'react';

// Сделай:
// - ThemeProvider({ children, initial = 'light' }) — хранит тему
// - useTheme() — возвращает { theme, toggle }; вне провайдера бросает
//   Error('useTheme должен использоваться внутри ThemeProvider')
// - ThemeButton — кнопка с текстом «Тема: light» / «Тема: dark», по клику переключает
export function ThemeProvider({ children }) {
  return children;
}
export function useTheme() {
  return { theme: 'light', toggle() {} };
}
export function ThemeButton() {
  const { theme, toggle } = useTheme();
  return <button onClick={toggle}>Тема: {theme}</button>;
}
`,
  solution: `
import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children, initial = 'light' }) {
  const [theme, setTheme] = useState(initial);
  const toggle = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);
  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme должен использоваться внутри ThemeProvider');
  return ctx;
}

export function ThemeButton() {
  const { theme, toggle } = useTheme();
  return <button onClick={toggle}>Тема: {theme}</button>;
}
`,
  tests: `
it('переключает тему', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <ThemeButton />
    </ThemeProvider>,
  );
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('Тема: dark');
});
it('initial', () => {
  render(
    <ThemeProvider initial="dark">
      <ThemeButton />
    </ThemeProvider>,
  );
  expect(screen.getByRole('button').textContent).toBe('Тема: dark');
});
it('кнопки делят одну тему', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <ThemeButton />
      <ThemeButton />
    </ThemeProvider>,
  );
  await user.click(screen.getAllByRole('button')[0]);
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Тема: dark', 'Тема: dark']);
});
it('ошибка вне провайдера', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    expect(() => renderHook(() => useTheme())).toThrow('внутри ThemeProvider');
  } finally {
    spy.mockRestore();
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Создай контекст', text: 'Значение по умолчанию — `null`: оно значит «провайдера нет». Сам контекст не экспортируем: снаружи видны только провайдер и хук.', code: `const ThemeContext = createContext(null);` },
      { title: 'Провайдер хранит state', text: 'Тема лежит в `useState(initial)`, переключатель меняет её функциональным обновлением (так он не зависит от текущего значения и остаётся стабильным).', code: `const [theme, setTheme] = useState(initial);\nconst toggle = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);` },
      { title: 'Стабилизируй value', text: 'Объект `{ theme, toggle }` оборачиваем в `useMemo`, иначе все потребители перерисуются при любом рендере провайдера.', code: `const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);\nreturn <ThemeContext value={value}>{children}</ThemeContext>;` },
      { title: 'Хук с проверкой', text: 'Если контекст вернул `null`, провайдера над компонентом нет — бросаем ошибку с понятным текстом.', code: `if (!ctx) throw new Error('useTheme должен использоваться внутри ThemeProvider');` },
    ],
    mistakes: [
      'Передать в `value` литерал `{{ theme, toggle }}` без `useMemo`: работает, но лишние рендеры у всех потребителей.',
      'Положить в `createContext` объект-заглушку вместо `null`: проверка «провайдера нет» перестаёт работать, ошибки не будет.',
      'Экспортировать сам контекст и читать его напрямую в компонентах: забытый провайдер даст `null` без внятной ошибки.',
    ],
  },
  hints: [
    '`createContext(null)` — значение по умолчанию null поможет обнаружить отсутствие провайдера.',
    'В React 19 провайдер — это сам контекст: `<ThemeContext value={...}>`.',
    'Мемоизируй value через `useMemo`, а toggle — через `useCallback` с функциональным обновлением.',
  ],
});

export const missingProvider = exercise({
  id: 'context-missing-provider',
  title: 'Хук useSettings с понятной ошибкой',
  env: 'react',
  level: 'J',
  starter: `
import { createContext, useContext } from 'react';

const SettingsContext = createContext(null);

export function SettingsProvider({ children, settings }) {
  return <SettingsContext value={settings}>{children}</SettingsContext>;
}

// Сейчас вне провайдера хук молча возвращает null.
// Сделай: если провайдера нет — бросить Error('useSettings нужен SettingsProvider').
export function useSettings() {
  return useContext(SettingsContext);
}
`,
  solution: `
import { createContext, useContext } from 'react';

const SettingsContext = createContext(null);

export function SettingsProvider({ children, settings }) {
  return <SettingsContext value={settings}>{children}</SettingsContext>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (ctx === null) throw new Error('useSettings нужен SettingsProvider');
  return ctx;
}
`,
  tests: `
it('внутри провайдера возвращает настройки', () => {
  const settings = { lang: 'ru' };
  const { result } = renderHook(() => useSettings(), {
    wrapper: ({ children }) => <SettingsProvider settings={settings}>{children}</SettingsProvider>,
  });
  expect(result.current).toBe(settings);
});
it('вне провайдера бросает понятную ошибку', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    expect(() => renderHook(() => useSettings())).toThrow('useSettings нужен SettingsProvider');
  } finally {
    spy.mockRestore();
  }
});
it('пустая, но настоящая настройка не считается отсутствием провайдера', () => {
  const settings = {};
  const { result } = renderHook(() => useSettings(), {
    wrapper: ({ children }) => <SettingsProvider settings={settings}>{children}</SettingsProvider>,
  });
  expect(result.current).toBe(settings);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что сейчас не так', text: 'Вне провайдера `useContext` возвращает значение по умолчанию — здесь `null`. Компонент получит `null` и упадёт в другом месте с «Cannot read properties of null».' },
      { title: 'Читаем в переменную', text: 'Результат `useContext` сохраняем, чтобы его проверить.', code: `const ctx = useContext(SettingsContext);` },
      { title: 'Проверка и ошибка', text: 'Сравниваем именно с `null`: `{}` (пустой объект) — настоящее значение, а не «провайдера нет».', code: `if (ctx === null) throw new Error('useSettings нужен SettingsProvider');\nreturn ctx;` },
    ],
    mistakes: [
      'Проверять `if (!ctx)`: сработает и на `0`, пустую строку, `false`, если когда-нибудь положишь их в контекст, и ошибка вылетит зря.',
      'Бросать ошибку в провайдере, а не в хуке: у провайдера нет способа узнать, что потребитель вне его.',
    ],
  },
  hints: [
    '`createContext(null)` уже даёт `null` вне провайдера — осталось проверить его в хуке.',
    'Бросай ошибку через `throw new Error(...)` с точным текстом из заготовки.',
  ],
});

export const valueObjectBug = exercise({
  id: 'context-value-object-bug',
  title: 'Профиль перерисовывается от чужого счётчика',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { createContext, useContext, useState } from 'react';

let profileRenders = 0; // не удаляй — по нему тесты считают рендеры

const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const [user, setUser] = useState('Аня');
  const [clicks, setClicks] = useState(0);

  // Клик по счётчику перерисовывает Profile, хотя пользователь не менялся. Почини.
  return (
    <AuthContext value={{ user, setUser }}>
      <button onClick={() => setClicks(clicks + 1)}>Клики: {clicks}</button>
      {children}
    </AuthContext>
  );
}

function Profile() {
  profileRenders++;
  const { user, setUser } = useContext(AuthContext);
  return (
    <div>
      <p>Пользователь: {user}</p>
      <button onClick={() => setUser('Борис')}>Сменить</button>
    </div>
  );
}

export default function Page() {
  return (
    <AuthProvider>
      <Profile />
    </AuthProvider>
  );
}
`,
  solution: `
import { createContext, useContext, useMemo, useState } from 'react';

let profileRenders = 0;

const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const [user, setUser] = useState('Аня');
  const [clicks, setClicks] = useState(0);

  // setUser стабильна, поэтому в зависимостях только user
  const value = useMemo(() => ({ user, setUser }), [user]);

  return (
    <AuthContext value={value}>
      <button onClick={() => setClicks(clicks + 1)}>Клики: {clicks}</button>
      {children}
    </AuthContext>
  );
}

function Profile() {
  profileRenders++;
  const { user, setUser } = useContext(AuthContext);
  return (
    <div>
      <p>Пользователь: {user}</p>
      <button onClick={() => setUser('Борис')}>Сменить</button>
    </div>
  );
}

export default function Page() {
  return (
    <AuthProvider>
      <Profile />
    </AuthProvider>
  );
}
`,
  tests: `
it('показывает пользователя и меняет его', async () => {
  const user = userEvent.setup();
  render(<Page />);
  expect(screen.getByText('Пользователь: Аня')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Сменить' }));
  expect(screen.getByText('Пользователь: Борис')).toBeTruthy();
});
it('счётчик провайдера работает', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(screen.getByRole('button', { name: /Клики/ }));
  expect(screen.getByRole('button', { name: 'Клики: 1' })).toBeTruthy();
});
it('клик по счётчику не перерисовывает Profile', async () => {
  const user = userEvent.setup();
  render(<Page />);
  profileRenders = 0;
  await user.click(screen.getByRole('button', { name: /Клики/ }));
  await user.click(screen.getByRole('button', { name: /Клики/ }));
  expect(profileRenders).toBe(0);
});
it('смена пользователя перерисовывает Profile ровно один раз', async () => {
  const user = userEvent.setup();
  render(<Page />);
  profileRenders = 0;
  await user.click(screen.getByRole('button', { name: 'Сменить' }));
  expect(profileRenders).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Кого перерисовывает клик', text: 'Клик меняет state `clicks` в `AuthProvider`, и провайдер вызывается заново. `Profile` приходит как `children` извне, поэтому сам по себе не перерисовывается. Но он читает контекст, а значит, смотрит на `value`.' },
      { title: 'Что с value', text: '`{ user, setUser }` — литерал объекта: на каждом вызове `AuthProvider` создаётся новая ссылка. `Object.is(старый, новый)` ложь, React решает «контекст изменился» и перерисовывает `Profile`.' },
      { title: 'Стабилизируй', text: '`useMemo` вернёт тот же объект, пока `user` не меняется. `setUser` из `useState` стабильна, её в зависимости писать не нужно.', code: `const value = useMemo(() => ({ user, setUser }), [user]);` },
      { title: 'Проверь обратное', text: 'Смена пользователя по-прежнему должна перерисовывать `Profile` — один раз. Тест это проверяет: оптимизация не должна «заморозить» данные.' },
    ],
    mistakes: [
      'Обернуть `Profile` в `memo`: контекст идёт мимо `memo`, ре-рендер останется.',
      'Поставить `[]` вместо `[user]` в зависимостях: объект замёрзнет с первым `user`, и смена пользователя не дойдёт до потребителей.',
      'Убрать счётчик из провайдера: условие задачи — починить `value`, а не прятать причину.',
    ],
  },
  hints: [
    'Что создаётся заново при каждом вызове `AuthProvider` и попадает в `value`?',
    'Нужна стабильная ссылка на объект, пока `user` тот же: `useMemo`.',
  ],
});

export const splitActions = exercise({
  id: 'context-split-actions',
  title: '🔧 Раздели контекст на данные и действия',
  env: 'react',
  level: 'S',
  starter: `
import { createContext, useContext, useState } from 'react';

let incRenders = 0; // не удаляй — по нему тесты считают рендеры кнопки

// Один контекст: и число, и функция. Кнопка «+1» читает его целиком и
// перерисовывается при каждом изменении числа.
// Сделай два контекста: CountContext (число) и CountActionsContext (объект с inc).
// inc должен быть стабильным: useMemo с [] и функциональное обновление.
const CounterContext = createContext(null);

function CounterProvider({ children }) {
  const [count, setCount] = useState(0);
  return (
    <CounterContext value={{ count, inc: () => setCount(count + 1) }}>
      {children}
    </CounterContext>
  );
}

function Display() {
  const { count } = useContext(CounterContext);
  return <p>Число: {count}</p>;
}

function IncButton() {
  incRenders++;
  const { inc } = useContext(CounterContext);
  return <button onClick={inc}>+1</button>;
}

export default function App() {
  return (
    <CounterProvider>
      <Display />
      <IncButton />
    </CounterProvider>
  );
}
`,
  solution: `
import { createContext, useContext, useMemo, useState } from 'react';

let incRenders = 0;

const CountContext = createContext(0);
const CountActionsContext = createContext(null);

function CounterProvider({ children }) {
  const [count, setCount] = useState(0);
  const actions = useMemo(() => ({ inc: () => setCount((c) => c + 1) }), []);
  return (
    <CountContext value={count}>
      <CountActionsContext value={actions}>{children}</CountActionsContext>
    </CountContext>
  );
}

function Display() {
  const count = useContext(CountContext);
  return <p>Число: {count}</p>;
}

function IncButton() {
  incRenders++;
  const { inc } = useContext(CountActionsContext);
  return <button onClick={inc}>+1</button>;
}

export default function App() {
  return (
    <CounterProvider>
      <Display />
      <IncButton />
    </CounterProvider>
  );
}
`,
  tests: `
it('показывает число и увеличивает', async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(screen.getByText('Число: 0')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: '+1' }));
  await user.click(screen.getByRole('button', { name: '+1' }));
  expect(screen.getByText('Число: 2')).toBeTruthy();
});
it('кнопка «+1» не перерисовывается при смене числа', async () => {
  const user = userEvent.setup();
  render(<App />);
  incRenders = 0;
  await user.click(screen.getByRole('button', { name: '+1' }));
  await user.click(screen.getByRole('button', { name: '+1' }));
  await user.click(screen.getByRole('button', { name: '+1' }));
  expect(incRenders).toBe(0);
  expect(screen.getByText('Число: 3')).toBeTruthy();
});
it('подряд идущие клики не теряются (inc не замыкает старое число)', async () => {
  const user = userEvent.setup();
  render(<App />);
  for (let i = 0; i < 5; i++) await user.click(screen.getByRole('button', { name: '+1' }));
  expect(screen.getByText('Число: 5')).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      { title: 'Чем плох один контекст', text: 'В одном объекте лежат `count` (меняется) и `inc` (должна быть неизменной). Кнопке нужна только `inc`, но `useContext` отдаёт весь объект и не умеет выбирать поле. Новое число = новый объект = перерисовка всех читающих.' },
      { title: 'Два контекста', text: 'Число — в `CountContext`, функции — в `CountActionsContext`. Читающие только действия подписываются на второй, который не меняется.', code: `const CountContext = createContext(0);\nconst CountActionsContext = createContext(null);` },
      { title: 'Стабильные действия', text: 'Объект действий создаём `useMemo` с пустым массивом, а внутри `inc` не читаем `count` из замыкания, а используем функциональное обновление: `setCount((c) => c + 1)`.', code: `const actions = useMemo(() => ({ inc: () => setCount((c) => c + 1) }), []);` },
      { title: 'Вложи провайдеры', text: 'Один провайдер внутри другого, `children` — в самом внутреннем. Потребители подписываются каждый на свой.', code: `<CountContext value={count}>\n  <CountActionsContext value={actions}>{children}</CountActionsContext>\n</CountContext>` },
    ],
    mistakes: [
      'Оставить `inc: () => setCount(count + 1)` в `useMemo` с `[]`: функция замкнёт нулевое `count`, и число навсегда застрянет на 1.',
      'Поставить `count` в зависимости `useMemo` для действий: объект пересоздаётся при каждом клике, и разделение теряет смысл.',
      'Обернуть `IncButton` в `memo`: контекст идёт мимо него, а нужный эффект даёт именно разделение.',
    ],
  },
  hints: [
    'Нужны два `createContext`: один для числа, другой для функций.',
    'Объект действий — `useMemo(() => ({ inc }), [])`; чтобы `inc` не зависела от `count`, используй `setCount((c) => c + 1)`.',
    'Вложи `CountActionsContext` внутрь `CountContext` и положи `children` в самый внутренний провайдер.',
  ],
});
