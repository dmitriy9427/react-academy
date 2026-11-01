import { exercise, quiz } from '../../src/data/types';

export const methodsQuiz = quiz({
  id: 'api-methods-quiz',
  level: 'M',
  question: 'Сеть оборвалась, и клиент не знает, дошёл ли запрос. Для каких методов повторная отправка безопасна по семантике HTTP? (несколько ответов)',
  options: [
    { text: '`PUT /users/7` с полным представлением пользователя', correct: true, explain: 'PUT идемпотентен: повтор оставляет ресурс в том же состоянии, что и первый вызов.' },
    { text: '`DELETE /users/7`', correct: true, explain: 'DELETE идемпотентен: после первого вызова ресурса нет, повторный вызов состояние не меняет (код ответа может отличаться: 204, затем 404).' },
    { text: '`GET /users?page=2`', correct: true, explain: 'GET безопасен и идемпотентен: он не должен менять состояние сервера.' },
    { text: '`POST /payments` с суммой', explain: 'POST не идемпотентен: повтор создаст второй платёж. Для него используют ключ идемпотентности (`Idempotency-Key`), и сервер по ключу узнаёт повтор.' },
  ],
});

export const designQuiz = quiz({
  id: 'api-design-quiz',
  level: 'M',
  question: 'Какой дизайн REST-API для «опубликовать статью» лучше?',
  options: [
    { text: '`PATCH /articles/42` с телом `{ "status": "published" }`', correct: true, explain: 'Ресурс — статья, действие выражено изменением её состояния. Адрес — существительное, метод описывает операцию, статусы стандартные.' },
    { text: '`POST /publishArticle?id=42`', explain: 'Глагол в адресе — это RPC-стиль. Работает, но теряет преимущества ресурсной модели (кэширование, единообразие, понятная семантика методов).' },
    { text: '`GET /articles/42/publish`', explain: 'GET должен быть безопасным. Если запрос меняет состояние, его могут вызвать краулеры, предзагрузка браузера и кэши.' },
    { text: '`PUT /articles` со списком всех статей, где у одной другой статус', explain: 'Слишком грубо: огромное тело ради одного поля, гонки записи и лишняя нагрузка. Меняют один ресурс по его адресу.' },
  ],
});

