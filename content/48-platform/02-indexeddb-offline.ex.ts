import { exercise, quiz } from '../../src/data/types';

export const idbQuiz = quiz({
  id: 'pl-idb-quiz',
  level: 'J',
  question: 'Что верно про IndexedDB? (несколько ответов)',
  options: [
    { text: 'Это асинхронная транзакционная база в браузере: хранит структурированные данные (объекты, `Blob`, массивы) и позволяет искать по индексам', correct: true, explain: 'В отличие от `localStorage` (синхронный, только строки, ~5 МБ), IndexedDB рассчитана на большие объёмы и не блокирует поток.' },
    { text: 'Транзакция завершается сама, как только в ней не осталось ожидающих запросов — поэтому внутри неё нельзя ждать `fetch` или `setTimeout`', correct: true, explain: 'Типичный баг: `await fetch()` внутри транзакции — к моменту ответа она уже закрыта (`TransactionInactiveError`).' },
    { text: 'Изменение схемы (новое хранилище, индекс) возможно в любой момент через обычную транзакцию', explain: 'Схема меняется только в `onupgradeneeded`, который срабатывает при повышении номера версии базы.' },
    { text: 'Данные IndexedDB безопасно хранить без ограничений: браузер никогда их не удаляет', explain: 'Есть квота; в режиме «best effort» браузер вправе вытеснить данные при нехватке места (`navigator.storage.persist()` просит этого не делать). Safari удаляет данные сайтов, которыми не пользовались неделю.' },
  ],
});

export const conflictQuiz = quiz({
  id: 'pl-offline-conflict-quiz',
  level: 'M',
  question: 'Пользователь отредактировал заметку офлайн в телефоне, а то же поле изменил коллега с ноутбука. Как лучше разрешить конфликт при синхронизации?',
  options: [
    { text: 'Зависит от данных: для независимых полей — слияние по полям, для одного поля — «побеждает последний» (по серверному времени или логическим часам), для ценного текста — показать оба варианта пользователю или использовать CRDT', correct: true, explain: 'Единого правильного ответа нет: стратегия — продуктовое решение; важно, чтобы потеря данных была осознанной, а не молчаливой.' },
    { text: 'Всегда принимать версию клиента: пользователь старался', explain: 'Молчаливо затирает чужую правку, особенно если клиент был офлайн неделю.' },
    { text: 'Всегда принимать версию сервера', explain: 'Затирает работу офлайн-пользователя; он вернётся в сеть и обнаружит, что правки исчезли.' },
    { text: 'Запретить редактирование офлайн', explain: 'Это не офлайн-first: приложение превращается в «умеет только онлайн».' },
  ],
});

