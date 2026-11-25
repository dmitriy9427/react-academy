import { exercise, playground, quiz } from '../../src/data/types';

// Общая модель канбан-доски (повторяется в заготовках, чтобы каждая задача читалась сама по себе):
//   cards:   { [id]: { id, title, assignee } }       — словарь карточек
//   columns: { todo: [id…], doing: [id…], done: [id…] } — порядок карточек в колонках
//   filter:  null | 'Анна' | …                        — фильтр по исполнителю (состояние интерфейса)

export const boardStore = exercise({
  id: 'zustand-practice-board-store',
  title: 'Хранилище доски: create, set, get и сброс',
  level: 'M',
  env: 'react',
  starter: `
import { create } from 'zustand';

// Состояние доски:
//   cards   — словарь { [id]: { id, title, assignee } };
//   columns — id карточек по колонкам: { todo: [], doing: [], done: [] };
//   nextId  — id для следующей карточки (начинается с 1);
//   filter  — null (показать всех) или имя исполнителя.
// Действия (функции внутри состояния):
//   addCard(title, assignee) — новая карточка в КОНЕЦ колонки 'todo', id = nextId, потом nextId + 1; возвращает id;
//   removeCard(id)           — убрать карточку из cards и из ЛЮБОЙ колонки; если такой нет — ничего не менять;
//   setFilter(assignee)      — записать фильтр.
export const useBoard = create((set, get) => ({
  cards: {},
  columns: { todo: [], doing: [], done: [] },
  nextId: 1,
  filter: null,
}));

// Селектор: id карточек колонки, видимых под текущим фильтром. Порядок — как в колонке.
export const selectVisible = (state, column) => [];
`,
  solution: `
import { create } from 'zustand';

export const useBoard = create((set, get) => ({
  cards: {},
  columns: { todo: [], doing: [], done: [] },
  nextId: 1,
  filter: null,
  addCard: (title, assignee) => {
    const id = get().nextId;
    set((s) => ({
      cards: { ...s.cards, [id]: { id, title, assignee } },
      columns: { ...s.columns, todo: [...s.columns.todo, id] },
      nextId: id + 1,
    }));
    return id;
  },
  removeCard: (id) =>
    set((s) => {
      if (!s.cards[id]) return s;
      const { [id]: removed, ...cards } = s.cards;
      const columns = Object.fromEntries(
        Object.entries(s.columns).map(([name, ids]) => [name, ids.filter((x) => x !== id)]),
      );
      return { cards, columns };
    }),
  setFilter: (assignee) => set({ filter: assignee }),
}));

export const selectVisible = (state, column) =>
  state.columns[column].filter((id) => state.filter === null || state.cards[id].assignee === state.filter);
`,
  tests: `
beforeEach(() => {
  // Сброс: вернуть начальное состояние целиком (true — заменить, а не слить).
  useBoard.setState(useBoard.getInitialState(), true);
});

it('addCard кладёт карточку в конец todo и возвращает id', () => {
  const a = useBoard.getState().addCard('Сверстать шапку', 'Анна');
  const b = useBoard.getState().addCard('Написать тесты', 'Борис');
  expect([a, b]).toEqual([1, 2]);
  const s = useBoard.getState();
  expect(s.columns.todo).toEqual([1, 2]);
  expect(s.cards[2]).toEqual({ id: 2, title: 'Написать тесты', assignee: 'Борис' });
  expect(s.nextId).toBe(3);
});

it('removeCard убирает карточку отовсюду', () => {
  const { addCard } = useBoard.getState();
  addCard('A', 'Анна'); addCard('B', 'Борис');
  useBoard.setState((s) => ({ columns: { ...s.columns, todo: [2], doing: [1] } }));
  useBoard.getState().removeCard(1);
  const s = useBoard.getState();
  expect(s.cards[1]).toBeUndefined();
  expect(s.columns).toEqual({ todo: [2], doing: [], done: [] });
});

it('removeCard с неизвестным id не меняет состояние и не будит подписчиков', () => {
  useBoard.getState().addCard('A', 'Анна');
  let calls = 0;
  const unsubscribe = useBoard.subscribe(() => calls++);
  useBoard.getState().removeCard(99);
  unsubscribe();
  expect(calls).toBe(0);
});

it('фильтр: selectVisible показывает только карточки исполнителя', () => {
  const { addCard, setFilter } = useBoard.getState();
  addCard('A', 'Анна'); addCard('B', 'Борис'); addCard('C', 'Анна');
  expect(selectVisible(useBoard.getState(), 'todo')).toEqual([1, 2, 3]);
  setFilter('Анна');
  expect(selectVisible(useBoard.getState(), 'todo')).toEqual([1, 3]);
  expect(selectVisible(useBoard.getState(), 'done')).toEqual([]);
  setFilter(null);
  expect(selectVisible(useBoard.getState(), 'todo')).toEqual([1, 2, 3]);
});

it('начальное состояние не портится между тестами', () => {
  expect(useBoard.getState().nextId).toBe(1);
  expect(useBoard.getState().columns).toEqual({ todo: [], doing: [], done: [] });
  expect(useBoard.getState().filter).toBeNull();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'create и две функции: set и get',
        text: '`create` получает функцию-«создатель» и вызывает её один раз, передав `set` (записать) и `get` (прочитать текущее). Что она вернёт — то и есть начальное состояние, вместе с действиями: функции лежат в том же объекте, что и данные.',
        code: `create((set, get) => ({ cards: {}, addCard: (title) => { const id = get().nextId; … } }))`,
      },
      {
        title: 'set сливает поверхностно',
        text: '`set({ filter: "Анна" })` не стирает остальные поля: Zustand делает `Object.assign({}, state, patch)`. Но слияние — только на один уровень: вложенный объект надо собрать самому (`columns: { ...s.columns, todo: [...] }`), иначе потеряешь соседние колонки.',
        code: `set((s) => ({
  cards: { ...s.cards, [id]: { id, title, assignee } },
  columns: { ...s.columns, todo: [...s.columns.todo, id] },
  nextId: id + 1,
}));`,
      },
      {
        title: 'Ничего не поменялось — верни тот же state',
        text: 'Если действие ничего не меняет (`removeCard` с чужим id), верни `s` целиком: `set` увидит ту же ссылку (`Object.is`) и не позовёт подписчиков, компоненты не перерисуются.',
        code: `if (!s.cards[id]) return s;`,
      },
      {
        title: 'Селектор — обычная функция',
        text: '`selectVisible(state, column)` не зависит от React: её можно вызвать в тесте, в компоненте (`useBoard((s) => selectVisible(s, "todo"))` — но это новый массив, см. раздел про ререндеры ниже) и вне React.',
        code: `state.columns[column].filter((id) => state.filter === null || state.cards[id].assignee === state.filter)`,
      },
      {
        title: 'Сброс между тестами',
        text: '`useBoard.getInitialState()` — состояние, с которого стор стартовал; `setState(…, true)` заменяет состояние целиком (без слияния). Так в тестах возвращают стор к нулю: он живёт на уровне модуля и иначе переносил бы данные из теста в тест.',
        code: `useBoard.setState(useBoard.getInitialState(), true);`,
      },
    ],
    mistakes: [
      'Мутация вместо нового объекта: `s.columns.todo.push(id)` — ссылка не изменилась, подписчики не узнают, компонент не перерисуется.',
      '`set({ columns: { todo: [...] } })` без `...s.columns` — колонки `doing` и `done` исчезли, потому что слияние поверхностное.',
      'Читать состояние внутри `set` через замыкание на старый `state` вместо `(s) => …`: при двух быстрых вызовах подряд второй затрёт первый.',
      '`setState(initial)` без второго аргумента `true` — функции-действия остались те же, но данные «слились», а не заменились (лишние ключи не исчезнут).',
    ],
  },
  hints: [
    '`get()` — текущее состояние: `const id = get().nextId`. `set((s) => ({ … }))` — обновление от предыдущего.',
    'Убрать id из каждой колонки: `Object.entries(columns).map(([name, ids]) => [name, ids.filter((x) => x !== id)])` и `Object.fromEntries`.',
    'Словарь без ключа: `const { [id]: removed, ...rest } = s.cards;`.',
  ],
});

export const moveCard = exercise({
  id: 'zustand-practice-move-card',
  title: 'Перетаскивание: moveCard без лишних перерисовок',
  level: 'M',
  env: 'react',
  starter: `
import { create } from 'zustand';

// moveCard(id, to, index) — перенести карточку в колонку to на позицию index.
// - карточка убирается из текущей колонки, потом вставляется в to; index считается ПОСЛЕ удаления
//   (в той же колонке: [1, 2, 3], moveCard(1, 'todo', 2) → [2, 3, 1]); слишком большой или
//   отрицательный index зажимается в 0…длину;
// - неизвестная карточка или колонка — состояние не меняется (set не вызывается, подписчики молчат);
// - колонки, которых перенос не касается, остаются тем же массивом (та же ссылка) — на этом держится
//   «не перерисовывать чужие колонки».
export const useBoard = create((set) => ({
  columns: { todo: [1, 2, 3], doing: [4], done: [] },
  moveCard: (id, to, index) => {},
}));
`,
  solution: `
import { create } from 'zustand';

export const useBoard = create((set) => ({
  columns: { todo: [1, 2, 3], doing: [4], done: [] },
  moveCard: (id, to, index) =>
    set((s) => {
      if (!s.columns[to]) return s;
      const from = Object.keys(s.columns).find((name) => s.columns[name].includes(id));
      if (!from) return s;
      const without = s.columns[from].filter((x) => x !== id);
      const target = from === to ? without : s.columns[to];
      const at = Math.max(0, Math.min(index, target.length));
      const next = [...target.slice(0, at), id, ...target.slice(at)];
      const columns = { ...s.columns, [from]: without, [to]: next };
      return { columns };
    }),
}));
`,
  tests: `
beforeEach(() => {
  useBoard.setState(useBoard.getInitialState(), true);
});
const cols = () => useBoard.getState().columns;

it('перенос в другую колонку на нужную позицию', () => {
  useBoard.getState().moveCard(2, 'doing', 0);
  expect(cols()).toEqual({ todo: [1, 3], doing: [2, 4], done: [] });
  useBoard.getState().moveCard(4, 'done', 5);
  expect(cols()).toEqual({ todo: [1, 3], doing: [2], done: [4] });
});

it('внутри одной колонки index считается после удаления', () => {
  useBoard.getState().moveCard(1, 'todo', 2);
  expect(cols().todo).toEqual([2, 3, 1]);
  useBoard.getState().moveCard(3, 'todo', 0);
  expect(cols().todo).toEqual([3, 2, 1]);
});

it('index зажимается в границы', () => {
  useBoard.getState().moveCard(4, 'todo', -7);
  expect(cols().todo).toEqual([4, 1, 2, 3]);
  expect(cols().doing).toEqual([]);
  useBoard.getState().moveCard(4, 'todo', -1);
  expect(cols().todo).toEqual([4, 1, 2, 3]);
  useBoard.getState().moveCard(4, 'todo', 99);
  expect(cols().todo).toEqual([1, 2, 3, 4]);
});

it('чужие колонки остаются тем же массивом', () => {
  const before = cols();
  useBoard.getState().moveCard(2, 'doing', 1);
  expect(cols().done).toBe(before.done);
  expect(cols().todo).not.toBe(before.todo);
});

it('неизвестная карточка или колонка — подписчики не будятся', () => {
  let calls = 0;
  const unsubscribe = useBoard.subscribe(() => calls++);
  useBoard.getState().moveCard(99, 'done', 0);
  useBoard.getState().moveCard(1, 'archive', 0);
  unsubscribe();
  expect(calls).toBe(0);
  expect(cols()).toEqual({ todo: [1, 2, 3], doing: [4], done: [] });
});

it('карточка не размножается и не пропадает', () => {
  const all = () => Object.values(cols()).flat().sort();
  useBoard.getState().moveCard(3, 'done', 0);
  useBoard.getState().moveCard(3, 'doing', 1);
  useBoard.getState().moveCard(1, 'todo', 0);
  expect(all()).toEqual([1, 2, 3, 4]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сначала найти, где карточка',
        text: 'Перебираем колонки и ищем ту, где есть `id`. Не нашли — карточки нет: возвращаем `s` как есть, `set` ничего не сообщит подписчикам.',
        code: `const from = Object.keys(s.columns).find((name) => s.columns[name].includes(id));
if (!from) return s;`,
      },
      {
        title: 'Убрать, потом вставить',
        text: 'Сначала `without` — колонка-источник без карточки. Если переносим внутри колонки, вставлять надо в `without` (а не в старый массив — там карточка ещё лежит). Поэтому `index` считается после удаления.',
        code: `const without = s.columns[from].filter((x) => x !== id);
const target = from === to ? without : s.columns[to];`,
      },
      {
        title: 'Зажать индекс и вставить',
        text: '`slice(0, at)` и `slice(at)` — две половины массива; карточка между ними. `Math.max(0, Math.min(index, длина))` защищает от `-7` и `99`.',
        code: `const at = Math.max(0, Math.min(index, target.length));
const next = [...target.slice(0, at), id, ...target.slice(at)];`,
      },
      {
        title: 'Новый columns, чужие колонки — те же',
        text: '`{ ...s.columns, [from]: without, [to]: next }` создаёт новый объект колонок, но массивы колонок, которых перенос не касается, остаются прежними. Компонент колонки `done` подписан на `s.columns.done` — ссылка та же, перерисовки нет.',
        code: `return { columns: { ...s.columns, [from]: without, [to]: next } };`,
      },
    ],
    mistakes: [
      'Мутировать массив (`splice`) — ссылка не меняется, колонка не перерисуется; плюс чужая колонка могла бы поменяться тихо.',
      'Для одной колонки вставлять в `s.columns[to]`, а не в `without`: карточка окажется в колонке дважды.',
      'Не проверять неизвестный `id`: карточка «появится из воздуха» в целевой колонке.',
      'Пересоздавать все колонки (`Object.fromEntries(… .map(ids => [...ids]))`) — все колонки получают новые ссылки и перерисовываются при каждом переносе.',
    ],
  },
  hints: [
    'Сначала найди колонку-источник: `Object.keys(s.columns).find((name) => s.columns[name].includes(id))`.',
    'Внутри одной колонки вставлять нужно в массив уже без карточки.',
    'Возвращай `{ columns: { ...s.columns, [from]: …, [to]: … } }` — остальные колонки подтянутся из `...s.columns` теми же ссылками.',
  ],
});

