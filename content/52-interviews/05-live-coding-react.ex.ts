import { exercise, quiz } from '../../src/data/types';

export const todoFilters = exercise({
  id: 'live-todo-filters',
  title: 'Список дел с фильтрами',
  env: 'react',
  level: 'J',
  starter: `
import { useState } from 'react';

// Todos: список дел.
// — поле ввода (textbox) и кнопка «Добавить». Текст обрезается по краям (trim); пустой — не добавляется.
//   После добавления поле очищается.
// — у каждого дела чекбокс (подпись — текст дела): отмечает «выполнено».
// — кнопки-фильтры «Все», «Активные», «Выполненные» показывают нужную часть списка.
// — внизу текст «Осталось: N», где N — число НЕвыполненных дел (из всего списка, а не только видимых).
export default function Todos() {
  return <div>Todo</div>;
}
`,
  solution: `
import { useRef, useState } from 'react';

export default function Todos() {
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('all');
  const nextId = useRef(1);

  function add(e) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setItems((prev) => [...prev, { id: nextId.current++, text: value, done: false }]);
    setText('');
  }

  function toggle(id) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, done: !it.done } : it)));
  }

  const visible = items.filter((it) =>
    filter === 'all' ? true : filter === 'active' ? !it.done : it.done,
  );
  const left = items.filter((it) => !it.done).length;

  return (
    <div>
      <form onSubmit={add}>
        <input value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit">Добавить</button>
      </form>
      <div>
        <button onClick={() => setFilter('all')}>Все</button>
        <button onClick={() => setFilter('active')}>Активные</button>
        <button onClick={() => setFilter('done')}>Выполненные</button>
      </div>
      <ul>
        {visible.map((it) => (
          <li key={it.id}>
            <label>
              <input type="checkbox" checked={it.done} onChange={() => toggle(it.id)} />
              {it.text}
            </label>
          </li>
        ))}
      </ul>
      <p>Осталось: {left}</p>
    </div>
  );
}
`,
  tests: `
const add = (value) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Добавить' }));
};
const shown = () => screen.queryAllByRole('listitem').map((li) => li.textContent);
const filter = (name) => fireEvent.click(screen.getByRole('button', { name }));

it('добавляет дело, обрезает пробелы и очищает поле', () => {
  render(<Todos />);
  add('  купить хлеб  ');
  expect(shown()).toEqual(['купить хлеб']);
  expect(screen.getByRole('textbox').value).toBe('');
});
it('пустое дело не добавляется', () => {
  render(<Todos />);
  add('   ');
  expect(shown()).toEqual([]);
});
it('чекбокс отмечает дело и меняет счётчик', () => {
  render(<Todos />);
  add('а');
  add('б');
  expect(screen.getByText('Осталось: 2')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('а'));
  expect(screen.getByLabelText('а').checked).toBe(true);
  expect(screen.getByText('Осталось: 1')).toBeTruthy();
});
it('фильтры показывают нужную часть списка', () => {
  render(<Todos />);
  add('а');
  add('б');
  add('в');
  fireEvent.click(screen.getByLabelText('б'));
  filter('Активные');
  expect(shown()).toEqual(['а', 'в']);
  filter('Выполненные');
  expect(shown()).toEqual(['б']);
  filter('Все');
  expect(shown()).toEqual(['а', 'б', 'в']);
});
it('счётчик считает весь список, а не видимую часть', () => {
  render(<Todos />);
  add('а');
  add('б');
  fireEvent.click(screen.getByLabelText('а'));
  filter('Выполненные');
  expect(screen.getByText('Осталось: 1')).toBeTruthy();
});
it('отметка в отфильтрованном списке не портит остальные дела', () => {
  render(<Todos />);
  add('а');
  add('б');
  add('в');
  filter('Активные');
  fireEvent.click(screen.getByLabelText('б'));
  expect(shown()).toEqual(['а', 'в']);
  filter('Все');
  expect(screen.getByLabelText('а').checked).toBe(false);
  expect(screen.getByLabelText('б').checked).toBe(true);
  expect(screen.getByLabelText('в').checked).toBe(false);
});
`,
  hints: [
    'В state лежит ОДИН полный список дел и выбранный фильтр. Видимый список не храни: вычисляй при рендере через `filter`.',
    'Счётчик «Осталось» — тоже вычисляется из полного списка при рендере, отдельное состояние не нужно.',
    'Для `key` нужен стабильный id дела: заведи счётчик в `useRef`. Индекс массива не годится, пока дела можно отмечать в отфильтрованном списке.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что в состоянии', text: 'Три значения: `items` (весь список), `text` (что набрано в поле), `filter` (`all`, `active` или `done`). Больше ничего: всё остальное выводится из них.' },
      { title: 'Добавление', text: 'Обрезаем пробелы, пустое отбрасываем, иначе кладём в конец новый объект с уникальным `id` и очищаем поле. Функция `(prev) => [...prev, ...]` не зависит от устаревшего значения.', code: `const value = text.trim();\nif (!value) return;\nsetItems((prev) => [...prev, { id: nextId.current++, text: value, done: false }]);\nsetText('');` },
      { title: 'Отметка', text: 'Чекбокс вызывает `toggle(id)`: проходим по списку и у нужного дела меняем `done` на копии. Находим дело по `id`, а не по индексу: в отфильтрованном списке индекс видимого элемента не равен индексу в полном.' },
      { title: 'Производные значения', text: '`visible` и `left` считаются при каждом рендере из `items` и `filter`. Это дёшево, а хранить их в state значило бы поддерживать две копии правды и рано или поздно их рассинхронизировать.', code: `const visible = items.filter((it) =>\n  filter === 'all' ? true : filter === 'active' ? !it.done : it.done,\n);\nconst left = items.filter((it) => !it.done).length;` },
    ],
    mistakes: [
      'Хранить отфильтрованный список в отдельном state: после отметки дела придётся обновлять две копии, и одна из них устареет.',
      'Считать `left` по `visible`: в фильтре «Выполненные» счётчик покажет 0 вместо числа невыполненных.',
      'Использовать индекс как `key` или как идентификатор дела: после фильтра отметится не то дело.',
    ],
  },
});

