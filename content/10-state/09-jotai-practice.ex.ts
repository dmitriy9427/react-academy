import { exercise, playground, quiz } from '../../src/data/types';

// Jotai 3: `atomFamily` и `loadable` из пакета убраны (`atomFamily` живёт в отдельном пакете `jotai-family`,
// `loadable` предлагают собрать из `unwrap`), поэтому в задачах 4 и 5 эти помощники пишем сами.

export const filterAtoms = exercise({
  id: 'jotai-practice-filter-atoms',
  title: 'Фильтры каталога: атомы, запись и производные',
  level: 'M',
  env: 'react',
  starter: `
import { atom } from 'jotai';

// Панель фильтров каталога — по одному атому на поле:
export const searchAtom = atom('');
export const minPriceAtom = atom(null); // число или null («не задано»)
export const maxPriceAtom = atom(null);
export const categoriesAtom = atom([]); // выбранные id категорий: ['phones', 'audio']
export const sortAtom = atom('price'); // 'price' | '-price' | 'rating'

// 1. filtersAtom — чтение и запись.
//    Читает всё одним объектом: { search, min, max, categories, sort }.
//    Пишет ЧАСТИЧНЫЙ объект: set(filtersAtom, { search: 'ph' }) меняет только search, остальное не трогает.
//    Внимание: min: 0 — это заданный фильтр, а не «пусто».
export const filtersAtom = atom(null);

// 2. toggleCategoryAtom — только запись. Аргумент — id категории: есть в списке — убрать, нет — добавить в конец.
export const toggleCategoryAtom = atom(null);

// 3. resetFiltersAtom — только запись, без аргумента: вернуть все пять полей к начальным значениям (и sort тоже).
export const resetFiltersAtom = atom(null);

// 4. activeCountAtom — только чтение: сколько фильтров задано.
//    Считаются: search (непустая после trim), min (не null), max (не null), categories (не пустой список).
//    sort не считается: сортировка есть всегда.
export const activeCountAtom = atom(0);
`,
  solution: `
import { atom } from 'jotai';

export const searchAtom = atom('');
export const minPriceAtom = atom(null);
export const maxPriceAtom = atom(null);
export const categoriesAtom = atom([]);
export const sortAtom = atom('price');

export const filtersAtom = atom(
  (get) => ({
    search: get(searchAtom),
    min: get(minPriceAtom),
    max: get(maxPriceAtom),
    categories: get(categoriesAtom),
    sort: get(sortAtom),
  }),
  (get, set, patch) => {
    if ('search' in patch) set(searchAtom, patch.search);
    if ('min' in patch) set(minPriceAtom, patch.min);
    if ('max' in patch) set(maxPriceAtom, patch.max);
    if ('categories' in patch) set(categoriesAtom, patch.categories);
    if ('sort' in patch) set(sortAtom, patch.sort);
  },
);

export const toggleCategoryAtom = atom(null, (get, set, id) => {
  const list = get(categoriesAtom);
  set(categoriesAtom, list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
});

export const resetFiltersAtom = atom(null, (get, set) => {
  set(searchAtom, '');
  set(minPriceAtom, null);
  set(maxPriceAtom, null);
  set(categoriesAtom, []);
  set(sortAtom, 'price');
});

export const activeCountAtom = atom((get) => {
  const flags = [
    get(searchAtom).trim() !== '',
    get(minPriceAtom) !== null,
    get(maxPriceAtom) !== null,
    get(categoriesAtom).length > 0,
  ];
  return flags.filter(Boolean).length;
});
`,
  tests: `
import { createStore } from 'jotai';

const INITIAL = { search: '', min: null, max: null, categories: [], sort: 'price' };

it('filtersAtom собирает пять атомов в один объект', () => {
  const store = createStore();
  expect(store.get(filtersAtom)).toEqual(INITIAL);
  store.set(searchAtom, 'orbit');
  store.set(sortAtom, 'rating');
  store.set(maxPriceAtom, 99);
  expect(store.get(filtersAtom)).toEqual({ ...INITIAL, search: 'orbit', sort: 'rating', max: 99 });
});

it('запись в filtersAtom меняет только переданные поля', () => {
  const store = createStore();
  store.set(filtersAtom, { search: 'ph', max: 50000 });
  expect(store.get(searchAtom)).toBe('ph');
  expect(store.get(maxPriceAtom)).toBe(50000);
  expect(store.get(minPriceAtom)).toBeNull();
  expect(store.get(sortAtom)).toBe('price');
  store.set(filtersAtom, { categories: ['audio'] });
  expect(store.get(searchAtom)).toBe('ph'); // прежнее не затёрто
  expect(store.get(categoriesAtom)).toEqual(['audio']);
  store.set(filtersAtom, { search: '' }); // пустая строка — тоже переданное значение
  expect(store.get(searchAtom)).toBe('');
});

it('нулевая цена — заданный фильтр', () => {
  const store = createStore();
  store.set(filtersAtom, { min: 0 });
  expect(store.get(minPriceAtom)).toBe(0);
  expect(store.get(activeCountAtom)).toBe(1);
  store.set(filtersAtom, { min: null });
  expect(store.get(activeCountAtom)).toBe(0);
});

it('объект фильтров один и тот же, пока ничего не менялось', () => {
  const store = createStore();
  expect(store.get(filtersAtom)).toBe(store.get(filtersAtom));
  const before = store.get(filtersAtom);
  store.set(searchAtom, 'a');
  expect(store.get(filtersAtom)).not.toBe(before);
});

it('toggleCategoryAtom добавляет в конец и убирает', () => {
  const store = createStore();
  store.set(toggleCategoryAtom, 'phones');
  store.set(toggleCategoryAtom, 'audio');
  store.set(toggleCategoryAtom, 'laptops');
  expect(store.get(categoriesAtom)).toEqual(['phones', 'audio', 'laptops']);
  store.set(toggleCategoryAtom, 'audio');
  expect(store.get(categoriesAtom)).toEqual(['phones', 'laptops']);
});

it('toggleCategoryAtom не мутирует прежний массив', () => {
  const store = createStore();
  store.set(toggleCategoryAtom, 'phones');
  const before = store.get(categoriesAtom);
  store.set(toggleCategoryAtom, 'audio');
  expect(before).toEqual(['phones']);
});

it('resetFiltersAtom возвращает всё, включая сортировку', () => {
  const store = createStore();
  store.set(filtersAtom, { search: 'x', min: 10, max: 20, categories: ['audio'], sort: '-price' });
  store.set(resetFiltersAtom);
  expect(store.get(filtersAtom)).toEqual(INITIAL);
  expect(store.get(activeCountAtom)).toBe(0);
});

it('activeCountAtom: пробелы в поиске не считаются, sort не считается', () => {
  const store = createStore();
  store.set(searchAtom, '   ');
  store.set(sortAtom, '-price');
  expect(store.get(activeCountAtom)).toBe(0);
  store.set(filtersAtom, { search: ' tv ', max: 100, categories: ['audio'] });
  expect(store.get(activeCountAtom)).toBe(3);
});

it('два стора не связаны', () => {
  const a = createStore();
  const b = createStore();
  a.set(searchAtom, 'only-a');
  expect(b.get(searchAtom)).toBe('');
});

it('подписчик на filtersAtom получает одно уведомление на один patch', () => {
  const store = createStore();
  let calls = 0;
  const unsub = store.sub(filtersAtom, () => calls++);
  store.set(filtersAtom, { search: 'a', min: 1, max: 5, sort: 'rating' });
  unsub();
  expect(calls).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Пять маленьких атомов вместо одного большого объекта',
        text: 'Поиск, цена, категории и сортировка меняются независимо. Когда каждое поле — свой атом, компонент поиска подписан только на `searchAtom` и не перерисуется от смены сортировки.',
        code: `const searchAtom = atom('');
const sortAtom = atom('price');`,
      },
      {
        title: 'Производный атом: функция чтения',
        text: 'Первый аргумент `atom` — функция `(get) => …`. Внутри `get(другойАтом)` читает значение и одновременно записывает зависимость: когда `searchAtom` изменится, `filtersAtom` пересчитается. Значение кэшируется — пока зависимости не менялись, объект тот же.',
        code: `atom((get) => ({ search: get(searchAtom), sort: get(sortAtom) }))`,
      },
      {
        title: 'Запись: второй аргумент',
        text: 'Второй аргумент — функция `(get, set, patch) => …`. Через `set(атом, значение)` она пишет в другие атомы. Если чтение и запись в одном `atom(read, write)`, получается «виртуальное поле»: читаем объект, пишем частями.',
        code: `(get, set, patch) => {
  if ('search' in patch) set(searchAtom, patch.search);
}`,
      },
      {
        title: 'Проверка «поле передано» — через in, а не через if (patch.min)',
        text: '`min: 0` и `search: ""` — осмысленные значения, но в `if` они ложные. Оператор `in` спрашивает «есть ли ключ в объекте», а не «правдивое ли значение».',
        code: `if ('min' in patch) set(minPriceAtom, patch.min);`,
      },
      {
        title: 'Только запись: atom(null, write)',
        text: 'Первый аргумент `null` — у атома нет своего значения, это просто «кнопка»: `useSetAtom(resetFiltersAtom)()`. Значение, посчитанное через `get`, нельзя «забыть» внутри `write`: читай актуальное в момент вызова.',
        code: `atom(null, (get, set) => { set(searchAtom, ''); … })`,
      },
    ],
    mistakes: [
      'Мутировать массив в `toggleCategoryAtom`: `list.push(id); set(categoriesAtom, list)` — ссылка прежняя, атом не считает значение изменённым и подписчики молчат.',
      'Писать `if (patch.min)` — фильтр «от 0 ₽» молча пропадает.',
      'Создавать атомы внутри функции записи или чтения: каждый вызов — новый атом, у него новое состояние.',
      'Забыть вернуть `sort` в `resetFiltersAtom`: «Сбросить» оставляет прежнюю сортировку.',
    ],
  },
  hints: [
    'Производный атом: `atom((get) => ({ search: get(searchAtom), … }))`; с записью — вторым аргументом функция `(get, set, patch) => …`.',
    'Проверять, передано ли поле: `\'min\' in patch`.',
    'Атом только для записи: `atom(null, (get, set, аргумент) => { … })`.',
  ],
});

