import { exercise, quiz } from '../../src/data/types';

export const clipboardQuiz = quiz({
  id: 'pl-clipboard-quiz',
  level: 'M',
  question: 'Что верно про браузерные API с доступом к устройству и данным пользователя (Clipboard, File System Access, камера)? (несколько ответов)',
  options: [
    { text: 'Большинство таких API доступны только в защищённом контексте (HTTPS или localhost), а чувствительные операции — по жесту пользователя (клик, нажатие клавиши)', correct: true, explain: 'Например, `navigator.clipboard.writeText` и `showOpenFilePicker` вызывают из обработчика клика; из таймера или при загрузке страницы они отклонятся.' },
    { text: 'Наличие API проверяют по возможностям (`"showOpenFilePicker" in window`), а не по названию и версии браузера; для отсутствующих возможностей нужен запасной путь (`<input type="file">`, `document.execCommand`)', correct: true, explain: 'Feature detection надёжнее разбора User-Agent и работает в новых браузерах. Постепенное улучшение: базовая функция везде, лучшая — где поддержано.' },
    { text: 'Отказ пользователя в разрешении — исключение, которое можно проигнорировать: функция всё равно сработает', explain: 'Вызов отклоняется (`NotAllowedError`, `AbortError`). Приложение должно обработать отказ и показать понятную альтернативу, а не молча зависнуть.' },
    { text: 'Разрешение на доступ к файлам, выданное один раз, действует на все файлы на диске', explain: 'Доступ выдаётся к конкретному выбранному файлу или каталогу; после перезагрузки страницы нужно подтвердить его заново (`handle.requestPermission()`).' },
  ],
});

export const webrtcQuiz = quiz({
  id: 'pl-webrtc-quiz',
  level: 'M',
  question: 'Как устроено подключение WebRTC между двумя браузерами? (несколько ответов)',
  options: [
    { text: 'Сам WebRTC не определяет, как собеседники находят друг друга: обмен описаниями сессии (SDP) и ICE-кандидатами выполняется через **сигналинг**, который вы пишете сами (WebSocket, HTTP)', correct: true, explain: 'Сигналинг — обычный сервер приложения. Он нужен только на этапе установки; потом данные идут напрямую между браузерами.' },
    { text: 'Для прохождения через NAT используют STUN (узнать свой публичный адрес) и, если прямой путь невозможен, TURN (ретранслятор трафика)', correct: true, explain: 'ICE перебирает кандидатов: локальные, публичные (через STUN), релейные (через TURN). Пока TURN не настроен, часть пользователей за строгими NAT и корпоративными сетями не подключится.' },
    { text: 'Данные между браузерами всегда идут напрямую, сервер вообще не нужен', explain: 'Нужен сигналинг для установки; при невозможности прямого пути — TURN-ретранслятор, через который идёт весь трафик.' },
    { text: 'WebRTC передаёт только видео и аудио', explain: 'Ещё есть `RTCDataChannel` — произвольные данные (текст, файлы, состояние игры) с настраиваемой надёжностью и порядком.' },
  ],
});