export const searchRaceBug = exercise({
  id: 'live-search-race-bug',
  title: '🐞 Поиск показывает чужой результат',
  env: 'react',
  kind: 'bug',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

// Search: поле поиска. Для каждого непустого запроса вызывается search(query) → Promise<string[]>,
// результаты показываются списком. Пока запрос пуст — список пуст.
// Баг: сеть отвечает не по порядку. Если пользователь набрал «a», потом «ab», а ответ на «a» пришёл
// ПОЗЖЕ, на экране остаются результаты для «a», хотя в поле «ab». Найди причину и исправь.
export default function Search({ search }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!query) {
      setResults([]);
      return;
    }
    search(query).then(setResults);
  }, [query, search]);

  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>
        {results.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function Search({ search }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!query) {
      setResults([]);
      return;
    }
    let ignore = false;
    search(query).then((r) => {
      if (!ignore) setResults(r);
    });
    return () => {
      ignore = true;
    };
  }, [query, search]);

  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>
        {results.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
}
`,
  tests: `
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};
const type = (value) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });
const items = () => screen.queryAllByRole('listitem').map((li) => li.textContent);

it('показывает результаты запроса', async () => {
  const search = vi.fn((q) => Promise.resolve([q + '-1']));
  render(<Search search={search} />);
  type('a');
  await waitFor(() => expect(items()).toEqual(['a-1']));
});
it('медленный ответ на старый запрос не затирает новый', async () => {
  const calls = [];
  const search = vi.fn(() => { const d = deferred(); calls.push(d); return d.promise; });
  render(<Search search={search} />);
  type('a');
  type('ab');
  await act(async () => { calls[1].resolve(['ab-1']); });
  expect(items()).toEqual(['ab-1']);
  await act(async () => { calls[0].resolve(['a-1']); });
  expect(items()).toEqual(['ab-1']);
});
it('ответ, пришедший после очистки поля, не возвращает список', async () => {
  const calls = [];
  const search = vi.fn(() => { const d = deferred(); calls.push(d); return d.promise; });
  render(<Search search={search} />);
  type('a');
  type('');
  await act(async () => { calls[0].resolve(['a-1']); });
  expect(items()).toEqual([]);
});
it('поле очищено — запрос не отправляется', () => {
  const search = vi.fn(() => Promise.resolve([]));
  render(<Search search={search} />);
  type('a');
  type('');
  expect(search).toHaveBeenCalledTimes(1);
});
`,
  hints: [
    'Каждое нажатие клавиши запускает отдельный запрос. Ответы на них приходят в любом порядке, и `setResults` вызывает тот, кто пришёл последним, а не тот, кто был запрошен последним.',
    'Нужно, чтобы запоздавший ответ знал: «моего запроса уже нет в поле». Подумай про переменную внутри эффекта и функцию очистки (`return () => ...`).',
    'Очистка эффекта вызывается перед следующим запуском эффекта и при размонтировании. Пусть она «выключает» ответ своего запроса.',
  ],
  walkthrough: {
    steps: [
      { title: 'Воспроизведём', text: 'Набираем «a»: запрос 1 уходит. Сразу «ab»: запрос 2 уходит. Сервер отвечает на второй быстрее: на экране `ab-1`. Потом приходит ответ на первый, `.then(setResults)` срабатывает, и на экране `a-1` при поле «ab». Каждый запрос не знает, что его уже обогнали.' },
      { title: 'Идея исправления', text: 'У каждого запуска эффекта своя переменная `ignore`. Следующий запуск (или размонтирование) сначала вызывает очистку предыдущего, и она ставит `ignore = true`. Значит, ответ на устаревший запрос видит `ignore === true` и ничего не делает.', code: `let ignore = false;\nsearch(query).then((r) => {\n  if (!ignore) setResults(r);\n});\nreturn () => { ignore = true; };` },
      { title: 'Пустой запрос', text: 'Если поле очистили, очистка эффекта для прежнего запроса тоже сработает (она вызывается при любом изменении `query`), поэтому поздний ответ на «a» не вернёт список в пустое поле.' },
    ],
    mistakes: [
      'Проверять `if (query === текущий)` внутри `.then`: замыкание видит `query` того рендера, в котором создано, и сравнение всегда истинно.',
      'Поставить флаг в `useState`: смена state вызовет рендер, а старый запрос всё равно прочитает своё устаревшее значение.',
      'Положить `ignore` вне эффекта (в компонент или модуль): он общий для всех запросов, и «выключить» можно только все сразу.',
    ],
  },
});

export const autocomplete = exercise({
  id: 'live-autocomplete',
  title: '🔧 Автокомплит с debounce',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useState } from 'react';

// Autocomplete({ search }) — поле поиска с подсказками. search(query) → Promise<string[]> (может отклониться).
// 1. Debounce 300 мс: запрос уходит, только когда пользователь не печатал 300 мс. Серия нажатий — один запрос.
// 2. Запрос идёт с обрезанными пробелами (trim). Пустой после trim — запросов нет, ничего не показываем.
// 3. Пока запрос в пути — текст «Загрузка…». После ответа — список подсказок (li);
//    если подсказок нет — текст «Ничего не найдено».
// 4. Если запрос отклонился — текст «Ошибка поиска». Новый ввод убирает ошибку.
// 5. Ответ на устаревший запрос игнорируется. Ничего не обновляется после размонтирования.
export default function Autocomplete({ search }) {
  const [query, setQuery] = useState('');
  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
    </div>
  );
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function Autocomplete({ search }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | loading | done | error

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setStatus('idle');
      return;
    }
    setStatus('idle');
    let ignore = false;
    const timer = setTimeout(() => {
      setStatus('loading');
      search(q).then(
        (r) => {
          if (ignore) return;
          setResults(r);
          setStatus('done');
        },
        () => {
          if (!ignore) setStatus('error');
        },
      );
    }, 300);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [query, search]);

  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      {status === 'loading' && <p>Загрузка…</p>}
      {status === 'error' && <p>Ошибка поиска</p>}
      {status === 'done' && results.length === 0 && <p>Ничего не найдено</p>}
      {status === 'done' && results.length > 0 && (
        <ul>
          {results.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
`,
  tests: `
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
};
const type = (value) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });
const tick = (ms) => act(async () => { vi.advanceTimersByTime(ms); });
const items = () => screen.queryAllByRole('listitem').map((li) => li.textContent);
const setup = () => {
  const calls = [];
  const search = vi.fn((q) => { const d = deferred(); calls.push({ q, ...d }); return d.promise; });
  render(<Autocomplete search={search} />);
  return { search, calls };
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('запрос уходит не раньше, чем через 300 мс паузы', async () => {
  const { search } = setup();
  type('r');
  await tick(299);
  expect(search).not.toHaveBeenCalled();
  await tick(1);
  expect(search).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledWith('r');
});
it('серия нажатий даёт один запрос с последним текстом', async () => {
  const { search } = setup();
  type('r');
  await tick(100);
  type('re');
  await tick(100);
  type('rea');
  await tick(299);
  expect(search).not.toHaveBeenCalled();
  await tick(1);
  expect(search).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledWith('rea');
});
it('пробелы по краям обрезаются, пустой запрос не отправляется', async () => {
  const { search } = setup();
  type('   ');
  await tick(1000);
  expect(search).not.toHaveBeenCalled();
  type('  re  ');
  await tick(300);
  expect(search).toHaveBeenCalledWith('re');
});
it('показывает «Загрузка…», затем список', async () => {
  const { calls } = setup();
  type('re');
  await tick(300);
  expect(screen.getByText('Загрузка…')).toBeTruthy();
  await act(async () => { calls[0].resolve(['react', 'redux']); });
  expect(screen.queryByText('Загрузка…')).toBeNull();
  expect(items()).toEqual(['react', 'redux']);
});
it('пустой ответ — «Ничего не найдено»', async () => {
  const { calls } = setup();
  type('zz');
  await tick(300);
  await act(async () => { calls[0].resolve([]); });
  expect(screen.getByText('Ничего не найдено')).toBeTruthy();
});
it('ошибка показывается и пропадает при новом вводе', async () => {
  const { calls } = setup();
  type('re');
  await tick(300);
  await act(async () => { calls[0].reject(new Error('сеть')); });
  expect(screen.getByText('Ошибка поиска')).toBeTruthy();
  type('rea');
  expect(screen.queryByText('Ошибка поиска')).toBeNull();
});
it('ответ на устаревший запрос игнорируется', async () => {
  const { calls } = setup();
  type('re');
  await tick(300);
  type('rea');
  await tick(300);
  expect(calls).toHaveLength(2);
  await act(async () => { calls[1].resolve(['react']); });
  await act(async () => { calls[0].resolve(['redux']); });
  expect(items()).toEqual(['react']);
});
it('очистка поля убирает подсказки и отменяет ожидающий запрос', async () => {
  const { search, calls } = setup();
  type('re');
  await tick(300);
  await act(async () => { calls[0].resolve(['react']); });
  type('');
  expect(items()).toEqual([]);
  type('x');
  type('');
  await tick(1000);
  expect(search).toHaveBeenCalledTimes(1);
});
it('при размонтировании таймер очищается', () => {
  const { search } = setup();
  type('re');
  cleanup();
  expect(vi.getTimerCount()).toBe(0);
  expect(search).not.toHaveBeenCalled();
});
`,
  hints: [
    'Debounce в React — это эффект, который по зависимости `query` ставит `setTimeout` на 300 мс, а в очистке вызывает `clearTimeout`. Каждое новое нажатие запускает очистку: прошлый таймер отменяется, ставится новый.',
    'Запрос внутри таймера — и там же флаг `ignore`, который выключает очистка того же эффекта. Один и тот же `return () => ...` отменяет и ожидающий таймер, и устаревший ответ.',
    'Состояние запроса удобнее хранить одним значением `status`: `idle`, `loading`, `done`, `error`. Тогда «Загрузка…» и «Ошибка» не могут оказаться на экране вместе.',
    'Для ошибки передай в `.then` вторым аргументом обработчик отказа, и в нём тоже проверь `ignore`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Разложим на три механизма', text: 'Автокомплит — это три простые вещи, склеенные в один эффект: (1) **пауза** (debounce) — таймер, который перезапускается; (2) **запрос** — вызов `search`; (3) **защита от гонки** — флаг `ignore`. Состояние экрана описываем одним `status`.' },
      { title: 'Таймер в эффекте', text: 'Эффект зависит от `query`. На каждое изменение он ставит таймер на 300 мс, а очистка прошлого запуска его гасит. Так «r», «re», «rea» за 200 мс дают один запрос: первые два таймера погашены раньше срабатывания.', code: `const timer = setTimeout(() => { /* запрос */ }, 300);\nreturn () => clearTimeout(timer);` },
      { title: 'Запрос и состояния', text: 'Когда таймер сработал, ставим `loading` и вызываем `search(q)`. Успех → `results` и `done`; отказ → `error`. Оба обработчика проверяют `ignore`: если запрос устарел, экран не трогаем.' },
      { title: 'Пустой запрос', text: 'После `trim` пусто → сбрасываем результаты и статус и выходим без таймера. Это же закрывает случай «очистили поле»: очистка прошлого эффекта отменила таймер и выключила ответ.' },
      { title: 'Проверка себя', text: 'Пройди сценарий вслух: «r», пауза 100 мс, «re», пауза 300 мс. Сколько запросов? Один, с `re`. А если ответ на `re` придёт после того, как набрано `rea` и запрос ушёл? Он проигнорирован: у его эффекта `ignore === true`.' },
    ],
    mistakes: [
      'Написать debounce через переменную внутри компонента (`let timer`): на каждом рендере она создаётся заново, и прошлый таймер не отменить. Таймер нужно гасить в очистке эффекта (или хранить в `useRef`).',
      'Забыть `clearTimeout` в очистке: каждое нажатие отправит запрос, как будто debounce нет, а после размонтирования запрос уйдёт в никуда.',
      'Не обработать отказ `search`: при ошибке сети «Загрузка…» висит вечно.',
      'Добавить `status` в зависимости эффекта: смена статуса перезапустит эффект и зациклит запросы.',
    ],
  },
});

