import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const customRender = exercise({
  id: 'render-with-providers',
  title: 'Кастомный render с провайдерами',
  env: 'react',
  level: 'M',
  starter: `
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// ThemeContext и AuthContext объявлены в тестах (как в приложении — в своих модулях).
// renderWithProviders(ui, { theme = 'light', currentUser = null, ...renderOptions } = {}) →
//   { ...всё, что вернул render, user: userEvent.setup() }
// Провайдеры должны сохраняться и при rerender — поэтому оборачивай через опцию wrapper, а не руками.
export function renderWithProviders(ui, options = {}) {
  return render(
    <ThemeContext.Provider value={options.theme}>
      <AuthContext.Provider value={options.currentUser}>{ui}</AuthContext.Provider>
    </ThemeContext.Provider>,
  );
}
`,
  solution: `
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

export function renderWithProviders(ui, { theme = 'light', currentUser = null, ...renderOptions } = {}) {
  function Providers({ children }) {
    return (
      <ThemeContext.Provider value={theme}>
        <AuthContext.Provider value={currentUser}>{children}</AuthContext.Provider>
      </ThemeContext.Provider>
    );
  }
  return { ...render(ui, { wrapper: Providers, ...renderOptions }), user: userEvent.setup() };
}
`,
  tests: `
const { createContext, useContext, useState } = require('react');
const ThemeContext = createContext('light');
const AuthContext = createContext(null);

function Header({ title = 'Главная' }) {
  const theme = useContext(ThemeContext);
  const user = useContext(AuthContext);
  return (
    <header data-theme={theme}>
      <h1>{title}</h1>
      <span>{user ? 'Привет, ' + user.name : 'Гость'}</span>
    </header>
  );
}

it('значения по умолчанию', () => {
  renderWithProviders(<Header />);
  expect(screen.getByRole('banner')).toHaveAttribute('data-theme', 'light');
  expect(screen.getByText('Гость')).toBeInTheDocument();
});
it('передаёт тему и пользователя', () => {
  renderWithProviders(<Header />, { theme: 'dark', currentUser: { name: 'Ann' } });
  expect(screen.getByRole('banner')).toHaveAttribute('data-theme', 'dark');
  expect(screen.getByText('Привет, Ann')).toBeInTheDocument();
});
it('rerender сохраняет провайдеры', () => {
  const { rerender } = renderWithProviders(<Header />, { currentUser: { name: 'Ann' } });
  rerender(<Header title="Профиль" />);
  expect(screen.getByRole('heading', { name: 'Профиль' })).toBeInTheDocument();
  expect(screen.getByText('Привет, Ann')).toBeInTheDocument();
});
it('возвращает user-event', async () => {
  function Counter() {
    const [n, setN] = useState(0);
    return <button onClick={() => setN(n + 1)}>Нажато {n}</button>;
  }
  const { user } = renderWithProviders(<Counter />);
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('button')).toHaveTextContent('Нажато 1');
});
`,
  hints: [
    'Опция `wrapper` у render принимает компонент `({ children }) => …` — RTL применяет его и при rerender.',
    'Разбери опции с умолчаниями: `{ theme = "light", currentUser = null, ...renderOptions } = {}`.',
    'Верни `{ ...render(ui, { wrapper, ...renderOptions }), user: userEvent.setup() }`.',
  ],
});