export const acceptExercise = exercise({
  id: 'pl-matches-accept',
  title: 'Подходит ли файл под accept',
  level: 'J',
  starter: `
// Поле загрузки принимает файлы по шаблону, как атрибут accept у <input type="file">: "image/*,.pdf,application/json".
// matchesAccept(file, accept) -> boolean; file — { name, type }.
//   accept — список через запятую, пробелы вокруг элементов игнорировать, регистр не учитывать;
//   • ".pdf" — имя файла заканчивается на это расширение;
//   • "image/*" — MIME-тип начинается с "image/";
//   • "application/json" — тип совпадает точно;
//   • пустой или отсутствующий accept (undefined, '') принимает любой файл.
function matchesAccept(file, accept) {
  return false;
}
`,
  solution: `
function matchesAccept(file, accept) {
  const tokens = (accept ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = (file.type ?? '').toLowerCase();
  return tokens.some((t) => {
    if (t.startsWith('.')) return name.endsWith(t);
    if (t.endsWith('/*')) return type.startsWith(t.slice(0, -1));
    return type === t;
  });
}
`,
  tests: `
const f = (name, type) => ({ name, type });

it('расширение', () => {
  expect(matchesAccept(f('Doc.PDF', 'application/pdf'), '.pdf')).toBe(true);
  expect(matchesAccept(f('doc.pdfx', ''), '.pdf')).toBe(false);
});

it('шаблон вида image/*', () => {
  expect(matchesAccept(f('a.png', 'image/png'), 'image/*')).toBe(true);
  expect(matchesAccept(f('a.svg', 'image/svg+xml'), 'image/*')).toBe(true);
  expect(matchesAccept(f('a.txt', 'text/plain'), 'image/*')).toBe(false);
});

it('точный тип', () => {
  expect(matchesAccept(f('d.json', 'application/json'), 'application/json')).toBe(true);
  expect(matchesAccept(f('d.json', 'application/jsonl'), 'application/json')).toBe(false);
});

it('список, пробелы и регистр', () => {
  const accept = ' image/* , .PDF ,Application/JSON ';
  expect(matchesAccept(f('x.pdf', ''), accept)).toBe(true);
  expect(matchesAccept(f('x.json', 'application/json'), accept)).toBe(true);
  expect(matchesAccept(f('x.zip', 'application/zip'), accept)).toBe(false);
});

it('пустой accept принимает всё', () => {
  expect(matchesAccept(f('x.zip', 'application/zip'), '')).toBe(true);
  expect(matchesAccept(f('x.zip', ''), undefined)).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Три вида токенов', text: 'В `accept` смешаны расширения (`.pdf`), семейства типов (`image/*`) и точные типы (`application/json`). Каждому — своё правило сравнения. Токен приводим к нижнему регистру и обрезаем пробелы.' },
      { title: 'Любой подходящий', text: 'Файл принимается, если подходит под **хотя бы один** токен (`some`). Пустой список — «принимать всё», это поведение самого `<input>`.', code: `return tokens.some((t) => {\n  if (t.startsWith('.')) return name.endsWith(t);\n  if (t.endsWith('/*')) return type.startsWith(t.slice(0, -1));\n  return type === t;\n});` },
      { title: 'Почему этого мало', text: '`type` выставляет браузер по расширению; он может быть пустым и вообще не гарантирует содержимое. Атрибут `accept` — подсказка для диалога, а не защита: перетащенный файл любого типа всё равно попадёт в `drop`. Проверка на клиенте нужна для удобства, а настоящая — на сервере (по содержимому, см. [32/05](/learn/32-security/05-authz-supply-chain)).' },
    ],
    mistakes: [
      'Сравнивать `type` без приведения регистра или как подстроку: `image/*` совпал бы с `application/x-image`.',
      'Доверять расширению и `type` как гарантии содержимого: проверяйте на сервере.',
      'Забыть про файлы с пустым `type` (неизвестное расширение).',
    ],
  },
  hints: [
    'Разбейте `accept` по запятым, обрежьте пробелы, приведите к нижнему регистру, отбросьте пустые.',
    'Токен с точки — сравнивайте с концом имени; токен с `/*` — с началом типа; иначе точное равенство.',
  ],
});

export const dataTransferExercise = exercise({
  id: 'pl-parse-data-transfer',
  title: 'Разбор DataTransfer при drop и paste',
  level: 'M',
  starter: `
// В событиях drop и paste данные приходят в объекте DataTransfer: файлы, список форматов (types) и getData(type).
// parseDataTransfer(dt) -> { kind, ... }; dt = { files: [{ name }], types: [строки], getData(type) -> строка }.
//   Приоритет (берётся первое подходящее):
//   1. есть файлы -> { kind: 'files', names: [имена файлов] };
//   2. в types есть 'text/uri-list' -> адреса: строки getData('text/uri-list'), разделитель \\r?\\n, пробелы по краям убрать,
//      пустые и комментарии (начинаются с #) отбросить; если адреса остались -> { kind: 'urls', urls };
//   3. в types есть 'text/html' и getData непустой -> { kind: 'html', html };
//   4. в types есть 'text/plain' и getData непустой -> { kind: 'text', text };
//   5. иначе -> { kind: 'empty' }.
function parseDataTransfer(dt) {
  return { kind: 'empty' };
}
`,
  solution: `
function parseDataTransfer(dt) {
  if (dt.files && dt.files.length > 0) {
    return { kind: 'files', names: dt.files.map((f) => f.name) };
  }
  const types = dt.types || [];
  if (types.includes('text/uri-list')) {
    const urls = dt
      .getData('text/uri-list')
      .split(/\\r?\\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    if (urls.length > 0) return { kind: 'urls', urls };
  }
  if (types.includes('text/html')) {
    const html = dt.getData('text/html');
    if (html) return { kind: 'html', html };
  }
  if (types.includes('text/plain')) {
    const text = dt.getData('text/plain');
    if (text) return { kind: 'text', text };
  }
  return { kind: 'empty' };
}
`,
  tests: `
function makeDt({ files = [], data = {} } = {}) {
  return {
    files,
    types: Object.keys(data),
    getData: (t) => data[t] ?? '',
  };
}

it('файлы имеют приоритет над текстом', () => {
  const dt = makeDt({ files: [{ name: 'a.png' }, { name: 'b.txt' }], data: { 'text/plain': 'a.png' } });
  expect(parseDataTransfer(dt)).toEqual({ kind: 'files', names: ['a.png', 'b.txt'] });
});

it('список адресов: пропускает комментарии и пустые строки', () => {
  const dt = makeDt({
    data: { 'text/uri-list': '# заголовок\\r\\nhttps://a.com\\r\\n\\r\\n  https://b.com/x  \\r\\n', 'text/plain': 'https://a.com' },
  });
  expect(parseDataTransfer(dt)).toEqual({ kind: 'urls', urls: ['https://a.com', 'https://b.com/x'] });
});

it('HTML предпочтительнее обычного текста', () => {
  const dt = makeDt({ data: { 'text/html': '<b>hi</b>', 'text/plain': 'hi' } });
  expect(parseDataTransfer(dt)).toEqual({ kind: 'html', html: '<b>hi</b>' });
});

it('обычный текст', () => {
  expect(parseDataTransfer(makeDt({ data: { 'text/plain': 'просто текст' } }))).toEqual({ kind: 'text', text: 'просто текст' });
});

it('uri-list только из комментариев падает дальше по приоритету', () => {
  const dt = makeDt({ data: { 'text/uri-list': '# ничего', 'text/plain': 'запасной' } });
  expect(parseDataTransfer(dt)).toEqual({ kind: 'text', text: 'запасной' });
});

it('пустые данные', () => {
  expect(parseDataTransfer(makeDt())).toEqual({ kind: 'empty' });
  expect(parseDataTransfer(makeDt({ data: { 'text/plain': '', 'text/html': '' } }))).toEqual({ kind: 'empty' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Один объект — много форматов', text: 'Когда пользователь перетаскивает или вставляет, браузер кладёт в `DataTransfer` **одно и то же содержимое в нескольких форматах**: скопированная из браузера ссылка — и `text/uri-list`, и `text/html`, и `text/plain`. Приложение выбирает самый богатый формат, который умеет обрабатывать.' },
      { title: 'Приоритет', text: 'Файлы важнее всего (скриншот из буфера приходит файлом); затем адреса, HTML, простой текст. Порядок — решение приложения: редактор заметок возьмёт HTML, а поле ввода — только `text/plain`.', code: `if (files.length) return { kind: 'files', … };\nif (types.includes('text/uri-list')) { … }\nif (types.includes('text/html')) { … }` },
      { title: 'Особенности формата', text: '`text/uri-list` — строки через `\\r\\n`, строки с `#` — комментарии. Иногда формат есть в `types`, но данные пустые: поэтому после `getData` проверяют результат и падают на следующий формат.' },
      { title: 'Безопасность', text: 'Вставленный `text/html` — это чужая разметка: перед `innerHTML` её очищают (DOMPurify, Trusted Types; см. [32/02](/learn/32-security/02-xss)). А в `drop` не забывайте `event.preventDefault()` на `dragover` и `drop`, иначе браузер откроет файл вместо вашей обработки.' },
    ],
    mistakes: [
      'Читать только `text/plain`: теряются файлы и ссылки, вставка из таблиц и редакторов выглядит бедно.',
      'Вставлять `text/html` в страницу без очистки: XSS.',
      'Не вызвать `preventDefault()` на `dragover`: событие `drop` не сработает вовсе.',
      'Считать, что формат в `types` гарантирует непустые данные.',
    ],
  },
  hints: [
    'Начните с файлов, потом идите по форматам в порядке приоритета.',
    'Для `uri-list` разбейте по `/\\r?\\n/`, обрежьте строки и отфильтруйте пустые и начинающиеся с `#`.',
    'Если формат присутствует, но данные пустые, переходите к следующему.',
  ],
});

export const peerExercise = exercise({
  id: 'pl-create-peer',
  title: '🔧 createPeer: сигналинг WebRTC и «идеальное согласование»',
  level: 'S',
  starter: `
// Модель обмена при установке WebRTC-соединения (без реального WebRTC): два участника шлют друг другу через сигналинг
// сообщения { type: 'offer' | 'answer', sdp } и { type: 'candidate', candidate }.
// createPeer({ name, polite, send }) -> { start, receive, close, state }
//   start() -> boolean: «нужно согласование» — если signaling === 'stable': signaling = 'have-local-offer',
//     send({ type: 'offer', sdp: 'offer:<name>:<n>' }) (n — общий счётчик сообщений этого участника с 1), вернуть true; иначе false;
//   receive(msg) -> 'accepted' | 'rolled-back' | 'ignored' | 'buffered' | 'applied':
//     • offer: коллизия, если signaling !== 'stable'. Невежливый участник (polite: false) при коллизии игнорирует чужой offer
//       (запомнить, что игнорирует: его кандидаты тоже игнорируются) и возвращает 'ignored'. Иначе (нет коллизии или участник вежливый)
//       принять: signaling = 'stable', remoteSdp = msg.sdp, send({ type: 'answer', sdp: 'answer:<name>:<n>' }),
//       применить накопленные кандидаты; вернуть 'rolled-back' при коллизии (свой offer отменён) или 'accepted';
//     • answer: принимается только в 'have-local-offer': signaling = 'stable', remoteSdp = msg.sdp, снять флаг игнорирования,
//       применить накопленные кандидаты, 'accepted'; в других состояниях 'ignored';
//     • candidate: при флаге игнорирования — 'ignored'; пока remoteSdp не задан — в буфер, 'buffered'; иначе применить, 'applied';
//   close(): соединение закрыто — дальше start() даёт false, receive() даёт 'ignored';
//   state() -> { signaling, connection, remoteSdp, applied, pending }:
//     signaling — 'stable' | 'have-local-offer'; remoteSdp — null до первой удалённой sdp; applied/pending — копии списков кандидатов;
//     connection — 'closed' после close(); иначе 'connected', если signaling 'stable' и применён хотя бы один кандидат;
//     иначе 'connecting', если счётчик n > 0 или remoteSdp задан; иначе 'new'.
function createPeer({ name, polite, send }) {
  return {
    start: () => false,
    receive: () => 'ignored',
    close: () => {},
    state: () => ({ signaling: 'stable', connection: 'new', remoteSdp: null, applied: [], pending: [] }),
  };
}
`,
  solution: `
function createPeer({ name, polite, send }) {
  let signaling = 'stable';
  let remoteSdp = null;
  let count = 0;
  let ignoring = false;
  let closed = false;
  let applied = [];
  let pending = [];

  function flush() {
    applied = applied.concat(pending);
    pending = [];
  }

  return {
    start() {
      if (closed || signaling !== 'stable') return false;
      signaling = 'have-local-offer';
      send({ type: 'offer', sdp: 'offer:' + name + ':' + ++count });
      return true;
    },
    receive(msg) {
      if (closed) return 'ignored';
      if (msg.type === 'offer') {
        const collision = signaling !== 'stable';
        if (collision && !polite) {
          ignoring = true;
          return 'ignored';
        }
        ignoring = false;
        signaling = 'stable';
        remoteSdp = msg.sdp;
        send({ type: 'answer', sdp: 'answer:' + name + ':' + ++count });
        flush();
        return collision ? 'rolled-back' : 'accepted';
      }
      if (msg.type === 'answer') {
        if (signaling !== 'have-local-offer') return 'ignored';
        signaling = 'stable';
        remoteSdp = msg.sdp;
        ignoring = false;
        flush();
        return 'accepted';
      }
      if (msg.type === 'candidate') {
        if (ignoring) return 'ignored';
        if (remoteSdp === null) {
          pending.push(msg.candidate);
          return 'buffered';
        }
        applied.push(msg.candidate);
        return 'applied';
      }
      return 'ignored';
    },
    close() {
      closed = true;
    },
    state() {
      let connection;
      if (closed) connection = 'closed';
      else if (signaling === 'stable' && applied.length > 0) connection = 'connected';
      else if (count > 0 || remoteSdp !== null) connection = 'connecting';
      else connection = 'new';
      return { signaling, connection, remoteSdp, applied: [...applied], pending: [...pending] };
    },
  };
}
`,
  tests: `
function link() {
  const toA = [];
  const toB = [];
  const a = createPeer({ name: 'a', polite: false, send: (m) => toB.push(m) });
  const b = createPeer({ name: 'b', polite: true, send: (m) => toA.push(m) });
  function pump() {
    let guard = 0;
    while (toA.length || toB.length) {
      if (toB.length) b.receive(toB.shift());
      if (toA.length) a.receive(toA.shift());
      if (++guard > 50) throw new Error('зацикливание');
    }
  }
  return { a, b, toA, toB, pump };
}

it('обычное согласование: offer -> answer', () => {
  const { a, b, pump } = link();
  expect(a.start()).toBe(true);
  pump();
  expect(a.state()).toMatchObject({ signaling: 'stable', remoteSdp: 'answer:b:1', connection: 'connecting' });
  expect(b.state()).toMatchObject({ signaling: 'stable', remoteSdp: 'offer:a:1', connection: 'connecting' });
});

it('start не работает, пока согласование идёт', () => {
  const { a } = link();
  expect(a.start()).toBe(true);
  expect(a.state().signaling).toBe('have-local-offer');
  expect(a.start()).toBe(false);
});

it('кандидаты до remote sdp буферизуются и применяются позже', () => {
  const { a, b, pump } = link();
  expect(b.receive({ type: 'candidate', candidate: 'c1' })).toBe('buffered');
  expect(b.state().pending).toEqual(['c1']);
  expect(b.state().connection).toBe('new');
  a.start();
  pump();
  expect(b.state().applied).toEqual(['c1']);
  expect(b.state().pending).toEqual([]);
  expect(b.state().connection).toBe('connected');
  expect(b.receive({ type: 'candidate', candidate: 'c2' })).toBe('applied');
  expect(b.state().applied).toEqual(['c1', 'c2']);
});

it('одновременные offer (glare): вежливый откатывается, невежливый игнорирует', () => {
  const { a, b, pump } = link();
  expect(a.start()).toBe(true);
  expect(b.start()).toBe(true);
  pump();
  expect(a.state()).toMatchObject({ signaling: 'stable', remoteSdp: 'answer:b:2' });
  expect(b.state()).toMatchObject({ signaling: 'stable', remoteSdp: 'offer:a:1' });
});

it('результат приёма offer: игнорирован / откат', () => {
  const { a, b } = link();
  a.start();
  b.start();
  expect(a.receive({ type: 'offer', sdp: 'offer:b:1' })).toBe('ignored');
  expect(b.receive({ type: 'offer', sdp: 'offer:a:1' })).toBe('rolled-back');
});

it('кандидаты проигравшего предложения игнорируются, потом всё работает', () => {
  const { a, b, toA, toB, pump } = link();
  a.start();
  b.start();
  a.receive(toA.shift());
  expect(a.receive({ type: 'candidate', candidate: 'cb-old' })).toBe('ignored');
  b.receive(toB.shift());
  pump();
  expect(a.receive({ type: 'candidate', candidate: 'cb-new' })).toBe('applied');
  expect(a.state().applied).toEqual(['cb-new']);
  expect(a.state().connection).toBe('connected');
});

it('answer вне состояния have-local-offer игнорируется', () => {
  const { a } = link();
  expect(a.receive({ type: 'answer', sdp: 'x' })).toBe('ignored');
  expect(a.state().remoteSdp).toBeNull();
});

it('после close всё игнорируется', () => {
  const { a } = link();
  a.close();
  expect(a.start()).toBe(false);
  expect(a.receive({ type: 'offer', sdp: 'x' })).toBe('ignored');
  expect(a.state().connection).toBe('closed');
});

it('state возвращает копии списков', () => {
  const { a, b, pump } = link();
  a.start();
  pump();
  b.receive({ type: 'candidate', candidate: 'c' });
  b.state().applied.push('hack');
  expect(b.state().applied).toEqual(['c']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое сигналинг', text: 'Чтобы два браузера соединились, они должны обменяться **описаниями сессии** (SDP: какие кодеки, какие адреса) и **ICE-кандидатами** (возможные сетевые пути). Сам WebRTC этот обмен не выполняет — вы пересылаете сообщения по своему каналу (WebSocket). Здесь он смоделирован функцией `send`.' },
      { title: 'Состояния согласования', text: 'Участник либо спокоен (`stable`), либо отправил предложение и ждёт ответа (`have-local-offer`). Ответ допустим только во втором состоянии, иначе он «ничей» и игнорируется. Кандидаты нельзя применять, пока не установлена удалённая sdp — их складывают в буфер.', code: `if (remoteSdp === null) { pending.push(msg.candidate); return 'buffered'; }` },
      { title: 'Glare: оба предложили одновременно', text: 'Оба пользователя нажали «позвонить» и отправили offer одновременно — каждый получает чужой offer, находясь в `have-local-offer`. Решение из спецификации — **perfect negotiation**: роли заранее разделены на вежливую и невежливую. Невежливый настаивает на своём и игнорирует чужое предложение; вежливый откатывает свой offer и принимает чужой. Детерминированный выход без дополнительного обмена.' },
      { title: 'Состояние соединения', text: 'Итоговое «connected» появляется, когда согласование завершено и ICE нашёл хотя бы один рабочий путь. Для пользователя вы показываете «подключение…», «в разговоре», «связь потеряна, переподключаемся» (ICE restart при смене сети), «закрыто».' },
    ],
    mistakes: [
      'Применять кандидатов до `setRemoteDescription`: ошибка. Кандидаты приходят в любом порядке — их буферизуют.',
      'Не обработать glare: при одновременном звонке оба зависают в ожидании ответа.',
      'Не настроить TURN: у части пользователей (корпоративные сети, симметричный NAT) соединение никогда не установится.',
      'Передавать через сигналинг без аутентификации: любой может подключиться к чужому звонку.',
      'Игнорировать смену сети: при переходе Wi-Fi → мобильная сеть нужен перезапуск ICE.',
    ],
  },
  hints: [
    'Храните `signaling`, `remoteSdp`, `count`, `ignoring`, `closed`, списки `applied` и `pending`.',
    'В `offer`: коллизия = `signaling !== "stable"`; невежливый при коллизии ставит `ignoring = true` и возвращает `ignored`.',
    'После принятия `offer` или `answer` переложите `pending` в `applied`.',
    'Состояние `connection` вычисляйте в `state()` из текущих значений.',
  ],
});