export const newObjectSelectorBug = exercise({
  id: 'zustand-practice-new-object-selector-bug',
  title: 'Шапка доски падает: «Maximum update depth exceeded»',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { create } from 'zustand';

// Баг из тикета: «после обновления Zustand до 5 страница с доской белая, в консоли
// "Maximum update depth exceeded" и "The result of getSnapshot should be cached"».
export const useBoard = create(() => ({
  cards: { 1: { id: 1, title: 'Шапка', assignee: 'Анна' }, 2: { id: 2, title: 'Тесты', assignee: 'Борис' } },
  filter: null,
  nextId: 3,
}));

export let renders = 0; // не удаляй: тест считает перерисовки

export default function BoardHeader() {
  renders++;
  const { total, filter } = useBoard((s) => ({ total: Object.keys(s.cards).length, filter: s.filter }));
  return (
    <h2>
      Карточек: {total}
      {filter ? ' · ' + filter : ''}
    </h2>
  );
}
`,
  solution: `
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

export const useBoard = create(() => ({
  cards: { 1: { id: 1, title: 'Шапка', assignee: 'Анна' }, 2: { id: 2, title: 'Тесты', assignee: 'Борис' } },
  filter: null,
  nextId: 3,
}));

export let renders = 0; // не удаляй: тест считает перерисовки

export default function BoardHeader() {
  renders++;
  const { total, filter } = useBoard(
    useShallow((s) => ({ total: Object.keys(s.cards).length, filter: s.filter })),
  );
  return (
    <h2>
      Карточек: {total}
      {filter ? ' · ' + filter : ''}
    </h2>
  );
}
`,
  tests: `
beforeEach(() => {
  useBoard.setState(useBoard.getInitialState(), true);
  renders = 0;
});

it('шапка рисуется без ошибок', () => {
  render(<BoardHeader />);
  expect(screen.getByRole('heading')).toHaveTextContent('Карточек: 2');
});

it('шапка обновляется, когда меняются нужные данные', async () => {
  render(<BoardHeader />);
  await act(async () => {
    useBoard.setState((s) => ({ cards: { ...s.cards, 3: { id: 3, title: 'Новая', assignee: 'Вера' } } }));
  });
  expect(screen.getByRole('heading')).toHaveTextContent('Карточек: 3');
  await act(async () => useBoard.setState({ filter: 'Анна' }));
  expect(screen.getByRole('heading')).toHaveTextContent('Карточек: 3 · Анна');
});

it('посторонние поля шапку не перерисовывают', async () => {
  render(<BoardHeader />);
  const before = renders;
  await act(async () => useBoard.setState({ nextId: 10 }));
  await act(async () => useBoard.setState({ nextId: 11 }));
  expect(renders).toBe(before);
});

it('изменение названия карточки (не количества) шапку не трогает', async () => {
  render(<BoardHeader />);
  const before = renders;
  await act(async () => {
    useBoard.setState((s) => ({ cards: { ...s.cards, 1: { ...s.cards[1], title: 'Другая шапка' } } }));
  });
  expect(renders).toBe(before);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что делает хук',
        text: 'Хук Zustand вызывает селектор после каждого изменения стора и после каждого рендера, и сравнивает результат с прошлым по ссылке (`Object.is`). Тот же результат — перерисовки нет.',
      },
      {
        title: 'Почему упало',
        text: 'Селектор `(s) => ({ total, filter })` собирает НОВЫЙ объект при каждом вызове. Ссылка всегда другая → «данные изменились» → React перерисовывает → селектор вызывается снова → новый объект → … цикл. В Zustand 4 это было просто лишними ререндерами, в 5 хук построен на `useSyncExternalStore`, и React сам обрывает цикл ошибкой «Maximum update depth exceeded».',
        code: `useBoard((s) => ({ total: …, filter: s.filter }))   // новая ссылка на каждый вызов`,
      },
      {
        title: 'Лечение: useShallow',
        text: '`useShallow(selector)` запоминает прошлый результат и, если новый объект поверхностно равен (`total` и `filter` те же значения), отдаёт старую ссылку. Тогда сравнение `Object.is` проходит, и цикла нет.',
        code: `useBoard(useShallow((s) => ({ total: Object.keys(s.cards).length, filter: s.filter })))`,
      },
      {
        title: 'Другие способы',
        text: 'Два хука с примитивами (`const total = useBoard((s) => Object.keys(s.cards).length); const filter = useBoard((s) => s.filter);`) — тоже работают: число и строка сравниваются по значению. Выбирай по читаемости.',
      },
    ],
    mistakes: [
      'Лечить `memo` вокруг компонента: подписка живёт внутри хука, `memo` её не останавливает.',
      'Брать весь стор (`useBoard()`) «чтобы не ломалось» — ошибка уходит, но компонент перерисовывается на любое изменение любого поля.',
      '`useShallow` вокруг селектора, который возвращает вложенные объекты, меняющиеся внутри: сравнение поверхностное, на один уровень.',
      'Создавать селектор-функцию с `useShallow` вне компонента (`const sel = useShallow(…)` на уровне модуля): `useShallow` — хук, вызывать его нужно внутри компонента.',
    ],
  },
  hints: [
    'Ошибка не в сторе, а в том, что селектор каждый раз возвращает новый объект.',
    'Импорт: `import { useShallow } from \'zustand/react/shallow\';` — обёртка вокруг селектора.',
    'Альтернатива: два вызова `useBoard` с примитивами (число и строка).',
  ],
});