export const paginateOffset = exercise({
  id: 'api-paginate-offset',
  title: 'Пагинация по номеру страницы',
  level: 'J',
  starter: `
// paginateOffset(items, page, perPage) -> { items, page, perPage, total, totalPages, hasNext }
//   page считается с 1; items — срез нужной страницы;
//   total — всего элементов, totalPages = ceil(total / perPage) (для пустого списка 0);
//   hasNext — есть ли страница после текущей.
//   Страница за пределами списка: items = [], hasNext = false.
//   page < 1 или perPage < 1 -> бросить ошибку.
function paginateOffset(items, page, perPage) {
  return null;
}
`,
  solution: `
function paginateOffset(items, page, perPage) {
  if (page < 1 || perPage < 1) throw new RangeError('page and perPage must be >= 1');
  const total = items.length;
  const totalPages = Math.ceil(total / perPage);
  const start = (page - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    page,
    perPage,
    total,
    totalPages,
    hasNext: page < totalPages,
  };
}
`,
  tests: `
const data = Array.from({ length: 25 }, (_, i) => i + 1);

it('первая страница', () => {
  const r = paginateOffset(data, 1, 10);
  expect(r.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(r).toMatchObject({ page: 1, perPage: 10, total: 25, totalPages: 3, hasNext: true });
});

it('последняя неполная страница', () => {
  const r = paginateOffset(data, 3, 10);
  expect(r.items).toEqual([21, 22, 23, 24, 25]);
  expect(r.hasNext).toBe(false);
});

it('страница за пределами списка', () => {
  const r = paginateOffset(data, 9, 10);
  expect(r.items).toEqual([]);
  expect(r.hasNext).toBe(false);
  expect(r.totalPages).toBe(3);
});

it('пустой список', () => {
  expect(paginateOffset([], 1, 10)).toEqual({ items: [], page: 1, perPage: 10, total: 0, totalPages: 0, hasNext: false });
});

it('некорректные параметры', () => {
  expect(() => paginateOffset(data, 0, 10)).toThrow();
  expect(() => paginateOffset(data, 1, 0)).toThrow();
});

it('не меняет исходный массив', () => {
  const copy = [...data];
  paginateOffset(data, 2, 10);
  expect(data).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое offset-пагинация', text: 'Клиент просит «страницу N по K элементов», сервер пропускает `(N - 1) * K` записей и отдаёт следующие K. В SQL это `LIMIT K OFFSET (N - 1) * K`.' },
      { title: 'Границы среза', text: 'Начало страницы — `(page - 1) * perPage`, конец — начало плюс `perPage`. `slice` сам безопасно обрежет выход за границы массива.', code: `const start = (page - 1) * perPage;\nitems.slice(start, start + perPage)` },
      { title: 'Метаданные', text: 'Интерфейсу нужны общее число страниц и признак «есть следующая». `totalPages` — округление вверх; `hasNext` — это просто `page < totalPages`.', code: `const totalPages = Math.ceil(total / perPage);` },
      { title: 'Валидация', text: 'Параметры приходят из query-строки — это пользовательский ввод. Нулевой `perPage` привёл бы к делению на ноль, а отрицательная страница — к странному срезу.' },
    ],
    mistakes: [
      'Считать страницы с нуля, когда API и интерфейс договорились о нумерации с 1.',
      'Округлять `totalPages` вниз: последняя неполная страница потеряется.',
      'Не ограничивать `perPage` сверху на сервере: клиент запросит миллион записей.',
    ],
  },
  hints: [
    'Начало страницы: `(page - 1) * perPage`; срез — `slice(start, start + perPage)`.',
    '`totalPages = Math.ceil(total / perPage)`, а `hasNext` — `page < totalPages`.',
  ],
});

export const paginateCursor = exercise({
  id: 'api-paginate-cursor',
  title: 'Курсорная пагинация ленты',
  level: 'M',
  starter: `
// Лента отсортирована от новых к старым: массив items = [{ id, ... }] с id по УБЫВАНИЮ.
// paginateCursor(items, { after, limit }) -> { items, nextCursor }
//   after  — курсор предыдущей страницы (необязателен);
//   limit  — размер страницы (по умолчанию 10); limit < 1 -> бросить ошибку;
//   курсор — непрозрачная строка: btoa(String(id последнего элемента страницы));
//   страница = первые limit элементов с id МЕНЬШЕ id из курсора (без after — с начала);
//   nextCursor — курсор последнего элемента страницы, если после неё остались элементы, иначе null;
//   испорченный курсор (не декодируется в число) -> бросить Error('invalid cursor').
function paginateCursor(items, { after, limit = 10 } = {}) {
  return null;
}
`,
  solution: `
function paginateCursor(items, { after, limit = 10 } = {}) {
  if (limit < 1) throw new RangeError('limit must be >= 1');
  let rest = items;
  if (after !== undefined) {
    let boundary;
    try {
      boundary = Number(atob(after));
    } catch {
      boundary = NaN;
    }
    if (!Number.isFinite(boundary)) throw new Error('invalid cursor');
    rest = items.filter((item) => item.id < boundary);
  }
  const page = rest.slice(0, limit);
  const hasMore = rest.length > page.length;
  return {
    items: page,
    nextCursor: hasMore ? btoa(String(page[page.length - 1].id)) : null,
  };
}
`,
  tests: `
const feed = (from, to) => Array.from({ length: from - to + 1 }, (_, i) => ({ id: from - i }));
const ids = (r) => r.items.map((x) => x.id);

it('первая страница и курсор', () => {
  const r = paginateCursor(feed(10, 1), { limit: 3 });
  expect(ids(r)).toEqual([10, 9, 8]);
  expect(typeof r.nextCursor).toBe('string');
});

it('идём по страницам до конца', () => {
  const all = feed(7, 1);
  const seen = [];
  let after;
  let guard = 0;
  do {
    const r = paginateCursor(all, { after, limit: 3 });
    seen.push(...ids(r));
    after = r.nextCursor ?? undefined;
  } while (after !== undefined && ++guard < 10);
  expect(seen).toEqual([7, 6, 5, 4, 3, 2, 1]);
});

it('последняя страница без курсора', () => {
  const first = paginateCursor(feed(5, 1), { limit: 3 });
  const last = paginateCursor(feed(5, 1), { after: first.nextCursor, limit: 3 });
  expect(ids(last)).toEqual([2, 1]);
  expect(last.nextCursor).toBeNull();
  expect(paginateCursor(feed(3, 1), { limit: 3 }).nextCursor).toBeNull();
});

it('новые записи не сдвигают следующую страницу', () => {
  const all = feed(10, 1);
  const first = paginateCursor(all, { limit: 3 });
  const grown = [{ id: 12 }, { id: 11 }, ...all];
  expect(ids(paginateCursor(grown, { after: first.nextCursor, limit: 3 }))).toEqual([7, 6, 5]);
});

it('удалённая запись курсора не ломает пагинацию', () => {
  const all = feed(10, 1);
  const first = paginateCursor(all, { limit: 3 });
  const without = all.filter((x) => x.id !== 8);
  expect(ids(paginateCursor(without, { after: first.nextCursor, limit: 3 }))).toEqual([7, 6, 5]);
});

it('значения по умолчанию и ошибки', () => {
  expect(paginateCursor(feed(30, 1)).items).toHaveLength(10);
  expect(() => paginateCursor(feed(5, 1), { after: '!!!', limit: 2 })).toThrow('invalid cursor');
  expect(() => paginateCursor(feed(5, 1), { after: btoa('abc'), limit: 2 })).toThrow('invalid cursor');
  expect(() => paginateCursor(feed(5, 1), { limit: 0 })).toThrow();
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема offset', text: 'Пока вы смотрите вторую страницу ленты, наверху появляются новые записи. С `offset = 10` вы увидите элементы, которые уже были на первой странице (дубли), а при удалении — пропустите часть. Кроме того, `OFFSET 100000` заставляет БД прочитать и выбросить 100 тысяч строк.' },
      { title: 'Идея курсора', text: 'Вместо «пропусти N» говорим «дай записи после этой». Курсор запоминает позицию — здесь `id` последнего показанного элемента. Новые записи сверху ничего не сдвигают.', code: `rest = items.filter((item) => item.id < boundary);` },
      { title: 'Непрозрачность', text: 'Курсор кодируем (`btoa`) и отдаём клиенту как «чёрный ящик». Клиент не должен конструировать его сам, а сервер получает право позже поменять формат (добавить сортировку, составной ключ).', code: `btoa(String(page[page.length - 1].id))` },
      { title: 'nextCursor', text: 'Если на странице взяли не все оставшиеся элементы, значит, дальше есть ещё: отдаём курсор. Иначе `null` — клиент понимает, что это конец.' },
      { title: 'Плохой курсор', text: 'Курсор приходит от клиента, поэтому проверяем: декодируется ли он в число. Иначе — понятная ошибка (в HTTP это 400).' },
    ],
    mistakes: [
      'Использовать в курсоре неуникальное поле (например, дату создания без `id`): записи с одинаковым значением потеряются или повторятся. Нужен уникальный тай-брейк.',
      'Забыть, что сортировка должна совпадать с условием курсора: при `ORDER BY id DESC` условие — `id < cursor`.',
      'Давать клиенту строить курсор самому: любой формат превращается в публичный контракт.',
      'Возвращать `nextCursor` всегда, даже когда данных больше нет: клиент делает лишний пустой запрос.',
    ],
  },
  hints: [
    'Если есть `after`, оставь только элементы с `id` меньше декодированного значения.',
    'Страница — `rest.slice(0, limit)`; дальше есть данные, если `rest.length > page.length`.',
    '`atob` бросает исключение на мусоре, а `Number("abc")` даёт `NaN` — проверяй оба случая.',
  ],
});