export const derivedCount = exercise({
  id: 'jotai-practice-derived-count',
  title: 'Видимые товары и «найдено N»',
  level: 'M',
  env: 'react',
  starter: `
import { atom, useAtomValue } from 'jotai';

export const PRODUCTS = [
  { id: 1, title: 'Nova S1', category: 'phones', price: 32000, rating: 3.7 },
  { id: 2, title: 'Orbit S2 Pro', category: 'phones', price: 36000, rating: 4.4 },
  { id: 3, title: 'Pixelon Mini', category: 'phones', price: 39000, rating: 3 },
  { id: 4, title: 'Aero 14', category: 'laptops', price: 72000, rating: 4.6 },
  { id: 5, title: 'Aero 16 Pro', category: 'laptops', price: 98000, rating: 4.1 },
  { id: 6, title: 'Wave Buds', category: 'audio', price: 5000, rating: 4.8 },
  { id: 7, title: 'Wave Max', category: 'audio', price: 21000, rating: 4.5 },
  { id: 8, title: 'Orbit Watch', category: 'watches', price: 15000, rating: 3.9 },
];

export const productsAtom = atom(PRODUCTS);
export const filtersAtom = atom({ search: '', categories: [], max: null, sort: 'price' });
export const computeLog = []; // не удаляй: тест смотрит, сколько раз считали видимые товары

// 1. visibleAtom — товары, прошедшие фильтры, в нужном порядке.
//    search — подстрока в title без учёта регистра; categories — пустой список значит «все»;
//    max — цена не больше max (null — без ограничения);
//    sort: 'price' — по цене вверх, '-price' — вниз, 'rating' — по рейтингу вниз.
//    В начале вычисления сделай computeLog.push('visible').
export const visibleAtom = atom([]);

// 2. countAtom — сколько товаров в visibleAtom (число).
export const countAtom = atom(0);

// 3. byCategoryAtom — { [категория]: сколько видимых товаров } только для категорий, где они есть.
export const byCategoryAtom = atom({});

// 4. Summary — выводит «Найдено: N» (N из countAtom). Счётчик renders не удаляй: тест считает перерисовки.
export let renders = 0;
export function Summary() {
  renders++;
  return <p>Найдено: ?</p>;
}
`,
  solution: `
import { atom, useAtomValue } from 'jotai';

export const PRODUCTS = [
  { id: 1, title: 'Nova S1', category: 'phones', price: 32000, rating: 3.7 },
  { id: 2, title: 'Orbit S2 Pro', category: 'phones', price: 36000, rating: 4.4 },
  { id: 3, title: 'Pixelon Mini', category: 'phones', price: 39000, rating: 3 },
  { id: 4, title: 'Aero 14', category: 'laptops', price: 72000, rating: 4.6 },
  { id: 5, title: 'Aero 16 Pro', category: 'laptops', price: 98000, rating: 4.1 },
  { id: 6, title: 'Wave Buds', category: 'audio', price: 5000, rating: 4.8 },
  { id: 7, title: 'Wave Max', category: 'audio', price: 21000, rating: 4.5 },
  { id: 8, title: 'Orbit Watch', category: 'watches', price: 15000, rating: 3.9 },
];

export const productsAtom = atom(PRODUCTS);
export const filtersAtom = atom({ search: '', categories: [], max: null, sort: 'price' });
export const computeLog = [];

const SORTERS = {
  price: (a, b) => a.price - b.price,
  '-price': (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating,
};

export const visibleAtom = atom((get) => {
  computeLog.push('visible');
  const { search, categories, max, sort } = get(filtersAtom);
  const q = search.trim().toLowerCase();
  return get(productsAtom)
    .filter((p) => !q || p.title.toLowerCase().includes(q))
    .filter((p) => categories.length === 0 || categories.includes(p.category))
    .filter((p) => max === null || p.price <= max)
    .sort(SORTERS[sort]);
});

export const countAtom = atom((get) => get(visibleAtom).length);

export const byCategoryAtom = atom((get) => {
  const result = {};
  for (const p of get(visibleAtom)) result[p.category] = (result[p.category] ?? 0) + 1;
  return result;
});

export let renders = 0;
export function Summary() {
  renders++;
  const count = useAtomValue(countAtom);
  return <p>Найдено: {count}</p>;
}
`,
  tests: `
import { createStore, Provider } from 'jotai';

const ids = (store) => store.get(visibleAtom).map((p) => p.id);

beforeEach(() => {
  computeLog.length = 0;
  renders = 0;
});

it('без фильтров все товары по возрастанию цены', () => {
  const store = createStore();
  expect(ids(store)).toEqual([6, 8, 7, 1, 2, 3, 4, 5]);
});

it('поиск без учёта регистра, пробелы по краям не мешают', () => {
  const store = createStore();
  store.set(filtersAtom, { search: ' ORBIT ', categories: [], max: null, sort: 'price' });
  expect(ids(store)).toEqual([8, 2]);
});

it('категории и максимальная цена', () => {
  const store = createStore();
  store.set(filtersAtom, { search: '', categories: ['phones', 'audio'], max: null, sort: 'price' });
  expect(ids(store)).toEqual([6, 7, 1, 2, 3]);
  store.set(filtersAtom, { search: '', categories: [], max: 36000, sort: 'price' });
  expect(ids(store)).toEqual([6, 8, 7, 1, 2]);
});

it('сортировки', () => {
  const store = createStore();
  store.set(filtersAtom, { search: '', categories: [], max: null, sort: '-price' });
  expect(ids(store)).toEqual([5, 4, 3, 2, 1, 7, 8, 6]);
  store.set(filtersAtom, { search: '', categories: [], max: null, sort: 'rating' });
  expect(ids(store)).toEqual([6, 4, 7, 2, 5, 8, 1, 3]);
});

it('исходный массив товаров не переставляется', () => {
  const store = createStore();
  store.set(filtersAtom, { search: '', categories: [], max: null, sort: '-price' });
  store.get(visibleAtom);
  expect(store.get(productsAtom).map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

it('countAtom и byCategoryAtom', () => {
  const store = createStore();
  expect(store.get(countAtom)).toBe(8);
  expect(store.get(byCategoryAtom)).toEqual({ phones: 3, laptops: 2, audio: 2, watches: 1 });
  store.set(filtersAtom, { search: 'orbit', categories: [], max: null, sort: 'price' });
  expect(store.get(countAtom)).toBe(2);
  expect(store.get(byCategoryAtom)).toEqual({ phones: 1, watches: 1 });
});

it('ленивость и кэш: считаем при первом чтении, повторное чтение — из кэша', () => {
  const store = createStore();
  expect(computeLog.length).toBe(0);
  store.get(countAtom);
  expect(computeLog.length).toBe(1);
  store.get(countAtom);
  store.get(byCategoryAtom);
  store.get(visibleAtom);
  expect(computeLog.length).toBe(1);
  store.set(filtersAtom, { search: 'a', categories: [], max: null, sort: 'price' });
  store.get(countAtom);
  expect(computeLog.length).toBe(2);
});

it('Summary показывает число и не перерисовывается, когда число прежнее', async () => {
  const store = createStore();
  render(<Provider store={store}><Summary /></Provider>);
  expect(screen.getByText('Найдено: 8')).toBeTruthy();
  const first = renders;
  await act(async () => store.set(filtersAtom, { search: '', categories: [], max: null, sort: '-price' }));
  expect(renders).toBe(first); // сортировка поменяла порядок, но число то же
  await act(async () => store.set(filtersAtom, { search: 'orbit', categories: [], max: null, sort: '-price' }));
  expect(screen.getByText('Найдено: 2')).toBeTruthy();
  expect(renders).toBe(first + 1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один атом — одна ответственность',
        text: '`visibleAtom` считает список, `countAtom` и `byCategoryAtom` берут его готовым. Так фильтрация выполняется один раз, а не по разу на каждый атом.',
        code: `const countAtom = atom((get) => get(visibleAtom).length);`,
      },
      {
        title: 'Не мутировать исходный массив',
        text: '`array.sort` переставляет элементы на месте. Если сортировать массив из `productsAtom` прямо, он испортится для всех. После `filter` у нас уже новый массив, поэтому `sort` в конце цепочки безопасен.',
        code: `get(productsAtom).filter(…).filter(…).sort(SORTERS[sort])`,
      },
      {
        title: 'Кэш и ленивость',
        text: 'Производный атом вычисляется при первом чтении и запоминает результат. Пока `filtersAtom` и `productsAtom` не менялись, повторные `store.get` отдают сохранённое — `computeLog` не растёт.',
      },
      {
        title: 'Пересчитали, но не перерисовали',
        text: 'При смене сортировки `visibleAtom` пересчитается (порядок другой), а `countAtom` получит то же число 8. Атом сравнивает новое значение со старым через `Object.is`; число то же — подписчикам не сообщают, `Summary` остаётся как есть.',
      },
      {
        title: 'Компонент читает нужный ему атом',
        text: '`Summary` берёт `countAtom`, а не `visibleAtom`. Если бы он читал `visibleAtom` и брал `.length`, то перерисовывался бы на каждую смену сортировки: массив всегда новый.',
        code: `const count = useAtomValue(countAtom);`,
      },
    ],
    mistakes: [
      '`useAtomValue(visibleAtom).length` в компоненте: массив новый при любой смене фильтра, «найдено» мигает от каждой сортировки.',
      'Сортировать `get(productsAtom)` напрямую: `sort` переставляет исходный массив, и следующие читатели видят чужой порядок.',
      'Считать `countAtom` заново из `productsAtom` и `filtersAtom` — фильтрация выполняется дважды.',
      'Пустой список категорий принять за «ничего не выбрано — ничего не показывать».',
    ],
  },
  hints: [
    'Атом, читающий другие: `atom((get) => … get(filtersAtom) … get(productsAtom))`. Первая строка тела — `computeLog.push(\'visible\')`.',
    'Разные сортировки — таблица функций сравнения: `{ price: (a, b) => a.price - b.price, … }`.',
    'Компонент: `const count = useAtomValue(countAtom);` и вывести `{count}`.',
  ],
});