export const pagedList = exercise({
  id: 'live-paged-list',
  title: 'Список с пагинацией и загрузкой',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

// PagedList({ load }) — load(page) → Promise<{ items: string[], totalPages: number }>, страницы с 1.
// — при монтировании загружается страница 1; пока ответа нет — текст «Загрузка…» (список скрыт);
// — подпись «Страница N из M» (M известно после первой загрузки; до неё — «Страница 1»);
// — кнопки «Назад» и «Вперёд»; «Назад» неактивна (disabled) на первой странице,
//   «Вперёд» — на последней (когда M известно);
// — если пользователь быстро нажал «Вперёд» дважды, итоговая страница та, что выбрана последней,
//   даже если ответы пришли в обратном порядке.
export default function PagedList({ load }) {
  const [page, setPage] = useState(1);
  return (
    <div>
      <p>Страница {page}</p>
    </div>
  );
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function PagedList({ load }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null); // { items, totalPages } для страницы, которая загружена
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    load(page).then((r) => {
      if (ignore) return;
      setData(r);
      setLoading(false);
    });
    return () => {
      ignore = true;
    };
  }, [page, load]);

  const total = data ? data.totalPages : null;

  return (
    <div>
      {loading ? (
        <p>Загрузка…</p>
      ) : (
        <ul>
          {data.items.map((it) => (
            <li key={it}>{it}</li>
          ))}
        </ul>
      )}
      <p>Страница {page}{total !== null ? ' из ' + total : ''}</p>
      <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Назад</button>
      <button disabled={total !== null && page >= total} onClick={() => setPage((p) => p + 1)}>Вперёд</button>
    </div>
  );
}
`,
  tests: `
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};
const instant = () => vi.fn((p) => Promise.resolve({ items: ['стр' + p + '-а', 'стр' + p + '-б'], totalPages: 3 }));
const items = () => screen.queryAllByRole('listitem').map((li) => li.textContent);
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

