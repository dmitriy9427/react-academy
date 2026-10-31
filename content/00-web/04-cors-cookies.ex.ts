import { exercise, quiz } from '../../src/data/types';

export const corsWho = quiz({
  id: 'cors-who',
  question: 'Запрос с `app.example` на `api.other` упал с CORS-ошибкой. Что произошло на самом деле?',
  options: [
    {
      text: 'Сервер, скорее всего, получил запрос и ответил, но браузер не отдал ответ JS-коду, потому что в нём нет нужных `Access-Control-Allow-*` заголовков',
      correct: true,
      explain: 'CORS — защита на стороне браузера. Для простых запросов сервер даже выполняет действие. Поэтому CORS **не защищает** сервер от CSRF: для этого нужны SameSite-куки и CSRF-токены.',
    },
    { text: 'Сервер отклонил запрос, потому что домен чужой', explain: 'Сервер про CORS ничего не решает, он лишь присылает заголовки. Решает браузер.' },
    { text: 'Запрос не ушёл из-за файрвола', explain: 'Это была бы сетевая ошибка (`TypeError: Failed to fetch`), а не CORS.' },
  ],
});

export const sameSite = quiz({
  id: 'same-site',
  question: 'Кука `session` выставлена с `SameSite=Lax`. В каком случае браузер её **не** отправит?',
  options: [
    { text: 'Пользователь перешёл по ссылке с другого сайта (GET, навигация верхнего уровня)', explain: 'Lax пропускает навигацию верхнего уровня — иначе ты разлогинивался бы при каждом переходе из поиска.' },
    { text: 'Чужой сайт отправляет на твой домен POST-форму', correct: true, explain: 'Это классический CSRF, и Lax его блокирует. Lax — значение по умолчанию в современных браузерах.' },
    { text: 'Твой же сайт делает fetch на свой API', explain: 'Это same-site запрос — кука уходит.' },
  ],
});

export const tokenStorage = quiz({
  id: 'token-storage',
  question: 'Где безопаснее всего хранить токен сессии в браузере?',
  options: [
    { text: '`localStorage`', explain: 'Любой XSS-скрипт прочитает его одной строкой: `localStorage.getItem("token")`.' },
    {
      text: 'Кука `HttpOnly; Secure; SameSite=Lax`',
      correct: true,
      explain: 'JS не может прочитать `HttpOnly`-куку, поэтому XSS её не украдёт. От CSRF защищает `SameSite`. Подробно — в модуле про безопасность.',
    },
    { text: 'В глобальной переменной `window.token`', explain: 'XSS прочитает так же легко, к тому же токен потеряется при перезагрузке.' },
    { text: '`sessionStorage`', explain: 'Та же проблема, что у localStorage: доступно из JS, значит доступно и XSS.' },
  ],
});

export const needsPreflight = exercise({
  id: 'needs-preflight',
  title: 'Будет ли preflight?',
  level: 'M',
  starter: `
// Верни true, если браузер перед этим cross-origin запросом отправит preflight (OPTIONS).
// request = { method: 'GET', headers: { 'Content-Type': 'application/json' } }
function needsPreflight(request) {
  // твой код
}
`,
  solution: `
const SIMPLE_METHODS = ['GET', 'HEAD', 'POST'];
const SAFE_HEADERS = ['accept', 'accept-language', 'content-language', 'content-type'];
const SIMPLE_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];

function needsPreflight({ method, headers = {} }) {
  if (!SIMPLE_METHODS.includes(method.toUpperCase())) return true;

  for (const [rawName, value] of Object.entries(headers)) {
    const name = rawName.toLowerCase();
    if (!SAFE_HEADERS.includes(name)) return true;
    if (name === 'content-type') {
      const mime = value.split(';')[0].trim().toLowerCase();
      if (!SIMPLE_CONTENT_TYPES.includes(mime)) return true;
    }
  }
  return false;
}
`,
  tests: `
describe('needsPreflight', () => {
  it('простой GET — нет', () => {
    expect(needsPreflight({ method: 'GET' })).toBe(false);
  });
  it('PUT и DELETE — да', () => {
    expect(needsPreflight({ method: 'PUT' })).toBe(true);
    expect(needsPreflight({ method: 'delete' })).toBe(true);
  });
  it('POST с JSON — да (самый частый сюрприз)', () => {
    expect(needsPreflight({ method: 'POST', headers: { 'Content-Type': 'application/json' } })).toBe(true);
  });
  it('POST формы — нет', () => {
    expect(needsPreflight({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).toBe(false);
  });
  it('параметры типа не мешают', () => {
    expect(needsPreflight({ method: 'POST', headers: { 'Content-Type': 'text/plain; charset=utf-8' } })).toBe(false);
  });
  it('Authorization — да', () => {
    expect(needsPreflight({ method: 'GET', headers: { Authorization: 'Bearer x' } })).toBe(true);
  });
  it('свой заголовок — да', () => {
    expect(needsPreflight({ method: 'GET', headers: { 'X-Request-Id': '1' } })).toBe(true);
  });
  it('безопасные заголовки — нет', () => {
    expect(needsPreflight({ method: 'GET', headers: { Accept: 'application/json', 'Accept-Language': 'ru' } })).toBe(false);
  });
});
`,
  hints: [
    'Простые методы: только `GET`, `HEAD`, `POST`.',
    'Имена заголовков регистронезависимы — приведи к нижнему регистру.',
    '`Content-Type` безопасен только с тремя значениями, и сравнивать надо часть до `;`.',
  ],
});
