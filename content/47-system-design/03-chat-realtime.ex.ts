import { exercise, quiz } from '../../src/data/types';

export const idempotencyQuiz = quiz({
  id: 'sd-chat-idempotency-quiz',
  level: 'M',
  question: 'Клиент отправил сообщение, но ответ не пришёл (таймаут). Сообщение могло дойти до сервера, а могло и нет. Что делать, чтобы не получить дубль и не потерять сообщение?',
  options: [
    { text: 'Генерировать `clientId` на клиенте при создании сообщения и отправлять его при каждой попытке; сервер хранит уже виденные `clientId` и повторное сообщение не создаёт', correct: true, explain: 'Это идемпотентность: повтор безопасен, потому что сервер узнаёт то же сообщение. Клиент может ретраить сколько нужно.' },
    { text: 'Не повторять отправку: пусть пользователь нажмёт «отправить» ещё раз сам', explain: 'Тогда это новое сообщение с новым идентификатором — дубль всё равно возможен, а пользователь вынужден гадать, дошло ли первое.' },
    { text: 'Повторять отправку без идентификатора: сервер сам поймёт по тексту, что это дубль', explain: 'Два одинаковых «ок» подряд — законное поведение. По тексту дубль от повтора не отличить.' },
    { text: 'Считать таймаут ошибкой и убрать сообщение из списка', explain: 'Сообщение могло дойти — оно появится у собеседников, а у отправителя исчезнет. Состояния разойдутся.' },
  ],
});

export const reconnectQuiz = quiz({
  id: 'sd-chat-reconnect-quiz',
  level: 'M',
  question: 'Соединение WebSocket оборвалось на минуту и восстановилось. Как клиенту не потерять сообщения, пришедшие за это время? (несколько ответов)',
  options: [
    { text: 'Помнить порядковый номер последнего подтверждённого сообщения и после переподключения запросить всё, что новее него', correct: true, explain: 'Курсор «после N» — надёжный способ: сервер отдаёт ровно пропущенное.' },
    { text: 'Слить пришедшую догрузку со списком по уникальному `id`, чтобы сообщения, уже полученные через сокет, не задвоились', correct: true, explain: 'Догрузка и живая доставка могут пересечься: слияние обязано быть идемпотентным.' },
    { text: 'Запросить по HTTP последние 50 сообщений и заменить ими весь список', explain: 'Если пропущено больше 50, дыра останется; плюс затрутся ваши неподтверждённые сообщения.' },
    { text: 'Ничего не делать: WebSocket сам доставит всё пропущенное после переподключения', explain: 'Нет: у WebSocket нет повторной доставки. Каждое соединение — новый поток, история — забота протокола поверх.' },
  ],
});