export const storageSettings = exercise({
  id: 'jotai-practice-storage-settings',
  title: 'Настройки в localStorage: значения по умолчанию и сброс',
  level: 'M',
  env: 'react',
  starter: `
import { atom } from 'jotai';
import { atomWithStorage, RESET } from 'jotai/utils';

export const KEY = 'shop:settings';
export const DEFAULTS = { theme: 'light', compact: false, pageSize: 12 };

// Настройки пользователя лежат в localStorage под ключом KEY как JSON.
// Беда, ради которой задача: у пользователей уже лежит СТАРЫЙ формат {"theme":"dark"} без новых полей,
// а в коде везде читают settings.compact и settings.pageSize.
//
// 1. settingsAtom — чтение: всегда полный объект: DEFAULTS, поверх — то, что сохранено.
//    Хранилище нужно прочитать уже при создании атома (чтобы первый рендер не показывал умолчание).
//    Если в хранилище испорченный JSON или не объект (например, число) — вернуть DEFAULTS.
//    Запись: set(settingsAtom, { compact: true }) — частичный объект, сливается с сохранённым и записывается обратно.
// 2. themeAtom — чтение и запись одного поля theme.
// 3. toggleCompactAtom — только запись: переключить compact.
// 4. resetSettingsAtom — только запись: удалить ключ из localStorage; settingsAtom снова отдаёт DEFAULTS.
export const settingsAtom = atom(DEFAULTS);
export const themeAtom = atom('light');
export const toggleCompactAtom = atom(null, () => {});
export const resetSettingsAtom = atom(null, () => {});
`,
  solution: `
import { atom } from 'jotai';
import { atomWithStorage, RESET } from 'jotai/utils';

export const KEY = 'shop:settings';
export const DEFAULTS = { theme: 'light', compact: false, pageSize: 12 };

// «сырое» сохранённое: что есть в хранилище — то и лежит; пусто — {}
const storedAtom = atomWithStorage(KEY, {}, undefined, { getOnInit: true });

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

export const settingsAtom = atom(
  (get) => {
    const stored = get(storedAtom);
    return { ...DEFAULTS, ...(isObject(stored) ? stored : {}) };
  },
  (get, set, patch) => {
    const stored = get(storedAtom);
    set(storedAtom, { ...(isObject(stored) ? stored : {}), ...patch });
  },
);

export const themeAtom = atom(
  (get) => get(settingsAtom).theme,
  (get, set, theme) => set(settingsAtom, { theme }),
);

export const toggleCompactAtom = atom(null, (get, set) => {
  set(settingsAtom, { compact: !get(settingsAtom).compact });
});

export const resetSettingsAtom = atom(null, (get, set) => set(storedAtom, RESET));
`,
  tests: `
import { createStore } from 'jotai';

beforeEach(() => localStorage.clear());
const saved = () => JSON.parse(localStorage.getItem(KEY));
// стор с подпиской: в приложении на атом всегда кто-то подписан (компонент), и сохранённое подтягивается
const open = () => {
  const store = createStore();
  store.sub(settingsAtom, () => {});
  return store;
};

it('пустое хранилище — значения по умолчанию', () => {
  expect(open().get(settingsAtom)).toEqual(DEFAULTS);
});

it('старый формат дополняется умолчаниями', () => {
  localStorage.setItem(KEY, JSON.stringify({ theme: 'dark' }));
  const settings = open().get(settingsAtom);
  expect(settings).toEqual({ theme: 'dark', compact: false, pageSize: 12 });
});

it('испорченный JSON и не объект — умолчания', () => {
  localStorage.setItem(KEY, '{oops');
  expect(open().get(settingsAtom)).toEqual(DEFAULTS);
  localStorage.setItem(KEY, '5');
  expect(open().get(settingsAtom)).toEqual(DEFAULTS);
  localStorage.setItem(KEY, 'null');
  expect(open().get(settingsAtom)).toEqual(DEFAULTS);
  localStorage.setItem(KEY, '[1,2]');
  expect(open().get(settingsAtom)).toEqual(DEFAULTS);
  localStorage.setItem(KEY, '"dark"');
  expect(open().get(settingsAtom)).toEqual(DEFAULTS);
});

it('в хранилище не попадают умолчания — только то, что меняли', () => {
  const store = open();
  store.set(settingsAtom, { compact: true });
  expect(saved()).toEqual({ compact: true });
});

it('запись сливается с сохранённым и попадает в localStorage', () => {
  localStorage.setItem(KEY, JSON.stringify({ theme: 'dark' }));
  const store = open();
  store.set(settingsAtom, { compact: true });
  expect(store.get(settingsAtom)).toEqual({ theme: 'dark', compact: true, pageSize: 12 });
  expect(saved()).toMatchObject({ theme: 'dark', compact: true });
});

it('запись в пустое хранилище не теряет умолчания при чтении', () => {
  const store = open();
  store.set(settingsAtom, { pageSize: 24 });
  expect(store.get(settingsAtom)).toEqual({ theme: 'light', compact: false, pageSize: 24 });
});

it('themeAtom читает и пишет одно поле', () => {
  const store = open();
  expect(store.get(themeAtom)).toBe('light');
  store.set(themeAtom, 'dark');
  expect(store.get(themeAtom)).toBe('dark');
  expect(store.get(settingsAtom).compact).toBe(false);
  expect(saved().theme).toBe('dark');
});

it('toggleCompactAtom переключает туда и обратно', () => {
  const store = open();
  store.set(toggleCompactAtom);
  expect(store.get(settingsAtom).compact).toBe(true);
  store.set(toggleCompactAtom);
  expect(store.get(settingsAtom).compact).toBe(false);
});

it('сброс удаляет ключ и возвращает умолчания', () => {
  const store = open();
  store.set(themeAtom, 'dark');
  expect(localStorage.getItem(KEY)).not.toBeNull();
  store.set(resetSettingsAtom);
  expect(localStorage.getItem(KEY)).toBeNull();
  expect(store.get(settingsAtom)).toEqual(DEFAULTS);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два слоя: «сырое» и «настоящее»',
        text: '`atomWithStorage` хранит ровно то, что лежит в хранилище. Умолчания к нему не добавишь: старый `{"theme":"dark"}` придёт целиком и без `compact`. Поэтому «сырое» — один атом (`storedAtom`), а то, что читает приложение, — производный `settingsAtom` с `{ ...DEFAULTS, ...stored }`.',
        code: `const storedAtom = atomWithStorage(KEY, {}, undefined, { getOnInit: true });`,
      },
      {
        title: 'getOnInit: true — прочитать сразу',
        text: 'По умолчанию `atomWithStorage` отдаёт `initialValue`, а сохранённое подтягивает позже — когда на атом кто-то подпишется (компонент уже отрисовался). Из-за этого вспыхивает светлая тема, хотя сохранена тёмная. `getOnInit: true` читает хранилище в момент создания атома, при загрузке модуля, и первый рендер сразу правильный.',
      },
      {
        title: 'Защита от мусора',
        text: 'Хранилище — чужая территория: пользователь мог записать что угодно, старая версия кода — другой формат. Проверка `isObject` превращает «число», `null` и массив в `{}`. Испорченный JSON `atomWithStorage` обрабатывает сам и отдаёт `initialValue`.',
        code: `const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);`,
      },
      {
        title: 'Запись: слить и положить обратно',
        text: 'В хранилище попадает сохранённое плюс патч, без умолчаний: когда в новой версии умолчание поменяется, оно подействует на тех, кто эту настройку не трогал.',
        code: `set(storedAtom, { ...stored, ...patch });`,
      },
      {
        title: 'Сброс — RESET',
        text: 'Специальное значение `RESET` из `jotai/utils` удаляет ключ из хранилища, а атом возвращается к `initialValue`.',
        code: `set(storedAtom, RESET)`,
      },
    ],
    mistakes: [
      'Класть DEFAULTS как `initialValue` атома с хранилищем: сохранённое старое значение заменяет его целиком, новых полей нет.',
      'Не указать `getOnInit: true`: первый рендер показывает значение по умолчанию, и только потом — сохранённое: вспышка не той темы (тест её не ловит — в нём подписка есть всегда).',
      'Записывать в хранилище весь `settingsAtom` вместе с умолчаниями: умолчания «замораживаются» у каждого пользователя.',
      'Сбрасывать присваиванием `set(storedAtom, {})`: в localStorage остаётся мусорный ключ `{}` вместо удалённого.',
    ],
  },
  hints: [
    'Нужны два атома: «сырой» `atomWithStorage(KEY, {}, undefined, { getOnInit: true })` и производный, который читает его через `get` и добавляет умолчания.',
    'Слить: `{ ...DEFAULTS, ...stored }`. Если `stored` не объект — подставь `{}`.',
    'Удалить ключ: `set(storedAtom, RESET)` (константа импортирована).',
  ],
});

export const familyBug = exercise({
  id: 'jotai-practice-family-bug',
  title: 'Карточки не раскрываются, а память растёт',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { atom, useAtom, useAtomValue, Provider } from 'jotai';

// В Jotai 3 atomFamily живёт в пакете jotai-family; здесь — его мини-версия.
// family(param) возвращает атом для параметра: тот же param — тот же атом (из кэша).
// areEqual — как сравнивать параметры, по умолчанию Object.is (то есть «та же ссылка»).
export function atomFamily(init, areEqual = Object.is) {
  const entries = [];
  const family = (param) => {
    const found = entries.find((e) => areEqual(e.param, param));
    if (found) return found.atom;
    const created = init(param);
    entries.push({ param, atom: created });
    return created;
  };
  family.size = () => entries.length;
  return family;
}

// Баг из тикета: «кнопка "Подробнее" не раскрывает карточку, "Раскрыто: 0" не меняется,
// а вкладка со временем тормозит». Найди причину и почини.
export const expandedFamily = atomFamily(() => atom(false));

export const PRODUCTS = [
  { id: 1, title: 'Nova S1' },
  { id: 2, title: 'Orbit S2 Pro' },
  { id: 3, title: 'Wave Buds' },
];

export const openCountAtom = atom((get) => PRODUCTS.filter((p) => get(expandedFamily({ id: p.id }))).length);

function Row({ product }) {
  const [open, setOpen] = useAtom(expandedFamily({ id: product.id }));
  return (
    <li>
      <button onClick={() => setOpen(!open)}>
        {product.title}: {open ? 'Свернуть' : 'Подробнее'}
      </button>
      {open && <p>Описание: {product.title}</p>}
    </li>
  );
}

function Total() {
  return <p>Раскрыто: {useAtomValue(openCountAtom)}</p>;
}

export default function Catalog({ store }) {
  return (
    <Provider store={store}>
      <ul>
        {PRODUCTS.map((p) => (
          <Row key={p.id} product={p} />
        ))}
      </ul>
      <Total />
    </Provider>
  );
}
`,
  solution: `
import { atom, useAtom, useAtomValue, Provider } from 'jotai';

export function atomFamily(init, areEqual = Object.is) {
  const entries = [];
  const family = (param) => {
    const found = entries.find((e) => areEqual(e.param, param));
    if (found) return found.atom;
    const created = init(param);
    entries.push({ param, atom: created });
    return created;
  };
  family.size = () => entries.length;
  return family;
}

// Параметр — объект { id }: каждый вызов создаёт новый объект, и Object.is считает его новым.
// Сравниваем по содержимому.
export const expandedFamily = atomFamily(() => atom(false), (a, b) => a.id === b.id);

export const PRODUCTS = [
  { id: 1, title: 'Nova S1' },
  { id: 2, title: 'Orbit S2 Pro' },
  { id: 3, title: 'Wave Buds' },
];

export const openCountAtom = atom((get) => PRODUCTS.filter((p) => get(expandedFamily({ id: p.id }))).length);

function Row({ product }) {
  const [open, setOpen] = useAtom(expandedFamily({ id: product.id }));
  return (
    <li>
      <button onClick={() => setOpen(!open)}>
        {product.title}: {open ? 'Свернуть' : 'Подробнее'}
      </button>
      {open && <p>Описание: {product.title}</p>}
    </li>
  );
}

function Total() {
  return <p>Раскрыто: {useAtomValue(openCountAtom)}</p>;
}

export default function Catalog({ store }) {
  return (
    <Provider store={store}>
      <ul>
        {PRODUCTS.map((p) => (
          <Row key={p.id} product={p} />
        ))}
      </ul>
      <Total />
    </Provider>
  );
}
`,
  tests: `
import { createStore } from 'jotai';

it('карточка раскрывается и сворачивается', () => {
  render(<Catalog store={createStore()} />);
  fireEvent.click(screen.getByText('Nova S1: Подробнее'));
  expect(screen.getByText('Nova S1: Свернуть')).toBeTruthy();
  expect(screen.getByText('Описание: Nova S1')).toBeTruthy();
  fireEvent.click(screen.getByText('Nova S1: Свернуть'));
  expect(screen.queryByText('Описание: Nova S1')).toBeNull();
});

it('раскрытие одной карточки не трогает другие', () => {
  render(<Catalog store={createStore()} />);
  fireEvent.click(screen.getByText('Wave Buds: Подробнее'));
  expect(screen.getByText('Nova S1: Подробнее')).toBeTruthy();
  expect(screen.getByText('Wave Buds: Свернуть')).toBeTruthy();
});

it('итог «Раскрыто» считает раскрытые карточки', () => {
  render(<Catalog store={createStore()} />);
  expect(screen.getByText('Раскрыто: 0')).toBeTruthy();
  fireEvent.click(screen.getByText('Nova S1: Подробнее'));
  fireEvent.click(screen.getByText('Orbit S2 Pro: Подробнее'));
  expect(screen.getByText('Раскрыто: 2')).toBeTruthy();
  fireEvent.click(screen.getByText('Nova S1: Свернуть'));
  expect(screen.getByText('Раскрыто: 1')).toBeTruthy();
});

it('кэш семейства не растёт при перерисовках: по атому на товар', () => {
  render(<Catalog store={createStore()} />);
  for (let i = 0; i < 5; i++) {
    fireEvent.click(screen.getByText(/Nova S1: /));
  }
  expect(expandedFamily.size()).toBeLessThanOrEqual(PRODUCTS.length);
});

it('состояние живёт в сторе: в другом сторе карточки закрыты', () => {
  const a = createStore();
  const b = createStore();
  const first = render(<Catalog store={a} />);
  fireEvent.click(screen.getByText('Nova S1: Подробнее'));
  first.unmount();
  render(<Catalog store={b} />);
  expect(screen.getByText('Раскрыто: 0')).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизвести: клик — и ничего',
        text: 'Кнопка нажимается, `setOpen(true)` вызывается, но подпись не меняется. Значит, запись попала не в тот атом, который читает компонент после перерисовки.',
      },
      {
        title: 'Атом — это объект, его личность — ссылка',
        text: 'Состояние в Jotai лежит в сторе под ключом «объект-атом». Новый объект `atom(false)` — новое место для состояния, и оно всегда `false`. Семейство должно отдавать один и тот же атом на один и тот же параметр.',
      },
      {
        title: 'Кэш сравнивает параметры через Object.is',
        text: '`expandedFamily({ id: 1 })` каждый раз передаёт новый объект `{ id: 1 }`. `Object.is({ id: 1 }, { id: 1 })` — `false`: разные ссылки. Кэш «не узнаёт» параметр, создаёт новый атом и кладёт в `entries`.',
        code: `Object.is({ id: 1 }, { id: 1 }); // false`,
      },
      {
        title: 'Два следствия одной причины',
        text: 'Клик пишет в атом №1, перерисовка читает атом №2 — состояние «потеряно». А `entries` растёт на каждый рендер — это и есть утечка памяти из тикета (`family.size()` в тестах).',
      },
      {
        title: 'Починка: сравнивать по содержимому — или передавать примитив',
        text: 'Третий аргумент `areEqual` задаёт сравнение: `(a, b) => a.id === b.id`. Другой вариант — вообще не заворачивать id в объект: `expandedFamily(product.id)`. Число сравнивается по значению, `areEqual` не нужен.',
        code: `atomFamily(() => atom(false), (a, b) => a.id === b.id)`,
      },
    ],
    mistakes: [
      'Лечить симптом: убрать `{ id }` из одного компонента, но оставить в `openCountAtom` — итог «Раскрыто» всё равно врёт.',
      'Хранить атомы в `useState` или `useRef` каждого компонента: счётчик «Раскрыто» не увидит состояние других строк.',
      'Сравнивать параметры через `JSON.stringify` в `areEqual`: на больших объектах это медленно и ломается на порядке ключей.',
      'Никогда не вызывать `remove`: семейство держит атомы навсегда (в реальном `atomFamily` есть `remove` и `setShouldRemove`).',
    ],
  },
  hints: [
    'Что вернёт `Object.is({ id: 1 }, { id: 1 })`? Сколько атомов создаст `expandedFamily({ id: 1 })` при пяти рендерах?',
    'Починить можно в одном месте — там, где создаётся семейство: у `atomFamily` есть второй параметр.',
    'Альтернатива: передавать в семейство число `product.id`, а не объект.',
  ],
});