export const persistMigrate = exercise({
  id: 'zustand-practice-persist-migrate',
  title: '🔧 Сохранение доски: persist, version и migrate',
  level: 'S',
  env: 'react',
  starter: `
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Доска сохраняется в localStorage под ключом 'kanban'. Формат сохранения поменялся:
//   версия 1: { cards: [{ id, title, assignee, column }], filter }
//   версия 2: { cards: { [id]: { id, title, assignee } }, columns: { todo: [id…], doing: [], done: [] }, nextId }
// Пользователи с версией 1 в localStorage уже есть — их доску терять нельзя.
//
// makeBoard() создаёт стор. Допиши persist:
// 1. name 'kanban', version 2;
// 2. partialize: в localStorage попадают ТОЛЬКО cards, columns, nextId (не filter и не функции);
// 3. migrate(persisted, version): для version < 2 превратить формат 1 в формат 2
//    (nextId = максимальный id + 1, а у пустой доски — 1); для version 2 вернуть как есть;
// 4. onRehydrateStorage: в массив events добавить 'start' перед загрузкой и 'done' после.
// Проверки: после загрузки store.persist.hasHydrated() === true.
export const events = [];

export const makeBoard = () =>
  create((set) => ({
    cards: {},
    columns: { todo: [], doing: [], done: [] },
    nextId: 1,
    filter: null,
    addCard: (title, assignee) =>
      set((s) => ({
        cards: { ...s.cards, [s.nextId]: { id: s.nextId, title, assignee } },
        columns: { ...s.columns, todo: [...s.columns.todo, s.nextId] },
        nextId: s.nextId + 1,
      })),
    setFilter: (filter) => set({ filter }),
  }));
`,
  solution: `
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const events = [];

export const makeBoard = () =>
  create(
    persist(
      (set) => ({
        cards: {},
        columns: { todo: [], doing: [], done: [] },
        nextId: 1,
        filter: null,
        addCard: (title, assignee) =>
          set((s) => ({
            cards: { ...s.cards, [s.nextId]: { id: s.nextId, title, assignee } },
            columns: { ...s.columns, todo: [...s.columns.todo, s.nextId] },
            nextId: s.nextId + 1,
          })),
        setFilter: (filter) => set({ filter }),
      }),
      {
        name: 'kanban',
        version: 2,
        partialize: (s) => ({ cards: s.cards, columns: s.columns, nextId: s.nextId }),
        migrate: (persisted, version) => {
          if (version < 2) {
            const cards = {};
            const columns = { todo: [], doing: [], done: [] };
            for (const c of persisted.cards) {
              cards[c.id] = { id: c.id, title: c.title, assignee: c.assignee };
              columns[c.column].push(c.id);
            }
            const nextId = Math.max(0, ...persisted.cards.map((c) => c.id)) + 1;
            return { cards, columns, nextId };
          }
          return persisted;
        },
        onRehydrateStorage: () => {
          events.push('start');
          return () => {
            events.push('done');
          };
        },
      },
    ),
  );
`,
  tests: `
beforeEach(() => {
  localStorage.clear();
  events.length = 0;
});

const V1 = {
  state: {
    cards: [
      { id: 1, title: 'Шапка', assignee: 'Анна', column: 'done' },
      { id: 6, title: 'Тесты', assignee: 'Борис', column: 'todo' },
      { id: 2, title: 'Деплой', assignee: 'Анна', column: 'doing' },
      { id: 3, title: 'Доки', assignee: 'Вера', column: 'todo' },
    ],
    filter: 'Анна',
  },
  version: 1,
};

it('доска версии 1 превращается в версию 2', () => {
  localStorage.setItem('kanban', JSON.stringify(V1));
  const board = makeBoard();
  const s = board.getState();
  expect(s.columns).toEqual({ todo: [6, 3], doing: [2], done: [1] });
  expect(s.cards[6]).toEqual({ id: 6, title: 'Тесты', assignee: 'Борис' });
  expect(s.nextId).toBe(7);
  expect(s.filter).toBeNull();
});

it('пустая доска версии 1 даёт nextId 1', () => {
  localStorage.setItem('kanban', JSON.stringify({ state: { cards: [], filter: null }, version: 1 }));
  const s = makeBoard().getState();
  expect(s.nextId).toBe(1);
  expect(s.columns).toEqual({ todo: [], doing: [], done: [] });
});

it('после изменения в localStorage лежит версия 2 и только нужные поля', () => {
  localStorage.setItem('kanban', JSON.stringify(V1));
  const board = makeBoard();
  board.getState().addCard('Новая', 'Глеб');
  board.getState().setFilter('Борис');
  const saved = JSON.parse(localStorage.getItem('kanban'));
  expect(saved.version).toBe(2);
  expect(Object.keys(saved.state).sort()).toEqual(['cards', 'columns', 'nextId']);
  expect(saved.state.columns.todo).toEqual([6, 3, 7]);
  expect(saved.state.nextId).toBe(8);
});

it('данные версии 2 загружаются как есть', () => {
  const v2 = {
    state: { cards: { 7: { id: 7, title: 'Готовая', assignee: 'Вера' } }, columns: { todo: [], doing: [7], done: [] }, nextId: 8 },
    version: 2,
  };
  localStorage.setItem('kanban', JSON.stringify(v2));
  const s = makeBoard().getState();
  expect(s.columns.doing).toEqual([7]);
  expect(s.nextId).toBe(8);
});

it('нет сохранения — стартовое состояние; события и hasHydrated', () => {
  const board = makeBoard();
  expect(board.getState().nextId).toBe(1);
  expect(events).toEqual(['start', 'done']);
  expect(board.persist.hasHydrated()).toBe(true);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранит persist',
        text: '`persist` оборачивает функцию создания стора и записывает состояние в `localStorage` (по умолчанию) после каждого `set`. Формат записи: `{ "state": …, "version": N }`. Ключ — `name`.',
        code: `create(persist((set) => ({ … }), { name: 'kanban', version: 2 }))`,
      },
      {
        title: 'partialize — что именно сохранять',
        text: 'По умолчанию сохраняется всё состояние (функции JSON выбросит сам, но `filter` попал бы в хранилище). `partialize` возвращает только то, что нужно помнить между визитами: данные, а не состояние интерфейса.',
        code: `partialize: (s) => ({ cards: s.cards, columns: s.columns, nextId: s.nextId }),`,
      },
      {
        title: 'migrate — старые данные в новый формат',
        text: 'При загрузке `persist` сравнивает `version` из хранилища с вашей. Если они разные, вызывает `migrate(сохранённое, старая_версия)`, а результат становится состоянием. Без `migrate` при разных версиях данные **игнорируются** (в консоль уйдёт `console.error`), и пользователь теряет доску.',
        code: `migrate: (persisted, version) => {
  if (version < 2) { /* формат 1 → формат 2 */ }
  return persisted;
}`,
      },
      {
        title: 'Превращение формата 1 в 2',
        text: 'Массив карточек с полем `column` превращаем в словарь `cards` и в списки id по колонкам. `nextId` — максимум id плюс один; для пустой доски `Math.max(0, …)` даёт 0, значит `nextId` 1.',
        code: `for (const c of persisted.cards) {
  cards[c.id] = { id: c.id, title: c.title, assignee: c.assignee };
  columns[c.column].push(c.id);
}`,
      },
      {
        title: 'onRehydrateStorage — до и после загрузки',
        text: 'Функция вызывается перед загрузкой и возвращает колбэк, который вызовется после (с состоянием и ошибкой). Для синхронного `localStorage` оба события случаются прямо внутри `create(…)`.',
        code: `onRehydrateStorage: () => { events.push('start'); return () => events.push('done'); }`,
      },
    ],
    mistakes: [
      'Поднять `version`, но не написать `migrate`: у пользователей с прошлой версией данные молча не загрузятся («доска пропала»).',
      '`migrate` без `return` или без ветки «версия уже актуальная» — состояние станет `undefined`.',
      'Сохранять всё состояние (без `partialize`): фильтр и прочая «погода» интерфейса переживает перезагрузку и сбивает с толку.',
      'Менять формат данных и не повышать `version`: `migrate` не вызовется, старые данные попадут в новый код как есть.',
    ],
  },
  hints: [
    'Опции `persist` — вторым аргументом: `persist((set) => ({ … }), { name, version, partialize, migrate, onRehydrateStorage })`.',
    '`migrate(persisted, version)` получает то, что лежало в `state` старой записи; версия 1 → `persisted.cards` — массив.',
    '`onRehydrateStorage: () => { …до…; return () => { …после… }; }` — функция возвращает функцию.',
  ],
});

export const undoRedo = exercise({
  id: 'zustand-practice-undo-redo',
  title: '🔧 Отмена и повтор: история снимков доски',
  level: 'S',
  env: 'react',
  starter: `
import { create } from 'zustand';

// Документ доски — пара { cards, columns }. История хранит снимки документа:
//   past   — снимки ДО текущего (последний — ближайший);
//   future — снимки, отменённые через undo (первый — ближайший для redo).
// Допиши:
// - commit(patch): patch — часть документа ({ cards } и/или { columns }). Текущий документ кладётся в past
//   (хранить не больше HISTORY_LIMIT снимков, лишние старые выбрасываются), patch применяется, future очищается;
// - undo(): вернуть последний снимок из past, текущий документ положить в начало future. Нечего отменять — ничего не делать;
// - redo(): обратное undo. Нечего повторять — ничего не делать.
// setFilter не входит в историю: фильтр — не документ, отменять его нельзя.
export const HISTORY_LIMIT = 3;

export const useBoard = create((set, get) => ({
  cards: {},
  columns: { todo: [], doing: [], done: [] },
  filter: null,
  past: [],
  future: [],
  commit: (patch) => {},
  undo: () => {},
  redo: () => {},
  addCard: (id, title) =>
    get().commit({
      cards: { ...get().cards, [id]: { id, title } },
      columns: { ...get().columns, todo: [...get().columns.todo, id] },
    }),
  moveCard: (id, from, to) =>
    get().commit({
      columns: {
        ...get().columns,
        [from]: get().columns[from].filter((x) => x !== id),
        [to]: [...get().columns[to], id],
      },
    }),
  setFilter: (filter) => set({ filter }),
}));

export const selectCanUndo = (s) => s.past.length > 0;
export const selectCanRedo = (s) => s.future.length > 0;
`,
  solution: `
import { create } from 'zustand';

export const HISTORY_LIMIT = 3;

export const useBoard = create((set, get) => ({
  cards: {},
  columns: { todo: [], doing: [], done: [] },
  filter: null,
  past: [],
  future: [],
  commit: (patch) =>
    set((s) => ({
      ...patch,
      past: [...s.past, { cards: s.cards, columns: s.columns }].slice(-HISTORY_LIMIT),
      future: [],
    })),
  undo: () =>
    set((s) => {
      if (s.past.length === 0) return s;
      const previous = s.past[s.past.length - 1];
      return {
        cards: previous.cards,
        columns: previous.columns,
        past: s.past.slice(0, -1),
        future: [{ cards: s.cards, columns: s.columns }, ...s.future],
      };
    }),
  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s;
      const [next, ...rest] = s.future;
      return {
        cards: next.cards,
        columns: next.columns,
        past: [...s.past, { cards: s.cards, columns: s.columns }],
        future: rest,
      };
    }),
  addCard: (id, title) =>
    get().commit({
      cards: { ...get().cards, [id]: { id, title } },
      columns: { ...get().columns, todo: [...get().columns.todo, id] },
    }),
  moveCard: (id, from, to) =>
    get().commit({
      columns: {
        ...get().columns,
        [from]: get().columns[from].filter((x) => x !== id),
        [to]: [...get().columns[to], id],
      },
    }),
  setFilter: (filter) => set({ filter }),
}));

