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
    { text: '400 Bad Request', explain: '400 — некорректный запрос (сломанный JSON, не прошла валидация).' },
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
  it('повторяющиеся заголовки склеиваются', () => {
    const r = parseHttpResponse(['HTTP/1.1 200 OK', 'Vary: Accept', 'vary: Cookie', '', ''].join(CRLF));
    expect(r.headers.vary).toBe('Accept, Cookie');
  });
});
`,
  hints: [
    'Заголовки от тела отделяет пустая строка, то есть последовательность `\\r\\n\\r\\n`.',
    'Делить строку заголовка по `:` через `split` нельзя — в значении тоже бывают двоеточия. Найди **первое** через `indexOf`.',
    'Текст статуса может состоять из нескольких слов: `Moved Permanently`.',
  ],
});