export const withIdempotency = exercise({
  id: 'api-with-idempotency',
  title: '🔧 Идемпотентный POST по Idempotency-Key',
  level: 'S',
  starter: `
// withIdempotency(handler) -> функция execute(key, payload) -> Promise.
//   handler(payload) — асинхронная операция с побочным эффектом (например, списание денег).
//   Один и тот же key выполняет handler РОВНО ОДИН раз:
//     - повторный вызов с тем же key и тем же payload возвращает тот же результат (в т.ч. пока первый ещё в пути);
//     - тот же key, но ДРУГОЙ payload (сравнивать через JSON.stringify) -> отклонить Error('idempotency key reused');
//     - если handler завершился ошибкой, ошибка не запоминается: следующий вызов с этим key выполнится заново;
//     - разные key независимы.
function withIdempotency(handler) {
  return null;
}
`,
  solution: `
function withIdempotency(handler) {
  const records = new Map();
  return function execute(key, payload) {
    const fingerprint = JSON.stringify(payload);
    const record = records.get(key);
    if (record) {
      if (record.fingerprint !== fingerprint) {
        return Promise.reject(new Error('idempotency key reused'));
      }
      return record.promise;
    }
    const promise = Promise.resolve()
      .then(() => handler(payload))
      .catch((error) => {
        records.delete(key);
        throw error;
      });
    records.set(key, { fingerprint, promise });
    return promise;
  };
}
`,
  tests: `
function makeHandler() {
  const calls = [];
  const handler = async (payload) => {
    calls.push(payload);
    return { id: calls.length, amount: payload.amount };
  };
  return { handler, calls };
}

it('один key — один вызов handler, результат тот же', async () => {
  const { handler, calls } = makeHandler();
  const execute = withIdempotency(handler);
  const first = await execute('k1', { amount: 10 });
  const second = await execute('k1', { amount: 10 });
  expect(calls).toHaveLength(1);
  expect(second).toEqual(first);
});

it('параллельные повторы получают один результат', async () => {
  const { handler, calls } = makeHandler();
  const execute = withIdempotency(handler);
  const [a, b, c] = await Promise.all([
    execute('k', { amount: 5 }),
    execute('k', { amount: 5 }),
    execute('k', { amount: 5 }),
  ]);
  expect(calls).toHaveLength(1);
  expect(b).toEqual(a);
  expect(c).toEqual(a);
});

it('разные key независимы', async () => {
  const { handler, calls } = makeHandler();
  const execute = withIdempotency(handler);
  await execute('a', { amount: 1 });
  await execute('b', { amount: 1 });
  expect(calls).toHaveLength(2);
});

it('тот же key с другим payload — ошибка, handler не вызывается', async () => {
  const { handler, calls } = makeHandler();
  const execute = withIdempotency(handler);
  await execute('k', { amount: 1 });
  await expect(execute('k', { amount: 2 })).rejects.toThrow('idempotency key reused');
  expect(calls).toHaveLength(1);
});

it('ошибка handler не запоминается: повтор выполняется заново', async () => {
  let attempt = 0;
  const execute = withIdempotency(async () => {
    attempt++;
    if (attempt === 1) throw new Error('temporary');
    return 'ok';
  });
  await expect(execute('k', {})).rejects.toThrow('temporary');
  await expect(execute('k', {})).resolves.toBe('ok');
  expect(attempt).toBe(2);
});

it('синхронное исключение handler тоже превращается в отклонённый промис', async () => {
  const execute = withIdempotency(() => {
    throw new Error('sync');
  });
  await expect(execute('k', {})).rejects.toThrow('sync');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем ключ', text: 'Клиент отправил `POST /payments`, сеть оборвалась — ответ не пришёл. Повторить рискованно: вдруг первый запрос дошёл, и деньги спишутся дважды. Клиент прикладывает уникальный `Idempotency-Key`, и сервер по нему узнаёт повтор.' },
      { title: 'Храним промис, а не результат', text: 'Если повтор пришёл, пока первый запрос ещё выполняется, результата пока нет. Поэтому в `Map` кладём **промис**: оба вызова ждут одно и то же вычисление.', code: `records.set(key, { fingerprint, promise });` },
      { title: 'Отпечаток запроса', text: 'Один и тот же ключ с другим телом — ошибка клиента (случайно использовал ключ повторно). Сравниваем сериализованный payload; в реальных системах хранят хеш тела.', code: `if (record.fingerprint !== fingerprint) return Promise.reject(new Error('idempotency key reused'));` },
      { title: 'Ошибки не запоминаем', text: 'Если операция упала (таймаут БД), повторить с тем же ключом должно быть можно. Поэтому при ошибке запись удаляем. Закреплять в кэше стоит только окончательные результаты.', code: `.catch((error) => { records.delete(key); throw error; })` },
    ],
    mistakes: [
      'Проверять только «есть ли ключ» и сразу писать после выполнения: два параллельных запроса оба увидят пустой кэш и выполнят операцию дважды.',
      'Кэшировать ошибки: временный сбой навсегда «залипает» за ключом.',
      'Не сравнивать тело запроса: чужой запрос с тем же ключом получит чужой ответ.',
      'Хранить записи вечно: в продакшене у ключа есть срок жизни (часы или сутки).',
    ],
  },
  hints: [
    'Заведи `Map` из ключа в `{ fingerprint, promise }`.',
    'Запись создавай синхронно, до первого `await`, чтобы параллельный вызов её увидел.',
    'Обернуть синхронное исключение в промис можно через `Promise.resolve().then(() => handler(payload))`.',
  ],
});
