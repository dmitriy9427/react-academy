import { exercise, quiz } from '../../src/data/types';

export const idempotent = quiz({
  id: 'idempotent',
  question: 'Какие методы **идемпотентны** — повторный одинаковый запрос не меняет результат?',
  options: [
    { text: '`GET`', correct: true, explain: 'Только читает данные.' },
    { text: '`PUT`', correct: true, explain: 'PUT заменяет ресурс целиком: положить один и тот же объект дважды — то же самое, что один раз.' },
    { text: '`DELETE`', correct: true, explain: 'Удалить уже удалённое — состояние не меняется (хотя код ответа может быть 404).' },
    { text: '`POST`', explain: 'POST создаёт новую сущность: два одинаковых POST создадут два заказа. Поэтому для платежей используют Idempotency-Key.' },
    { text: '`PATCH`', explain: 'PATCH в общем случае не идемпотентен: `{ "op": "increment" }` при повторе даст другой результат.' },
  ],
});

export const statusCodes = quiz({
  id: 'status-codes',
  question: 'Пользователь залогинен, но пытается открыть чужой заказ. Какой код правильный?',
  options: [
    { text: '401 Unauthorized', explain: '401 значит «я не знаю, кто ты» — нет или протухли учётные данные.' },
    { text: '403 Forbidden', correct: true, explain: 'Сервер знает, кто ты, но доступа нет. Иногда отдают 404, чтобы не раскрывать сам факт существования ресурса.' },
    { text: '400 Bad Request', explain: '400 — запрос не удалось разобрать (сломанный JSON, неверный заголовок). Чужой заказ — вопрос прав, а не формата.' },
    { text: '500 Internal Server Error', explain: '5xx — проблема на стороне сервера, а не клиента.' },
  ],
});

export const http2 = quiz({
  id: 'http2',
  question: 'Какую главную проблему HTTP/1.1 решает HTTP/2?',
  options: [
    {
      text: 'Head-of-line blocking на уровне HTTP: в одном соединении запросы шли строго по очереди',
      correct: true,
      explain: 'HTTP/2 мультиплексирует много потоков в одном TCP-соединении. Поэтому старые хаки (domain sharding, склейка спрайтов) больше не нужны.',
    },
    { text: 'Отсутствие шифрования', explain: 'Шифрование даёт TLS. HTTP/2 формально может работать и без него, хотя браузеры требуют TLS.' },
    { text: 'Потерю пакетов в TCP', explain: 'Это как раз осталось: потеря одного TCP-пакета тормозит все потоки. Это решает HTTP/3 на QUIC (UDP).' },
  ],
});

