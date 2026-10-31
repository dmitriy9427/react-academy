import { exercise, quiz } from '../../src/data/types';

export const kindsQuiz = quiz({
  id: 'state-kinds',
  level: 'M',
  question: 'В приложении есть Redux. Где хранить ответ GET /orders, который показывают три страницы?',
  options: [
    {
      text: 'В кэше серверного состояния (TanStack Query или loader), а не в Redux',
      correct: true,
      explain: 'Ответ сервера — копия чужих данных. Ему нужны устаревание, повторный запрос при фокусе, дедупликация и инвалидация после мутаций. В Redux всё это придётся писать руками (или взять RTK Query — это тот же кэш серверного состояния, только поверх Redux).',
    },
    { text: 'В Redux: раз он есть, всё глобальное — туда', explain: 'Так рождаются слайсы `ordersLoading`, `ordersError`, `ordersFetchedAt` и самописная инвалидация.' },
    { text: 'В useState страницы и передавать дальше через props', explain: 'Три страницы — три копии и три запроса без общего кэша.' },
  ],
});

export const splitContext = exercise({
  id: 'split-context',
  title: 'Корзина без лишних рендеров',
  env: 'react',
  level: 'S',
  starter: `
import { createContext, useContext, useMemo, useState } from 'react';

// Хуки корзины:
// - useCartItems() → массив товаров
// - useCartActions() → { add(item), remove(item), clear() } — один и тот же объект между рендерами
// Компоненты, которые только вызывают действия (кнопка «В корзину» в каждой карточке каталога),
// не должны перерисовываться при изменении корзины.
const CartContext = createContext(null);

function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const add = (item) => setItems([...items, item]);
  const remove = (item) => setItems(items.filter((x) => x !== item));
  const clear = () => setItems([]);
  return <CartContext value={{ items, add, remove, clear }}>{children}</CartContext>;
}

function useCartItems() {
  return useContext(CartContext).items;
}

function useCartActions() {
  const { add, remove, clear } = useContext(CartContext);
  return { add, remove, clear };
}
`,
  solution: `
import { createContext, useContext, useMemo, useState } from 'react';

const ItemsContext = createContext(null);
const ActionsContext = createContext(null);

function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  // Функциональные обновления: действиям не нужен текущий items — значит, их можно создать один раз
  const actions = useMemo(
    () => ({
      add: (item) => setItems((xs) => [...xs, item]),
      remove: (item) => setItems((xs) => xs.filter((x) => x !== item)),
      clear: () => setItems([]),
    }),
    [],
  );
  return (
    <ActionsContext value={actions}>
      <ItemsContext value={items}>{children}</ItemsContext>
    </ActionsContext>
  );
}

function useCartItems() {
  const items = useContext(ItemsContext);
  if (items === null) throw new Error('useCartItems вне CartProvider');
  return items;
}

function useCartActions() {
  const actions = useContext(ActionsContext);
  if (actions === null) throw new Error('useCartActions вне CartProvider');
  return actions;
}
`,
  tests: `
let buttonRenders = 0;
function AddButton({ item }) {
  const { add } = useCartActions();
  buttonRenders++;
  return <button onClick={() => add(item)}>В корзину: {item}</button>;
}
function ClearButton() {
  const { clear } = useCartActions();
  return <button onClick={clear}>Очистить</button>;
}
function Badge() {
  const items = useCartItems();
  return <p>Товаров: {items.length}</p>;
}
const ui = (
  <CartProvider>
    <AddButton item="🍎" />
    <AddButton item="🍌" />
    <ClearButton />
    <Badge />
  </CartProvider>
);

beforeEach(() => {
  buttonRenders = 0;
});

it('действия меняют корзину', async () => {
  const user = userEvent.setup();
  render(ui);
  await user.click(screen.getByRole('button', { name: 'В корзину: 🍎' }));
  await user.click(screen.getByRole('button', { name: 'В корзину: 🍌' }));
  expect(screen.getByText('Товаров: 2')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(screen.getByText('Товаров: 0')).toBeInTheDocument();
});
it('кнопки не перерисовываются при изменении корзины', async () => {
  const user = userEvent.setup();
  render(ui);
  expect(buttonRenders).toBe(2);
  await user.click(screen.getByRole('button', { name: 'В корзину: 🍎' }));
  await user.click(screen.getByRole('button', { name: 'В корзину: 🍎' }));
  expect(screen.getByText('Товаров: 2')).toBeInTheDocument();
  expect(buttonRenders).toBe(2);
});
it('объект действий стабилен', async () => {
  const seen = [];
  function Probe() {
    seen.push(useCartActions());
    useCartItems();
    return null;
  }
  render(
    <CartProvider>
      <Probe />
      <AddButton item="🍐" />
    </CartProvider>,
  );
  await userEvent.setup().click(screen.getByRole('button', { name: 'В корзину: 🍐' }));
  expect(seen.length).toBe(2);
  expect(seen[1]).toBe(seen[0]);
});
`,
  walkthrough: {
    steps: [
      { title: "Почему кнопки перерисовываются", text: "В value лежит литерал `{ items, add, remove, clear }` — новый объект на каждый рендер провайдера. React сравнивает value по ссылке, видит «изменилось» и будит **всех** потребителей, даже тех, кому нужен только `add`." },
      { title: "Делим по частоте изменений", text: "Данные меняются часто, действия — никогда. Кладём их в два разных контекста. Кнопки читают только ActionsContext и не узнают об изменении items.", code: `<ActionsContext value={actions}>
  <ItemsContext value={items}>{children}</ItemsContext>
</ActionsContext>` },
      { title: "Делаем действия стабильными", text: "Если действие читает `items` из замыкания, его придётся пересоздавать при каждом изменении. Функциональное обновление `setItems(xs => …)` получает актуальный массив от React, поэтому действия можно создать один раз.", code: `const actions = useMemo(() => ({
  add: (item) => setItems((xs) => [...xs, item]),
  remove: (item) => setItems((xs) => xs.filter((x) => x !== item)),
  clear: () => setItems([]),
}), []);` },
      { title: "Хуки-аксессоры", text: "Компоненты не знают, сколько у нас контекстов: они вызывают `useCartItems()` и `useCartActions()`. Структуру провайдера можно менять, не трогая потребителей. Проверка на null даёт понятную ошибку вне провайдера." },
    ],
    mistakes: [
      "Обернуть value в useMemo с зависимостью `[items]` — объект всё равно меняется вместе с items, кнопки всё равно просыпаются.",
      "`memo(AddButton)` — не поможет: изменение контекста перерисовывает потребителя в обход memo.",
      "Действия, которые читают `items` напрямую, внутри `useMemo(..., [])` — устаревшее замыкание, корзина будет терять товары.",
    ],
  },
  hints: [
    'Пока items и действия лежат в одном value, любой потребитель просыпается при каждом изменении items.',
    'Раздели на два контекста: ItemsContext (меняется) и ActionsContext (стабилен).',
    'Чтобы действия были стабильными, им не должен быть нужен текущий items: `setItems((xs) => [...xs, item])`, а объект — в `useMemo(..., [])`.',
  ],
});

export const contextQuiz = quiz({
  id: 'context-selector',
  level: 'S',
  question: 'Как подписаться только на `user.name` из большого контекста, чтобы не перерисовываться от других полей?',
  options: [
    { text: 'Стандартными средствами — никак: useContext/use будит при любом новом value', correct: true, explain: 'Селекторов у контекста нет (RFC useContextSelector так и не приняли). Варианты: разделить контекст, вынести тяжёлую часть в memo-ребёнка, либо держать в контексте стабильный стор и подписываться селектором через useSyncExternalStore — так устроены Zustand-провайдеры и react-redux.' },
    { text: 'useMemo(() => ctx.user.name, [ctx.user.name])', explain: 'useMemo не остановит рендер: компонент уже перерисовывается, раз прочитал контекст.' },
    { text: 'Обернуть компонент в memo', explain: 'memo сравнивает props, а изменение контекста перерисует компонент в обход memo.' },
  ],
});
