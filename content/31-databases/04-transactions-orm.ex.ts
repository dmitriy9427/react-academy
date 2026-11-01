import { exercise, quiz } from '../../src/data/types';

export const anomalyQuiz = quiz({
  id: 'db-anomaly-quiz',
  level: 'M',
  question: 'Транзакция A дважды читает `SELECT balance FROM accounts WHERE id = 1`: сначала 100, а между чтениями транзакция B меняет баланс на 70 и делает `COMMIT`. Второе чтение A даёт 70. Как называется аномалия и какой минимальный уровень изоляции по стандарту SQL её исключает?',
  options: [
    { text: 'Неповторяемое чтение; `REPEATABLE READ`', correct: true, explain: 'Одна и та же строка прочитана дважды с разным результатом, потому что B успела закоммитить изменение. `READ COMMITTED` это допускает (каждый запрос видит свежие закоммиченные данные), `REPEATABLE READ` — нет: читается снимок на момент начала транзакции.' },
    { text: 'Грязное чтение; `READ COMMITTED`', explain: 'Грязное чтение — это чтение **незакоммиченных** данных другой транзакции. Здесь B уже сделала `COMMIT`.' },
    { text: 'Фантомное чтение; `SERIALIZABLE`', explain: 'Фантом — это появление **новых строк** в повторном запросе по условию. Здесь изменилось значение уже прочитанной строки.' },
    { text: 'Потерянное обновление; `READ UNCOMMITTED`', explain: 'Потерянное обновление возникает при записи (две транзакции читают и перезаписывают одно значение), а не при двух чтениях; и `READ UNCOMMITTED` — самый слабый уровень, ничего не исключает.' },
  ],
});

export const expandContractQuiz = quiz({
  id: 'db-expand-contract-quiz',
  level: 'S',
  question: 'Нужно переименовать колонку `users.fullname` в `users.name` без простоя, пока выкатывается новая версия приложения (старые и новые экземпляры работают одновременно). Какой порядок верный?',
  options: [
    { text: 'Добавить `name`; писать в обе колонки; перенести старые данные; перевести чтение на `name`; убрать `fullname` отдельным релизом', correct: true, explain: 'Это «расширить — мигрировать — сжать» (expand/contract). На каждом шаге и старая, и новая версия кода работают с базой, а откат безопасен.' },
    { text: '`ALTER TABLE users RENAME COLUMN fullname TO name` в начале деплоя', explain: 'Старые экземпляры приложения, ещё запущенные во время выкатки, начнут падать на `column "fullname" does not exist`.' },
    { text: 'Остановить приложение, переименовать, запустить новую версию', explain: 'Работает, но это ровно тот простой, которого мы хотим избежать.' },
    { text: 'Создать `name`, скопировать данные одним `UPDATE` на всю таблицу в одной транзакции и сразу удалить `fullname`', explain: 'Большой `UPDATE` блокирует строки надолго, а немедленное удаление ломает старый код. Бэкфилл делают пачками, удаление — после того как старые версии выведены.' },
  ],
});