export const selectCanUndo = (s) => s.past.length > 0;
export const selectCanRedo = (s) => s.future.length > 0;
`,
  tests: `
beforeEach(() => {
  useBoard.setState(useBoard.getInitialState(), true);
});
const b = () => useBoard.getState();

it('undo возвращает прежнюю доску, redo — обратно', () => {
  b().addCard(1, 'A');
  b().addCard(2, 'B');
  expect(b().columns.todo).toEqual([1, 2]);
  b().undo();
  expect(b().columns.todo).toEqual([1]);
  expect(b().cards[2]).toBeUndefined();
  b().undo();
  expect(b().columns.todo).toEqual([]);
  b().redo();
  expect(b().columns.todo).toEqual([1]);
  b().redo();
  expect(b().columns.todo).toEqual([1, 2]);
  expect(b().cards[2].title).toBe('B');
  b().undo(); // после redo отмена снова работает
  expect(b().columns.todo).toEqual([1]);
});

it('новое действие стирает future', () => {
  b().addCard(1, 'A');
  b().addCard(2, 'B');
  b().undo();
  expect(selectCanRedo(b())).toBe(true);
  b().addCard(3, 'C');
  expect(selectCanRedo(b())).toBe(false);
  expect(b().columns.todo).toEqual([1, 3]);
});

