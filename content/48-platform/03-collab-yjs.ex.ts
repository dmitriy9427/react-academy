import { exercise, quiz } from '../../src/data/types';

export const yjsQuiz = quiz({
  id: 'pl-yjs-quiz',
  level: 'M',
  question: 'Что верно про Yjs и обмен обновлениями? (несколько ответов)',
  options: [
    { text: 'Изменение документа порождает компактное двоичное **обновление** (update); его можно отправить любому участнику в любом порядке и повторно — результат один и тот же', correct: true, explain: 'Это свойство CRDT: слияние коммутативно (порядок не важен), ассоциативно и идемпотентно (дубль ничего не меняет). Поэтому подходят и WebSocket, и WebRTC, и «положить файл на диск».' },
    { text: 'Чтобы догнать отставшего участника, ему шлют только то, чего у него нет: сравнивают **state vector** (до какого такта известны операции каждого клиента) и отправляют разницу', correct: true, explain: '`Y.encodeStateVector(doc)` — короткая сводка «что я знаю», `Y.encodeStateAsUpdate(doc, remoteVector)` — ровно недостающие операции.' },
    { text: 'Для Yjs обязателен центральный сервер, который выстраивает операции в единый порядок', explain: 'Это про OT. CRDT сходится без арбитра; сервер нужен лишь как ретранслятор и для постоянного хранения.' },
    { text: 'Если два пользователя одновременно вставили текст в одно место, один из вариантов теряется', explain: 'Нет: у каждой вставки свой уникальный идентификатор (клиент + такт), позиции определяются относительно соседних элементов, поэтому оба вставленных фрагмента сохраняются, а порядок между ними одинаков у всех.' },
  ],
});

export const awarenessQuiz = quiz({
  id: 'pl-awareness-quiz',
  level: 'M',
  question: 'Почему положение курсора и «кто онлайн» передают отдельным механизмом (awareness), а не пишут в сам документ Yjs?',
  options: [
    { text: 'Это эфемерное состояние: оно нужно только пока клиент подключён, его не нужно хранить, версионировать и откатывать; у каждой записи есть срок жизни', correct: true, explain: 'Курсор меняется десятки раз в секунду. В документе каждая такая запись осталась бы в истории навсегда и раздула бы его размер.' },
    { text: 'Потому что документ Yjs не умеет хранить числа', explain: 'Умеет: `Y.Map` хранит любые JSON-значения. Дело не в типах данных, а в жизненном цикле.' },
    { text: 'Потому что awareness быстрее по сети: он использует другой протокол шифрования', explain: 'Транспорт тот же. Разница в семантике: перезаписываемое состояние клиента с таймаутом вместо накапливаемого журнала операций.' },
    { text: 'Потому что курсоры нельзя синхронизировать без сервера', explain: 'Можно, в том числе по WebRTC напрямую. Но пропавшего клиента всё равно нужно «забыть» по таймауту.' },
  ],
});