it('загружает первую страницу', async () => {
  const load = instant();
  render(<PagedList load={load} />);
  expect(screen.getByText('Загрузка…')).toBeTruthy();
  await waitFor(() => expect(items()).toEqual(['стр1-а', 'стр1-б']));
  expect(load).toHaveBeenCalledWith(1);
  expect(screen.getByText('Страница 1 из 3')).toBeTruthy();
});
it('кнопки листают страницы', async () => {
  render(<PagedList load={instant()} />);
  await waitFor(() => expect(items()).toHaveLength(2));
  click('Вперёд');
  await waitFor(() => expect(items()).toEqual(['стр2-а', 'стр2-б']));
  expect(screen.getByText('Страница 2 из 3')).toBeTruthy();
  click('Назад');
  await waitFor(() => expect(items()).toEqual(['стр1-а', 'стр1-б']));
});
it('на краях кнопки неактивны', async () => {
  render(<PagedList load={instant()} />);
  await waitFor(() => expect(items()).toHaveLength(2));
  expect(screen.getByRole('button', { name: 'Назад' }).disabled).toBe(true);
  click('Вперёд');
  await waitFor(() => expect(screen.getByText('Страница 2 из 3')).toBeTruthy());
  click('Вперёд');
  await waitFor(() => expect(screen.getByText('Страница 3 из 3')).toBeTruthy());
  expect(screen.getByRole('button', { name: 'Вперёд' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Назад' }).disabled).toBe(false);
});
it('во время загрузки виден индикатор', async () => {
  const calls = [];
  const load = vi.fn((p) => { const d = deferred(); calls.push(d); return d.promise; });
  render(<PagedList load={load} />);
  expect(screen.getByText('Загрузка…')).toBeTruthy();
  await act(async () => { calls[0].resolve({ items: ['x'], totalPages: 2 }); });
  expect(screen.queryByText('Загрузка…')).toBeNull();
  click('Вперёд');
  expect(screen.getByText('Загрузка…')).toBeTruthy();
});
it('запоздавший ответ на промежуточную страницу не перебивает итоговую', async () => {
  const calls = {};
  const load = vi.fn((p) => { const d = deferred(); calls[p] = d; return d.promise; });
  render(<PagedList load={load} />);
  await act(async () => { calls[1].resolve({ items: ['p1'], totalPages: 3 }); });
  click('Вперёд');
  click('Вперёд');
  await act(async () => { calls[3].resolve({ items: ['p3'], totalPages: 3 }); });
  expect(items()).toEqual(['p3']);
  await act(async () => { calls[2].resolve({ items: ['p2'], totalPages: 3 }); });
  expect(items()).toEqual(['p3']);
  expect(screen.getByText('Страница 3 из 3')).toBeTruthy();
});
`,
  hints: [
    'Состояние: номер страницы, загруженные данные и флаг загрузки. Загрузка — эффект с зависимостью `page`.',
    'Это та же гонка, что в поиске: у каждого запуска эффекта свой флаг `ignore`, который выключает очистка.',
    'Кнопка «Вперёд» не должна блокироваться на время загрузки: так и проверяется защита от гонки. Блокируется она только на последней странице.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что хранить', text: '`page` — единственное, что меняет пользователь. `data` — последний полученный ответ (`items` и `totalPages`). `loading` — идёт ли запрос. «Всего страниц» берём из `data`, отдельно не храним.' },
      { title: 'Загрузка в эффекте', text: 'Эффект зависит от `page`: каждая смена страницы — новый запрос. Перед запросом ставим `loading`, по ответу — данные и `loading = false`. Флаг `ignore` отбрасывает ответы на страницы, которые пользователь уже покинул.', code: `useEffect(() => {\n  let ignore = false;\n  setLoading(true);\n  load(page).then((r) => {\n    if (ignore) return;\n    setData(r);\n    setLoading(false);\n  });\n  return () => { ignore = true; };\n}, [page, load]);` },
      { title: 'Кнопки', text: '`setPage((p) => p + 1)` — функциональная форма берёт актуальный номер страницы. Для двух отдельных кликов подойдёт и `setPage(page + 1)` (каждый клик — свой рендер), но привычка полезна, когда обновлений несколько в одном обработчике. «Назад» неактивна при `page <= 1`; «Вперёд» — когда `totalPages` известно и `page` уже последняя.' },
      { title: 'Что бывает без защиты', text: 'Клики «Вперёд», «Вперёд» запускают запросы страниц 2 и 3. Если ответ страницы 3 пришёл раньше, а страницы 2 позже, без `ignore` на экране окажется страница 2 при подписи «Страница 3». Тест проверяет именно это.' },
    ],
    mistakes: [
      'Блокировать кнопки на время загрузки как способ «решить» гонку: это плохо для пользователя, а настоящая причина (запросы без отмены) остаётся — например, при смене поискового запроса.',
      'Хранить `totalPages` отдельным state, обновляемым вне ответа: подпись и список рассинхронизируются.',
      'Вызывать `setPage` дважды в одном обработчике в виде `setPage(page + 1)`: оба вызова прочтут один и тот же `page`, и страница вырастет на 1, а не на 2. Функциональная форма `(p) => p + 1` читает актуальное значение.',
    ],
  },
});

export const modalFocusQuiz = quiz({
  id: 'live-modal-requirements',
  level: 'M',
  question: 'Интервьюер просит «модалку на React». Что из перечисленного ему нужно от вас, чтобы это считалось модальным окном, а не просто блоком поверх страницы? (несколько ответов)',
  options: [
    { text: 'Закрытие по клавише Escape и по клику на затемнение', correct: true, explain: 'Это ожидаемое поведение любого диалога: пользователь не должен искать крестик.' },
    { text: 'Фокус уходит в модалку при открытии и возвращается на кнопку, открывшую её, при закрытии', correct: true, explain: 'Без этого клавиатурный пользователь остаётся «за» окном и не может с ним работать. Это главный признак, по которому интервьюер отличает опытного кандидата.' },
    { text: 'Рендер через портал (`createPortal`) в `document.body`', correct: true, explain: 'Так модалку не обрежут `overflow: hidden` и `z-index` родителя. Если не успеваете, достаточно назвать это вслух.' },
    { text: 'Атрибуты `role="dialog"` и `aria-modal="true"`', correct: true, explain: 'Скринридер должен понять, что открылось диалоговое окно. Это две строки, но показывают знание доступности.' },
    { text: 'Анимация появления с `framer-motion`', explain: 'Красиво, но это не требование: на лайвкодинге анимация — последнее, что делают, и только если остаётся время.' },
  ],
});

export const timeBudgetQuiz = quiz({
  id: 'live-time-budget',
  level: 'J',
  question: 'Дали 40 минут на «автокомплит с запросами к API». С чего правильно начать?',
  options: [
    { text: 'С двух-трёх уточняющих вопросов (что возвращает API, нужен ли debounce, что показывать при ошибке) и плана по шагам вслух', correct: true, explain: 'Пять минут на требования экономят двадцать на переделку. Интервьюер заодно видит, что вы думаете о пользователе и крайних случаях.' },
    { text: 'Сразу писать код: чем раньше начнёшь, тем больше успеешь', explain: 'Без уточнений вы легко напишете не то (например, без отмены устаревших запросов) и узнаете об этом на 30-й минуте.' },
    { text: 'С оформления: сначала CSS, чтобы выглядело красиво', explain: 'Стили не проверяют. Проверяют структуру состояния, обработку крайних случаев и умение объяснять решение.' },
    { text: 'Подключить библиотеку (react-select, downshift), чтобы сэкономить время', explain: 'Задача проверяет, как вы пишете сами. Библиотеку можно упомянуть как «в продакшене я бы взял готовое» — после рабочей версии.' },
  ],
});