it('нечего отменять и повторять — ничего не происходит', () => {
  let calls = 0;
  const unsubscribe = useBoard.subscribe(() => calls++);
  b().undo();
  b().redo();
  unsubscribe();
  expect(calls).toBe(0);
  expect(selectCanUndo(b())).toBe(false);
});

it('история ограничена HISTORY_LIMIT снимками', () => {
  for (let id = 1; id <= 5; id++) b().addCard(id, 'K' + id);
  expect(b().past).toHaveLength(HISTORY_LIMIT);
  for (let i = 0; i < 10; i++) b().undo();
  expect(b().columns.todo).toEqual([1, 2]);
});

it('фильтр не входит в историю', () => {
  b().addCard(1, 'A');
  b().setFilter('Анна');
  expect(b().past).toHaveLength(1);
  b().undo();
  expect(b().filter).toBe('Анна');
  expect(b().columns.todo).toEqual([]);
});

it('снимки делят неизменённые части (экономия памяти)', () => {
  b().addCard(1, 'A');
  const cardsBefore = b().cards;
  b().moveCard(1, 'todo', 'doing');
  expect(b().past[b().past.length - 1].cards).toBe(cardsBefore);
  expect(b().cards).toBe(cardsBefore);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея: история — это массив снимков',
        text: 'Состояние в Zustand неизменяемое: после каждого действия получается новый объект, а старый никто не трогает. Значит, «снимок» — это просто ссылка на прошлые `cards` и `columns`; копировать глубоко ничего не надо.',
      },
      {
        title: 'commit — единственная дверь для изменений документа',
        text: 'Любое действие над документом идёт через `commit(patch)`: он кладёт текущий документ в конец `past`, применяет `patch` и очищает `future` (после нового действия «повторять» уже нечего). `slice(-HISTORY_LIMIT)` оставляет последние N снимков.',
        code: `past: [...s.past, { cards: s.cards, columns: s.columns }].slice(-HISTORY_LIMIT),
future: [],`,
      },
      {
        title: 'undo: шаг назад',
        text: 'Берём последний снимок из `past`, делаем его текущим, а прежний текущий документ кладём **в начало** `future` — тогда ближайшим для `redo` окажется именно он. Если `past` пуст — `return s`, подписчики не будятся.',
        code: `future: [{ cards: s.cards, columns: s.columns }, ...s.future],`,
      },
      {
        title: 'redo: зеркальная операция',
        text: 'Первый элемент `future` становится текущим документом, текущий уходит в конец `past`. Лимит здесь не нужен: `redo` не увеличивает общее число снимков.',
        code: `const [next, ...rest] = s.future;`,
      },
    ],
    mistakes: [
      'Класть в историю весь `get()` вместе с `past` и `future`: снимок содержит историю, память растёт лавиной.',
      'Не очищать `future` при новом действии: «повторить» вернёт действие из другой, уже несуществующей ветки.',
      'Записывать в историю фильтр или выделение: пользователь жмёт «отменить» и вместо отмены перемещения у него сбрасывается фильтр.',
      'Глубоко копировать снимки (`JSON.parse(JSON.stringify(…))`): работает, но тратит время и память, а неизменяемость даёт то же бесплатно.',
    ],
  },
  hints: [
    'Снимок документа — `{ cards: s.cards, columns: s.columns }`, а не весь `s`.',
    'В `commit`: `set((s) => ({ ...patch, past: […], future: [] }))`.',
    '`undo` и `redo` — зеркальны; в обоих начинай с `if (…) return s`.',
  ],
});