export const presenceExercise = exercise({
  id: 'pl-active-peers',
  title: 'Кто сейчас онлайн: presence с таймаутом',
  level: 'J',
  starter: `
// Awareness-сообщения приходят, пока вкладка открыта. Закрытая вкладка «прощаться» не обязана: она просто замолкает,
// поэтому участника считают ушедшим по таймауту.
// activePeers(peers, now, ttl) -> id участников, от которых был сигнал за последние ttl мс
//   (now - lastSeen < ttl; строго меньше), по возрастанию id (обычное сравнение строк).
//   peers — [{ id, name, lastSeen }]; входной массив не менять.
function activePeers(peers, now, ttl) {
  return [];
}
`,
  solution: `
function activePeers(peers, now, ttl) {
  return peers
    .filter((p) => now - p.lastSeen < ttl)
    .map((p) => p.id)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
`,
  tests: `
const peers = [
  { id: 'c', name: 'Вера', lastSeen: 1000 },
  { id: 'a', name: 'Аня', lastSeen: 9500 },
  { id: 'b', name: 'Боря', lastSeen: 4000 },
];

it('оставляет тех, кто подавал сигнал недавно, и сортирует по id', () => {
  expect(activePeers(peers, 10000, 8000)).toEqual(['a', 'b']);
});

it('граница ttl — строго меньше', () => {
  expect(activePeers(peers, 12000, 8000)).toEqual(['a']);
  expect(activePeers(peers, 12000, 8001)).toEqual(['a', 'b']);
});

it('никого нет — пустой массив', () => {
  expect(activePeers(peers, 100000, 100)).toEqual([]);
  expect(activePeers([], 5, 5)).toEqual([]);
});

it('не меняет исходный массив', () => {
  const order = peers.map((p) => p.id);
  activePeers(peers, 10000, 8000);
  expect(peers.map((p) => p.id)).toEqual(order);
});
`,
  walkthrough: {
    steps: [
      { title: 'Presence не хранят — его «поддерживают»', text: 'Курсоры и список «кто онлайн» живут, только пока клиент подаёт сигналы (heartbeat). Закрыв вкладку, пользователь не всегда успевает сообщить об уходе: отключился Wi-Fi, села батарея. Поэтому единственный надёжный признак «ушёл» — тишина дольше таймаута.' },
      { title: 'Условие свежести', text: 'Участник активен, если с его последнего сигнала прошло меньше `ttl`. Граница обычно строгая, чтобы ровно просроченный сигнал не считался свежим.', code: `now - p.lastSeen < ttl` },
      { title: 'Выбор ttl', text: 'Типичная связка: heartbeat раз в 5–15 с, `ttl` в 2–3 раза больше (в Yjs awareness — 30 с). Слишком короткий таймаут даёт мерцание «онлайн/офлайн» при просадке сети, слишком длинный — «призраков» в списке.' },
    ],
    mistakes: [
      'Сравнивать `now` и `lastSeen` из разных источников времени: надёжнее считать по часам получателя в момент приёма сигнала.',
      'Хранить presence в документе: каждая позиция курсора навсегда остаётся в истории.',
      'Считать «ушёл» только по событию закрытия вкладки: оно приходит не всегда.',
    ],
  },
  hints: [
    'Оставьте участников, у которых `now - lastSeen < ttl`.',
    'Достаньте поле `id` и отсортируйте.',
  ],
});