export const dialogTests = exercise({
  id: 'confirm-dialog-tests',
  title: 'Тест модального окна',
  env: 'react',
  level: 'S',
  starter: `
// <DeleteFile onConfirm={fn} /> — кнопка «Удалить файл». По клику открывается модальное окно
// (портал в document.body): role="dialog" с именем «Удалить файл?», кнопки «Отмена» и «Удалить».
//   - при открытии фокус переходит внутрь окна (на «Отмена» — безопасный выбор)
//   - «Отмена» и Escape закрывают окно, onConfirm НЕ вызывается
//   - «Удалить» вызывает onConfirm один раз и закрывает окно
// Напиши тест.
async function testDeleteFile(DeleteFile) {
  const onConfirm = vi.fn();
  render(<DeleteFile onConfirm={onConfirm} />);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Удалить файл' }));
  await userEvent.setup().click(screen.getByRole('button', { name: 'Удалить' }));
}
`,
  solution: `
async function testDeleteFile(DeleteFile) {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<DeleteFile onConfirm={onConfirm} />);
  const open = () => user.click(screen.getByRole('button', { name: 'Удалить файл' }));

  // открытие: доступное имя окна и фокус внутри
  await open();
  const dialog = screen.getByRole('dialog', { name: 'Удалить файл?' });
  expect(within(dialog).getByRole('button', { name: 'Отмена' })).toHaveFocus();

  // Отмена
  await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  // Escape
  await open();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(onConfirm).not.toHaveBeenCalled();

  // подтверждение
  await open();
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Удалить' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
}
`,
  tests: mutationTests({
    react: true,
    fn: 'testDeleteFile',
    setup: `
const { useEffect, useId, useRef, useState } = require('react');
const { createPortal } = require('react-dom');

const makeDialog = (bug = '') =>
  function DeleteFile({ onConfirm }) {
    const [open, setOpen] = useState(false);
    const cancelRef = useRef(null);
    const titleId = useId();
    useEffect(() => {
      if (!open) return;
      if (bug !== 'no-focus') cancelRef.current?.focus();
      const onKey = (e) => e.key === 'Escape' && bug !== 'no-escape' && setOpen(false);
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [open]);
    return (
      <>
        <button onClick={() => setOpen(true)}>Удалить файл</button>
        {open &&
          createPortal(
            <div role={bug === 'no-role' ? undefined : 'dialog'} aria-modal="true" aria-labelledby={titleId}>
              <h2 id={titleId}>Удалить файл?</h2>
              <button
                ref={cancelRef}
                onClick={() => {
                  if (bug === 'cancel-confirms') onConfirm();
                  setOpen(false);
                }}
              >
                Отмена
              </button>
              <button
                onClick={() => {
                  onConfirm();
                  if (bug !== 'stays-open') setOpen(false);
                }}
              >
                Удалить
              </button>
            </div>,
            document.body,
          )}
      </>
    );
  };

function NativeDialog({ onConfirm }) {
  const [open, setOpen] = useState(false);
  const cancel = useRef(null);
  useEffect(() => {
    if (open) cancel.current.focus();
  }, [open]);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>Удалить файл</button>
      {open &&
        createPortal(
          <section
            role="dialog"
            aria-label="Удалить файл?"
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          >
            <p>Файл будет удалён без возможности восстановления.</p>
            <button type="button" onClick={() => (onConfirm(), setOpen(false))}>Удалить</button>
            <button type="button" ref={cancel} onClick={() => setOpen(false)}>Отмена</button>
          </section>,
          document.body,
        )}
    </div>
  );
}
`,
    correct: [
      { name: 'Escape на document', impl: 'makeDialog()' },
      { name: 'Escape на окне, другой порядок кнопок', impl: 'NativeDialog' },
    ],
    mutants: [
      { name: 'нет роли dialog', impl: "makeDialog('no-role')" },
      { name: 'фокус не переходит в окно', impl: "makeDialog('no-focus')" },
      { name: 'Escape не закрывает', impl: "makeDialog('no-escape')" },
      { name: 'Отмена вызывает onConfirm', impl: "makeDialog('cancel-confirms')" },
      { name: 'после подтверждения окно не закрывается', impl: "makeDialog('stays-open')" },
    ],
  }),
  hints: [
    'Окно — в портале, но `screen` ищет по всему document.body. `getByRole("dialog", { name: "Удалить файл?" })` проверит и роль, и подпись.',
    'Фокус: `expect(кнопкаОтмена).toHaveFocus()`. Escape: `await user.keyboard("{Escape}")`.',
    'Три сценария закрытия: Отмена, Escape, Удалить. После каждого — `queryByRole("dialog")` не в документе; onConfirm — только после «Удалить».',
  ],
});

export const suspenseQuiz = quiz({
  id: 'error-boundary-test',
  question: 'Как протестировать, что ErrorBoundary показывает запасной UI?',
  options: [
    { text: 'Отрендерить внутри него компонент, который бросает ошибку при рендере, и проверить запасной UI. console.error на время теста заглушить шпионом — React логирует пойманные ошибки', correct: true, explain: 'const spy = vi.spyOn(console, "error").mockImplementation(() => {}); … spy.mockRestore(). Ошибку бросает тестовый компонент-«бомба»: function Bomb() { throw new Error("x") }.' },
    { text: 'Вызвать componentDidCatch вручную', explain: 'Это тест реализации; к тому же у функциональных границ ошибок (react-error-boundary) такого метода может не быть.' },
    { text: 'Ошибки рендера нельзя протестировать в jsdom', explain: 'Можно: React ловит их и в тестовой среде.' },
  ],
});