export const selectorQuiz = quiz({
  id: 'zustand-practice-selector-quiz',
  level: 'M',
  question: 'Какие способы читать данные из стора работают в Zustand 5 без бесконечного цикла и не перерисовывают компонент, когда меняется постороннее поле (`useBoard.setState({ nextId: 5 })`)?',
  code: `const useBoard = create(() => ({ cards: [], filter: null, nextId: 1 }));`,
  options: [
    { text: '`useBoard((s) => s.cards.length)`', correct: true, explain: 'Селектор возвращает число; число сравнивается по значению, при смене `nextId` оно то же.' },
    { text: '`useBoard((s) => s.cards)`', correct: true, explain: 'Возвращается ссылка на массив. Пока `cards` не заменили, ссылка прежняя, перерисовки нет.' },
    { text: '`useBoard(useShallow((s) => s.cards.filter((c) => c.done)))`', correct: true, explain: '`filter` создаёт новый массив, но `useShallow` сравнивает поэлементно и возвращает прежнюю ссылку, если элементы те же.' },
    { text: '`useBoard((s) => s.cards.filter((c) => c.done))`', explain: 'Новый массив на каждый вызов: ссылка всегда другая → бесконечный цикл («Maximum update depth exceeded»).' },
    { text: '`useBoard((s) => ({ cards: s.cards, filter: s.filter }))`', explain: 'Новый объект на каждый вызов — тот же цикл, нужен `useShallow`.' },
    { text: '`useBoard()` без селектора', explain: 'Работает, но компонент подписан на всё состояние и перерисуется при смене любого поля, в том числе `nextId`.' },
  ],
});