export const asyncCategories = exercise({
  id: 'jotai-practice-async-categories',
  title: 'Категории с сервера: загрузка, ошибка и «Повторить»',
  level: 'S',
  env: 'react',
  starter: `
import { Suspense } from 'react';
import { atom, useAtomValue, useSetAtom, useAtom, Provider } from 'jotai';
import { unwrap, atomWithRefresh } from 'jotai/utils';
import { api } from '@academy/api';

// Выбранные категории (id) — общий атом панели фильтров.
export const selectedAtom = atom([]);

// 1. categoriesAtom — асинхронный атом с перезагрузкой: читает api.categories({ signal }) (signal — из второго
//    аргумента функции чтения). store.set(categoriesAtom) без аргументов запускает запрос заново.
export const categoriesAtom = atom([]);

// 2. loadable(anAtom) — в Jotai 3 готового нет, соберём из unwrap. Возвращает атом со значением:
//    { state: 'loading' }                      — запрос идёт, данных ещё не было;
//    { state: 'loading', data: прошлыеДанные } — идёт перезагрузка, прошлые данные известны;
//    { state: 'hasData', data }                — готово;
//    { state: 'hasError', error }              — запрос упал.
export function loadable(anAtom) {
  return atom({ state: 'loading' });
}
export const categoriesStateAtom = loadable(categoriesAtom);

// 3. CategoryFilter — по состоянию categoriesStateAtom показывает:
//    loading без data   — «Загружаем категории…»;
//    hasData            — флажок на каждую категорию (подпись — title), клик переключает id в selectedAtom,
//                         и кнопку «Обновить» (перезагрузка);
//    loading с data     — тот же список и надпись «Обновляем…» (список не исчезает);
//    hasError           — «Не удалось загрузить: <сообщение ошибки>» и кнопка «Повторить».
export function CategoryFilter() {
  return <p>…</p>;
}

// 4. CategoryCount — второй способ читать тот же атом: через Suspense. useAtomValue(categoriesAtom) приостанавливает
//    компонент, пока промис не готов (React показывает fallback ближайшего <Suspense>). Показать «Категорий: N».
//    Обёртка <Suspense> уже есть в CountApp. Оба компонента читают один атом — запрос должен уйти один.
export function CategoryCount() {
  return <p>…</p>;
}

export default function App({ store }) {
  return (
    <Provider store={store}>
      <CategoryFilter />
    </Provider>
  );
}

export function CountApp({ store }) {
  return (
    <Provider store={store}>
      <Suspense fallback={<p>Считаем…</p>}>
        <CategoryCount />
      </Suspense>
      <CategoryFilter />
    </Provider>
  );
}
`,
  solution: `
import { Suspense } from 'react';
import { atom, useAtomValue, useSetAtom, useAtom, Provider } from 'jotai';
import { unwrap, atomWithRefresh } from 'jotai/utils';
import { api } from '@academy/api';

export const selectedAtom = atom([]);

export const categoriesAtom = atomWithRefresh((get, { signal }) => api.categories({ signal }));

const LOADING = { state: 'loading' };

export function loadable(anAtom) {
  // пока промис не готов, unwrap отдаёт результат fallback; prev — последнее успешное значение
  const unwrapped = unwrap(anAtom, (prev) => (prev === undefined ? LOADING : { state: 'loading', data: prev }));
  return atom((get) => {
    try {
      const value = get(unwrapped);
      if (value === LOADING || (value && value.state === 'loading')) return value;
      return { state: 'hasData', data: value };
    } catch (error) {
      return { state: 'hasError', error };
    }
  });
}
export const categoriesStateAtom = loadable(categoriesAtom);

export function CategoryFilter() {
  const status = useAtomValue(categoriesStateAtom);
  const refresh = useSetAtom(categoriesAtom);
  const [selected, setSelected] = useAtom(selectedAtom);

  if (status.state === 'hasError') {
    return (
      <div>
        <p>Не удалось загрузить: {status.error.message}</p>
        <button onClick={() => refresh()}>Повторить</button>
      </div>
    );
  }
  if (status.data === undefined) return <p>Загружаем категории…</p>;

  const toggle = (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div>
      {status.state === 'loading' ? <p>Обновляем…</p> : <button onClick={() => refresh()}>Обновить</button>}
      <ul>
        {status.data.map((c) => (
          <li key={c.id}>
            <label>
              <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />
              {c.title}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CategoryCount() {
  const list = useAtomValue(categoriesAtom); // промис ещё не готов → компонент приостановлен, виден fallback
  return <p>Категорий: {list.length}</p>;
}

export default function App({ store }) {
  return (
    <Provider store={store}>
      <CategoryFilter />
    </Provider>
  );
}

export function CountApp({ store }) {
  return (
    <Provider store={store}>
      <Suspense fallback={<p>Считаем…</p>}>
        <CategoryCount />
      </Suspense>
      <CategoryFilter />
    </Provider>
  );
}
`,
  tests: `
import { createStore } from 'jotai';

beforeEach(() => {
  api.delay = 60;
});
afterEach(() => waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true)));

it('сначала «Загружаем», потом шесть флажков', async () => {
  render(<App store={createStore()} />);
  expect(screen.getByText('Загружаем категории…')).toBeTruthy();
  const boxes = await screen.findAllByRole('checkbox');
  expect(boxes.length).toBe(6);
  expect(screen.getByLabelText('Смартфоны')).toBeTruthy();
  expect(screen.queryByText('Загружаем категории…')).toBeNull();
});

it('клик по флажку переключает id в selectedAtom', async () => {
  const store = createStore();
  render(<App store={store} />);
  expect(screen.getByText('Загружаем категории…')).toBeTruthy();
  const phones = await screen.findByLabelText('Смартфоны');
  fireEvent.click(phones);
  expect(store.get(selectedAtom)).toEqual(['phones']);
  fireEvent.click(screen.getByLabelText('Часы'));
  expect(store.get(selectedAtom)).toEqual(['phones', 'watches']);
  fireEvent.click(screen.getByLabelText('Смартфоны'));
  expect(store.get(selectedAtom)).toEqual(['watches']);
  expect(screen.getByLabelText('Часы').checked).toBe(true);
});

it('ошибка: текст сообщения, «Повторить» снова грузит', async () => {
  api.failNext(1, 500);
  render(<App store={createStore()} />);
  expect(screen.getByText('Загружаем категории…')).toBeTruthy();
  await screen.findByText(/Не удалось загрузить: Сервер недоступен/);
  fireEvent.click(screen.getByText('Повторить'));
  const boxes = await screen.findAllByRole('checkbox');
  expect(boxes.length).toBe(6);
  expect(screen.queryByText(/Не удалось загрузить/)).toBeNull();
  expect(api.log.map((r) => r.status)).toEqual([500, 200]);
});

it('«Обновить»: список не исчезает, пока идёт перезагрузка', async () => {
  render(<App store={createStore()} />);
  expect(screen.getByText('Загружаем категории…')).toBeTruthy();
  await screen.findAllByRole('checkbox');
  fireEvent.click(screen.getByText('Обновить'));
  expect(screen.getByText('Обновляем…')).toBeTruthy();
  expect(screen.getAllByRole('checkbox').length).toBe(6); // прошлые данные на месте
  await screen.findByText('Обновить');
  expect(api.log.length).toBe(2);
});

it('loadable без React: loading → hasData', async () => {
  const store = createStore();
  expect(store.get(categoriesStateAtom).state).toBe('loading');
  await waitFor(() => expect(store.get(categoriesStateAtom).state).toBe('hasData'), { timeout: 400 });
  expect(store.get(categoriesStateAtom).data.length).toBe(6);
});

it('перезагрузка после ошибки показывает прошлые данные, если они были', async () => {
  const store = createStore();
  render(<App store={store} />);
  expect(screen.getByText('Загружаем категории…')).toBeTruthy();
  await screen.findAllByRole('checkbox');
  api.failNext(1, 500);
  fireEvent.click(screen.getByText('Обновить'));
  await screen.findByText(/Не удалось загрузить/);
  fireEvent.click(screen.getByText('Повторить'));
  expect(screen.getByText('Обновляем…')).toBeTruthy();
  await screen.findByText('Обновить');
});
it('Suspense: CategoryCount ждёт промис, а с CategoryFilter у него один запрос', async () => {
  render(<CountApp store={createStore()} />);
  expect(screen.getByText('Считаем…')).toBeTruthy();
  expect(screen.getByText('Загружаем категории…')).toBeTruthy();
  expect(await screen.findByText('Категорий: 6')).toBeTruthy();
  expect((await screen.findAllByRole('checkbox')).length).toBe(6);
  expect(screen.queryByText('Считаем…')).toBeNull();
  expect(api.log.length).toBe(1); // одно значение атома — один промис на оба компонента
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Асинхронный атом возвращает промис',
        text: 'Если функция чтения `async`, значением атома будет промис. `atomWithRefresh` — тот же `atom`, но у него есть запись без аргументов: она заново вызывает функцию чтения. Из второго аргумента берём `signal`: если зависимость поменяется, Jotai отменит старый запрос.',
        code: `atomWithRefresh((get, { signal }) => api.categories({ signal }))`,
      },
      {
        title: 'unwrap: достать значение из промиса, не приостанавливая компонент',
        text: '`useAtomValue` на промис-атоме приостанавливает компонент (Suspense). `unwrap(атом, fallback)` делает другой атом: пока промис не готов, отдаёт результат `fallback(прошлоеЗначение)`, а как готов — само значение. Если промис отклонён, `unwrap` бросает ошибку при чтении.',
        code: `unwrap(anAtom, (prev) => prev === undefined ? LOADING : { state: 'loading', data: prev })`,
      },
      {
        title: 'loadable: ловим ошибку и упаковываем в состояние',
        text: '`get(unwrapped)` бросает ошибку, если промис отклонён. Оборачиваем в `try/catch` и возвращаем `{ state: "hasError", error }`. Так компонент всегда получает обычный объект и не нуждается в ErrorBoundary.',
      },
      {
        title: 'Четыре состояния — четыре ветки',
        text: 'Сначала проверяем ошибку, потом «данных ещё нет», остальное — список. Когда `state === "loading"`, а `data` уже есть, список остаётся на экране с подписью «Обновляем…»: так интерфейс не мигает.',
      },
      {
        title: 'Второй путь: Suspense',
        text: '`useAtomValue(categoriesAtom)` без `unwrap` получает промис и приостанавливает компонент: React показывает fallback ближайшего `<Suspense>`, а когда промис выполнится — рендерит компонент заново, уже со списком. Значение атома одно на стор, поэтому `CategoryFilter` (через `unwrap`) и `CategoryCount` (через Suspense) ждут один и тот же промис — запрос уходит один. Ошибку при этом ловит граница ошибок, а не `try/catch`.',
        code: `function CategoryCount() {
  const list = useAtomValue(categoriesAtom);
  return <p>Категорий: {list.length}</p>;
}`,
      },
      {
        title: 'Повторить — это запись в тот же атом',
        text: '`useSetAtom(categoriesAtom)()` вызывает запись без аргументов, а `atomWithRefresh` в ответ создаёт новый промис. `unwrap` помнит последнее успешное значение, поэтому после ошибки и повтора `prev` — прежний список.',
      },
    ],
    mistakes: [
      'Не обернуть `get(unwrapped)` в `try/catch`: отклонённый промис становится исключением при рендере, страница падает.',
      'Передать в `fallback` постоянный объект и забыть про `prev`: при «Обновить» список пропадает на каждую перезагрузку.',
      'Создавать `loadable(categoriesAtom)` внутри компонента: каждый рендер — новый атом, состояние сбрасывается.',
      'Не передать `signal` в запрос: при смене зависимостей старые запросы продолжают лететь и тратят трафик.',
    ],
  },
  hints: [
    '`atomWithRefresh((get, { signal }) => api.categories({ signal }))` — и перезагрузка `useSetAtom(categoriesAtom)()`.',
    '`unwrap(anAtom, (prev) => …)`: `prev` — последнее успешное значение или `undefined`.',
    'Внутри атома-обёртки: `try { const v = get(unwrapped); … } catch (error) { return { state: \'hasError\', error }; }`.',
    '`CategoryCount` — одна строка: `useAtomValue(categoriesAtom)` уже возвращает массив, ожидание берёт на себя `<Suspense>`.',
  ],
});

export const atomQuiz = quiz({
  id: 'jotai-practice-atom-quiz',
  level: 'M',
  question: 'Строке каталога нужно своё булево состояние «раскрыта». Какие способы получить его работают: состояние сохраняется между перерисовками и принадлежит именно этой строке?',
  code: `function Row({ id }) {
  const [open, setOpen] = useAtom(/* ??? */);
  return <button onClick={() => setOpen(!open)}>{id}: {String(open)}</button>;
}`,
  options: [
    { text: '`useAtom(atom(false))`', explain: 'Атом создаётся заново при каждом рендере. Запись попадает в старый атом, чтение — из нового: клик «не работает».' },
    { text: '`const openAtom = useMemo(() => atom(false), []); … useAtom(openAtom)`', correct: true, explain: '`useMemo` с пустым списком создаёт атом один раз за жизнь компонента. Состояние принадлежит этой строке (но другие компоненты его не увидят).' },
    { text: '`useAtom(expandedFamily(id))`, где семейство создано один раз на уровне модуля, а `id` — число', correct: true, explain: 'Семейство хранит атом на параметр; число сравнивается по значению, значит, атом тот же. Состояние видно и другим компонентам: можно посчитать «раскрыто N».' },
    { text: '`useAtom(expandedFamily({ id }))` при семействе без `areEqual`', explain: 'Новый объект каждый раз → `Object.is` считает параметр новым → новый атом и растущий кэш.' },
    { text: '`useAtom(expandedById[id])`, где `expandedById` — объект с атомами, собранный один раз на уровне модуля', correct: true, explain: 'Атомы созданы один раз, ссылки стабильны. Минус: набор id должен быть известен заранее.' },
  ],
});

export const catalogDemo = playground({
  id: 'jotai-practice-catalog-demo',
  env: 'react',
  title: 'Каталог целиком: фильтры, «найдено N», настройки, категории с сервера',
  code: `
import { useState } from 'react';
import { atom, useAtom, useAtomValue, useSetAtom, Provider, createStore } from 'jotai';
import { atomWithStorage, atomWithRefresh, unwrap, selectAtom, RESET } from 'jotai/utils';
import { api } from '@academy/api';

// ── shared/loadable.js — в Jotai 3 готового loadable нет ─────────────────────────────
const LOADING = { state: 'loading' };
function loadable(anAtom) {
  const unwrapped = unwrap(anAtom, (prev) => (prev === undefined ? LOADING : { state: 'loading', data: prev }));
  return atom((get) => {
    try {
      const v = get(unwrapped);
      return v === LOADING || (v && v.state === 'loading') ? v : { state: 'hasData', data: v };
    } catch (error) {
      return { state: 'hasError', error };
    }
  });
}

// ── features/catalog/model/filters.js — по атому на поле ──────────────────────────────
const searchAtom = atom('');
const maxPriceAtom = atom(null);
const categoriesAtom = atom([]);
const sortAtom = atom('price');
const toggleCategoryAtom = atom(null, (get, set, id) => {
  const list = get(categoriesAtom);
  set(categoriesAtom, list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
});
const resetFiltersAtom = atom(null, (get, set) => {
  set(searchAtom, '');
  set(maxPriceAtom, null);
  set(categoriesAtom, []);
  set(sortAtom, 'price');
});
const activeCountAtom = atom(
  (get) => [get(searchAtom).trim() !== '', get(maxPriceAtom) !== null, get(categoriesAtom).length > 0].filter(Boolean).length,
);

// ── features/catalog/model/data.js — данные с сервера ─────────────────────────────────
const productsAtom = atomWithRefresh((get, { signal }) =>
  api.products.list({ pageSize: 48 }, { signal }).then((page) => page.items),
);
const productsStateAtom = loadable(productsAtom);
const categoriesDataAtom = atomWithRefresh((get, { signal }) => api.categories({ signal }));
const categoriesStateAtom = loadable(categoriesDataAtom);

const SORTERS = { price: (a, b) => a.price - b.price, '-price': (a, b) => b.price - a.price, rating: (a, b) => b.rating - a.rating };
const visibleAtom = atom((get) => {
  const state = get(productsStateAtom);
  if (state.data === undefined) return [];
  const q = get(searchAtom).trim().toLowerCase();
  const cats = get(categoriesAtom);
  const max = get(maxPriceAtom);
  return state.data
    .filter((p) => !q || p.title.toLowerCase().includes(q))
    .filter((p) => cats.length === 0 || cats.includes(p.category))
    .filter((p) => max === null || p.price <= max)
    .sort(SORTERS[get(sortAtom)]);
});
const countAtom = atom((get) => get(visibleAtom).length);

// ── features/settings/model.js — настройки в localStorage ─────────────────────────────
const DEFAULTS = { theme: 'light', compact: false };
const storedAtom = atomWithStorage('academy-catalog-settings', {}, undefined, { getOnInit: true });
const settingsAtom = atom(
  (get) => ({ ...DEFAULTS, ...get(storedAtom) }),
  (get, set, patch) => set(storedAtom, { ...get(storedAtom), ...patch }),
);
const compactAtom = selectAtom(settingsAtom, (s) => s.compact);

// ── счётчик перерисовок: видно, кто подписан на что ──────────────────────────────────
const renders = {};
const useCount = (name) => { renders[name] = (renders[name] ?? 0) + 1; return renders[name]; };

// ── features/catalog/ui ───────────────────────────────────────────────────────────────
function Search() {
  const n = useCount('Search');
  const [value, setValue] = useAtom(searchAtom);
  return (
    <label>
      Поиск <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Orbit…" />{' '}
      <small>рендеров: {n}</small>
    </label>
  );
}

function Sort() {
  const n = useCount('Sort');
  const [sort, setSort] = useAtom(sortAtom);
  return (
    <label>
      Сортировка{' '}
      <select value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="price">дешевле</option>
        <option value="-price">дороже</option>
        <option value="rating">по рейтингу</option>
      </select>{' '}
      <small>рендеров: {n}</small>
    </label>
  );
}

function MaxPrice() {
  const [max, setMax] = useAtom(maxPriceAtom);
  return (
    <label>
      До <input type="number" style={{ width: 90 }} value={max ?? ''} onChange={(e) => setMax(e.target.value === '' ? null : Number(e.target.value))} /> ₽
    </label>
  );
}

function Categories() {
  const status = useAtomValue(categoriesStateAtom);
  const refresh = useSetAtom(categoriesDataAtom);
  const [selected] = useAtom(categoriesAtom);
  const toggle = useSetAtom(toggleCategoryAtom);
  if (status.state === 'hasError')
    return <p style={{ color: '#c33' }}>Категории: {status.error.message} <button onClick={() => refresh()}>Повторить</button></p>;
  if (status.data === undefined) return <p>Загружаем категории…</p>;
  return (
    <p>
      {status.data.map((c) => (
        <label key={c.id} style={{ marginRight: 8 }}>
          <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} /> {c.title}
        </label>
      ))}
    </p>
  );
}

function Summary() {
  const n = useCount('Summary');
  const count = useAtomValue(countAtom);
  const active = useAtomValue(activeCountAtom);
  const reset = useSetAtom(resetFiltersAtom);
  return (
    <p>
      <b>Найдено: {count}</b> · фильтров: {active} <button onClick={reset} disabled={!active}>Сбросить</button>{' '}
      <small>рендеров: {n}</small>
    </p>
  );
}

function List() {
  const status = useAtomValue(productsStateAtom);
  const visible = useAtomValue(visibleAtom);
  const compact = useAtomValue(compactAtom);
  const refresh = useSetAtom(productsAtom);
  if (status.state === 'hasError')
    return <p style={{ color: '#c33' }}>Товары: {status.error.message} <button onClick={() => refresh()}>Повторить</button></p>;
  if (status.data === undefined) return <p>Загружаем товары…</p>;
  return (
    <ul style={{ lineHeight: compact ? 1.2 : 1.8, margin: 0, paddingLeft: 18, opacity: status.state === 'loading' ? 0.5 : 1 }}>
      {visible.map((p) => (
        <li key={p.id}>{p.title} — {p.price.toLocaleString('ru')} ₽ · ★{p.rating}</li>
      ))}
    </ul>
  );
}

function Settings() {
  const [settings, setSettings] = useAtom(settingsAtom);
  const setStored = useSetAtom(storedAtom);
  return (
    <p style={{ borderTop: '1px solid #ccc', paddingTop: 6 }}>
      Настройки (сохраняются в браузере):{' '}
      <label><input type="checkbox" checked={settings.compact} onChange={(e) => setSettings({ compact: e.target.checked })} /> компактный список</label>{' '}
      <label>
        тема{' '}
        <select value={settings.theme} onChange={(e) => setSettings({ theme: e.target.value })}>
          <option value="light">светлая</option>
          <option value="dark">тёмная</option>
        </select>
      </label>{' '}
      <button onClick={() => setStored(RESET)}>Сбросить настройки</button>
    </p>
  );
}

function Controls() {
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <Search />
      <Sort />
      <MaxPrice />
      <Categories />
    </div>
  );
}

function Reload() {
  const reloadProducts = useSetAtom(productsAtom);
  const reloadCategories = useSetAtom(categoriesDataAtom);
  return <button onClick={() => { reloadProducts(); reloadCategories(); }}>Перезагрузить</button>;
}

function Shell() {
  const { theme } = useAtomValue(settingsAtom);
  return (
    <div style={{ padding: 8, fontFamily: 'system-ui, sans-serif', background: theme === 'dark' ? '#223' : '#fff', color: theme === 'dark' ? '#eef' : '#123' }}>
      <button onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button> <Reload />
      <Controls />
      <Summary />
      <List />
      <Settings />
    </div>
  );
}

export default function App() {
  // свой стор на приложение: изоляция и удобство тестов; без Provider жил бы глобальный стор
  const [store] = useState(() => createStore());
  return (
    <Provider store={store}>
      <Shell />
    </Provider>
  );
}
`,
});