export const typersExercise = exercise({
  id: 'sd-active-typers',
  title: 'Индикатор «печатает…»',
  level: 'J',
  starter: `
// activeTypers(events, now, ttl) -> массив имён пользователей, которые сейчас печатают.
//   events — события в порядке прихода: { user, typing: boolean, at } (at — время в мс).
//   «Сейчас печатает» — у пользователя ПОСЛЕДНЕЕ событие typing: true и now - at < ttl
//   (если «перестал» не прислали — индикатор сам гаснет через ttl).
//   Порядок результата: сначала те, чьё последнее событие новее; при равенстве — по имени (a→z).
function activeTypers(events, now, ttl) {
  return [];
}
`,
  solution: `
function activeTypers(events, now, ttl) {
  const last = new Map();
  for (const e of events) {
    const prev = last.get(e.user);
    if (!prev || e.at >= prev.at) last.set(e.user, e);
  }
  return [...last.values()]
    .filter((e) => e.typing && now - e.at < ttl)
    .sort((a, b) => b.at - a.at || a.user.localeCompare(b.user))
    .map((e) => e.user);
}
`,
  tests: `
it('пусто, если событий нет', () => {
  expect(activeTypers([], 1000, 3000)).toEqual([]);
});

it('учитывает только последнее событие пользователя', () => {
  const events = [
    { user: 'ann', typing: true, at: 100 },
    { user: 'bob', typing: true, at: 200 },
    { user: 'ann', typing: false, at: 300 },
  ];
  expect(activeTypers(events, 400, 3000)).toEqual(['bob']);
});

it('индикатор гаснет по ttl, граница не включается', () => {
  const events = [{ user: 'ann', typing: true, at: 1000 }];
  expect(activeTypers(events, 3999, 3000)).toEqual(['ann']);
  expect(activeTypers(events, 4000, 3000)).toEqual([]);
});

it('порядок: новее раньше, при равенстве по имени', () => {
  const events = [
    { user: 'zed', typing: true, at: 500 },
    { user: 'bob', typing: true, at: 500 },
    { user: 'ann', typing: true, at: 700 },
  ];
  expect(activeTypers(events, 800, 3000)).toEqual(['ann', 'bob', 'zed']);
});

it('новое «печатает» после «перестал» снова включает индикатор', () => {
  const events = [
    { user: 'ann', typing: true, at: 100 },
    { user: 'ann', typing: false, at: 200 },
    { user: 'ann', typing: true, at: 300 },
  ];
  expect(activeTypers(events, 400, 3000)).toEqual(['ann']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние — это последнее событие', text: 'Поток событий «печатает/перестал» удобно сворачивать в `Map`: ключ — пользователь, значение — его последнее событие. Старые события нам не нужны.' },
      { title: 'Время жизни', text: 'Сообщение «перестал» может потеряться (вкладка закрыта, сеть пропала). Поэтому индикатор сам гаснет через `ttl`: сравниваем `now - at < ttl`. Время `now` передаём параметром — функция остаётся чистой.', code: `.filter((e) => e.typing && now - e.at < ttl)` },
      { title: 'Порядок', text: 'Сортировка с составным ключом: `b.at - a.at || a.user.localeCompare(b.user)` — при равных значениях первого ключа сработает второй.' },
    ],
    mistakes: [
      'Считать «печатает» по любому событию с `typing: true`, не проверяя, что оно последнее.',
      'Использовать `Date.now()` внутри функции: тест не может задать время, функция нечистая.',
      'Слать событие «печатает» на каждую букву: нужно ограничить частоту (throttle), а получатель гасит индикатор по ttl.',
    ],
  },
  hints: [
    'Сверните события в `Map` «пользователь → последнее событие».',
    'Отфильтруйте по `typing` и по возрасту события.',
    'Для порядка: `sort((a, b) => b.at - a.at || a.user.localeCompare(b.user))`.',
  ],
});

export const mergeExercise = exercise({
  id: 'sd-merge-messages',
  title: 'Слияние сообщений: дубли, подтверждения, порядок',
  level: 'M',
  starter: `
// mergeMessages(current, incoming) -> новый массив (входные массивы не менять).
// Сообщение: { id, clientId, seq, text, status }.
//   id и seq выдаёт сервер, у локального неподтверждённого сообщения они null;
//   clientId — идентификатор, который клиент придумал при отправке.
// Для каждого входящего сообщения inc по порядку:
//   • если в списке уже есть сообщение с тем же id (когда inc.id != null) ИЛИ с тем же clientId
//     (когда inc.clientId != null) — это оно же: поля inc перекрывают поля старого;
//   • иначе inc добавляется в конец.
//   Итоговый status каждого пришедшего сообщения — 'sent'.
// Порядок результата: сначала подтверждённые (seq != null) по возрастанию seq,
//   затем локальные (seq == null) в прежнем относительном порядке.
function mergeMessages(current, incoming) {
  return current;
}
`,
  solution: `
function mergeMessages(current, incoming) {
  const result = current.map((m) => ({ ...m }));
  for (const inc of incoming) {
    const i = result.findIndex(
      (m) => (inc.id != null && m.id === inc.id) || (inc.clientId != null && m.clientId === inc.clientId),
    );
    if (i === -1) result.push({ ...inc, status: 'sent' });
    else result[i] = { ...result[i], ...inc, status: 'sent' };
  }
  const confirmed = result.filter((m) => m.seq != null).sort((a, b) => a.seq - b.seq);
  const local = result.filter((m) => m.seq == null);
  return [...confirmed, ...local];
}
`,
  tests: `
const local = (clientId, text) => ({ id: null, clientId, seq: null, text, status: 'pending' });
const srv = (id, seq, text, clientId) => ({ id, clientId, seq, text });

it('новые сообщения добавляются и сортируются по seq', () => {
  const r = mergeMessages([srv('s1', 1, 'a')].map((m) => ({ ...m, status: 'sent' })), [srv('s3', 3, 'c'), srv('s2', 2, 'b')]);
  expect(r.map((m) => m.id)).toEqual(['s1', 's2', 's3']);
  expect(r.every((m) => m.status === 'sent')).toBe(true);
});

it('дубль по id не создаёт второй копии', () => {
  const first = mergeMessages([], [srv('s1', 1, 'a')]);
  const again = mergeMessages(first, [srv('s1', 1, 'a')]);
  expect(again.length).toBe(1);
});

it('подтверждение заменяет локальное сообщение по clientId', () => {
  const cur = [local('c1', 'привет')];
  const r = mergeMessages(cur, [srv('s5', 5, 'привет', 'c1')]);
  expect(r).toEqual([{ id: 's5', clientId: 'c1', seq: 5, text: 'привет', status: 'sent' }]);
});

it('неподтверждённые остаются в конце, в своём порядке', () => {
  const cur = [local('c1', 'x'), local('c2', 'y')];
  const r = mergeMessages(cur, [srv('s1', 1, 'чужое'), srv('s2', 2, 'ещё')]);
  expect(r.map((m) => m.text)).toEqual(['чужое', 'ещё', 'x', 'y']);
});

it('подтверждение одного из нескольких локальных', () => {
  const cur = [local('c1', 'x'), local('c2', 'y')];
  const r = mergeMessages(cur, [srv('s9', 9, 'y', 'c2')]);
  expect(r.map((m) => m.text)).toEqual(['y', 'x']);
  expect(r[1].status).toBe('pending');
});

it('не меняет входные данные', () => {
  const cur = [local('c1', 'x')];
  const inc = [srv('s1', 1, 'x', 'c1')];
  const snapshot = JSON.stringify([cur, inc]);
  mergeMessages(cur, inc);
  expect(JSON.stringify([cur, inc])).toBe(snapshot);
});

it('сообщения без clientId сравниваются только по id', () => {
  const cur = mergeMessages([], [{ id: 's1', seq: 1, text: 'a' }, { id: 's2', seq: 2, text: 'b' }]);
  expect(cur.length).toBe(2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два вида идентичности', text: 'Сообщение можно узнать по `id` (выдал сервер) и по `clientId` (придумал клиент). Пока сервер не подтвердил, есть только `clientId`; после подтверждения — оба. Слияние должно считать «тем же самым» совпадение по любому из них.' },
      { title: 'Идемпотентность', text: 'Один и тот же ответ может прийти трижды: из подтверждения отправки, из живого сокета и из догрузки после обрыва. Если повторное слияние даёт тот же список, дублей не будет, как бы ни перемешались источники.', code: `const i = result.findIndex(\n  (m) => (inc.id != null && m.id === inc.id) || (inc.clientId != null && m.clientId === inc.clientId),\n);` },
      { title: 'Порядок', text: 'Порядок задаёт сервер через `seq`. Локальные сообщения ещё без номера — их место «в самом низу», пока сервер не присвоил. Фильтры `seq != null` / `== null` делят список на две части, и сортируется только первая.' },
    ],
    mistakes: [
      'Сравнивать `m.id === inc.id` без проверки `inc.id != null`: все локальные сообщения (у них `id: null`) «совпадут» друг с другом.',
      'Сортировать по времени клиента: часы устройств расходятся, порядок должен задавать сервер.',
      'Мутировать входной массив: React не заметит изменения, а тесты на чистоту упадут.',
    ],
  },
  hints: [
    'Скопируйте `current` и пройдите по `incoming`; ищите совпадение через `findIndex`.',
    'Совпадение по `id` проверяйте только при `inc.id != null`, по `clientId` — только при `inc.clientId != null`.',
    'В конце разделите результат на подтверждённые (сортировка по `seq`) и локальные.',
  ],
});

export const chatExercise = exercise({
  id: 'sd-create-chat',
  title: '🔧 createChat: очередь, ретраи, догрузка',
  level: 'S',
  starter: `
// Клиент чата: оптимистичная отправка, очередь по порядку, повторы с растущей паузой, догрузка пропущенного.
// createChat({ transport, timers, genId, baseDelay, maxRetries }) -> { send, retry, receive, sync, getState }
//   transport.send({ clientId, text }) -> Promise<{ id, seq }>   (сервер идемпотентен по clientId)
//   transport.fetchSince(seq) -> Promise<Message[]>             (сообщения с seq больше заданного)
//   timers = { setTimeout, clearTimeout }; genId() -> новый clientId.
// send(text) -> clientId. Сообщение СРАЗУ появляется в списке: { id: null, clientId, seq: null, text, status: 'pending' }.
//   Отправляются строго по одному, в порядке вызова: следующее ждёт, пока предыдущее не закончится (успехом или 'failed').
//   Успех: сообщение становится 'sent' с id и seq из ответа.
//   Ошибка: повтор через baseDelay * 2^n мс (n — номер неудачной попытки с 0), с тем же clientId; всего не больше
//   maxRetries повторов. Если и они не помогли — status 'failed', очередь идёт дальше.
// retry(clientId) — для сообщения в статусе 'failed': снова pending и в конец очереди; для остальных — ничего.
// receive(message) — пришло по сокету от сервера (в том числе эхо наших сообщений).
// sync() -> Promise: запросить fetchSince(lastSeq) и влить результат.
// getState() -> { messages, lastSeq }; lastSeq — наибольший seq среди подтверждённых (0, если их нет).
// Слияние уже написано: используйте mergeMessages.
function mergeMessages(current, incoming) {
  const result = current.map((m) => ({ ...m }));
  for (const inc of incoming) {
    const i = result.findIndex(
      (m) => (inc.id != null && m.id === inc.id) || (inc.clientId != null && m.clientId === inc.clientId),
    );
    if (i === -1) result.push({ ...inc, status: 'sent' });
    else result[i] = { ...result[i], ...inc, status: 'sent' };
  }
  const confirmed = result.filter((m) => m.seq != null).sort((a, b) => a.seq - b.seq);
  const local = result.filter((m) => m.seq == null);
  return [...confirmed, ...local];
}

function createChat({ transport, timers, genId, baseDelay, maxRetries }) {
  return {
    send() {},
    retry() {},
    receive() {},
    sync: async () => {},
    getState: () => ({ messages: [], lastSeq: 0 }),
  };
}
`,
  solution: `
function mergeMessages(current, incoming) {
  const result = current.map((m) => ({ ...m }));
  for (const inc of incoming) {
    const i = result.findIndex(
      (m) => (inc.id != null && m.id === inc.id) || (inc.clientId != null && m.clientId === inc.clientId),
    );
    if (i === -1) result.push({ ...inc, status: 'sent' });
    else result[i] = { ...result[i], ...inc, status: 'sent' };
  }
  const confirmed = result.filter((m) => m.seq != null).sort((a, b) => a.seq - b.seq);
  const local = result.filter((m) => m.seq == null);
  return [...confirmed, ...local];
}

function createChat({ transport, timers, genId, baseDelay, maxRetries }) {
  let messages = [];
  const queue = [];
  let busy = false;

  const lastSeq = () => messages.reduce((max, m) => (m.seq != null && m.seq > max ? m.seq : max), 0);

  function pump() {
    if (busy || queue.length === 0) return;
    busy = true;
    attempt(queue.shift(), 0);
  }

  function finish() {
    busy = false;
    pump();
  }

  function attempt(clientId, n) {
    const msg = messages.find((m) => m.clientId === clientId);
    transport.send({ clientId, text: msg.text }).then(
      (ack) => {
        messages = mergeMessages(messages, [{ clientId, id: ack.id, seq: ack.seq, text: msg.text }]);
        finish();
      },
      () => {
        if (n < maxRetries) {
          timers.setTimeout(() => attempt(clientId, n + 1), baseDelay * 2 ** n);
        } else {
          messages = messages.map((m) => (m.clientId === clientId ? { ...m, status: 'failed' } : m));
          finish();
        }
      },
    );
  }

  return {
    send(text) {
      const clientId = genId();
      messages = [...messages, { id: null, clientId, seq: null, text, status: 'pending' }];
      queue.push(clientId);
      pump();
      return clientId;
    },
    retry(clientId) {
      const msg = messages.find((m) => m.clientId === clientId);
      if (!msg || msg.status !== 'failed') return;
      messages = messages.map((m) => (m.clientId === clientId ? { ...m, status: 'pending' } : m));
      queue.push(clientId);
      pump();
    },
    receive(message) {
      messages = mergeMessages(messages, [message]);
    },
    async sync() {
      const missed = await transport.fetchSince(lastSeq());
      messages = mergeMessages(messages, missed);
    },
    getState: () => ({ messages, lastSeq: lastSeq() }),
  };
}
`,
  tests: `
function fakeTimers() {
  let now = 0;
  let nextId = 0;
  const queue = new Map();
  return {
    setTimeout(fn, ms) { const id = ++nextId; queue.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { queue.delete(id); },
    advance(ms) {
      const target = now + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of queue) if (t.at <= target && (!next || t.at < next[1].at)) next = [id, t];
        if (!next) break;
        queue.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = target;
    },
  };
}
function setup(options = {}) {
  const timers = fakeTimers();
  const calls = [];
  const fetches = [];
  let missed = [];
  const transport = {
    send: (p) => new Promise((res, rej) => calls.push({ p, res, rej })),
    fetchSince: (seq) => { fetches.push(seq); return Promise.resolve(missed); },
  };
  let n = 0;
  const chat = createChat({ transport, timers, genId: () => 'c' + ++n, baseDelay: 100, maxRetries: 2, ...options });
  return { chat, timers, calls, fetches, setMissed: (m) => { missed = m; } };
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const msgs = (chat) => chat.getState().messages;

it('оптимистичное сообщение появляется сразу и уходит на сервер', () => {
  const { chat, calls } = setup();
  const id = chat.send('привет');
  expect(id).toBe('c1');
  expect(msgs(chat)).toEqual([{ id: null, clientId: 'c1', seq: null, text: 'привет', status: 'pending' }]);
  expect(calls.map((c) => c.p)).toEqual([{ clientId: 'c1', text: 'привет' }]);
});

it('подтверждение делает сообщение sent с id и seq', async () => {
  const { chat, calls } = setup();
  chat.send('привет');
  calls[0].res({ id: 's1', seq: 1 });
  await flush();
  expect(msgs(chat)).toEqual([{ id: 's1', clientId: 'c1', seq: 1, text: 'привет', status: 'sent' }]);
  expect(chat.getState().lastSeq).toBe(1);
});

it('отправка строго по очереди', async () => {
  const { chat, calls } = setup();
  chat.send('a');
  chat.send('b');
  expect(calls.length).toBe(1);
  calls[0].res({ id: 's1', seq: 1 });
  await flush();
  expect(calls.length).toBe(2);
  expect(calls[1].p.text).toBe('b');
});

it('ошибка: повтор с тем же clientId, пауза удваивается, затем failed', async () => {
  const { chat, timers, calls } = setup();
  chat.send('a');
  calls[0].rej(new Error('net'));
  await flush();
  expect(msgs(chat)[0].status).toBe('pending');
  timers.advance(99);
  expect(calls.length).toBe(1);
  timers.advance(1);
  expect(calls.length).toBe(2);
  expect(calls[1].p.clientId).toBe(calls[0].p.clientId);
  calls[1].rej(new Error('net'));
  await flush();
  timers.advance(199);
  expect(calls.length).toBe(2);
  timers.advance(1);
  expect(calls.length).toBe(3);
  calls[2].rej(new Error('net'));
  await flush();
  expect(msgs(chat)[0].status).toBe('failed');
  timers.advance(10000);
  expect(calls.length).toBe(3);
});

it('успех после повтора', async () => {
  const { chat, timers, calls } = setup();
  chat.send('a');
  calls[0].rej(new Error('net'));
  await flush();
  timers.advance(100);
  calls[1].res({ id: 's1', seq: 1 });
  await flush();
  expect(msgs(chat)[0]).toMatchObject({ status: 'sent', id: 's1' });
});

it('упавшее сообщение не блокирует следующие; retry возвращает его в очередь', async () => {
  const { chat, timers, calls } = setup({ maxRetries: 0 });
  const a = chat.send('a');
  chat.send('b');
  calls[0].rej(new Error('net'));
  await flush();
  expect(msgs(chat).map((m) => m.status)).toEqual(['failed', 'pending']);
  expect(calls.length).toBe(2);
  calls[1].res({ id: 's2', seq: 2 });
  await flush();
  chat.retry(a);
  expect(msgs(chat).find((m) => m.clientId === a).status).toBe('pending');
  expect(calls.length).toBe(3);
  expect(calls[2].p.clientId).toBe(a);
  calls[2].res({ id: 's3', seq: 3 });
  await flush();
  expect(msgs(chat).map((m) => m.id)).toEqual(['s2', 's3']);
  chat.retry('нет-такого');
  chat.retry(a);
  expect(calls.length).toBe(3);
});

it('эхо по сокету раньше подтверждения не создаёт дубль', async () => {
  const { chat, calls } = setup();
  chat.send('привет');
  chat.receive({ id: 's1', clientId: 'c1', seq: 1, text: 'привет' });
  expect(msgs(chat).length).toBe(1);
  calls[0].res({ id: 's1', seq: 1 });
  await flush();
  expect(msgs(chat).length).toBe(1);
  expect(msgs(chat)[0]).toMatchObject({ id: 's1', status: 'sent' });
});

it('чужие сообщения: порядок по seq, повторная доставка игнорируется', () => {
  const { chat } = setup();
  chat.receive({ id: 's2', seq: 2, text: 'второе' });
  chat.receive({ id: 's1', seq: 1, text: 'первое' });
  chat.receive({ id: 's2', seq: 2, text: 'второе' });
  expect(msgs(chat).map((m) => m.text)).toEqual(['первое', 'второе']);
  expect(chat.getState().lastSeq).toBe(2);
});

it('sync: догружает после lastSeq и не трогает неотправленные', async () => {
  const { chat, fetches, setMissed } = setup();
  chat.receive({ id: 's1', seq: 1, text: 'one' });
  chat.send('мой черновик');
  setMissed([
    { id: 's2', seq: 2, text: 'two' },
    { id: 's3', seq: 3, text: 'three' },
  ]);
  await chat.sync();
  expect(fetches).toEqual([1]);
  expect(msgs(chat).map((m) => m.text)).toEqual(['one', 'two', 'three', 'мой черновик']);
  expect(chat.getState().lastSeq).toBe(3);
  await chat.sync();
  expect(fetches).toEqual([1, 3]);
  expect(msgs(chat).length).toBe(4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Оптимистичное обновление', text: 'Сообщение кладётся в список до ответа сервера со статусом `pending`. Пользователь видит результат мгновенно; при успехе статус меняется на `sent`, при провале — на `failed` с кнопкой «повторить». Откатывать (удалять) сообщение при ошибке нельзя: текст пользователя пропал бы.' },
      { title: 'Очередь по одному', text: 'Флаг `busy` и массив `queue`: пока одно сообщение в пути (включая паузу перед повтором), следующее ждёт. Так сообщения приходят на сервер в порядке отправки, а `finish()` запускает следующее.', code: `function pump() {\n  if (busy || queue.length === 0) return;\n  busy = true;\n  attempt(queue.shift(), 0);\n}` },
      { title: 'Повторы с растущей паузой', text: 'После неудачи ставим таймер `baseDelay * 2 ** n`: 100, 200, 400… Растущая пауза не бомбардирует лежащий сервер. Повторять безопасно, потому что `clientId` тот же — сервер идемпотентен. В боевом коде к паузе добавляют случайный разброс (jitter), чтобы тысячи клиентов не пришли одновременно.' },
      { title: 'Одно слияние для всех источников', text: 'Подтверждение отправки, эхо из сокета и догрузка `sync` — три пути одних и тех же данных. Все идут через `mergeMessages`, поэтому порядок их прихода неважен и дублей нет. `lastSeq` вычисляется из списка, а не хранится отдельно — меньше способов рассинхронизироваться.' },
    ],
    mistakes: [
      'Генерировать новый `clientId` при каждом повторе: сервер получит несколько сообщений вместо одного.',
      'Отправлять все сообщения параллельно: при ретрае порядок на сервере перепутается.',
      'Запрашивать догрузку «последние N»: дыра остаётся, если пропущено больше N. Нужен курсор «после seq».',
      'Хранить `lastSeq` отдельной переменной и обновлять только в одном из путей (например, не в `receive`) — догрузка тогда запросит лишнее или пропустит нужное.',
    ],
  },
  hints: [
    'Храните `messages`, массив `queue` из clientId и флаг `busy`; после завершения отправки сбрасывайте флаг и запускайте следующий.',
    'При ошибке, если `n < maxRetries`, поставьте `timers.setTimeout(() => attempt(clientId, n + 1), baseDelay * 2 ** n)`; иначе пометьте `failed`.',
    'Подтверждение, эхо и догрузку вливайте через `mergeMessages`.',
    '`lastSeq` — максимум `seq` по списку (или 0).',
  ],
});