export const createStore = exercise({
  id: 'db-store-tx',
  title: '🔧 Транзакции: журнал отката и точки сохранения',
  level: 'S',
  starter: `
// createStore(initial) -> хранилище «ключ → значение» с транзакциями (Map, без конкурентности)
//   store.get(k) / store.snapshot() (обычный объект текущего состояния)
//   store.begin() -> tx. Одновременно активна одна транзакция: второй begin() -> Error('transaction already active').
//   tx.get(k), tx.set(k, v), tx.delete(k) — изменяют хранилище сразу, но ведут ЖУРНАЛ ОТКАТА (старые значения).
//   tx.savepoint() -> число (позиция в журнале); tx.rollbackTo(sp) — откатить изменения после точки (транзакция остаётся активной).
//     rollbackTo с несуществующей точкой (не целое, < 0 или > длины журнала) -> Error('unknown savepoint').
//   tx.commit() — зафиксировать; tx.rollback() — откатить ВСЕ изменения. После этого tx.finished === true,
//     любой вызов методов tx -> Error('transaction finished'); можно открыть следующую транзакцию.
//   store.transaction(fn) -> результат fn(tx): commit при успехе; при исключении — rollback и повторный throw
//     (если fn сама завершила транзакцию — ничего не делать).
function createStore(initial) {
  return null;
}
`,
  solution: `
function createStore(initial) {
  const data = new Map(Object.entries(initial || {}));
  let active = false;

  function begin() {
    if (active) throw new Error('transaction already active');
    active = true;
    const log = [];
    let finished = false;

    function alive() {
      if (finished) throw new Error('transaction finished');
    }
    function record(key) {
      log.push({ key, had: data.has(key), old: data.get(key) });
    }
    function undoTo(position) {
      while (log.length > position) {
        const { key, had, old } = log.pop();
        if (had) data.set(key, old);
        else data.delete(key);
      }
    }
    function finish() {
      finished = true;
      active = false;
    }

    return {
      get finished() {
        return finished;
      },
      get(key) {
        alive();
        return data.get(key);
      },
      set(key, value) {
        alive();
        record(key);
        data.set(key, value);
      },
      delete(key) {
        alive();
        record(key);
        data.delete(key);
      },
      savepoint() {
        alive();
        return log.length;
      },
      rollbackTo(sp) {
        alive();
        if (!Number.isInteger(sp) || sp < 0 || sp > log.length) throw new Error('unknown savepoint');
        undoTo(sp);
      },
      commit() {
        alive();
        finish();
      },
      rollback() {
        alive();
        undoTo(0);
        finish();
      },
    };
  }

  return {
    get: (key) => data.get(key),
    snapshot: () => Object.fromEntries(data),
    begin,
    transaction(fn) {
      const tx = begin();
      try {
        const result = fn(tx);
        if (!tx.finished) tx.commit();
        return result;
      } catch (error) {
        if (!tx.finished) tx.rollback();
        throw error;
      }
    },
  };
}
`,
  tests: `
function bank() {
  return createStore({ alice: 100, bob: 50 });
}

it('commit сохраняет изменения', () => {
  const s = bank();
  const tx = s.begin();
  tx.set('alice', 70);
  tx.set('bob', 80);
  tx.commit();
  expect(s.snapshot()).toEqual({ alice: 70, bob: 80 });
  expect(tx.finished).toBe(true);
});

it('rollback возвращает все значения, включая удалённые и созданные ключи', () => {
  const s = bank();
  const tx = s.begin();
  tx.set('alice', 1);
  tx.set('alice', 2);
  tx.delete('bob');
  tx.set('carol', 9);
  expect(tx.get('alice')).toBe(2);
  tx.rollback();
  expect(s.snapshot()).toEqual({ alice: 100, bob: 50 });
});

it('после завершения транзакцией пользоваться нельзя', () => {
  const s = bank();
  const tx = s.begin();
  tx.commit();
  expect(() => tx.set('a', 1)).toThrow('transaction finished');
  expect(() => tx.commit()).toThrow('transaction finished');
  expect(() => tx.rollback()).toThrow('transaction finished');
});

it('одновременно одна транзакция; после завершения можно начать новую', () => {
  const s = bank();
  const tx = s.begin();
  expect(() => s.begin()).toThrow('transaction already active');
  tx.rollback();
  const tx2 = s.begin();
  tx2.set('alice', 5);
  tx2.commit();
  expect(s.get('alice')).toBe(5);
});

it('точки сохранения откатывают только часть', () => {
  const s = bank();
  const tx = s.begin();
  tx.set('alice', 90);
  const sp = tx.savepoint();
  tx.set('alice', 10);
  tx.set('bob', 0);
  tx.delete('alice');
  tx.rollbackTo(sp);
  expect(tx.finished).toBe(false);
  expect(s.snapshot()).toEqual({ alice: 90, bob: 50 });
  tx.set('bob', 55);
  tx.commit();
  expect(s.snapshot()).toEqual({ alice: 90, bob: 55 });
});

it('вложенные точки сохранения и неверная точка', () => {
  const s = bank();
  const tx = s.begin();
  const a = tx.savepoint();
  tx.set('x', 1);
  const b = tx.savepoint();
  tx.set('x', 2);
  tx.rollbackTo(b);
  expect(s.get('x')).toBe(1);
  tx.rollbackTo(a);
  expect(s.get('x')).toBeUndefined();
  expect(() => tx.rollbackTo(99)).toThrow('unknown savepoint');
  expect(() => tx.rollbackTo(-1)).toThrow('unknown savepoint');
  tx.rollback();
});

it('transaction(fn): commit при успехе и значение результата', () => {
  const s = bank();
  const r = s.transaction((tx) => {
    tx.set('alice', tx.get('alice') - 30);
    tx.set('bob', tx.get('bob') + 30);
    return 'ok';
  });
  expect(r).toBe('ok');
  expect(s.snapshot()).toEqual({ alice: 70, bob: 80 });
});

it('transaction(fn): при исключении откат и повторный throw; хранилище свободно', () => {
  const s = bank();
  expect(() =>
    s.transaction((tx) => {
      tx.set('alice', 0);
      throw new Error('insufficient funds');
    })
  ).toThrow('insufficient funds');
  expect(s.snapshot()).toEqual({ alice: 100, bob: 50 });
  s.transaction((tx) => tx.set('alice', 1));
  expect(s.get('alice')).toBe(1);
});

it('transaction(fn): если fn сама завершила транзакцию — не трогаем', () => {
  const s = bank();
  s.transaction((tx) => {
    tx.set('alice', 3);
    tx.rollback();
  });
  expect(s.get('alice')).toBe(100);
  s.transaction((tx) => {
    tx.set('alice', 4);
    tx.commit();
  });
  expect(s.get('alice')).toBe(4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Перевод денег — два изменения: списать у одного, зачислить другому. Если упасть посередине, деньги исчезнут. **Атомарность** (A в ACID) — либо применены оба, либо ни одного. Для отката СУБД ведёт журнал: перед каждым изменением записывает старое значение (undo log, в Postgres — иначе, но смысл тот же).' },
      { title: 'Журнал отката', text: 'Перед `set` и `delete` запоминаем: был ли ключ и какое было значение. Отличие «не было» от «было `undefined`» важно: при откате созданный ключ надо удалить, а не записать `undefined`.', code: `log.push({ key, had: data.has(key), old: data.get(key) });` },
      { title: 'Откат до позиции', text: 'Журнал разматываем с конца до нужной длины — в обратном порядке, чтобы несколько изменений одного ключа восстановились к самому первому значению. Полный `rollback` — это `rollbackTo(0)`, а точка сохранения — просто длина журнала.', code: `while (log.length > position) {\n  const { key, had, old } = log.pop();\n  if (had) data.set(key, old); else data.delete(key);\n}` },
      { title: 'Помощник transaction', text: '`transaction(fn)` — шаблон «begin / try / commit / catch rollback / throw», который в ORM называется `$transaction` (Prisma) или `db.transaction` (Drizzle). Ошибку пробрасываем дальше, чтобы вызывающий код знал о неудаче.' },
    ],
    mistakes: [
      'Откатывать журнал с начала: при двух `set` одного ключа вернётся промежуточное значение.',
      'Не различать «ключа не было» и «значение `undefined`» — после отката в хранилище останется лишний ключ.',
      'Глотать исключение в `transaction`: вызывающий считает, что операция прошла.',
      'Не освобождать «активную транзакцию» после rollback/commit — следующий `begin()` упадёт.',
    ],
  },
  hints: [
    'Журнал — массив записей `{ key, had, old }`; откат — `pop` с конца до нужной длины.',
    'Точка сохранения — это длина журнала на момент вызова.',
    'В `transaction` завершайте транзакцию только если она ещё не завершена (`tx.finished`).',
  ],
});

export const mvccRead = exercise({
  id: 'db-mvcc-read',
  title: 'MVCC: какая версия строки видна',
  level: 'M',
  starter: `
// В MVCC строка хранится как цепочка версий: [{ value, xmin, xmax }], от старой к новой.
//   xmin — номер транзакции, создавшей версию; xmax — номер транзакции, которая её удалила/заменила (или null).
// takeSnapshot(xid, committed) -> { xid, committed }
//   xid — номер текущей транзакции, committed — множество (Set) номеров ЗАКОММИЧЕННЫХ на этот момент транзакций.
//   Снимок хранит КОПИЮ множества: последующие коммиты на него не влияют.
// visible(version, snapshot) -> boolean
//   Версия видна, если её создала своя транзакция или закоммиченная из снимка (xmin),
//   и при этом её НЕ удалила своя транзакция или закоммиченная из снимка (xmax).
// read(versions, snapshot) -> value последней видимой версии или undefined
function takeSnapshot(xid, committed) {
  return null;
}

function visible(version, snapshot) {
  return null;
}

function read(versions, snapshot) {
  return null;
}
`,
  solution: `
function takeSnapshot(xid, committed) {
  return { xid, committed: new Set(committed) };
}

function seen(snapshot, txid) {
  return txid === snapshot.xid || snapshot.committed.has(txid);
}

function visible(version, snapshot) {
  if (!seen(snapshot, version.xmin)) return false;
  if (version.xmax != null && seen(snapshot, version.xmax)) return false;
  return true;
}

function read(versions, snapshot) {
  for (let i = versions.length - 1; i >= 0; i--) {
    if (visible(versions[i], snapshot)) return versions[i].value;
  }
  return undefined;
}
`,
  tests: `
// транзакция 1 создала баланс 100; транзакция 3 заменила его на 70
const row = [
  { value: 100, xmin: 1, xmax: 3 },
  { value: 70, xmin: 3, xmax: null },
];

it('пока 3 не закоммичена, читатель видит старую версию', () => {
  const snap = takeSnapshot(4, new Set([1]));
  expect(read(row, snap)).toBe(100);
});

it('после коммита 3 новый снимок видит новую версию', () => {
  const snap = takeSnapshot(4, new Set([1, 3]));
  expect(read(row, snap)).toBe(70);
});

it('транзакция видит собственные изменения, которых ещё нет у других', () => {
  expect(read(row, takeSnapshot(3, new Set([1])))).toBe(70);
});

it('REPEATABLE READ: снимок не меняется после коммита; READ COMMITTED — меняется', () => {
  const committed = new Set([1]);
  const repeatable = takeSnapshot(4, committed);
  committed.add(3);
  expect(read(row, repeatable)).toBe(100);
  const readCommitted = takeSnapshot(4, committed);
  expect(read(row, readCommitted)).toBe(70);
});

it('удалённая закоммиченной транзакцией строка невидима', () => {
  const gone = [{ value: 'x', xmin: 1, xmax: 2 }];
  expect(read(gone, takeSnapshot(9, new Set([1])))).toBe('x');
  expect(read(gone, takeSnapshot(9, new Set([1, 2])))).toBeUndefined();
});

it('версия незакоммиченной (или откатанной) транзакции невидима', () => {
  const ghost = [{ value: 'v', xmin: 5, xmax: null }];
  expect(read(ghost, takeSnapshot(9, new Set([1])))).toBeUndefined();
});

it('visible отдельно и пустая цепочка', () => {
  expect(visible({ value: 1, xmin: 1, xmax: null }, takeSnapshot(2, new Set([1])))).toBe(true);
  expect(visible({ value: 1, xmin: 1, xmax: 2 }, takeSnapshot(2, new Set([1])))).toBe(false);
  expect(read([], takeSnapshot(1, new Set()))).toBeUndefined();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Чтобы читатели не ждали писателей, СУБД (Postgres, MySQL/InnoDB, Oracle) не затирает строку, а хранит **версии**. Каждая транзакция видит согласованный **снимок**: набор версий, созданных до его момента. Это и есть MVCC (multi-version concurrency control): «читатели не блокируют писателей, писатели — читателей».' },
      { title: 'Версия и снимок', text: 'Версия помечена `xmin` (кто создал) и `xmax` (кто удалил или заменил). Снимок — это «кого мы считаем закоммиченным» плюс номер самой транзакции. Копию множества берём, чтобы будущие коммиты не поменяли уже взятый снимок.', code: `return { xid, committed: new Set(committed) };` },
      { title: 'Правило видимости', text: 'Версия видна, если создатель «виден» (это мы сами или закоммиченная транзакция) и удалитель — нет. Свои изменения видны сразу, чужие — только после коммита.', code: `if (!seen(snapshot, version.xmin)) return false;\nif (version.xmax != null && seen(snapshot, version.xmax)) return false;` },
      { title: 'Уровни изоляции', text: '`READ COMMITTED` берёт новый снимок на каждый **запрос** (и видит свежие коммиты), `REPEATABLE READ` — один на всю **транзакцию**. Разница между ними — только в моменте вызова `takeSnapshot`; ровно это показывает тест.' },
    ],
    mistakes: [
      'Хранить ссылку на живое множество коммитов вместо копии: снимок «поплывёт» и повторяемость чтения пропадёт.',
      'Забыть, что транзакция видит свои собственные незакоммиченные изменения.',
      'Считать версию видимой только по `xmin`: заменённая закоммиченной транзакцией версия уже невидима.',
      'Читать первую подходящую версию вместо последней видимой.',
    ],
  },
  hints: [
    'Вспомогательная функция «виден ли номер транзакции»: это свой `xid` или член `committed`.',
    'Версия видна, если виден её `xmin` и НЕ виден её `xmax` (если он задан).',
    'Цепочку просматривайте с конца: нужна последняя видимая версия.',
  ],
});