export const stateVectorExercise = exercise({
  id: 'pl-missing-ranges',
  title: 'Что отправить отставшему: разница state vector',
  level: 'M',
  starter: `
// Каждый клиент нумерует свои операции тактами 1, 2, 3…. State vector — это сводка «до какого такта я знаю операции
// каждого клиента»: { a: 5, b: 2 }. Чтобы синхронизировать двоих, не нужно пересылать весь документ — только недостающее.
// missingRanges(local, remote) -> какие операции есть у local, но нет у remote:
//   [{ client, from, to }] — remote знает такты до from включительно, local — до to, значит, не хватает (from, to].
//   Только клиенты, у которых to > from; remote без клиента считается знающим 0. Клиенты, известные лишь remote,
//   игнорируются. Порядок — по возрастанию имени клиента. Входные объекты не менять.
function missingRanges(local, remote) {
  return [];
}
`,
  solution: `
function missingRanges(local, remote) {
  return Object.keys(local)
    .sort()
    .map((client) => ({ client, from: remote[client] ?? 0, to: local[client] }))
    .filter((r) => r.to > r.from);
}
`,
  tests: `
it('находит недостающие такты по каждому клиенту', () => {
  expect(missingRanges({ a: 5, b: 2 }, { a: 3, b: 2 })).toEqual([{ client: 'a', from: 3, to: 5 }]);
});

it('клиент, которого remote не знает, считается с нуля', () => {
  expect(missingRanges({ a: 2, z: 4 }, { a: 2 })).toEqual([{ client: 'z', from: 0, to: 4 }]);
});

it('если remote знает больше или столько же — ничего не отправляем', () => {
  expect(missingRanges({ a: 1, b: 7 }, { a: 4, b: 7, c: 9 })).toEqual([]);
});

it('порядок результата — по имени клиента', () => {
  const r = missingRanges({ m: 3, b: 3, x: 3 }, {});
  expect(r.map((x) => x.client)).toEqual(['b', 'm', 'x']);
});

it('не меняет входные объекты', () => {
  const local = { a: 5 };
  const remote = { a: 1 };
  missingRanges(local, remote);
  expect(local).toEqual({ a: 5 });
  expect(remote).toEqual({ a: 1 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: у каждой операции свой адрес', text: 'Операция в Yjs идентифицируется парой `(клиент, такт)`. Такты одного клиента идут подряд, без дыр, поэтому знание всего, что сделал клиент, умещается в одно число — последний известный такт. Набор таких чисел и есть state vector.' },
      { title: 'Разница — по клиентам', text: 'Для каждого клиента, известного нам: сколько знает собеседник (`remote[client] ?? 0`) и сколько знаем мы. Если у нас больше — разницу и нужно отправить.', code: `{ client, from: remote[client] ?? 0, to: local[client] }` },
      { title: 'Почему это дёшево', text: 'Обмен идёт в два шага: «вот мой вектор» → «вот недостающее». Размер вектора пропорционален числу клиентов, а не размеру документа. Именно так работает `Y.encodeStateAsUpdate(doc, remoteVector)`.' },
    ],
    mistakes: [
      'Отправлять документ целиком при каждом подключении: гигабайты трафика на большом документе.',
      'Забыть клиента, которого нет у собеседника: он считается знающим такт 0.',
      'Включать пустые диапазоны (`to === from`) в результат.',
    ],
  },
  hints: [
    'Пройдите по ключам `local` в отсортированном порядке.',
    'Для каждого клиента `from` — это `remote[client] ?? 0`.',
    'Отфильтруйте записи, где `to <= from`.',
  ],
});

export const replicaExercise = exercise({
  id: 'pl-create-replica',
  title: '🔧 createReplica: мини-CRDT с state vector',
  level: 'S',
  starter: `
// Реплика мини-документа: словарь «ключ → значение» (LWW-реестры) с рассылкой обновлений, как в Yjs.
// createReplica(id) -> { set, apply, get, toObject, stateVector, diff }
//   set(key, value) -> update { client: id, clock, ts, key, value }:
//     • clock — такт клиента id: 1, 2, 3… ; ts — логическое время Лампорта (lamport + 1, затем lamport = ts);
//   apply(update) -> 'applied' | 'duplicate' | 'queued':
//     • такт уже известен (clock <= stateVector[client]) — 'duplicate', ничего не меняется;
//     • следующий по порядку (clock === известный + 1) — применить, 'applied', затем применить накопленные в очереди;
//     • «из будущего» (пропущены предыдущие такты) — спрятать в очередь, 'queued' (в stateVector не попадает);
//     • после применения lamport = max(lamport, update.ts);
//   значение ключа определяет наибольший ts; при равных ts побеждает больший client (строковое сравнение);
//   get(key) -> значение или undefined; toObject() -> { ключ: значение };
//   stateVector() -> копия { client: последний применённый такт };
//   diff(remoteVector) -> копии всех применённых обновлений (в том числе «проигравших»), которых нет у remote
//     (clock > remoteVector[client] ?? 0), по возрастанию client, затем clock.
function createReplica(id) {
  return {
    set: () => null,
    apply: () => 'duplicate',
    get: () => undefined,
    toObject: () => ({}),
    stateVector: () => ({}),
    diff: () => [],
  };
}
`,
  solution: `
function createReplica(id) {
  const sv = {};
  const log = [];
  const queue = [];
  const registers = new Map();
  let lamport = 0;

  function integrate(u) {
    log.push(u);
    sv[u.client] = u.clock;
    lamport = Math.max(lamport, u.ts);
    const cur = registers.get(u.key);
    if (!cur || u.ts > cur.ts || (u.ts === cur.ts && u.client > cur.client)) {
      registers.set(u.key, { value: u.value, ts: u.ts, client: u.client });
    }
  }

  function drain() {
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (let i = 0; i < queue.length; i++) {
        const q = queue[i];
        const known = sv[q.client] ?? 0;
        if (q.clock <= known) {
          queue.splice(i, 1);
          progressed = true;
          break;
        }
        if (q.clock === known + 1) {
          queue.splice(i, 1);
          integrate(q);
          progressed = true;
          break;
        }
      }
    }
  }

  return {
    set(key, value) {
      const u = { client: id, clock: (sv[id] ?? 0) + 1, ts: lamport + 1, key, value };
      integrate(u);
      return { ...u };
    },
    apply(update) {
      const u = { ...update };
      const known = sv[u.client] ?? 0;
      if (u.clock <= known) return 'duplicate';
      if (u.clock === known + 1) {
        integrate(u);
        drain();
        return 'applied';
      }
      if (!queue.some((q) => q.client === u.client && q.clock === u.clock)) queue.push(u);
      return 'queued';
    },
    get: (key) => registers.get(key)?.value,
    toObject: () => Object.fromEntries([...registers].map(([k, r]) => [k, r.value])),
    stateVector: () => ({ ...sv }),
    diff(remote) {
      return log
        .filter((u) => u.clock > (remote[u.client] ?? 0))
        .map((u) => ({ ...u }))
        .sort((a, b) => (a.client < b.client ? -1 : a.client > b.client ? 1 : a.clock - b.clock));
    },
  };
}
`,
  tests: `
function sync(x, y) {
  for (const u of x.diff(y.stateVector())) y.apply(u);
  for (const u of y.diff(x.stateVector())) x.apply(u);
}

it('set нумерует такты и растит логическое время', () => {
  const a = createReplica('a');
  const u1 = a.set('title', 'Привет');
  const u2 = a.set('title', 'Пока');
  expect(u1).toEqual({ client: 'a', clock: 1, ts: 1, key: 'title', value: 'Привет' });
  expect(u2.clock).toBe(2);
  expect(u2.ts).toBe(2);
  expect(a.get('title')).toBe('Пока');
  expect(a.stateVector()).toEqual({ a: 2 });
});

it('одновременные записи одного ключа сходятся: при равных ts побеждает больший client', () => {
  const a = createReplica('a');
  const b = createReplica('b');
  const ua = a.set('title', 'A');
  const ub = b.set('title', 'B');
  expect(ua.ts).toBe(ub.ts);
  a.apply(ub);
  b.apply(ua);
  expect(a.get('title')).toBe('B');
  expect(b.get('title')).toBe('B');
});

it('позже увиденное и записанное побеждает (часы Лампорта)', () => {
  const a = createReplica('a');
  const b = createReplica('b');
  b.apply(a.set('x', 1));
  const ub = b.set('x', 2);
  expect(ub.ts).toBe(2);
  a.apply(ub);
  expect(a.get('x')).toBe(2);
});

it('дубликат не меняет состояние', () => {
  const a = createReplica('a');
  const b = createReplica('b');
  const u = a.set('k', 1);
  expect(b.apply(u)).toBe('applied');
  expect(b.apply(u)).toBe('duplicate');
  expect(b.stateVector()).toEqual({ a: 1 });
});

it('обновления вне порядка ждут в очереди и применяются, когда появляется пропуск', () => {
  const a = createReplica('a');
  const b = createReplica('b');
  const u1 = a.set('p', 1);
  const u2 = a.set('q', 2);
  const u3 = a.set('r', 3);
  expect(b.apply(u3)).toBe('queued');
  expect(b.apply(u2)).toBe('queued');
  expect(b.stateVector()).toEqual({});
  expect(b.toObject()).toEqual({});
  expect(b.apply(u1)).toBe('applied');
  expect(b.stateVector()).toEqual({ a: 3 });
  expect(b.toObject()).toEqual({ p: 1, q: 2, r: 3 });
});

it('любой порядок доставки приводит к одному результату', () => {
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const updates = ['a', 'b', 'c'].map((id, i) => createReplica(id).set('k', 'v' + i));
  for (const order of orders) {
    const d = createReplica('d');
    for (const i of order) d.apply(updates[i]);
    expect(d.toObject()).toEqual({ k: 'v2' });
  }
});

it('синхронизация через stateVector и diff делает реплики одинаковыми', () => {
  const a = createReplica('a');
  const b = createReplica('b');
  b.apply(a.set('x', 1));
  a.set('y', 2);
  a.set('x', 3);
  b.set('z', 4);
  b.set('y', 5);
  sync(a, b);
  expect(a.toObject()).toEqual(b.toObject());
  expect(a.stateVector()).toEqual(b.stateVector());
  expect(a.diff(b.stateVector())).toEqual([]);
});

it('diff отдаёт только недостающее и по порядку', () => {
  const a = createReplica('a');
  a.set('x', 1);
  a.set('x', 2);
  a.set('x', 3);
  expect(a.diff({ a: 1 }).map((u) => u.clock)).toEqual([2, 3]);
  expect(a.diff({}).length).toBe(3);
});

it('stateVector возвращает копию', () => {
  const a = createReplica('a');
  a.set('k', 1);
  a.stateVector().a = 99;
  expect(a.stateVector()).toEqual({ a: 1 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое реплика', text: 'У каждого участника — своя копия документа. Правку он применяет сразу (интерфейс не ждёт сеть) и рассылает **обновление** остальным. Копии обязаны сойтись, как бы ни перемешались и ни повторились сообщения: это и есть «сильная конечная согласованность» (strong eventual consistency).' },
      { title: 'Идентификатор и порядок доставки', text: 'Обновление помечено `(client, clock)`. Такты одного клиента применяются строго подряд: «из будущего» уходит в очередь и ждёт пропущенных, «из прошлого» — дубликат. Благодаря этому доставка может быть повторной и неупорядоченной.', code: `if (u.clock <= known) return 'duplicate';\nif (u.clock === known + 1) { integrate(u); drain(); return 'applied'; }\nqueue.push(u); return 'queued';` },
      { title: 'Кто победил: часы Лампорта', text: 'Для одного ключа нужен детерминированный победитель. У каждого обновления есть `ts` — логическое время: при записи берём `lamport + 1`, при приёме подтягиваем `lamport` к `ts`. Сравнивают `(ts, client)`: при равных `ts` решает идентификатор клиента. Сравнение не зависит от порядка прихода — значит, все сойдутся ([47/04](/learn/47-system-design/04-collab-editing)).' },
      { title: 'Синхронизация: vector + diff', text: 'Журнал применённых обновлений хранится целиком — «проигравшие» нужны, чтобы передать их тем, кто их ещё не видел. Чтобы догнать собеседника, берут его `stateVector` и отправляют `diff` — всё, чего он не знает. В реальном Yjs журнал сжат (подряд идущие вставки склеиваются), но принцип тот же.' },
    ],
    mistakes: [
      'Применять обновление «из будущего» сразу: пропущенный такт потом превратится в «дубликат» и будет потерян, а stateVector солжёт.',
      'Не хранить проигравшие обновления: новый участник получит неполную историю, реплики разойдутся.',
      'Сравнивать победителя по времени часов клиента: у одного клиента часы убегают вперёд и затирают всех.',
      'Отдавать наружу внутренние объекты (журнал, вектор): внешний код сломает инварианты.',
    ],
  },
  hints: [
    'Храните `sv` (вектор), `log` (применённые обновления), `queue` (ожидающие), `registers` (ключ → {value, ts, client}), `lamport`.',
    'Сделайте внутреннюю `integrate(u)`: запись в журнал, sv, lamport и сравнение (ts, client) для реестра.',
    'После успешного `apply` вызывайте `drain()`: ищите в очереди такт `sv[client] + 1`, пока что-то применяется.',
    'В `diff` фильтруйте по `clock > (remote[client] ?? 0)` и сортируйте по (client, clock).',
  ],
});