export const migrationsExercise = exercise({
  id: 'pl-pending-migrations',
  title: 'Какие миграции схемы применить',
  level: 'J',
  starter: `
// В onupgradeneeded IndexedDB нужно выполнить миграции между oldVersion и новой версией схемы.
// pendingMigrations(current, migrations) -> миграции, которые ещё не применены (version > current),
//   по возрастанию version. Исходный массив не менять. Миграция — { version, name }.
function pendingMigrations(current, migrations) {
  return [];
}
`,
  solution: `
function pendingMigrations(current, migrations) {
  return migrations.filter((m) => m.version > current).sort((a, b) => a.version - b.version);
}
`,
  tests: `
const all = [
  { version: 3, name: 'add-index-by-date' },
  { version: 1, name: 'create-notes' },
  { version: 2, name: 'create-outbox' },
];

it('новая установка (версия 0) применяет все по порядку', () => {
  expect(pendingMigrations(0, all).map((m) => m.version)).toEqual([1, 2, 3]);
});

it('пропускает уже применённые', () => {
  expect(pendingMigrations(2, all).map((m) => m.name)).toEqual(['add-index-by-date']);
});

it('актуальная версия — нечего применять', () => {
  expect(pendingMigrations(3, all)).toEqual([]);
  expect(pendingMigrations(9, all)).toEqual([]);
});

it('не меняет исходный массив', () => {
  const copy = all.map((m) => m.version);
  pendingMigrations(0, all);
  expect(all.map((m) => m.version)).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Версия базы', text: '`indexedDB.open(name, version)`: если версия больше сохранённой, браузер вызывает `onupgradeneeded` с `oldVersion`. Создавать хранилища и индексы можно только там.' },
      { title: 'Цепочка миграций', text: 'Пользователи приходят со разными версиями: кто-то с 1, кто-то с 0. Поэтому миграции — список шагов «версия N → N+1», и выполняются все, что новее текущей, **по порядку**.', code: `migrations.filter((m) => m.version > current).sort((a, b) => a.version - b.version)` },
      { title: 'Чистота', text: 'Функция не меняет входной массив (`sort` меняет на месте, но после `filter` это уже копия). Такие вещи важны, когда список миграций — общая константа модуля.' },
    ],
    mistakes: [
      'Писать миграцию «с нуля до текущей версии»: пользователи на промежуточных версиях сломаются.',
      'Менять уже выпущенную миграцию вместо добавления новой: у кого она применена, схема не изменится.',
      'Не обработать `onblocked`: старая вкладка держит соединение со старой версией и блокирует обновление.',
    ],
  },
  hints: [
    'Оставьте миграции с `version > current`.',
    'Отсортируйте по версии по возрастанию.',
  ],
});

export const mergeExercise = exercise({
  id: 'pl-merge-server-changes',
  title: 'Слияние изменений сервера с локальными правками',
  level: 'M',
  starter: `
// Офлайн-first: записи лежат локально, часть из них изменена пользователем и ещё не отправлена (dirty).
// mergeServerChanges(local, changes) -> { records, conflicts }
//   local — [{ id, value, updatedAt, dirty? }]; changes — [{ id, value, updatedAt, deleted? }] с сервера.
//   Для каждого изменения сервера по порядку:
//   • записи нет локально: добавить { id, value, updatedAt, dirty: false } (если deleted — ничего не делать);
//   • локальная запись не dirty: deleted — удалить; иначе взять серверную, если её updatedAt > локального
//     (равная или старая версия игнорируется);
//   • локальная запись dirty (есть неотправленная правка):
//       – сервер новее (updatedAt больше) и не deleted: победил сервер, запись становится dirty: false,
//         в conflicts добавить { id, lost: локальное value } — правка пользователя потеряна осознанно;
//       – сервер deleted: локальную запись оставить (dirty), в conflicts добавить { id, lost: null };
//       – иначе (локальная новее или равна): оставить локальную без конфликта.
//   records — по возрастанию id (строкового сравнения); входные массивы не менять.
function mergeServerChanges(local, changes) {
  return { records: [], conflicts: [] };
}
`,
  solution: `
function mergeServerChanges(local, changes) {
  const map = new Map(local.map((r) => [r.id, { ...r }]));
  const conflicts = [];
  for (const ch of changes) {
    const cur = map.get(ch.id);
    if (!cur) {
      if (!ch.deleted) map.set(ch.id, { id: ch.id, value: ch.value, updatedAt: ch.updatedAt, dirty: false });
      continue;
    }
    if (!cur.dirty) {
      if (ch.deleted) map.delete(ch.id);
      else if (ch.updatedAt > cur.updatedAt) map.set(ch.id, { id: ch.id, value: ch.value, updatedAt: ch.updatedAt, dirty: false });
      continue;
    }
    if (ch.deleted) {
      conflicts.push({ id: ch.id, lost: null });
    } else if (ch.updatedAt > cur.updatedAt) {
      conflicts.push({ id: ch.id, lost: cur.value });
      map.set(ch.id, { id: ch.id, value: ch.value, updatedAt: ch.updatedAt, dirty: false });
    }
  }
  const records = [...map.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { records, conflicts };
}
`,
  tests: `
const rec = (id, value, updatedAt, dirty = false) => ({ id, value, updatedAt, dirty });

it('новые записи сервера добавляются; удалённые, которых нет локально, игнорируются', () => {
  const r = mergeServerChanges([], [
    { id: 'b', value: 'B', updatedAt: 5 },
    { id: 'a', value: 'A', updatedAt: 6 },
    { id: 'x', value: null, updatedAt: 7, deleted: true },
  ]);
  expect(r.records).toEqual([rec('a', 'A', 6), rec('b', 'B', 5)]);
  expect(r.conflicts).toEqual([]);
});

it('чистая локальная запись: берём более новую серверную, старую игнорируем', () => {
  const local = [rec('a', 'old', 5), rec('b', 'keep', 9)];
  const r = mergeServerChanges(local, [
    { id: 'a', value: 'new', updatedAt: 8 },
    { id: 'b', value: 'stale', updatedAt: 3 },
  ]);
  expect(r.records).toEqual([rec('a', 'new', 8), rec('b', 'keep', 9)]);
});

it('чистая локальная запись удаляется, если удалена на сервере', () => {
  const r = mergeServerChanges([rec('a', 'x', 1)], [{ id: 'a', updatedAt: 2, deleted: true }]);
  expect(r.records).toEqual([]);
});

it('dirty и сервер новее: побеждает сервер, потеря фиксируется как конфликт', () => {
  const r = mergeServerChanges([rec('a', 'mine', 5, true)], [{ id: 'a', value: 'theirs', updatedAt: 9 }]);
  expect(r.records).toEqual([rec('a', 'theirs', 9, false)]);
  expect(r.conflicts).toEqual([{ id: 'a', lost: 'mine' }]);
});

it('dirty и локальная новее или равна: локальная остаётся без конфликта', () => {
  const r = mergeServerChanges(
    [rec('a', 'mine', 9, true), rec('b', 'mine2', 5, true)],
    [{ id: 'a', value: 'theirs', updatedAt: 4 }, { id: 'b', value: 'theirs2', updatedAt: 5 }],
  );
  expect(r.records).toEqual([rec('a', 'mine', 9, true), rec('b', 'mine2', 5, true)]);
  expect(r.conflicts).toEqual([]);
});

it('dirty и удаление на сервере: запись остаётся, конфликт с lost: null', () => {
  const r = mergeServerChanges([rec('a', 'mine', 5, true)], [{ id: 'a', updatedAt: 6, deleted: true }]);
  expect(r.records).toEqual([rec('a', 'mine', 5, true)]);
  expect(r.conflicts).toEqual([{ id: 'a', lost: null }]);
});

it('входные данные не изменяются', () => {
  const local = [rec('a', 'mine', 5, true)];
  const changes = [{ id: 'a', value: 'theirs', updatedAt: 9 }];
  const snapshot = JSON.stringify([local, changes]);
  mergeServerChanges(local, changes);
  expect(JSON.stringify([local, changes])).toBe(snapshot);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два вида записей', text: 'Локальная запись либо «чистая» (совпадает с тем, что знает сервер), либо `dirty` (пользователь изменил её офлайн, правка стоит в очереди на отправку). Чистую можно безопасно заменить серверной, а `dirty` — нет: там ценные несохранённые данные.' },
      { title: 'Конфликт — это событие', text: 'Конфликт возникает, когда изменились **обе** стороны. Правило «побеждает последний» (LWW по `updatedAt`) простое, но вытесняет чью-то правку. Поэтому потеря фиксируется в списке `conflicts`, чтобы интерфейс показал «ваша версия заменена» и позволил вернуть.', code: `conflicts.push({ id: ch.id, lost: cur.value });` },
      { title: 'Удаления', text: 'Сервер сообщает об удалении «надгробием» (`deleted: true`): без него клиент не узнает, что запись исчезла. Если у записи есть неотправленная правка, молча удалять её нельзя — оставляем и сообщаем.' },
      { title: 'Время и часы', text: 'Сравнение `updatedAt` честно только для времени с **одних часов** (сервера). Часы клиентов расходятся, поэтому в продакшене используют серверные метки, версии (`etag`, номер ревизии) или логические часы Лампорта ([47/04](/learn/47-system-design/04-collab-editing)).' },
    ],
    mistakes: [
      'Слепо перезаписывать локальные записи серверными: теряются неотправленные правки.',
      'Игнорировать удаления: удалённые на сервере записи вечно торчат на клиенте.',
      'Сравнивать клиентские часы с серверными: сдвиг на несколько минут решает судьбу правки.',
      'Менять входные массивы: компонент React получит неожиданно изменённое состояние.',
    ],
  },
  hints: [
    'Соберите `Map` по `id` из копий локальных записей.',
    'Для каждого изменения разберите случаи: нет записи / запись не dirty / запись dirty.',
    'В конце отсортируйте записи по `id` обычным сравнением строк.',
  ],
});

export const syncQueueExercise = exercise({
  id: 'pl-create-sync-queue',
  title: '🔧 createSyncQueue: исходящая очередь с хранилищем',
  level: 'S',
  starter: `
// Очередь исходящих мутаций офлайн-first приложения. Пережить перезагрузку она может, только если лежит в постоянном хранилище.
//   storage = { load() -> Promise<state | undefined>, save(state) -> Promise }  (хранит копию: как IndexedDB);
//   state = { nextId, items: [{ id, key, payload }] };  send(item) -> Promise (reject — ошибка).
// createSyncQueue({ storage, send }) -> { enqueue, flush, pending }
//   enqueue({ key, payload }) -> Promise<id>:
//     • добавляет мутацию в конец очереди с новым id (1, 2, 3… — счётчик nextId лежит в state и не сбрасывается);
//     • если ПОСЛЕДНЯЯ мутация очереди имеет тот же key — не добавляет новую, а заменяет её payload (схлопывание
//       последовательных правок одного поля) и возвращает её id;
//   flush() -> Promise<{ sent: id[], dead: id[], remaining: число }>:
//     • отправляет мутации по порядку, по одной (send(item) с id как ключом идемпотентности);
//     • успех — мутация удаляется из очереди (sent);
//     • ошибка с error.permanent === true (сервер отверг навсегда) — мутация удаляется (dead), идём дальше;
//     • любая другая ошибка (сети) — остановка: эта и следующие остаются в очереди (порядок сохраняется);
//     • состояние сохраняется в storage после каждого шага;
//   pending() -> Promise<[{ id, key, payload }]> — копии мутаций, лежащих в очереди;
//   вызовы enqueue/flush выполняются строго по одному, в порядке вызова (не перемешиваются).
function createSyncQueue({ storage, send }) {
  return {
    enqueue: async () => 0,
    flush: async () => ({ sent: [], dead: [], remaining: 0 }),
    pending: async () => [],
  };
}
`,
  solution: `
function createSyncQueue({ storage, send }) {
  let tail = Promise.resolve();
  const locked = (fn) => {
    const result = tail.then(fn);
    tail = result.catch(() => {});
    return result;
  };
  async function read() {
    return (await storage.load()) ?? { nextId: 1, items: [] };
  }
  return {
    enqueue: ({ key, payload }) =>
      locked(async () => {
        const state = await read();
        const last = state.items[state.items.length - 1];
        let id;
        if (last && last.key === key) {
          last.payload = payload;
          id = last.id;
        } else {
          id = state.nextId++;
          state.items.push({ id, key, payload });
        }
        await storage.save(state);
        return id;
      }),
    flush: () =>
      locked(async () => {
        const state = await read();
        const sent = [];
        const dead = [];
        while (state.items.length > 0) {
          const item = state.items[0];
          try {
            await send({ ...item });
            sent.push(item.id);
            state.items.shift();
          } catch (error) {
            if (error && error.permanent) {
              dead.push(item.id);
              state.items.shift();
            } else {
              break;
            }
          }
          await storage.save(state);
        }
        await storage.save(state);
        return { sent, dead, remaining: state.items.length };
      }),
    pending: async () => (await read()).items.map((item) => ({ ...item })),
  };
}
`,
  tests: `
function makeStorage() {
  let raw;
  return {
    load: async () => (raw === undefined ? undefined : JSON.parse(raw)),
    save: async (state) => { raw = JSON.stringify(state); },
  };
}
function makeSend({ failOn = {} } = {}) {
  const calls = [];
  const fn = async (item) => {
    calls.push(item.id);
    const fail = failOn[item.id];
    if (fail === 'network') throw new Error('offline');
    if (fail === 'permanent') throw Object.assign(new Error('bad request'), { permanent: true });
  };
  fn.calls = calls;
  return fn;
}

it('нумерует мутации и отправляет по порядку', async () => {
  const send = makeSend();
  const q = createSyncQueue({ storage: makeStorage(), send });
  expect(await q.enqueue({ key: 'a', payload: 1 })).toBe(1);
  expect(await q.enqueue({ key: 'b', payload: 2 })).toBe(2);
  expect(await q.enqueue({ key: 'c', payload: 3 })).toBe(3);
  expect(await q.flush()).toEqual({ sent: [1, 2, 3], dead: [], remaining: 0 });
  expect(send.calls).toEqual([1, 2, 3]);
  expect(await q.pending()).toEqual([]);
});

it('последовательные правки одного ключа схлопываются; не подряд — нет', async () => {
  const q = createSyncQueue({ storage: makeStorage(), send: makeSend() });
  const id1 = await q.enqueue({ key: 'title', payload: 'H' });
  const id2 = await q.enqueue({ key: 'title', payload: 'He' });
  const id3 = await q.enqueue({ key: 'title', payload: 'Hello' });
  expect([id1, id2, id3]).toEqual([1, 1, 1]);
  await q.enqueue({ key: 'body', payload: 'x' });
  await q.enqueue({ key: 'title', payload: 'Hello!' });
  expect(await q.pending()).toEqual([
    { id: 1, key: 'title', payload: 'Hello' },
    { id: 2, key: 'body', payload: 'x' },
    { id: 3, key: 'title', payload: 'Hello!' },
  ]);
});

it('сетевая ошибка останавливает отправку, порядок сохраняется', async () => {
  const send = makeSend({ failOn: { 2: 'network' } });
  const q = createSyncQueue({ storage: makeStorage(), send });
  await q.enqueue({ key: 'a', payload: 1 });
  await q.enqueue({ key: 'b', payload: 2 });
  await q.enqueue({ key: 'c', payload: 3 });
  expect(await q.flush()).toEqual({ sent: [1], dead: [], remaining: 2 });
  expect(send.calls).toEqual([1, 2]);
  expect((await q.pending()).map((m) => m.id)).toEqual([2, 3]);
});

it('постоянная ошибка выбрасывает мутацию и продолжает', async () => {
  const send = makeSend({ failOn: { 2: 'permanent' } });
  const q = createSyncQueue({ storage: makeStorage(), send });
  await q.enqueue({ key: 'a', payload: 1 });
  await q.enqueue({ key: 'b', payload: 2 });
  await q.enqueue({ key: 'c', payload: 3 });
  expect(await q.flush()).toEqual({ sent: [1, 3], dead: [2], remaining: 0 });
});

it('очередь переживает перезапуск: новый экземпляр над тем же хранилищем; id не повторяются', async () => {
  const storage = makeStorage();
  const down = makeSend({ failOn: { 1: 'network' } });
  const q1 = createSyncQueue({ storage, send: down });
  await q1.enqueue({ key: 'a', payload: 1 });
  await q1.flush();

  const up = makeSend();
  const q2 = createSyncQueue({ storage, send: up });
  expect(await q2.pending()).toEqual([{ id: 1, key: 'a', payload: 1 }]);
  expect(await q2.enqueue({ key: 'b', payload: 2 })).toBe(2);
  expect(await q2.flush()).toEqual({ sent: [1, 2], dead: [], remaining: 0 });
  expect(await q2.enqueue({ key: 'c', payload: 3 })).toBe(3);
});

it('параллельные вызовы выполняются по очереди и не теряют мутации', async () => {
  const q = createSyncQueue({ storage: makeStorage(), send: makeSend() });
  const ids = await Promise.all([
    q.enqueue({ key: 'a', payload: 1 }),
    q.enqueue({ key: 'b', payload: 2 }),
    q.enqueue({ key: 'c', payload: 3 }),
  ]);
  expect(ids).toEqual([1, 2, 3]);
  expect((await q.pending()).length).toBe(3);
});

it('flush пустой очереди и pending возвращают копии', async () => {
  const q = createSyncQueue({ storage: makeStorage(), send: makeSend() });
  expect(await q.flush()).toEqual({ sent: [], dead: [], remaining: 0 });
  await q.enqueue({ key: 'a', payload: { n: 1 } });
  (await q.pending())[0].payload = 'hacked';
  expect((await q.pending())[0].payload).toEqual({ n: 1 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем очередь', text: 'Офлайн-first приложение сначала применяет изменение **локально** (интерфейс не ждёт сеть), а на сервер отправляет позже. Очередь исходящих мутаций («outbox») хранится в постоянном хранилище (IndexedDB), иначе закрытие вкладки потеряет работу пользователя.' },
      { title: 'Порядок и остановка', text: 'Мутации часто зависят друг от друга («создать список» → «добавить в него задачу»), поэтому отправляются строго по порядку. Сетевая ошибка — не повод выбрасывать мутацию: останавливаемся и повторяем позже (`online`-событие, Background Sync, backoff из [47/03](/learn/47-system-design/03-chat-realtime)). А постоянная ошибка (400, 403) никогда не пройдёт — её нужно убрать, иначе очередь застрянет навсегда.', code: `if (error && error.permanent) { dead.push(item.id); state.items.shift(); }\nelse break;` },
      { title: 'Схлопывание', text: 'Пользователь набирает заголовок, и каждое нажатие — мутация. Если последняя в очереди относится к тому же ключу, её просто заменяют: на сервер уйдёт одна итоговая правка. Это не работает «не подряд»: между правками могла встать другая операция, переставлять их нельзя.' },
      { title: 'Идемпотентность и блокировка', text: 'Отправка может дойти, а ответ — потеряться; тогда мутацию повторят. Серверу передают `id` как ключ идемпотентности ([30/01](/learn/30-api/01-rest-design)), чтобы дубль не применился дважды. А `enqueue` и `flush` обязаны не перемешиваться: два одновременных чтения состояния затёрли бы друг друга. Обычный приём — цепочка обещаний (мьютекс).' },
    ],
    mistakes: [
      'Хранить очередь только в памяти: перезагрузка вкладки теряет несохранённую работу.',
      'Выбрасывать мутацию при любой ошибке: потеря данных при коротком обрыве сети.',
      'Повторять мутацию с постоянной ошибкой вечно: очередь заблокирована, а все следующие правки не уходят.',
      'Не защитить состояние от параллельных вызовов: потерянные обновления (read-modify-write гонка).',
      'Отправлять мутации параллельно: порядок на сервере непредсказуем.',
    ],
  },
  hints: [
    'Сделайте функцию `locked(fn)`, которая выстраивает вызовы в цепочку обещаний; ошибку цепочки глотайте для хвоста, но возвращайте наружу.',
    '`read()` возвращает `{ nextId: 1, items: [] }`, если хранилище пусто.',
    'В `flush` обрабатывайте всегда первый элемент `items[0]` и сохраняйте состояние после каждого шага.',
    'Различайте ошибки по полю `error.permanent`.',
  ],
});