export const migrator = exercise({
  id: 'db-migrator',
  title: '🔧 Раннер миграций',
  level: 'S',
  starter: `
// createMigrator(db, migrations) -> { up(target?), down(steps?) }
//   db — обычный объект («схема и данные»), migrations — [{ id, up(db), down(db) }], id — строки вида '001_users'.
//   Миграции упорядочиваются по id (строковое сравнение). Повторяющиеся id -> Error('duplicate migration id: <id>').
//   История применённых хранится в db.__migrations (массив id; создаётся при необходимости, как таблица schema_migrations).
//   Применённые должны быть ПРЕФИКСОМ упорядоченного списка, иначе up и down бросают Error('applied migrations do not match').
//   up(target?) -> массив применённых в этом вызове id, по порядку.
//     Применяет все неприменённые миграции (до target включительно, если он передан; неизвестный target -> Error('unknown target: <id>')
//     ДО выполнения какой-либо миграции). Повторный вызов ничего не делает ([]).
//   down(steps = 1) -> массив откатанных id (от последней к первой); откатывает не больше, чем применено.
//   Каждая миграция АТОМАРНА: если up/down бросает ошибку, db возвращается к состоянию до этой миграции,
//   предыдущие остаются применёнными, и бросается Error('Migration <id> failed: <сообщение>').
function createMigrator(db, migrations) {
  return null;
}
`,
  solution: `
function createMigrator(db, migrations) {
  const list = [...migrations].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (let i = 1; i < list.length; i++) {
    if (list[i].id === list[i - 1].id) throw new Error('duplicate migration id: ' + list[i].id);
  }
  if (!Array.isArray(db.__migrations)) db.__migrations = [];

  function checkHistory() {
    const applied = db.__migrations;
    if (applied.length > list.length || applied.some((id, i) => list[i].id !== id)) {
      throw new Error('applied migrations do not match');
    }
  }

  function runAtomically(migration, direction) {
    const backup = JSON.parse(JSON.stringify(db));
    try {
      migration[direction](db);
    } catch (error) {
      for (const key of Object.keys(db)) delete db[key];
      Object.assign(db, backup);
      throw new Error('Migration ' + migration.id + ' failed: ' + error.message);
    }
  }

  return {
    up(target) {
      checkHistory();
      const pending = list.slice(db.__migrations.length);
      let end = pending.length;
      if (target !== undefined) {
        const at = pending.findIndex((m) => m.id === target);
        if (at === -1 && !db.__migrations.includes(target)) throw new Error('unknown target: ' + target);
        end = at === -1 ? 0 : at + 1;
      }
      const done = [];
      for (const migration of pending.slice(0, end)) {
        runAtomically(migration, 'up');
        db.__migrations.push(migration.id);
        done.push(migration.id);
      }
      return done;
    },
    down(steps = 1) {
      checkHistory();
      const reverted = [];
      while (reverted.length < steps && db.__migrations.length) {
        const migration = list[db.__migrations.length - 1];
        runAtomically(migration, 'down');
        db.__migrations.pop();
        reverted.push(migration.id);
      }
      return reverted;
    },
  };
}
`,
  tests: `
function make(overrides = {}) {
  const migrations = [
    { id: '002_add_email', up: (db) => { db.users.forEach((u) => (u.email = null)); }, down: (db) => { db.users.forEach((u) => delete u.email); } },
    { id: '001_users', up: (db) => { db.users = [{ id: 1 }]; }, down: (db) => { delete db.users; } },
    { id: '003_posts', up: (db) => { db.posts = []; }, down: (db) => { delete db.posts; } },
  ];
  return migrations.map((m) => ({ ...m, ...(overrides[m.id] || {}) }));
}

it('up применяет по порядку id, независимо от порядка в массиве', () => {
  const db = {};
  const m = createMigrator(db, make());
  expect(m.up()).toEqual(['001_users', '002_add_email', '003_posts']);
  expect(db.users).toEqual([{ id: 1, email: null }]);
  expect(db.posts).toEqual([]);
  expect(db.__migrations).toEqual(['001_users', '002_add_email', '003_posts']);
});

it('повторный up ничего не делает', () => {
  const db = {};
  const m = createMigrator(db, make());
  m.up();
  expect(m.up()).toEqual([]);
});

it('up(target) останавливается на указанной миграции; потом можно продолжить', () => {
  const db = {};
  const m = createMigrator(db, make());
  expect(m.up('002_add_email')).toEqual(['001_users', '002_add_email']);
  expect(db.posts).toBeUndefined();
  expect(m.up()).toEqual(['003_posts']);
});

it('неизвестный target — ошибка до выполнения', () => {
  const db = {};
  const m = createMigrator(db, make());
  expect(() => m.up('999_nope')).toThrow('unknown target: 999_nope');
  expect(db.users).toBeUndefined();
});

it('упавшая миграция откатывается целиком, предыдущие остаются', () => {
  const db = {};
  const m = createMigrator(db, make({
    '002_add_email': { up: (d) => { d.users[0].email = 'x'; d.partial = true; throw new Error('boom'); } },
  }));
  expect(() => m.up()).toThrow('Migration 002_add_email failed: boom');
  expect(db.users).toEqual([{ id: 1 }]);
  expect(db.partial).toBeUndefined();
  expect(db.posts).toBeUndefined();
  expect(db.__migrations).toEqual(['001_users']);
});

it('down откатывает от последней к первой', () => {
  const db = {};
  const m = createMigrator(db, make());
  m.up();
  expect(m.down()).toEqual(['003_posts']);
  expect(db.posts).toBeUndefined();
  expect(m.down(2)).toEqual(['002_add_email', '001_users']);
  expect(db.users).toBeUndefined();
  expect(db.__migrations).toEqual([]);
  expect(m.down(5)).toEqual([]);
});

it('упавший down не меняет состояние', () => {
  const db = {};
  const m = createMigrator(db, make({
    '003_posts': { down: (d) => { delete d.posts; throw new Error('cannot'); } },
  }));
  m.up();
  expect(() => m.down()).toThrow('Migration 003_posts failed: cannot');
  expect(db.posts).toEqual([]);
  expect(db.__migrations).toHaveLength(3);
});

it('дубликаты id и расхождение истории', () => {
  expect(() => createMigrator({}, [...make(), { id: '001_users', up() {}, down() {} }])).toThrow('duplicate migration id: 001_users');
  const db = { __migrations: ['002_add_email'] };
  const m = createMigrator(db, make());
  expect(() => m.up()).toThrow('applied migrations do not match');
  expect(() => m.down()).toThrow('applied migrations do not match');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Схема базы живёт вместе с кодом: колонка, нужная новой версии приложения, должна появиться на всех окружениях в одном и том же порядке. **Миграции** — упорядоченные файлы `up`/`down`, а таблица `schema_migrations` помнит, какие уже применены (так работают Prisma Migrate, Drizzle Kit, Flyway, Rails).' },
      { title: 'Порядок и история', text: 'Сортируем по `id` (поэтому префикс — номер или метка времени), проверяем дубликаты. Применённые обязаны быть префиксом списка: если в истории «дырка» или неизвестная миграция, продолжать опасно — лучше упасть.', code: `if (applied.some((id, i) => list[i].id !== id)) throw …` },
      { title: 'Атомарность миграции', text: 'Перед каждой миграцией снимаем копию состояния; при ошибке возвращаем её и бросаем понятное сообщение с id. В настоящем Postgres это `BEGIN … COMMIT` вокруг миграции (DDL там транзакционный; в MySQL — нет, поэтому миграции делают маленькими).', code: `for (const key of Object.keys(db)) delete db[key];\nObject.assign(db, backup);` },
      { title: 'up и down', text: '`up` берёт хвост списка, который ещё не применён, до `target`; `down` — снимает с конца истории столько, сколько попросили. Запись в `__migrations` делаем только после успеха миграции.' },
    ],
    mistakes: [
      'Править уже применённую миграцию вместо новой: на других окружениях она не выполнится повторно, схемы разойдутся.',
      'Записывать id в историю до выполнения миграции: после падения она «считается» применённой.',
      'Не откатывать частично выполненную миграцию — база остаётся в промежуточном состоянии.',
      'Проверять `target` после запуска первых миграций: ошибка должна быть до любых изменений.',
    ],
  },
  hints: [
    'Сначала отсортируйте копию массива миграций и проверьте соседние id на совпадение.',
    'Для атомарности сохраните `JSON.parse(JSON.stringify(db))` перед запуском и восстановите из копии в `catch`.',
    '`up` — срез `list.slice(applied.length)`; `down` — миграция на позиции `applied.length - 1`.',
  ],
});
