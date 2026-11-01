import { exercise, quiz } from '../../src/data/types';

export const chooseQuiz = quiz({
  id: 'api-realtime-choose-quiz',
  level: 'M',
  question: 'Нужно показывать ленту уведомлений: сервер присылает события, клиент только читает; соединение должно переживать обрывы сети, а за балансировщиком и прокси всё должно работать «из коробки». Что выбрать?',
  options: [
    { text: 'SSE (`EventSource`)', correct: true, explain: 'Односторонний поток поверх обычного HTTP: автопереподключение и `Last-Event-ID` встроены в браузер, проходит через прокси и HTTP/2.' },
    { text: 'WebSocket', explain: 'Работает, но двусторонность здесь не нужна, а переподключение и возобновление придётся писать самому.' },
    { text: 'Короткий polling раз в секунду', explain: 'Нагрузка и трафик растут линейно с числом клиентов, а задержка всё равно до секунды.' },
    { text: 'WebRTC DataChannel', explain: 'Это P2P-канал для звонков и обмена между клиентами; для уведомлений с сервера чрезмерно сложен.' },
  ],
});

export const heartbeatQuiz = quiz({
  id: 'api-realtime-heartbeat-quiz',
  level: 'M',
  question: 'Соединение «молчит» 40 секунд, но браузер не сообщил об ошибке. Что это может значить и что делать? (несколько ответов)',
  options: [
    { text: 'Сеть пропала без FIN/RST («полуоткрытое» соединение) — TCP об этом не узнает минутами', correct: true, explain: 'Типично для мобильных сетей и Wi-Fi: пакеты уходят в пустоту, а `onclose` не приходит.' },
    { text: 'Сервер должен слать heartbeat (комментарий `: ping` в SSE или ping-кадр WebSocket), а клиент — считать соединение мёртвым при долгой тишине', correct: true, explain: 'Таймаут тишины на клиенте превращает «молчание» в обнаруживаемую ошибку, после неё запускается переподключение.' },
    { text: 'Heartbeat не нужен: `EventSource` сам закроется через 5 секунд тишины', explain: 'Нет: у `EventSource` нет таймаута тишины.' },
    { text: 'Лучше переподключаться без задержки, чтобы быстрее вернуть связь', explain: 'Без backoff при падении сервера тысячи клиентов одновременно завалят его запросами — «громоподобное стадо».' },
  ],
});