export const parseResponse = exercise({
  id: 'parse-response',
  title: 'Разбери сырой HTTP-ответ',
  level: 'M',
  starter: `
// raw — HTTP-ответ как строка, строки разделены \\r\\n.
// Верни { status, statusText, headers, body }:
//   status — число, headers — объект с ключами в нижнем регистре,
//   повторяющиеся заголовки склей через ', '
function parseHttpResponse(raw) {
  // твой код
}
`,
  solution: `
function parseHttpResponse(raw) {
  const separator = raw.indexOf('\\r\\n\\r\\n');
  const head = separator === -1 ? raw : raw.slice(0, separator);
  const body = separator === -1 ? '' : raw.slice(separator + 4);
  const [statusLine, ...headerLines] = head.split('\\r\\n');

  const [, code, ...text] = statusLine.split(' ');
  const headers = {};
  for (const line of headerLines) {
    const colon = line.indexOf(':');
    const name = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    headers[name] = name in headers ? headers[name] + ', ' + value : value;
  }
  return { status: Number(code), statusText: text.join(' '), headers, body };
}
`,
  tests: `
const CRLF = '\\r\\n';
describe('parseHttpResponse', () => {
  it('статус и текст', () => {
    const r = parseHttpResponse(['HTTP/1.1 404 Not Found', '', ''].join(CRLF));
    expect(r.status).toBe(404);
    expect(r.statusText).toBe('Not Found');
  });
  it('заголовки в нижнем регистре, значения без пробелов по краям', () => {
    const r = parseHttpResponse(['HTTP/1.1 200 OK', 'Content-Type:  text/html ', 'X-Id: 7', '', 'hi'].join(CRLF));
    expect(r.headers).toEqual({ 'content-type': 'text/html', 'x-id': '7' });
  });
  it('тело после пустой строки, в том числе с переносами', () => {
    const r = parseHttpResponse(['HTTP/1.1 200 OK', 'A: b', '', 'line1', 'line2'].join(CRLF));
    expect(r.body).toBe('line1' + CRLF + 'line2');
  });
  it('двоеточие внутри значения не ломает разбор', () => {
    const r = parseHttpResponse(['HTTP/1.1 301 Moved Permanently', 'Location: https://a.dev:8080/x', '', ''].join(CRLF));
    expect(r.headers.location).toBe('https://a.dev:8080/x');
  });
  it('пробела после двоеточия может не быть', () => {
    const r = parseHttpResponse(['HTTP/1.1 200 OK', 'X-Id:7', 'Etag:"abc"', '', ''].join(CRLF));
    expect(r.headers).toEqual({ 'x-id': '7', etag: '"abc"' });
  });
  it('повторяющиеся заголовки склеиваются', () => {
    const r = parseHttpResponse(['HTTP/1.1 200 OK', 'Vary: Accept', 'vary: Cookie', '', ''].join(CRLF));
    expect(r.headers.vary).toBe('Accept, Cookie');
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Найди границу', text: 'Заголовки от тела отделяет пустая строка, то есть `\\r\\n\\r\\n`. Ищем её первой: всё до неё — «голова», всё после — тело. Тело может содержать свои переносы, поэтому резать всю строку по `\\r\\n` нельзя.', code: `const separator = raw.indexOf('\\r\\n\\r\\n');` },
      { title: 'Стартовая строка', text: 'Первая строка головы — `HTTP/1.1 404 Not Found`. Делим по пробелу: версия, код, остальное — текст (из нескольких слов, поэтому склеиваем обратно).', code: `const [, code, ...text] = statusLine.split(' ');` },
      { title: 'Заголовок = имя до первого двоеточия', text: 'Двоеточие в значении бывает (`https://a.dev:8080`), поэтому режем по **первому** `:` через `indexOf`, а не `split`. Пробелы по краям значения убираем, имя приводим к нижнему регистру: HTTP не различает регистр имён.', code: `const colon = line.indexOf(':');\nconst name = line.slice(0, colon).trim().toLowerCase();\nconst value = line.slice(colon + 1).trim();` },
      { title: 'Повторы склеиваем', text: 'Если заголовок уже есть, значения соединяем через `, ` — так сказано в спецификации для заголовков-списков.', code: `headers[name] = name in headers ? headers[name] + ', ' + value : value;` },
    ],
    mistakes: [
      'Делать `line.split(\':\')`: значение с двоеточием (адрес, время `12:30:00`) развалится.',
      'Писать `slice(colon + 2)` в расчёте на пробел после двоеточия: у `X-Id:7` потеряется первая цифра. Правильно — `slice(colon + 1).trim()`.',
      'Делить весь ответ по `\\r\\n`: тело с переносами потеряет всё после первого.',
    ],
  },
  hints: [
    'Заголовки от тела отделяет пустая строка, то есть последовательность `\\r\\n\\r\\n`.',
    'Делить строку заголовка по `:` через `split` нельзя — в значении тоже бывают двоеточия. Найди **первое** через `indexOf`.',
    'Текст статуса может состоять из нескольких слов: `Moved Permanently`.',
  ],
});