export const kanbanDemo = playground({
  id: 'zustand-practice-kanban-demo',
  env: 'react',
  title: 'Канбан целиком: Zustand, persist, отмена, загрузка из API',
  code: `
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { persist, subscribeWithSelector } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { api, TASK_STATUS_LABELS } from '@academy/api';

// ── features/board/model.js — хранилище ───────────────────────────────────────────────
const PEOPLE = ['Анна', 'Борис', 'Вера', 'Глеб'];
const COLUMNS = ['todo', 'doing', 'done'];
const empty = () => ({ cards: {}, columns: { todo: [], doing: [], done: [] }, nextId: 1 });
const snapshot = (s) => ({ cards: s.cards, columns: s.columns, nextId: s.nextId });

export const useBoard = create(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        ...empty(),
        filter: null,        // состояние интерфейса: не сохраняется
        past: [],            // история для «отменить»
        future: [],
        loading: false,
        error: null,

        // единственная дверь для изменений доски: кладёт снимок в историю
        commit: (patch) =>
          set((s) => ({ ...patch, past: [...s.past, snapshot(s)].slice(-20), future: [] })),

        addCard: (title, assignee) => {
          const s = get();
          const id = s.nextId;
          s.commit({
            cards: { ...s.cards, [id]: { id, title, assignee } },
            columns: { ...s.columns, todo: [...s.columns.todo, id] },
            nextId: id + 1,
          });
        },
        moveCard: (id, to, index) => {
          const s = get();
          const from = COLUMNS.find((c) => s.columns[c].includes(id));
          if (!from || !s.columns[to]) return;
          const without = s.columns[from].filter((x) => x !== id);
          const target = from === to ? without : s.columns[to];
          const at = Math.max(0, Math.min(index ?? target.length, target.length));
          s.commit({ columns: { ...s.columns, [from]: without, [to]: [...target.slice(0, at), id, ...target.slice(at)] } });
        },
        removeCard: (id) => {
          const s = get();
          const { [id]: gone, ...cards } = s.cards;
          const columns = Object.fromEntries(COLUMNS.map((c) => [c, s.columns[c].filter((x) => x !== id)]));
          s.commit({ cards, columns });
        },
        undo: () =>
          set((s) => {
            if (!s.past.length) return s;
            return { ...s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [snapshot(s), ...s.future] };
          }),
        redo: () =>
          set((s) => {
            if (!s.future.length) return s;
            return { ...s.future[0], past: [...s.past, snapshot(s)], future: s.future.slice(1) };
          }),
        setFilter: (filter) => set({ filter }),

        // асинхронное действие: загрузить задачи проекта из API
        load: async () => {
          set({ loading: true, error: null });
          try {
            const page = await api.tasks.list({ projectId: 1, pageSize: 9 });
            const next = empty();
            for (const t of page.items) {
              next.cards[t.id] = { id: t.id, title: t.title, assignee: PEOPLE[t.assigneeId % PEOPLE.length] };
              next.columns[t.status].push(t.id);
              next.nextId = Math.max(next.nextId, t.id + 1);
            }
            get().commit(next);
          } catch (e) {
            set({ error: e.data?.message ?? e.message });
          } finally {
            set({ loading: false });
          }
        },
        reset: () => set({ ...empty(), past: [], future: [], filter: null, error: null }),
      }),
      {
        name: 'academy-kanban',
        version: 1,
        partialize: snapshot,   // сохраняем доску, но не фильтр, историю и загрузку
      },
    ),
  ),
);

// ── features/board/ui — компоненты ────────────────────────────────────────────────────
function Card({ id }) {
  // карточка подписана на СВОЮ запись словаря: чужие правки её не трогают
  const card = useBoard((s) => s.cards[id]);
  const column = useBoard((s) => COLUMNS.find((c) => s.columns[c].includes(id)));
  const { moveCard, removeCard } = useBoard.getState(); // действия не меняются — читать их можно без подписки
  if (!card) return null;
  const i = COLUMNS.indexOf(column);
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', String(id))}
      style={{ background: '#fff', border: '1px solid #ccd', borderRadius: 6, padding: 6, marginBottom: 6, fontSize: 13 }}
    >
      <b>{card.title}</b>
      <div style={{ color: '#667', fontSize: 12 }}>{card.assignee}</div>
      <button disabled={i === 0} onClick={() => moveCard(id, COLUMNS[i - 1])} aria-label="Влево">◀</button>{' '}
      <button disabled={i === COLUMNS.length - 1} onClick={() => moveCard(id, COLUMNS[i + 1])} aria-label="Вправо">▶</button>{' '}
      <button onClick={() => removeCard(id)} aria-label="Удалить">✕</button>
    </div>
  );
}

function Column({ name }) {
  // useShallow: новый массив на каждый вызов — без него цикл «Maximum update depth»
  const ids = useBoard(
    useShallow((s) => s.columns[name].filter((id) => s.filter === null || s.cards[id]?.assignee === s.filter)),
  );
  const renders = useRef(0);
  renders.current++;
  const moveCard = useBoard.getState().moveCard;
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => moveCard(Number(e.dataTransfer.getData('text/plain')), name)}
      style={{ flex: 1, background: '#eef', borderRadius: 8, padding: 8, minHeight: 120 }}
    >
      <div style={{ fontWeight: 700, marginBottom: 6 }}>
        {TASK_STATUS_LABELS[name]} · {ids.length} <small style={{ color: '#889' }}>(рендеров колонки: {renders.current})</small>
      </div>
      {ids.map((id) => <Card key={id} id={id} />)}
    </div>
  );
}

function Toolbar() {
  const [title, setTitle] = useState('');
  const [who, setWho] = useState(PEOPLE[0]);
  const { filter, loading, error, canUndo, canRedo } = useBoard(
    useShallow((s) => ({
      filter: s.filter, loading: s.loading, error: s.error, canUndo: s.past.length > 0, canRedo: s.future.length > 0,
    })),
  );
  const s = useBoard.getState();
  return (
    <div style={{ marginBottom: 8, fontSize: 13 }}>
      <form onSubmit={(e) => { e.preventDefault(); if (title.trim()) { s.addCard(title.trim(), who); setTitle(''); } }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Новая карточка" />{' '}
        <select value={who} onChange={(e) => setWho(e.target.value)}>{PEOPLE.map((p) => <option key={p}>{p}</option>)}</select>{' '}
        <button>Добавить</button>
      </form>
      <div style={{ marginTop: 4 }}>
        Фильтр:{' '}
        <select value={filter ?? ''} onChange={(e) => s.setFilter(e.target.value || null)}>
          <option value="">все</option>
          {PEOPLE.map((p) => <option key={p}>{p}</option>)}
        </select>{' '}
        <button disabled={!canUndo} onClick={s.undo}>↶ Отменить</button>{' '}
        <button disabled={!canRedo} onClick={s.redo}>↷ Повторить</button>{' '}
        <button disabled={loading} onClick={s.load}>{loading ? 'Загрузка…' : 'Загрузить из API'}</button>{' '}
        <button onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>{' '}
        <button onClick={s.reset}>Сбросить</button>
      </div>
      {error && <div style={{ color: '#b00', marginTop: 4 }}>Ошибка: {error}</div>}
    </div>
  );
}

// transient update: счётчик «сохранено» меняет DOM напрямую, без ререндера компонента
function SavedBadge() {
  const ref = useRef(null);
  useEffect(
    () =>
      useBoard.subscribe(
        (s) => s.cards,
        () => { if (ref.current) ref.current.textContent = 'сохранено в ' + new Date().toLocaleTimeString(); },
      ),
    [],
  );
  return <small ref={ref} style={{ color: '#889' }}>localStorage: academy-kanban</small>;
}

export default function App() {
  return (
    <div style={{ padding: 8, fontFamily: 'system-ui, sans-serif' }}>
      <Toolbar />
      <div style={{ display: 'flex', gap: 8 }}>
        {COLUMNS.map((c) => <Column key={c} name={c} />)}
      </div>
      <div style={{ marginTop: 6 }}><SavedBadge /></div>
    </div>
  );
}
`,
});