export const parseSse = exercise({
  id: 'api-parse-sse',
  title: 'Разбор SSE-потока',
  level: 'M',
  starter: `
// parseSse(text) -> массив событий { event, data, id }
//   Поток — строки; событие заканчивается пустой строкой (\\n\\n).
//   - 'data: x' -> данные; несколько data внутри события склеиваются через '\\n';
//   - 'event: name' -> имя события, по умолчанию 'message';
//   - 'id: 7' -> id (строка), если не задан — null;
//   - строки, начинающиеся с ':' — комментарии (heartbeat), игнорируются;
//   - после двоеточия убирается один пробел, если он есть: 'data:x' и 'data: x' равны;
//   - перевод строки может быть \\r\\n;
//   - событие без data не возвращается;
//   - последнее событие без завершающей пустой строки не завершено -> отбросить.
function parseSse(text) {
  return null;
}
`,
  solution: `
function parseSse(text) {
  const events = [];
  let ev = { event: 'message', data: [], id: null };
  const lines = text.split(/\\r?\\n/);
  // последний элемент после split — незавершённый хвост
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i];
    if (line === '') {
      if (ev.data.length) events.push({ event: ev.event, data: ev.data.join('\\n'), id: ev.id });
      ev = { event: 'message', data: [], id: null };
      continue;
    }
    if (line.startsWith(':')) continue;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'data') ev.data.push(value);
    else if (field === 'event') ev.event = value;
    else if (field === 'id') ev.id = value;
  }
  return events;
}
`,
  tests: `
it('простое событие', () => {
  expect(parseSse('data: hello\\n\\n')).toEqual([{ event: 'message', data: 'hello', id: null }]);
});

it('имя, id и несколько data', () => {
  const text = 'id: 7\\nevent: chat\\ndata: line1\\ndata: line2\\n\\n';
  expect(parseSse(text)).toEqual([{ event: 'chat', data: 'line1\\nline2', id: '7' }]);
});

it('комментарии и пробел после двоеточия', () => {
  const text = ': ping\\ndata:x\\n\\n: ping\\n\\ndata: y\\n\\n';
  expect(parseSse(text).map((e) => e.data)).toEqual(['x', 'y']);
});

it('\\\\r\\\\n и события без data', () => {
  const text = 'event: noop\\r\\n\\r\\ndata: a\\r\\n\\r\\n';
  expect(parseSse(text)).toEqual([{ event: 'message', data: 'a', id: null }]);
});

it('незавершённое событие отбрасывается', () => {
  expect(parseSse('data: a\\n\\ndata: b')).toEqual([{ event: 'message', data: 'a', id: null }]);
  expect(parseSse('data: a\\n\\ndata: b\\n')).toEqual([{ event: 'message', data: 'a', id: null }]);
});

it('состояние не протекает между событиями', () => {
  const r = parseSse('event: x\\nid: 1\\ndata: a\\n\\ndata: b\\n\\n');
  expect(r[1]).toEqual({ event: 'message', data: 'b', id: null });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'SSE — это обычный текстовый поток: события разделены пустой строкой, поля — строки `имя: значение`. `EventSource` разбирает его за вас; здесь вы делаете то же руками.' },
      { title: 'Строки и хвост', text: 'Делим по `\\r?\\n`. Последний элемент после `split` — то, что ещё не завершено переводом строки, его не обрабатываем.', code: `const lines = text.split(/\\r?\\n/);\nfor (let i = 0; i < lines.length - 1; i++) {` },
      { title: 'Пустая строка — конец события', text: 'Собранное событие отдаём, только если были `data`. После этого сбрасываем буфер: `event` снова `message`, `id` — `null`.', code: `if (line === '') { if (ev.data.length) events.push(...); ev = fresh(); continue; }` },
      { title: 'Поле и значение', text: 'Комментарий начинается с `:`. Иначе режем по первому двоеточию и убираем один пробел. Несколько `data` копим в массив и склеиваем через `\\n`.', code: `if (value.startsWith(' ')) value = value.slice(1);` },
    ],
    mistakes: [
      'Убирать все пробелы вокруг значения (`trim`): пробелы в данных значимы, снимается ровно один.',
      'Делить строку по `:` через `split` — значение само может содержать двоеточие (JSON, URL).',
      'Не сбрасывать буфер между событиями: `event` и `id` «протекают» в следующее.',
    ],
  },
  hints: [
    'Идите по строкам; пустая строка завершает событие, строка с `:` в начале — комментарий.',
    'Поле — всё до первого `:` (`indexOf`), значение — остаток без одного ведущего пробела.',
    'Последний элемент `split` — хвост без перевода строки; его не обрабатывайте.',
  ],
});

export const backoffDelay = exercise({
  id: 'api-backoff-delay',
  title: 'Экспоненциальный backoff с jitter',
  level: 'M',
  starter: `
// backoffDelay(attempt, { base, max, jitter }, random) -> задержка в мс
//   attempt: 0, 1, 2, ... — номер неудачной попытки.
//   Ожидание без jitter: min(max, base * 2 ** attempt).
//   jitter:
//     'none'  -> ожидание как есть;
//     'full'  -> random() * ожидание;
//     'equal' -> ожидание / 2 + random() * ожидание / 2.
//   random() возвращает число от 0 до 1 (передаётся снаружи ради тестов).
//   Результат — целое число (Math.floor).
function backoffDelay(attempt, options, random) {
  return null;
}
`,
  solution: `
function backoffDelay(attempt, { base, max, jitter }, random) {
  const cap = Math.min(max, base * 2 ** attempt);
  let delay = cap;
  if (jitter === 'full') delay = random() * cap;
  else if (jitter === 'equal') delay = cap / 2 + (random() * cap) / 2;
  return Math.floor(delay);
}
`,
  tests: `
const opts = (jitter) => ({ base: 1000, max: 30000, jitter });

it('без jitter: удвоение до потолка', () => {
  const r = () => 0.5;
  expect([0, 1, 2, 3, 4, 5, 6, 10].map((a) => backoffDelay(a, opts('none'), r)))
    .toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
});

it('full jitter: от 0 до ожидания', () => {
  expect(backoffDelay(3, opts('full'), () => 0)).toBe(0);
  expect(backoffDelay(3, opts('full'), () => 0.5)).toBe(4000);
  expect(backoffDelay(3, opts('full'), () => 0.999)).toBe(7992);
});

it('equal jitter: от половины до ожидания', () => {
  expect(backoffDelay(2, opts('equal'), () => 0)).toBe(2000);
  expect(backoffDelay(2, opts('equal'), () => 0.5)).toBe(3000);
});

it('потолок применяется до jitter', () => {
  expect(backoffDelay(20, opts('full'), () => 0.5)).toBe(15000);
});

it('результат — целое', () => {
  expect(Number.isInteger(backoffDelay(1, opts('full'), () => 0.3333))).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Если сервер упал, а тысяча клиентов переподключается каждую секунду, он не поднимется. Задержка растёт вдвое с каждой неудачей, а случайность (jitter) разводит клиентов во времени.' },
      { title: 'Ожидание с потолком', text: 'Растёт степенью двойки, но не выше `max`, иначе через час задержка станет сутками.', code: `const cap = Math.min(max, base * 2 ** attempt);` },
      { title: 'Jitter', text: '`full` берёт случайную точку от 0 до `cap`, `equal` оставляет половину гарантированной паузы. Потолок применяется **до** случайности.', code: `if (jitter === 'full') delay = random() * cap;` },
      { title: 'random снаружи', text: 'Источник случайности передаётся параметром — так тесты детерминированы. То же верно для времени.' },
    ],
    mistakes: [
      'Применять потолок после jitter: задержка уже может превысить `max`.',
      'Считать `2 ** attempt` без ограничения: при долгих отказах число переполняется.',
      'Вызывать `Math.random` внутри — тест не повторить.',
    ],
  },
  hints: [
    'Сначала посчитайте `cap` — ожидание с потолком, потом выберите формулу jitter.',
    'В `equal` гарантированная часть — половина `cap`, случайная — вторая половина.',
  ],
});

export const reconnectingClient = exercise({
  id: 'api-reconnecting-client',
  title: '🔧 Клиент с переподключением',
  level: 'S',
  starter: `
// createSseClient({ connect, setTimer, random, onEvent, base, max }) -> { start(), stop() }
//   connect(lastEventId, handlers) -> { close() } — «сеть»; handlers = { onEvent(ev), onClose() }.
//     ev = { id, data }; id может отсутствовать (undefined).
//   setTimer(fn, ms) — виртуальный таймер: вызовет fn через ms.
//   random() — для jitter; onEvent(ev) — получатель событий.
// Поведение:
//   - start() сразу открывает соединение с lastEventId = null;
//   - событие: если у него есть id, запомнить его как lastEventId; вызвать onEvent;
//     успешное событие обнуляет счётчик неудач;
//   - onClose (если не stop): подождать backoffDelay(attempt, { base, max, jitter: 'full' }, random),
//     увеличить attempt и открыть новое соединение с lastEventId (заголовок Last-Event-ID);
//   - stop(): закрыть текущее соединение и больше никогда не переподключаться,
//     в том числе из уже запланированного таймера.
function backoffDelay(attempt, { base, max, jitter }, random) {
  const cap = Math.min(max, base * 2 ** attempt);
  return Math.floor(jitter === 'full' ? random() * cap : cap);
}

function createSseClient({ connect, setTimer, random, onEvent, base, max }) {
  return {
    start() {},
    stop() {},
  };
}
`,
  solution: `
function backoffDelay(attempt, { base, max, jitter }, random) {
  const cap = Math.min(max, base * 2 ** attempt);
  return Math.floor(jitter === 'full' ? random() * cap : cap);
}

function createSseClient({ connect, setTimer, random, onEvent, base, max }) {
  let lastEventId = null;
  let attempt = 0;
  let stopped = false;
  let conn = null;

  function open() {
    if (stopped) return;
    conn = connect(lastEventId, {
      onEvent(ev) {
        if (stopped) return;
        if (ev.id !== undefined && ev.id !== null) lastEventId = ev.id;
        attempt = 0;
        onEvent(ev);
      },
      onClose() {
        if (stopped) return;
        const delay = backoffDelay(attempt, { base, max, jitter: 'full' }, random);
        attempt += 1;
        setTimer(open, delay);
      },
    });
  }

  return {
    start() {
      stopped = false;
      open();
    },
    stop() {
      stopped = true;
      if (conn) conn.close();
    },
  };
}
`,
  tests: `
function setup(extra = {}) {
  let now = 0;
  const timers = [];
  const conns = [];
  const received = [];
  const net = {
    connect(lastEventId, h) {
      const c = { lastEventId, h, closed: false, close() { c.closed = true; } };
      conns.push(c);
      return c;
    },
    setTimer(fn, ms) { timers.push({ at: now + ms, fn }); },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        timers.sort((a, b) => a.at - b.at);
        const t = timers[0];
        if (!t || t.at > end) break;
        timers.shift();
        now = t.at;
        t.fn();
      }
      now = end;
    },
  };
  const client = createSseClient({
    connect: net.connect,
    setTimer: net.setTimer,
    random: () => 1,
    onEvent: (ev) => received.push(ev),
    base: 1000,
    max: 8000,
    ...extra,
  });
  return { net, conns, received, client, last: () => conns[conns.length - 1] };
}

it('start открывает соединение без Last-Event-ID', () => {
  const s = setup();
  expect(s.conns.length).toBe(0);
  s.client.start();
  expect(s.conns.length).toBe(1);
  expect(s.conns[0].lastEventId).toBe(null);
});

it('после обрыва переподключается через base мс', () => {
  const s = setup();
  s.client.start();
  s.last().h.onClose();
  s.net.advance(999);
  expect(s.conns.length).toBe(1);
  s.net.advance(1);
  expect(s.conns.length).toBe(2);
});

it('задержка растёт вдвое до потолка', () => {
  const s = setup();
  s.client.start();
  for (const d of [1000, 2000, 4000, 8000, 8000]) {
    const before = s.conns.length;
    s.last().h.onClose();
    s.net.advance(d - 1);
    expect(s.conns.length).toBe(before);
    s.net.advance(1);
    expect(s.conns.length).toBe(before + 1);
  }
});

it('успешное событие сбрасывает счётчик неудач', () => {
  const s = setup();
  s.client.start();
  s.last().h.onClose();
  s.net.advance(1000);
  s.last().h.onClose();
  s.net.advance(2000);
  expect(s.conns.length).toBe(3);
  s.last().h.onEvent({ id: '1', data: 'x' });
  s.last().h.onClose();
  s.net.advance(1000);
  expect(s.conns.length).toBe(4);
});

it('передаёт события и запоминает последний id', () => {
  const s = setup();
  s.client.start();
  s.last().h.onEvent({ id: '5', data: 'a' });
  s.last().h.onEvent({ data: 'без id' });
  s.last().h.onClose();
  s.net.advance(1000);
  expect(s.received.map((e) => e.data)).toEqual(['a', 'без id']);
  expect(s.last().lastEventId).toBe('5');
});

it('stop закрывает соединение и отменяет переподключение', () => {
  const s = setup();
  s.client.start();
  const first = s.last();
  s.client.stop();
  expect(first.closed).toBe(true);
  first.h.onClose();
  s.net.advance(60000);
  expect(s.conns.length).toBe(1);
});

it('stop во время ожидания не даёт открыть соединение', () => {
  const s = setup();
  s.client.start();
  s.last().h.onClose();
  s.client.stop();
  s.net.advance(60000);
  expect(s.conns.length).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние', text: 'Нужны четыре вещи: `lastEventId` (откуда продолжать), `attempt` (сколько неудач подряд), флаг `stopped` и текущее соединение.', code: `let lastEventId = null, attempt = 0, stopped = false, conn = null;` },
      { title: 'Открытие', text: '`open()` вызывает `connect` с последним id — так сервер пришлёт пропущенные события. Если клиент остановлен, ничего не делаем.', code: `conn = connect(lastEventId, { onEvent, onClose });` },
      { title: 'Событие', text: 'Запоминаем `id` (если есть), обнуляем `attempt` — связь доказала, что рабочая — и отдаём событие наружу.', code: `if (ev.id != null) lastEventId = ev.id;\nattempt = 0;` },
      { title: 'Обрыв', text: 'Считаем задержку по текущему `attempt`, увеличиваем его и планируем `open` через виртуальный таймер.', code: `setTimer(open, backoffDelay(attempt++, ...));` },
      { title: 'stop', text: 'Флаг проверяется и в `open`, и в обработчиках: уже запланированный таймер ничего не откроет.' },
    ],
    mistakes: [
      'Обнулять `attempt` в момент открытия соединения: сервер, который принимает и сразу рвёт, получит шквал запросов без backoff.',
      'Не проверять `stopped` внутри таймера — после `stop()` соединение оживает.',
      'Затирать `lastEventId` значением `undefined`, когда у события нет `id`.',
    ],
  },
  hints: [
    'Вынесите внутреннюю функцию `open()`; из неё же `setTimer` вызывает себя после обрыва.',
    '`attempt` сбрасывается на событии, увеличивается на обрыве.',
    'Флаг `stopped` проверяйте в `open` и в обоих обработчиках.',
  ],
});