export const redirectQuiz = quiz({
  id: 'http-redirect-method',
  level: 'M',
  question: 'Сайт переехал на новый адрес. Форма на старом адресе отправляет `POST` с данными. Какой код ответа с `Location` сохранит и метод `POST`, и тело запроса?',
  options: [
    { text: '301 Moved Permanently', explain: 'Исторически браузеры на 301 (и на 302) заменяют `POST` на `GET` и выбрасывают тело. Так сложилось до появления стандарта, и поведение оставили для совместимости.' },
    { text: '302 Found', explain: 'То же самое: большинство клиентов превратят `POST` в `GET`.' },
    { text: '308 Permanent Redirect', correct: true, explain: '308 — постоянный переезд, и по стандарту метод и тело сохраняются. Временный аналог — 307.' },
    { text: '303 See Other', explain: '303 нарочно говорит «теперь сходи по новому адресу методом `GET`». Его используют после успешного `POST`, чтобы страница ответа не отправлялась повторно при обновлении.' },
  ],
});

export const gatewayQuiz = quiz({
  id: 'http-502-504',
  level: 'M',
  question: 'Перед приложением стоит nginx. Приложение упало и не принимает соединения. Что вернёт nginx клиенту?',
  options: [
    { text: '500 Internal Server Error', explain: '500 отвечает само приложение, когда в его коде что-то сломалось. Тут приложения «нет», отвечает nginx.' },
    { text: '502 Bad Gateway', correct: true, explain: 'Шлюз (nginx) обратился к вышестоящему серверу и получил отказ или мусор вместо ответа. Если бы приложение приняло запрос и молчало дольше таймаута, был бы 504 Gateway Timeout.' },
    { text: '504 Gateway Timeout', explain: '504 — когда вышестоящий сервер соединение принял, но не успел ответить за отведённое время. Здесь соединение вообще не установилось.' },
    { text: '404 Not Found', explain: 'Адрес в порядке, ресурс искать никто не пытался — до приложения запрос не дошёл.' },
  ],
});

