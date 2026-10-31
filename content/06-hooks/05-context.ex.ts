import { exercise, quiz } from '../../src/data/types';

export const contextRerender = quiz({
  id: 'context-rerender',
  question: 'В провайдер передаётся `value={{ user, setUser }}`. Что не так?',
  options: [
    { text: 'Объект создаётся заново на каждом рендере провайдера — все потребители перерендерятся, даже если user не менялся', correct: true, explain: 'React сравнивает value через Object.is. Стабилизируй через useMemo или раздели контекст на «данные» и «действия».' },
    { text: 'В контекст нельзя класть функции', explain: 'Можно. Проблема в ссылке на объект.' },
    { text: 'Ничего, React сравнит объект глубоко', explain: 'Глубокого сравнения нет.' },
  ],
});

export const contextVsState = quiz({
  id: 'context-vs-store',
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
  hints: [
    '`createContext(null)` — значение по умолчанию null поможет обнаружить отсутствие провайдера.',
    'В React 19 провайдер — это сам контекст: `<ThemeContext value={...}>`.',
    'Мемоизируй value через `useMemo`, а toggle — через `useCallback` с функциональным обновлением.',
  ],
});