export const shouldRetry = exercise({
  id: 'should-retry',
  title: 'Повторять ли запрос',
  level: 'M',
  kind: 'bug',
  starter: `
// shouldRetry({ method, status, attempt, hasKey, retryAfter }) → { retry, delayMs }
//   method     — 'GET', 'POST', ...
//   status     — код ответа; 0 — ответа не было вовсе (обрыв сети)
//   attempt    — сколько попыток уже сделано (первая попытка — 1)
//   hasKey     — у запроса есть Idempotency-Key
//   retryAfter — значение заголовка Retry-After в секундах или undefined
// Правила:
//   • всего не больше 3 попыток: при attempt >= 3 повторять нельзя;
//   • методы GET, HEAD, PUT, DELETE, OPTIONS повторять безопасно; POST и PATCH — только с hasKey;
//   • повторяем статусы 0, 429, 500, 502, 503, 504; остальные (404, 501, 400...) не повторяем;
//   • задержка: retryAfter секунд (в мс — умножь на 1000), а без него 100 мс · 2^(attempt - 1): 100, 200, ...;
//   • если повторять нельзя — { retry: false, delayMs: 0 }.
// В коде ниже несколько багов. Найди и исправь.
function shouldRetry({ method, status, attempt, hasKey, retryAfter }) {
  const NO = { retry: false, delayMs: 0 };
  if (attempt > 3) return NO;
  const safeMethod = ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS', 'POST'].includes(method);
  if (!safeMethod && !hasKey) return NO;
  const retryable = status === 0 || status === 429 || status >= 500;
  if (!retryable) return NO;
  const delayMs = retryAfter !== undefined ? retryAfter : 100 * 2 ** attempt;
  return { retry: true, delayMs };
}
`,
  solution: `
function shouldRetry({ method, status, attempt, hasKey, retryAfter }) {
  const NO = { retry: false, delayMs: 0 };
  if (attempt >= 3) return NO;
  const safeMethod = ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS'].includes(method);
  if (!safeMethod && !hasKey) return NO;
  const retryable = [0, 429, 500, 502, 503, 504].includes(status);
  if (!retryable) return NO;
  const delayMs = retryAfter !== undefined ? retryAfter * 1000 : 100 * 2 ** (attempt - 1);
  return { retry: true, delayMs };
}
`,
  tests: `
const base = { method: 'GET', status: 503, attempt: 1, hasKey: false };

describe('shouldRetry', () => {
  it('GET и 503: повторяем с задержкой 100 мс', () => {
    expect(shouldRetry(base)).toEqual({ retry: true, delayMs: 100 });
  });
  it('задержка удваивается: 100, 200', () => {
    expect(shouldRetry({ ...base, attempt: 2 })).toEqual({ retry: true, delayMs: 200 });
  });
  it('третья попытка уже сделана — хватит', () => {
    expect(shouldRetry({ ...base, attempt: 3 })).toEqual({ retry: false, delayMs: 0 });
  });
  it('POST без ключа не повторяем, с ключом — повторяем', () => {
    expect(shouldRetry({ ...base, method: 'POST' })).toEqual({ retry: false, delayMs: 0 });
    expect(shouldRetry({ ...base, method: 'POST', hasKey: true }).retry).toBe(true);
  });
  it('PATCH тоже только с ключом', () => {
    expect(shouldRetry({ ...base, method: 'PATCH' }).retry).toBe(false);
    expect(shouldRetry({ ...base, method: 'PATCH', hasKey: true }).retry).toBe(true);
  });
  it('429: ждём Retry-After секунд, переводим в миллисекунды', () => {
    expect(shouldRetry({ ...base, status: 429, retryAfter: 2 })).toEqual({ retry: true, delayMs: 2000 });
  });
  it('Retry-After важнее собственной задержки', () => {
    expect(shouldRetry({ ...base, status: 503, attempt: 2, retryAfter: 1 }).delayMs).toBe(1000);
  });
  it('ошибки клиента не повторяем', () => {
    expect(shouldRetry({ ...base, status: 404 }).retry).toBe(false);
    expect(shouldRetry({ ...base, status: 400 }).retry).toBe(false);
  });
  it('501 Not Implemented не повторяем: сервер не умеет метод, от повтора не научится', () => {
    expect(shouldRetry({ ...base, status: 501 }).retry).toBe(false);
  });
  it('обрыв сети (status 0): GET повторяем, POST без ключа — нет', () => {
    expect(shouldRetry({ ...base, status: 0 }).retry).toBe(true);
    expect(shouldRetry({ ...base, status: 0, method: 'POST' }).retry).toBe(false);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем нужны правила', text: 'Повторить можно только то, что от повтора не пострадает. Обрыв сети оставляет вопрос: сервер успел выполнить запрос или нет? Для `GET` и `PUT` это не важно, а для `POST` без ключа — важно: можно дважды списать деньги.' },
      { title: 'Баг 1: граница попыток', text: 'Сказано «не больше трёх попыток»: после третьей повторять нельзя. Условие `attempt > 3` пропускает третью попытку и разрешает четвёртую. Нужно `>=`.', code: `if (attempt >= 3) return NO;` },
      { title: 'Баг 2: POST в списке «безопасных»', text: 'Список методов, которые можно повторять без ключа, не должен содержать `POST`. Остальные методы без ключа уже отсечены условием ниже.', code: `['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']` },
      { title: 'Баг 3: «статус 500 и выше»', text: '`status >= 500` ловит и 501, и 505. Повторять разумно только то, что может пройти само: 500, 502, 503, 504 и 429. Список явнее условия.', code: `[0, 429, 500, 502, 503, 504].includes(status)` },
      { title: 'Баг 4 и 5: задержка', text: '`Retry-After` приходит в секундах, а задержка у нас в миллисекундах: умножаем на 1000. И степень двойки — `attempt - 1`, чтобы первая задержка была 100 мс, а не 200.', code: `retryAfter * 1000 : 100 * 2 ** (attempt - 1)` },
    ],
    mistakes: [
      'Повторять `POST` без Idempotency-Key «потому что запрос же не прошёл»: неизвестно, не прошёл ли он на самом деле.',
      'Повторять немедленно и без ограничения числа попыток: упавший сервер получает лавину запросов (retry storm) и не может подняться.',
      'Игнорировать `Retry-After`: сервер прямо сказал, когда вернуться.',
    ],
  },
  hints: [
    'В тестах падают сразу несколько проверок: идти от первой упавшей и править по одной.',
    '`Retry-After: 2` значит «через 2 секунды». А функция возвращает миллисекунды.',
    'Какой статус из «500 и выше» повторять бессмысленно? Подумай про 501.',
  ],
});

export const decodeChunked = exercise({
  id: 'decode-chunked',
  title: '🔧 Разбери chunked-тело',
  level: 'S',
  starter: `
// Тело ответа с заголовком Transfer-Encoding: chunked состоит из кусков:
//   <длина в hex>\\r\\n<ровно столько символов данных>\\r\\n ... 0\\r\\n\\r\\n
// Пример: '5\\r\\nHello\\r\\n6\\r\\n World\\r\\n0\\r\\n\\r\\n' → 'Hello World'.
// decodeChunked(raw) → склеенная строка. Для простоты длина — в символах (в тестах только ASCII).
// Требования:
//   • длина записана в шестнадцатеричной системе, регистр букв любой: 'a' и 'A' — это 10;
//   • после длины может идти расширение ';name=value' — его отбрасываем;
//   • данные могут содержать \\r\\n — резать по переносам нельзя, считаем по длине;
//   • кусок нулевой длины завершает тело (дальше могут быть трейлеры — их не читаем);
//   • обрыв (данных меньше заявленного, нет завершающего 0, длина не hex) → throw new Error(...).
function decodeChunked(raw) {
  return '';
}
`,
  solution: `
function decodeChunked(raw) {
  let pos = 0;
  let out = '';
  while (true) {
    const eol = raw.indexOf('\\r\\n', pos);
    if (eol === -1) throw new Error('нет конца строки с длиной');
    const sizeText = raw.slice(pos, eol).split(';')[0].trim();
    if (!/^[0-9a-fA-F]+$/.test(sizeText)) throw new Error('длина не hex: ' + sizeText);
    const size = parseInt(sizeText, 16);
    pos = eol + 2;
    if (size === 0) return out;
    if (raw.slice(pos + size, pos + size + 2) !== '\\r\\n') throw new Error('обрыв данных');
    out += raw.slice(pos, pos + size);
    pos += size + 2;
  }
}
`,
  tests: `
const CRLF = '\\r\\n';
const chunks = (...parts) => parts.join(CRLF);

describe('decodeChunked', () => {
  it('два куска', () => {
    expect(decodeChunked(chunks('5', 'Hello', '6', ' World', '0', '', ''))).toBe('Hello World');
  });
  it('пустое тело', () => {
    expect(decodeChunked('0' + CRLF + CRLF)).toBe('');
  });
  it('длина в hex: a = 10, A = 10, 1f = 31', () => {
    expect(decodeChunked(chunks('a', '0123456789', '0', '', ''))).toBe('0123456789');
    expect(decodeChunked(chunks('A', 'abcdefghij', '0', '', ''))).toBe('abcdefghij');
    const big = 'x'.repeat(31);
    expect(decodeChunked(chunks('1f', big, '0', '', ''))).toBe(big);
  });
  it('в данных есть перенос строки — берём по длине', () => {
    const data = 'ab' + CRLF + 'cd';
    expect(decodeChunked(chunks('6', data, '0', '', ''))).toBe(data);
  });
  it('в данных есть похожий на длину текст', () => {
    expect(decodeChunked(chunks('5', '0' + CRLF + 'ab', '0', '', ''))).toBe('0' + CRLF + 'ab');
  });
  it('расширение после длины отбрасывается', () => {
    expect(decodeChunked(chunks('3;note=x', 'abc', '0', '', ''))).toBe('abc');
  });
  it('трейлеры после нулевого куска не мешают', () => {
    expect(decodeChunked(chunks('2', 'ok', '0', 'X-Sum: 1', '', ''))).toBe('ok');
  });
  it('обрыв: данных меньше заявленного', () => {
    expect(() => decodeChunked('5' + CRLF + 'Hel')).toThrow();
  });
  it('обрыв: нет завершающего нулевого куска', () => {
    expect(() => decodeChunked(chunks('5', 'Hello', ''))).toThrow();
  });
  it('длина не в hex', () => {
    expect(() => decodeChunked(chunks('zz', 'ab', '0', '', ''))).toThrow();
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем вообще куски', text: 'Сервер, который генерирует ответ на лету (большой отчёт, поток событий), не знает длину заранее, а `Content-Length` нужен до тела. Решение: слать тело кусками, перед каждым — его длина. Конец — кусок нулевой длины.' },
      { title: 'План', text: 'Идём по строке указателем `pos`. На каждом шаге: прочитать строку с длиной до `\\r\\n`, перевести hex в число, взять ровно столько символов, проверить, что за ними `\\r\\n`, сдвинуть указатель. Размер 0 — конец.' },
      { title: 'Длина в hex', text: '`parseInt(text, 16)`. Но `parseInt(\'zz\', 16)` вернёт `NaN`, а `parseInt(\'5xyz\', 16)` — 5 (читает, пока цифры подходят). Поэтому формат проверяем регуляркой заранее.', code: `if (!/^[0-9a-fA-F]+$/.test(sizeText)) throw new Error('длина не hex');` },
      { title: 'Данные берём по длине', text: 'Внутри куска может быть и `\\r\\n`, и текст, похожий на длину. Поэтому `slice(pos, pos + size)`, а не `split`. Проверка обрыва: ровно после данных обязан стоять `\\r\\n`.', code: `out += raw.slice(pos, pos + size);\npos += size + 2;` },
      { title: 'Расширения', text: 'Строка длины может выглядеть как `3;note=x`: всё после `;` — расширение, берём часть до него.', code: `raw.slice(pos, eol).split(';')[0].trim()` },
    ],
    mistakes: [
      'Резать всё тело по `\\r\\n` и брать чётные строки: ломается на данных с переносами.',
      'Забыть проверить обрыв: функция молча вернёт усечённый ответ, а клиент примет его за целый.',
      'Читать длину как десятичное число: `1f` — это 31, `a` — 10.',
    ],
  },
  hints: [
    'Заведи `pos` и цикл `while (true)`: на каждом проходе читается один кусок.',
    '`parseInt(text, 16)` переводит hex-строку в число. Перед ним проверь формат регуляркой.',
    'Данные — это `raw.slice(pos, pos + size)`; сразу за ними должно стоять `\\r\\n`, иначе бросай ошибку.',
  ],
});

export const loadTimeModel = exercise({
  id: 'load-time-model',
  title: 'Время загрузки N файлов: HTTP/1.1 против HTTP/2',
  level: 'M',
  starter: `
// loadTime({ protocol, files, rtt, downloadMs, connections }) → мс до загрузки последнего файла.
// Допущения (те же, что в визуализации урока): DNS в кэше, TLS 1.3 — рукопожатие TCP + TLS это 2 RTT,
// файлы мелкие: один файл качается downloadMs, канал не узкое место.
//   protocol 'h1' — до connections соединений (по умолчанию 6); на каждом файлы строго по очереди,
//                   один файл = запрос и ответ = RTT + downloadMs; все соединения открываются одновременно.
//   protocol 'h2' — одно соединение, все запросы уходят сразу и ответы идут одновременно.
// files = 0 → 0.
function loadTime({ protocol, files, rtt, downloadMs, connections = 6 }) {
  return 0;
}
`,
  solution: `
function loadTime({ protocol, files, rtt, downloadMs, connections = 6 }) {
  if (files === 0) return 0;
  const handshake = 2 * rtt;
  if (protocol === 'h2') return handshake + rtt + downloadMs;
  const rounds = Math.ceil(files / connections);
  return handshake + rounds * (rtt + downloadMs);
}
`,
  tests: `
describe('loadTime', () => {
  it('12 файлов, RTT 100, файл 10 мс: h1 — 2 раунда по 110, h2 — один', () => {
    expect(loadTime({ protocol: 'h1', files: 12, rtt: 100, downloadMs: 10 })).toBe(420);
    expect(loadTime({ protocol: 'h2', files: 12, rtt: 100, downloadMs: 10 })).toBe(310);
  });
  it('один файл: протоколы одинаковы', () => {
    expect(loadTime({ protocol: 'h1', files: 1, rtt: 100, downloadMs: 10 })).toBe(310);
    expect(loadTime({ protocol: 'h2', files: 1, rtt: 100, downloadMs: 10 })).toBe(310);
  });
  it('7 файлов — уже два раунда: седьмой ждёт', () => {
    expect(loadTime({ protocol: 'h1', files: 7, rtt: 100, downloadMs: 10 })).toBe(420);
    expect(loadTime({ protocol: 'h1', files: 6, rtt: 100, downloadMs: 10 })).toBe(310);
  });
  it('30 файлов, RTT 50: h1 — 5 раундов', () => {
    expect(loadTime({ protocol: 'h1', files: 30, rtt: 50, downloadMs: 10 })).toBe(400);
    expect(loadTime({ protocol: 'h2', files: 30, rtt: 50, downloadMs: 10 })).toBe(160);
  });
  it('h2 не зависит от числа файлов', () => {
    const a = loadTime({ protocol: 'h2', files: 5, rtt: 80, downloadMs: 10 });
    const b = loadTime({ protocol: 'h2', files: 500, rtt: 80, downloadMs: 10 });
    expect(a).toBe(b);
  });
  it('одно соединение у h1 — всё по очереди', () => {
    expect(loadTime({ protocol: 'h1', files: 3, rtt: 100, downloadMs: 10, connections: 1 })).toBe(530);
  });
  it('нет файлов — нет времени', () => {
    expect(loadTime({ protocol: 'h1', files: 0, rtt: 100, downloadMs: 10 })).toBe(0);
    expect(loadTime({ protocol: 'h2', files: 0, rtt: 100, downloadMs: 10 })).toBe(0);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Общая часть', text: 'Любому протоколу сначала нужно соединение: TCP — 1 RTT, TLS 1.3 — ещё 1. Итого `2 · RTT` до того, как можно слать запрос. DNS в кэше, поэтому его не считаем.', code: `const handshake = 2 * rtt;` },
      { title: 'HTTP/2: всё сразу', text: 'Одно соединение, все запросы уходят одновременно, ответы идут параллельно. Время — рукопожатие + один круг запроса + загрузка. Число файлов не влияет.', code: `if (protocol === 'h2') return handshake + rtt + downloadMs;` },
      { title: 'HTTP/1.1: раунды', text: 'Шесть соединений, на каждом файлы по очереди. 12 файлов — 2 «раунда» по 6. Раунд занимает `RTT + downloadMs`: запрос ушёл, ответ пришёл. Число раундов — это `ceil(files / connections)`.', code: `const rounds = Math.ceil(files / connections);\nreturn handshake + rounds * (rtt + downloadMs);` },
      { title: 'Проверка на числах', text: 'RTT 100, файл 10 мс, 12 файлов. h1: 200 + 2 · 110 = 420. h2: 200 + 100 + 10 = 310. Выигрыш — целый раунд.' },
    ],
    mistakes: [
      'Округлить число раундов вниз: 7 файлов при 6 соединениях — это 2 раунда, седьмой файл ждёт.',
      'Считать для HTTP/2 `files * ...`: при мультиплексировании файлы идут одновременно, и время от их числа не зависит (пока канал не узкое место).',
      'Забыть рукопожатие: первый запрос нельзя отправить раньше, чем соединение открыто.',
    ],
  },
  hints: [
    'Сначала запиши формулу HTTP/2: она короче. Потом HTTP/1.1.',
    'Сколько раундов нужно, чтобы шесть соединений пропустили 13 файлов? `Math.ceil`.',
    'Проверь функцию на числах из визуализации: 12 файлов, RTT 100 → 420 и 310.',
  ],
});
