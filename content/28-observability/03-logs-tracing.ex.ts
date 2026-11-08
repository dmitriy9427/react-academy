import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Формат заголовка traceparent сверен со спецификацией W3C Trace Context (w3.org/TR/trace-context):
// version-trace_id-parent_id-trace_flags, hex только строчными буквами, trace-id 32 символа, parent-id 16 символов, нули и версия ff
// запрещены, бит 0 флагов — sampled; при невалидном заголовке трассу начинают заново. Лаба прогнана на Node 24.12 и OpenTelemetry JS
// (@opentelemetry/api 1.9.1, sdk-trace-base 2.12.0). Код решений — в String.raw-константах (внутри нельзя обратные кавычки и
// «доллар-фигурная скобка»).

// Разбор traceparent. В задаче 3 он дан готовым.
const PARSE_CODE = String.raw`
function parseTraceparent(header) {
  if (typeof header !== 'string' || header.length < 55) return null;
  if (header[2] !== '-' || header[35] !== '-' || header[52] !== '-') return null;
  const version = header.slice(0, 2);
  const traceId = header.slice(3, 35);
  const parentId = header.slice(36, 52);
  const flags = header.slice(53, 55);
  const HEX = /^[0-9a-f]+$/;
  if (!HEX.test(version) || version === 'ff') return null;
  if (!HEX.test(traceId) || /^0+$/.test(traceId)) return null;
  if (!HEX.test(parentId) || /^0+$/.test(parentId)) return null;
  if (!HEX.test(flags)) return null;
  if (version === '00') {
    if (header.length !== 55) return null;
  } else if (header.length > 55 && header[55] !== '-') {
    return null;
  }
  return { version, traceId, parentId, flags, sampled: (parseInt(flags, 16) & 1) === 1 };
}
`;

// Случайный идентификатор из bytes байт (2 * bytes символов hex), не из одних нулей. В задаче 3 дан готовым.
const RANDOM_HEX_CODE = String.raw`
function randomHex(bytes) {
  let s;
  do {
    s = '';
    for (let i = 0; i < bytes * 2; i++) s += Math.floor(Math.random() * 16).toString(16);
  } while (/^0+$/.test(s));
  return s;
}
`;

// ---------------------------------------------------------------------------
// 1. parseTraceparent (J)
// ---------------------------------------------------------------------------

export const parseTraceparentExercise = exercise({
  id: 'obs-parse-traceparent',
  title: 'parseTraceparent: прочитать заголовок трассы',
  level: 'J',
  starter: String.raw`
// Когда страница вызывает бэкенд, она добавляет к запросу заголовок traceparent. По нему сервер понимает, к какой трассе
// относится запрос. Формат (спецификация W3C Trace Context), четыре части через дефис:
//
//   00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
//   │  └───────── trace-id ──────────┘ └─ parent-id ──┘ └ флаги
//   версия       32 символа              16 символов       2 символа
//
// parseTraceparent(header) -> объект или null
//   { version, traceId, parentId, flags, sampled }
//   version  — первые 2 символа ('00'); traceId — 32 символа; parentId — 16 символов; flags — последние 2 символа
//   sampled  — true, если у числа flags (шестнадцатеричного: '01' = 1, '09' = 9, 'ff' = 255) младший бит равен 1.
//              Проверка: (parseInt(flags, 16) & 1) === 1. Пример: '01' → true, '00' → false, '03' → true, '02' → false.
//
// Заголовок НЕВАЛИДЕН, и тогда результат null (а не ошибка!), если:
//   - это не строка или она короче 55 символов (2 + 1 + 32 + 1 + 16 + 1 + 2 = 55);
//   - дефисы стоят не на местах 2, 35 и 52 (счёт с нуля);
//   - в любой из четырёх частей есть символ не из 0-9 и a-f (заглавные A-F ТОЖЕ запрещены);
//   - версия 'ff'; trace-id из одних нулей; parent-id из одних нулей;
//   - версия '00' и строка длиннее 55 символов (у версии 00 после флагов ничего быть не может);
//   - версия не '00', строка длиннее 55 символов, а символ с номером 55 — не дефис
//     (будущие версии могут дописывать поля через дефис; мы их пропускаем, но не разбираем).

function parseTraceparent(header) {
  return null;
}
`,
  solution: PARSE_CODE,
  tests: String.raw`
const ID = '4bf92f3577b34da6a3ce929d0e0e4736';
const SPAN = '00f067aa0ba902b7';
it('пример из спецификации', () => {
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-01')).toEqual({ version: '00', traceId: ID, parentId: SPAN, flags: '01', sampled: true });
});
it('флаг sampled — младший бит числа flags', () => {
  const s = (f) => parseTraceparent('00-' + ID + '-' + SPAN + '-' + f).sampled;
  expect(s('00')).toBe(false);
  expect(s('01')).toBe(true);
  expect(s('02')).toBe(false);
  expect(s('03')).toBe(true);
  expect(s('08')).toBe(false);
  expect(s('09')).toBe(true);
  expect(s('fe')).toBe(false);
  expect(s('ff')).toBe(true);
});
it('flags возвращается строкой как есть', () => {
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-0a').flags).toBe('0a');
});
it('не строка и слишком короткая строка → null', () => {
  expect(parseTraceparent(undefined)).toBe(null);
  expect(parseTraceparent(null)).toBe(null);
  expect(parseTraceparent(55)).toBe(null);
  expect(parseTraceparent('')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-0')).toBe(null);
});
it('дефисы не на своих местах → null', () => {
  expect(parseTraceparent('00_' + ID + '-' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '_' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '_01')).toBe(null);
});
it('заглавные буквы и не-hex символы → null в любой части', () => {
  expect(parseTraceparent('00-' + ID.toUpperCase() + '-' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN.toUpperCase() + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-0A')).toBe(null);
  expect(parseTraceparent('0G-' + ID + '-' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID.slice(0, 31) + 'g-' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN.slice(0, 15) + 'z-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-0x')).toBe(null);
});
it('нулевые идентификаторы запрещены, но один ненулевой символ достаточно', () => {
  expect(parseTraceparent('00-' + '0'.repeat(32) + '-' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + '0'.repeat(16) + '-01')).toBe(null);
  expect(parseTraceparent('00-' + '0'.repeat(31) + '1-' + SPAN + '-01').traceId).toBe('0'.repeat(31) + '1');
  expect(parseTraceparent('00-' + ID + '-' + '0'.repeat(15) + '1-01').parentId).toBe('0'.repeat(15) + '1');
  expect(parseTraceparent('00-1' + '0'.repeat(31) + '-' + SPAN + '-01').traceId).toBe('1' + '0'.repeat(31));
});
it('версия ff запрещена, версия fe допустима', () => {
  expect(parseTraceparent('ff-' + ID + '-' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('fe-' + ID + '-' + SPAN + '-01').version).toBe('fe');
});
it('версия 00: ничего после флагов', () => {
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-01-')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-01-extra')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-011')).toBe(null);
});
it('будущая версия: дописанные через дефис поля пропускаются, прочее — нет', () => {
  const r = parseTraceparent('01-' + ID + '-' + SPAN + '-01-what-the-future-holds');
  expect(r).toEqual({ version: '01', traceId: ID, parentId: SPAN, flags: '01', sampled: true });
  expect(parseTraceparent('01-' + ID + '-' + SPAN + '-01-').version).toBe('01');
  expect(parseTraceparent('01-' + ID + '-' + SPAN + '-01x')).toBe(null);
  expect(parseTraceparent('01-' + ID + '-' + SPAN + '-01').version).toBe('01');
});
it('пробелы по краям — это уже невалидный заголовок', () => {
  expect(parseTraceparent(' 00-' + ID + '-' + SPAN + '-01')).toBe(null);
  expect(parseTraceparent('00-' + ID + '-' + SPAN + '-01 ')).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем разбирать заголовок', text: 'Сервер получил запрос с `traceparent` и хочет продолжить ту же трассу: взять `traceId` и записать «мой родитель — вот этот span». Для этого заголовок надо разобрать на части, а не доверять ему слепо: его может прислать кто угодно, в том числе с мусором.' },
      { title: 'Проверка длины и дефисов', text: 'У версии `00` части имеют фиксированную длину, поэтому достаточно проверить длину не меньше 55 и три дефиса на своих местах. Индексы идут с нуля: дефисы на 2, 35 и 52.', code: "if (typeof header !== 'string' || header.length < 55) return null;\nif (header[2] !== '-' || header[35] !== '-' || header[52] !== '-') return null;" },
      { title: 'Части и их символы', text: 'Режем `slice`-ами: `0..2` версия, `3..35` trace-id, `36..52` parent-id, `53..55` флаги. Каждая часть должна состоять только из `0-9a-f` (регулярка `/^[0-9a-f]+$/` — заглавные не пропустит). Потом отдельные запреты: версия `ff`, идентификаторы из одних нулей (`/^0+$/`).', code: 'const HEX = /^[0-9a-f]+$/;\nif (!HEX.test(traceId) || /^0+$/.test(traceId)) return null;' },
      { title: 'Хвост после флагов', text: 'Версия `00` не допускает ничего после флагов, поэтому длина должна быть ровно 55. Будущие версии могут дописать поля через дефис: тогда на позиции 55 обязан стоять дефис, остальное мы не разбираем.' },
      { title: 'Флаг sampled', text: '`flags` — это байт в шестнадцатеричной записи. Переводим в число и смотрим младший бит: `& 1`. Так `03` и `09` тоже означают «записывать», а `02` и `08` — нет. Сравнивать строку с `\'01\'` нельзя.', code: 'sampled: (parseInt(flags, 16) & 1) === 1' },
    ],
    mistakes: [
      'Сравнивать флаги со строкой `\'01\'`: значения вроде `03` тоже включают запись, а в других битах могут жить будущие флаги.',
      'Принимать заглавные буквы «из вежливости» (`toLowerCase`): по грамматике спецификации они недопустимы, и разные сервисы начнут по-разному понимать один заголовок.',
      'Бросать исключение на плохом заголовке: чужой мусор не должен ронять ваш сервис. Нужно вернуть `null` и начать новую трассу.',
      'Забыть про «все нули»: идентификатор `000…0` в спецификации означает «нет идентификатора».',
    ],
  },
  hints: [
    'Сначала отсеките не-строки и длину меньше 55, потом проверьте дефисы, потом каждую часть регуляркой `/^[0-9a-f]+$/`.',
    'Нулевой идентификатор: `/^0+$/.test(части)`.',
    'Версия `00` — длина ровно 55; другая версия — либо ровно 55, либо на позиции 55 дефис.',
  ],
});

// ---------------------------------------------------------------------------
// 2. createLogger (M)
// ---------------------------------------------------------------------------

const LOGGER_CODE = String.raw`
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const MASK = '[REDACTED]';

function isPlain(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function scrub(value, keys) {
  if (Array.isArray(value)) return value.map((v) => scrub(v, keys));
  if (isPlain(value)) {
    const out = {};
    for (const k of Object.keys(value)) out[k] = keys.has(k.toLowerCase()) ? MASK : scrub(value[k], keys);
    return out;
  }
  return value;
}

function createLogger(options = {}) {
  const { level = 'info', context = {}, redact = [], write, now = () => Date.now() } = options;
  if (!Object.hasOwn(LEVELS, level)) throw new Error('unknown level: ' + level);
  const keys = new Set(redact.map((k) => k.toLowerCase()));
  const min = LEVELS[level];

  function log(lvl, message, fields) {
    if (LEVELS[lvl] < min) return;
    const data = scrub({ ...context, ...(fields || {}) }, keys);
    write({ ...data, time: now(), level: lvl, message });
  }

  return {
    debug: (message, fields) => log('debug', message, fields),
    info: (message, fields) => log('info', message, fields),
    warn: (message, fields) => log('warn', message, fields),
    error: (message, fields) => log('error', message, fields),
    enabled: (lvl) => Object.hasOwn(LEVELS, lvl) && LEVELS[lvl] >= min,
    child: (extra) => createLogger({ level, context: { ...context, ...(extra || {}) }, redact, write, now }),
  };
}
`;

export const createLoggerExercise = exercise({
  id: 'obs-create-logger',
  title: 'createLogger: структурные логи с уровнями и вычёркиванием секретов',
  level: 'M',
  starter: String.raw`
// Структурный лог — это не строка «пользователь 42 купил товар», а объект: { level, message, userId, traceId, ... }.
// Его легко искать и фильтровать («все ошибки трассы 4bf9…»). Соберите маленький логгер.
//
// createLogger(options) -> { debug, info, warn, error, enabled, child }
//   options:
//     level   — минимальный уровень, по умолчанию 'info'. Порядок от тихого к громкому: debug < info < warn < error.
//               Записи ниже уровня выбрасываются (write не вызывается). Неизвестный уровень → throw new Error('unknown level: ' + level).
//     context — поля, которые попадут в КАЖДУЮ запись (например { traceId, release }); по умолчанию {}.
//     redact  — массив имён полей, значения которых нельзя писать в лог (например ['password', 'token']). Сравнение без учёта
//               регистра: 'Authorization' совпадёт с 'authorization'. Значение заменяется строкой '[REDACTED]'. Вычёркивать
//               нужно на ЛЮБОЙ глубине: внутри вложенных объектов и внутри массивов. Касается и полей из context.
//     write   — функция, которой отдают готовую запись (объект).
//     now     — функция времени, по умолчанию () => Date.now() (в тестах подставляют своё).
//   logger.info(message, fields) (так же debug, warn, error):
//     запись = { ...context, ...fields (с вычеркнутыми секретами), time: now(), level: 'info', message }.
//     Поля time, level, message ЗАРЕЗЕРВИРОВАНЫ: если fields содержит такое имя, побеждает значение логгера.
//     fields можно не передавать. Если одно и то же имя есть и в context, и в fields — побеждает fields.
//   logger.enabled(level) — true, если запись такого уровня будет записана (нужно, чтобы не собирать дорогие данные впустую);
//                           для неизвестного имени уровня — false.
//   logger.child(extra) — новый логгер с теми же level, redact, write, now и context = { ...context, ...extra }.
//
// Обычные объекты и массивы обходим внутрь; всё остальное (числа, строки, Date, Error) оставляем как есть. Циклических ссылок нет.
// Объекты из fields и context менять нельзя: вычёркивание делается в копии.

function createLogger(options = {}) {
  return null;
}
`,
  solution: LOGGER_CODE,
  tests: String.raw`
function make(extra) {
  const records = [];
  let t = 1000;
  const logger = createLogger({ write: (r) => records.push(r), now: () => t++, ...extra });
  return { logger, records };
}
it('запись: поля, time, level, message', () => {
  const { logger, records } = make();
  logger.info('hello', { userId: 7 });
  expect(records).toEqual([{ userId: 7, time: 1000, level: 'info', message: 'hello' }]);
});
it('уровень по умолчанию info: debug молчит, остальные пишут', () => {
  const { logger, records } = make();
  logger.debug('d');
  logger.info('i');
  logger.warn('w');
  logger.error('e');
  expect(records.map((r) => r.level)).toEqual(['info', 'warn', 'error']);
});
it('level задаёт порог', () => {
  const a = make({ level: 'debug' });
  a.logger.debug('d');
  expect(a.records.length).toBe(1);
  const b = make({ level: 'warn' });
  b.logger.info('i');
  b.logger.warn('w');
  b.logger.error('e');
  expect(b.records.map((r) => r.level)).toEqual(['warn', 'error']);
  const c = make({ level: 'error' });
  c.logger.warn('w');
  c.logger.error('e');
  expect(c.records.map((r) => r.level)).toEqual(['error']);
});
it('неизвестный уровень — ошибка с текстом', () => {
  expect(() => createLogger({ level: 'verbose', write() {} })).toThrow('unknown level: verbose');
  expect(() => createLogger({ level: 'toString', write() {} })).toThrow('unknown level: toString');
});
it('time берётся из now() на каждую записанную запись; отброшенные время не тратят', () => {
  const { logger, records } = make();
  logger.debug('нет');
  logger.info('a');
  logger.info('b');
  expect(records.map((r) => r.time)).toEqual([1000, 1001]);
});
it('context попадает в каждую запись, fields важнее context', () => {
  const { logger, records } = make({ context: { traceId: 'T', release: '2.4.0' } });
  logger.info('a');
  logger.info('b', { release: '2.5.0', extra: 1 });
  expect(records[0]).toMatchObject({ traceId: 'T', release: '2.4.0' });
  expect(records[1]).toMatchObject({ traceId: 'T', release: '2.5.0', extra: 1 });
});
it('time, level, message зарезервированы', () => {
  const { logger, records } = make();
  logger.warn('настоящее', { level: 'debug', message: 'подделка', time: 5 });
  expect(records[0]).toEqual({ time: 1000, level: 'warn', message: 'настоящее' });
});
it('redact: без учёта регистра, на верхнем уровне', () => {
  const { logger, records } = make({ redact: ['Password', 'token'] });
  logger.info('login', { user: 'ann', password: 'p', TOKEN: 't' });
  expect(records[0]).toMatchObject({ user: 'ann', password: '[REDACTED]', TOKEN: '[REDACTED]' });
});
it('redact: внутри вложенных объектов и массивов', () => {
  const { logger, records } = make({ redact: ['authorization', 'card'] });
  logger.info('req', { req: { headers: { Authorization: 'Bearer x', accept: 'json' } }, items: [{ card: '4111', n: 1 }, { n: 2 }] });
  expect(records[0].req).toEqual({ headers: { Authorization: '[REDACTED]', accept: 'json' } });
  expect(records[0].items).toEqual([{ card: '[REDACTED]', n: 1 }, { n: 2 }]);
});
it('redact: вычёркивается целое значение, даже если это объект', () => {
  const { logger, records } = make({ redact: ['user'] });
  logger.info('x', { user: { id: 1, email: 'a@b' }, keep: 1 });
  expect(records[0].user).toBe('[REDACTED]');
  expect(records[0].keep).toBe(1);
});
it('redact касается и context', () => {
  const { logger, records } = make({ redact: ['token'], context: { token: 'secret', app: 'shop' } });
  logger.info('x');
  expect(records[0]).toMatchObject({ token: '[REDACTED]', app: 'shop' });
});
it('исходные объекты не меняются', () => {
  const fields = { password: 'p', nested: { token: 't', list: [{ token: 'u' }] } };
  const context = { token: 'c' };
  const { logger } = make({ redact: ['password', 'token'], context });
  logger.info('x', fields);
  expect(fields).toEqual({ password: 'p', nested: { token: 't', list: [{ token: 'u' }] } });
  expect(context).toEqual({ token: 'c' });
});
it('Date и Error остаются как есть', () => {
  const { logger, records } = make();
  const d = new Date(0);
  const e = new Error('boom');
  logger.error('x', { d, e, n: null });
  expect(records[0].d).toBe(d);
  expect(records[0].e).toBe(e);
  expect(records[0].n).toBe(null);
});
it('enabled', () => {
  const { logger } = make({ level: 'warn' });
  expect(logger.enabled('debug')).toBe(false);
  expect(logger.enabled('info')).toBe(false);
  expect(logger.enabled('warn')).toBe(true);
  expect(logger.enabled('error')).toBe(true);
  expect(logger.enabled('nope')).toBe(false);
  expect(logger.enabled('toString')).toBe(false);
});
it('child: добавляет контекст, наследует остальное, родителя не меняет', () => {
  const { logger, records } = make({ level: 'warn', redact: ['token'], context: { app: 'shop' } });
  const child = logger.child({ traceId: 'T', token: 'zzz' });
  child.info('тихо');
  child.warn('громко', { a: 1 });
  logger.warn('родитель');
  expect(records.length).toBe(2);
  expect(records[0]).toEqual({ app: 'shop', traceId: 'T', token: '[REDACTED]', a: 1, time: 1000, level: 'warn', message: 'громко' });
  expect(records[1]).toEqual({ app: 'shop', time: 1001, level: 'warn', message: 'родитель' });
});
it('child ребёнка: контексты складываются, поздний важнее', () => {
  const { logger, records } = make({ context: { a: 1, b: 1 } });
  logger.child({ b: 2, c: 2 }).child({ c: 3 }).info('x');
  expect(records[0]).toMatchObject({ a: 1, b: 2, c: 3 });
});
it('child без аргументов', () => {
  const { logger, records } = make({ context: { a: 1 } });
  logger.child().info('x');
  expect(records[0]).toMatchObject({ a: 1 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем объект, а не строка', text: 'Строку `"user 42 bought 3 items"` приходится разбирать регулярками. Объект `{ userId: 42, items: 3 }` можно фильтровать и считать. Поэтому логгер собирает запись-объект и отдаёт её функции `write` (в настоящей системе она отправит JSON на сервер или в консоль).' },
      { title: 'Таблица уровней', text: 'Уровни — числа: `debug` 10, `info` 20, `warn` 30, `error` 40. Тогда «уровень не ниже порога» — обычное сравнение `LEVELS[lvl] >= min`. Неизвестное имя проверяем `Object.hasOwn`, а не `in`: у объекта есть унаследованные ключи вроде `toString`.', code: 'if (!Object.hasOwn(LEVELS, level)) throw new Error(\'unknown level: \' + level);' },
      { title: 'Вычёркивание секретов', text: 'Обходим значение рекурсивно: массив — каждый элемент, обычный объект — каждый ключ. Если имя ключа (в нижнем регистре) есть в списке — подставляем `[REDACTED]` и дальше не заходим. Всё строим в **новых** объектах: входной не меняем.', code: "out[k] = keys.has(k.toLowerCase()) ? MASK : scrub(value[k], keys);" },
      { title: 'Сборка записи', text: 'Сначала сливаем `context` и `fields` (поздний важнее), вычёркиваем секреты, и только потом дописываем `time`, `level`, `message` — так эти три имени нельзя подделать через `fields`.', code: 'write({ ...data, time: now(), level: lvl, message });' },
      { title: 'child', text: 'Дочерний логгер — это просто новый `createLogger` с тем же `write`, порогом и `redact`, но с расширенным `context`. Так в обработчике запроса делают `const log = logger.child({ traceId })` и больше не передают `traceId` руками.' },
    ],
    mistakes: [
      'Вычёркивать секреты только на верхнем уровне: пароль внутри `req.body` или заголовок внутри `headers` останется в логе.',
      'Менять входной объект (`fields.password = \'[REDACTED]\'`): вызывающий код потеряет свои данные.',
      'Дописывать `time/level/message` до слияния с `fields`: поле `level` из чужих данных перезапишет настоящее.',
      'Проверять уровень через `level in LEVELS`: имя `toString` сойдёт за существующий уровень.',
    ],
  },
  hints: [
    'Таблица `LEVELS` с числами и сравнение `>=` с порогом; неизвестный уровень — `Object.hasOwn(LEVELS, level)`.',
    'Вычёркивание — отдельная рекурсивная функция: массив → `map`, обычный объект → новый объект, остальное вернуть как есть.',
    '`child` — это вызов `createLogger` с `{ ...context, ...extra }`.',
  ],
});

// ---------------------------------------------------------------------------
// 3. createTracer (S)
// ---------------------------------------------------------------------------

const TRACER_CODE = String.raw`
function createTracer(options = {}) {
  const { now = () => Date.now(), idGen = randomHex, sampleRate = 1, random = Math.random } = options;
  const done = [];

  function startSpan(name, opts = {}) {
    const parent = opts.parent || null;
    const traceId = parent ? parent.traceId : idGen(16);
    const spanId = idGen(8);
    const sampled = parent ? parent.sampled : random() < sampleRate;
    const span = {
      name,
      traceId,
      spanId,
      parentId: parent ? parent.spanId : null,
      sampled,
      startTime: now(),
      endTime: null,
      attributes: { ...(opts.attributes || {}) },
      setAttribute(key, value) {
        if (span.endTime === null) span.attributes[key] = value;
        return span;
      },
      end() {
        if (span.endTime !== null) return span;
        span.endTime = now();
        if (sampled) {
          done.push({
            name: span.name,
            traceId: span.traceId,
            spanId: span.spanId,
            parentId: span.parentId,
            startTime: span.startTime,
            endTime: span.endTime,
            attributes: { ...span.attributes },
          });
        }
        return span;
      },
    };
    return span;
  }

  function inject(span, headers = {}) {
    headers.traceparent = '00-' + span.traceId + '-' + span.spanId + '-' + (span.sampled ? '01' : '00');
    return headers;
  }

  function extract(headers) {
    const key = Object.keys(headers || {}).find((k) => k.toLowerCase() === 'traceparent');
    if (key === undefined) return null;
    const p = parseTraceparent(headers[key]);
    if (!p) return null;
    return { traceId: p.traceId, spanId: p.parentId, sampled: p.sampled };
  }

  return { startSpan, inject, extract, finished: () => done.slice() };
}
`;

export const createTracerExercise = exercise({
  id: 'obs-create-tracer',
  title: '🔧 createTracer: мини-OpenTelemetry — span-ы, родитель-потомок, заголовок',
  level: 'S',
  starter:
    PARSE_CODE +
    RANDOM_HEX_CODE +
    String.raw`
// Соберите мини-версию OpenTelemetry: трассу из span-ов, которая переживает переход между сервисами через заголовок traceparent.
// Функции parseTraceparent (из прошлой задачи) и randomHex (случайный идентификатор) выше даны готовыми — пользуйтесь.
//
// createTracer(options) -> { startSpan, inject, extract, finished }
//   options:
//     now        — функция времени в мс, по умолчанию () => Date.now();
//     idGen      — idGen(bytes) -> строка из 2 * bytes символов hex (строчных, не из одних нулей); по умолчанию randomHex;
//     sampleRate — доля трасс, которые записываем, число от 0 до 1; по умолчанию 1 (все);
//     random     — функция «случайное число от 0 до 1», по умолчанию Math.random.
//
//   tracer.startSpan(name, { parent, attributes }) -> span
//     parent — необязательно: другой span ИЛИ «удалённый родитель» из extract: { traceId, spanId, sampled }.
//     span = {
//       name, traceId, spanId, parentId, sampled, startTime, endTime, attributes, setAttribute(key, value), end()
//     }
//     Без parent — это КОРЕНЬ новой трассы: traceId = idGen(16), parentId = null, а sampled решается ОДИН раз:
//       sampled = random() < sampleRate  (строго меньше).
//     С parent — traceId и sampled берутся у родителя (random НЕ вызывается), parentId = parent.spanId.
//     В обоих случаях spanId = idGen(8) и startTime = now().
//     endTime сначала null; attributes — копия переданных (или {}).
//     span.setAttribute(key, value) пишет в attributes и возвращает span; после end() — игнорируется.
//     span.end() ставит endTime = now(), возвращает span; повторный end() ничего не меняет (время не сдвигается).
//
//   tracer.inject(span, headers = {}) -> headers
//     записывает в headers (тот же объект, другие ключи сохраняются) заголовок traceparent версии 00:
//     '00-' + traceId + '-' + spanId + '-' + ('01' если sampled, иначе '00'); возвращает headers.
//
//   tracer.extract(headers) -> { traceId, spanId, sampled } или null
//     ищет заголовок traceparent БЕЗ учёта регистра имени ('Traceparent', 'TRACEPARENT' — тоже он);
//     нет заголовка или он невалиден (parseTraceparent вернул null) → null;
//     иначе traceId из заголовка, spanId = parentId из заголовка (это span отправителя — он станет родителем), sampled.
//
//   tracer.finished() -> массив записей завершённых span-ов в порядке вызова end() (не старта!). Каждая запись:
//     { name, traceId, spanId, parentId, startTime, endTime, attributes }  (attributes — копия на момент end()).
//     В список попадают ТОЛЬКО span-ы с sampled = true. Каждый вызов возвращает новый массив.
//
// Незаписываемый (sampled = false) span всё равно получает идентификаторы и заголовок с флагом 00:
// так весь путь запроса честно знает, что трасса не записывается.

function createTracer(options = {}) {
  return null;
}
`,
  solution: PARSE_CODE + RANDOM_HEX_CODE + TRACER_CODE,
  tests: String.raw`
function make(extra) {
  let t = 100;
  let n = 0;
  const tracer = createTracer({
    now: () => t,
    idGen: (bytes) => {
      n += 1;
      return String(n).padStart(bytes * 2, '0');
    },
    ...extra,
  });
  return { tracer, advance: (ms) => (t += ms) };
}
const HEX = /^[0-9a-f]+$/;
it('корень: идентификаторы, нет родителя, время старта', () => {
  const { tracer } = make();
  const s = tracer.startSpan('GET /cart');
  expect(s.name).toBe('GET /cart');
  expect(s.traceId.length).toBe(32);
  expect(s.spanId.length).toBe(16);
  expect(s.parentId).toBe(null);
  expect(s.sampled).toBe(true);
  expect(s.startTime).toBe(100);
  expect(s.endTime).toBe(null);
  expect(s.attributes).toEqual({});
});
it('потомок: тот же traceId, parentId = spanId родителя, свой spanId', () => {
  const { tracer } = make();
  const root = tracer.startSpan('root');
  const child = tracer.startSpan('child', { parent: root });
  const grand = tracer.startSpan('grand', { parent: child });
  expect(child.traceId).toBe(root.traceId);
  expect(grand.traceId).toBe(root.traceId);
  expect(child.parentId).toBe(root.spanId);
  expect(grand.parentId).toBe(child.spanId);
  expect(new Set([root.spanId, child.spanId, grand.spanId]).size).toBe(3);
});
it('два корня — две разные трассы', () => {
  const { tracer } = make();
  expect(tracer.startSpan('a').traceId).not.toBe(tracer.startSpan('b').traceId);
});
it('end ставит endTime один раз; повторный end время не двигает', () => {
  const { tracer, advance } = make();
  const s = tracer.startSpan('x');
  advance(50);
  expect(s.end()).toBe(s);
  expect(s.endTime).toBe(150);
  advance(30);
  s.end();
  expect(s.endTime).toBe(150);
  expect(tracer.finished().length).toBe(1);
});
it('finished: порядок завершения, а не старта; записи без методов', () => {
  const { tracer, advance } = make();
  const root = tracer.startSpan('root');
  const child = tracer.startSpan('child', { parent: root });
  advance(10);
  child.end();
  advance(5);
  root.end();
  const f = tracer.finished();
  expect(f.map((r) => r.name)).toEqual(['child', 'root']);
  expect(f[0]).toEqual({ name: 'child', traceId: root.traceId, spanId: child.spanId, parentId: root.spanId, startTime: 100, endTime: 110, attributes: {} });
  expect(f[1]).toEqual({ name: 'root', traceId: root.traceId, spanId: root.spanId, parentId: null, startTime: 100, endTime: 115, attributes: {} });
});
it('незавершённые span-ы в finished не попадают', () => {
  const { tracer } = make();
  tracer.startSpan('висит');
  expect(tracer.finished()).toEqual([]);
});
it('finished каждый раз возвращает новый массив', () => {
  const { tracer } = make();
  tracer.startSpan('a').end();
  const f = tracer.finished();
  f.push('мусор');
  expect(tracer.finished().length).toBe(1);
});
it('attributes: из options копируются, setAttribute до end работает, после — нет', () => {
  const { tracer } = make();
  const src = { route: '/cart' };
  const s = tracer.startSpan('x', { attributes: src });
  expect(s.setAttribute('user.tier', 'pro')).toBe(s);
  src.route = 'изменили снаружи';
  expect(s.attributes).toEqual({ route: '/cart', 'user.tier': 'pro' });
  s.end();
  s.setAttribute('late', 1);
  expect(tracer.finished()[0].attributes).toEqual({ route: '/cart', 'user.tier': 'pro' });
  expect(s.attributes.late).toBe(undefined);
});
it('запись в finished не зависит от последующих правок span', () => {
  const { tracer } = make();
  const s = tracer.startSpan('x', { attributes: { a: 1 } });
  s.end();
  s.attributes.a = 99;
  expect(tracer.finished()[0].attributes).toEqual({ a: 1 });
});
it('inject: формат, флаг, сохранение других заголовков, возвращает тот же объект', () => {
  const { tracer } = make();
  const s = tracer.startSpan('x');
  const h = { accept: 'json' };
  const out = tracer.inject(s, h);
  expect(out).toBe(h);
  expect(h).toEqual({ accept: 'json', traceparent: '00-' + s.traceId + '-' + s.spanId + '-01' });
  expect(tracer.inject(s)).toEqual({ traceparent: '00-' + s.traceId + '-' + s.spanId + '-01' });
});
it('inject: флаг 00 у незаписываемого span', () => {
  const { tracer } = make({ sampleRate: 0, random: () => 0 });
  const s = tracer.startSpan('x');
  expect(s.sampled).toBe(false);
  expect(tracer.inject(s).traceparent).toBe('00-' + s.traceId + '-' + s.spanId + '-00');
});
it('extract: достаёт traceId, span отправителя и флаг', () => {
  const { tracer } = make();
  const h = { traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' };
  expect(tracer.extract(h)).toEqual({ traceId: '4bf92f3577b34da6a3ce929d0e0e4736', spanId: '00f067aa0ba902b7', sampled: true });
  h.traceparent = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00';
  expect(tracer.extract(h).sampled).toBe(false);
});
it('extract: имя заголовка в любом регистре', () => {
  const { tracer } = make();
  const v = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
  expect(tracer.extract({ Traceparent: v }).spanId).toBe('00f067aa0ba902b7');
  expect(tracer.extract({ TRACEPARENT: v, other: 1 }).spanId).toBe('00f067aa0ba902b7');
});
it('extract: нет заголовка, невалидный заголовок, пустые заголовки → null', () => {
  const { tracer } = make();
  expect(tracer.extract({})).toBe(null);
  expect(tracer.extract(undefined)).toBe(null);
  expect(tracer.extract({ traceparent: 'garbage' })).toBe(null);
  expect(tracer.extract({ traceparent: '00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01' })).toBe(null);
  expect(tracer.extract({ traceparent: '00-' + '0'.repeat(32) + '-00f067aa0ba902b7-01' })).toBe(null);
});
it('через границу сервисов: браузер → сервер', () => {
  const browser = make().tracer;
  const server = make().tracer;
  const click = browser.startSpan('click #buy');
  const headers = browser.inject(click, {});
  const remote = server.extract(headers);
  const handler = server.startSpan('POST /order', { parent: remote });
  expect(handler.traceId).toBe(click.traceId);
  expect(handler.parentId).toBe(click.spanId);
  expect(handler.spanId).not.toBe(click.spanId);
  expect(handler.sampled).toBe(true);
});
it('невалидный входящий заголовок → сервер начинает новую трассу', () => {
  const server = make().tracer;
  const s = server.startSpan('POST /order', { parent: server.extract({ traceparent: 'oops' }) });
  expect(s.parentId).toBe(null);
  expect(s.traceId.length).toBe(32);
});
it('sampleRate: решение на корне, строго «меньше»', () => {
  const mk = (rate, r) => make({ sampleRate: rate, random: () => r }).tracer.startSpan('x').sampled;
  expect(mk(1, 0.999999)).toBe(true);
  expect(mk(0, 0)).toBe(false);
  expect(mk(0.3, 0.3)).toBe(false);
  expect(mk(0.3, 0.29)).toBe(true);
});
it('потомок наследует решение родителя и не бросает монетку', () => {
  let calls = 0;
  const { tracer } = make({ sampleRate: 0.5, random: () => (++calls === 1 ? 0.1 : 0.9) });
  const root = tracer.startSpan('root');
  const child = tracer.startSpan('child', { parent: root });
  expect(root.sampled).toBe(true);
  expect(child.sampled).toBe(true);
  expect(calls).toBe(1);
  const other = make({ sampleRate: 0.5, random: () => 0.9 }).tracer;
  const r2 = other.startSpan('root');
  const c2 = other.startSpan('child', { parent: r2 });
  expect(r2.sampled).toBe(false);
  expect(c2.sampled).toBe(false);
});
it('незаписываемые span-ы получают идентификаторы, но не попадают в finished', () => {
  const { tracer } = make({ sampleRate: 0, random: () => 0.5 });
  const s = tracer.startSpan('x');
  expect(s.traceId.length).toBe(32);
  s.end();
  expect(s.endTime).toBe(100);
  expect(tracer.finished()).toEqual([]);
});
it('решение удалённого родителя важнее собственного sampleRate', () => {
  const { tracer } = make({ sampleRate: 1, random: () => 0 });
  const remote = tracer.extract({ traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00' });
  const s = tracer.startSpan('x', { parent: remote });
  s.end();
  expect(s.sampled).toBe(false);
  expect(tracer.finished()).toEqual([]);
  const yes = tracer.extract({ traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' });
  const t2 = make({ sampleRate: 0, random: () => 0.9 }).tracer;
  const s2 = t2.startSpan('x', { parent: yes });
  s2.end();
  expect(s2.sampled).toBe(true);
  expect(t2.finished().length).toBe(1);
});
it('идентификаторы по умолчанию: строчный hex нужной длины, не нули', () => {
  const tracer = createTracer();
  const ids = new Set();
  for (let i = 0; i < 30; i++) {
    const s = tracer.startSpan('x');
    expect(s.traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(s.spanId).toMatch(/^[0-9a-f]{16}$/);
    expect(/^0+$/.test(s.traceId) || /^0+$/.test(s.spanId)).toBe(false);
    ids.add(s.spanId);
  }
  expect(ids.size).toBe(30);
  const h = tracer.inject(tracer.startSpan('y'));
  expect(parseTraceparent(h.traceparent)).not.toBe(null);
});
it('два трейсера не делят записи', () => {
  const a = make().tracer;
  const b = make().tracer;
  a.startSpan('x').end();
  expect(b.finished()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое span и трасса', text: '**Span** — один измеренный отрезок работы: «обработать клик», «запрос на сервер», «запрос в базу». У него есть имя, время старта и конца. **Трасса** — все span-ы одного действия пользователя; они связаны одним `traceId`, а у каждого есть `parentId` — кто его запустил. Корень (первый span) родителя не имеет.' },
      { title: 'startSpan: корень или потомок', text: 'Если `parent` не передан, это корень: новый `traceId` (16 байт), `parentId = null` и решение «записывать ли трассу» через `random() < sampleRate`. Если передан — копируем `traceId` и решение из родителя и ставим `parentId = parent.spanId`. Родителем может быть и обычный span, и результат `extract` с другого сервиса: у обоих есть поля `traceId`, `spanId`, `sampled`.', code: 'const traceId = parent ? parent.traceId : idGen(16);\nconst sampled = parent ? parent.sampled : random() < sampleRate;' },
      { title: 'end и finished', text: '`end()` один раз ставит `endTime`; повторный вызов не должен сдвигать время. В список завершённых кладём **копию** записи (без методов), и только если `sampled`. Порядок в списке — порядок завершения: потомок обычно заканчивается раньше родителя.' },
      { title: 'inject: положить заголовок', text: 'Перед запросом к другому сервису берём текущий span и кладём в заголовки `00-traceId-spanId-флаг`. Флаг `01`, если трасса записывается, иначе `00`: следующий сервис обязан уважать это решение.', code: "headers.traceparent = '00-' + span.traceId + '-' + span.spanId + '-' + (span.sampled ? '01' : '00');" },
      { title: 'extract: достать заголовок', text: 'Имена заголовков не зависят от регистра, поэтому ищем ключ через `toLowerCase()`. Значение разбираем уже готовым `parseTraceparent`. Важная тонкость: `parentId` из заголовка — это `spanId` **отправителя**, поэтому в результате он называется `spanId`: именно он станет родителем нашего span-а. Невалидный заголовок → `null`, и `startSpan` без родителя честно начнёт новую трассу.' },
    ],
    mistakes: [
      'Принимать решение о выборке на каждом span-е: трасса получится дырявой (часть span-ов записана, часть нет). Решает только корень, остальные наследуют.',
      'Класть в `finished` сам объект span (с методами и изменяемыми полями): позже его поменяют снаружи, и «история» изменится.',
      'Не учитывать регистр имени заголовка: `Traceparent` и `traceparent` — один и тот же заголовок.',
      'Бросать исключение на невалидном входящем заголовке: правильный ответ — игнорировать его и начать новую трассу.',
    ],
  },
  hints: [
    'Родитель может быть и span-ом, и результатом `extract`: у обоих есть `traceId`, `spanId`, `sampled`. Код `startSpan` для них одинаковый.',
    'Внутри `createTracer` заведите массив `done`; `end()` кладёт туда копию записи только при `sampled`.',
    'В `extract` ищите ключ так: `Object.keys(headers).find((k) => k.toLowerCase() === \'traceparent\')`.',
  ],
});

// ---------------------------------------------------------------------------
// 4. criticalPath (M)
// ---------------------------------------------------------------------------

const CRITICAL_CODE = String.raw`
function criticalPath(spans) {
  const roots = spans.filter((s) => s.parentId === null);
  if (roots.length !== 1) return [];
  const root = roots[0];
  const kids = new Map();
  for (const s of spans) {
    if (s.parentId === null) continue;
    if (!kids.has(s.parentId)) kids.set(s.parentId, []);
    kids.get(s.parentId).push(s);
  }
  const ms = new Map();
  const add = (s, amount) => {
    if (amount > 0) ms.set(s.spanId, (ms.get(s.spanId) || 0) + amount);
  };

  function walk(span, lo, hi) {
    let cursor = hi;
    const used = new Set();
    const list = kids.get(span.spanId) || [];
    for (;;) {
      let best = null;
      let bestStart = 0;
      let bestEnd = -Infinity;
      for (const c of list) {
        if (used.has(c)) continue;
        const cStart = Math.max(c.startTime, lo);
        const cEnd = Math.min(c.endTime, cursor);
        if (cStart >= cEnd) continue;
        if (cEnd > bestEnd || (cEnd === bestEnd && cStart > bestStart)) {
          best = c;
          bestStart = cStart;
          bestEnd = cEnd;
        }
      }
      if (!best) break;
      used.add(best);
      add(span, cursor - bestEnd);
      walk(best, bestStart, bestEnd);
      cursor = bestStart;
    }
    add(span, cursor - lo);
  }

  walk(root, root.startTime, root.endTime);
  return spans
    .filter((s) => ms.has(s.spanId))
    .map((s, i) => ({ s, i }))
    .sort((a, b) => a.s.startTime - b.s.startTime || a.i - b.i)
    .map(({ s }) => ({ spanId: s.spanId, name: s.name, ms: ms.get(s.spanId) }));
}
`;

export const criticalPathExercise = exercise({
  id: 'obs-critical-path',
  title: 'criticalPath: что на самом деле определяет время трассы',
  level: 'M',
  starter: String.raw`
// Трасса показала: запрос занял 100 мс, внутри десяток span-ов. Какой из них ускорять? Не любой: если два запроса идут
// ПАРАЛЛЕЛЬНО, ускорение быстрого ничего не даст — родитель всё равно ждёт медленного. Цепочка span-ов, которая определяет
// общее время, называется КРИТИЧЕСКИМ ПУТЁМ. Найдите её и сколько времени каждый span занимает на этом пути.
//
// criticalPath(spans) -> массив { spanId, name, ms }
//   spans — span-ы ОДНОЙ трассы: { spanId, parentId, name, startTime, endTime } (числа — миллисекунды; parentId корня — null).
//   Корень — единственный span с parentId === null. Корней не один (ни одного или несколько) → [].
//
//   Алгоритм, идём по времени ОТ КОНЦА К НАЧАЛУ. Для span-а с отрезком [lo, hi] (у корня это [startTime, endTime]):
//     1) cursor = hi.
//     2) Среди ещё не взятых детей найдите того, кто закончился позже всех, но не позже cursor:
//          конец ребёнка считаем как min(end, cursor), начало — max(start, lo) (ребёнок не выходит за родителя:
//          у разных машин часы расходятся, и в настоящих трассах так бывает). Дети, у которых начало >= конца (после обрезки),
//          пропускаются. Если у нескольких одинаковый конец — берите того, кто начался ПОЗЖЕ.
//     3) Время от конца ребёнка до cursor — собственное время родителя на пути: родитель в нём «думает» сам.
//        Запишите cursor - конец_ребёнка на родителя. Затем разберите ребёнка тем же способом на его отрезке [начало, конец]
//        (рекурсивно), и передвиньте cursor в начало ребёнка.
//     4) Повторяйте с шага 2, пока есть подходящие дети. Остаток cursor - lo — тоже собственное время родителя.
//   Итог: ms у span-а = сумма его собственного времени на пути. Сумма ms всех span-ов равна длительности корня.
//   В результат попадают только span-ы с ms > 0, по порядку startTime (при равенстве — как в входном массиве).
//
// Пример. R[0..100] (корень), A[0..30], B[30..90] — A и B идут друг за другом. cursor = 100. Позже всех кончился B (90):
// время 90..100 — собственное время R (10 мс). B целиком на пути (60 мс). cursor = 30. Позже всех кончился A (30): R ничего
// не добавляет (cursor - 30 = 0), A целиком (30 мс). Ответ: R 10, A 30, B 60 (в таком порядке: у R и A одинаковый старт 0, R раньше во входе).

function criticalPath(spans) {
  return [];
}
`,
  solution: CRITICAL_CODE,
  tests: String.raw`
const sp = (spanId, parentId, startTime, endTime) => ({ spanId, parentId, name: spanId.toUpperCase(), startTime, endTime });
const row = (spanId, ms) => ({ spanId, name: spanId.toUpperCase(), ms });
it('пример из условия: два последовательных ребёнка', () => {
  expect(criticalPath([sp('r', null, 0, 100), sp('a', 'r', 0, 30), sp('b', 'r', 30, 90)])).toEqual([row('r', 10), row('a', 30), row('b', 60)]);
});
it('один корень без детей — весь на пути', () => {
  expect(criticalPath([sp('r', null, 5, 25)])).toEqual([row('r', 20)]);
});
it('пустой вход и неоднозначный корень → []', () => {
  expect(criticalPath([])).toEqual([]);
  expect(criticalPath([sp('a', null, 0, 10), sp('b', null, 0, 20)])).toEqual([]);
  expect(criticalPath([sp('a', 'zzz', 0, 10)])).toEqual([]);
});
it('параллельные: быстрая ветка на путь не попадает', () => {
  expect(criticalPath([sp('r', null, 0, 100), sp('a', 'r', 0, 100), sp('b', 'r', 20, 60)])).toEqual([row('a', 100)]);
});
it('параллельные, частичное перекрытие: более ранняя часть уходит тому, кто успевал', () => {
  // B[20..100] закончился последним; до его начала (0..20) родителя ждал A[0..60], обрезанный до 20
  expect(criticalPath([sp('r', null, 0, 100), sp('a', 'r', 0, 60), sp('b', 'r', 20, 100)])).toEqual([row('a', 20), row('b', 80)]);
});
it('равный конец: берётся тот, кто начался позже, раньше начавшийся добирает остаток', () => {
  expect(criticalPath([sp('r', null, 0, 100), sp('a', 'r', 0, 100), sp('b', 'r', 50, 100)])).toEqual([row('a', 50), row('b', 50)]);
});
it('вложенность: время распределяется по уровням', () => {
  const spans = [
    sp('r', null, 0, 100),
    sp('b', 'r', 10, 90),
    sp('c', 'b', 20, 70),
    sp('d', 'b', 70, 85),
  ];
  expect(criticalPath(spans)).toEqual([row('r', 20), row('b', 15), row('c', 50), row('d', 15)]);
});
it('родитель с одним ребёнком посередине: время до и после — родителю', () => {
  expect(criticalPath([sp('r', null, 0, 100), sp('a', 'r', 20, 80)])).toEqual([row('r', 40), row('a', 60)]);
});
it('ребёнок кончается позже родителя: обрезается', () => {
  expect(criticalPath([sp('r', null, 0, 100), sp('a', 'r', 50, 130)])).toEqual([row('r', 50), row('a', 50)]);
});
it('ребёнок начинается раньше родителя: обрезается', () => {
  expect(criticalPath([sp('r', null, 10, 100), sp('a', 'r', 0, 40)])).toEqual([row('a', 30), row('r', 60)]);
});
it('ребёнок целиком вне родителя и нулевой длины — пропускаются', () => {
  expect(criticalPath([sp('r', null, 0, 100), sp('x', 'r', 120, 150), sp('z', 'r', 40, 40), sp('y', 'r', -20, 0)])).toEqual([row('r', 100)]);
});
it('внуки обрезаются по обрезанному отрезку родителя', () => {
  const spans = [sp('r', null, 0, 100), sp('a', 'r', 50, 130), sp('g', 'a', 40, 200)];
  const got = criticalPath(spans);
  expect(got.reduce((s, x) => s + x.ms, 0)).toBe(100);
  expect(got).toEqual([row('r', 50), row('g', 50)]);
});
it('порядок: по startTime, при равенстве — как во входе; вход не меняется', () => {
  const spans = [sp('b', 'r', 30, 90), sp('a', 'r', 0, 30), sp('r', null, 0, 100)];
  const copy = JSON.parse(JSON.stringify(spans));
  expect(criticalPath(spans)).toEqual([row('a', 30), row('r', 10), row('b', 60)]);
  expect(spans).toEqual(copy);
});
it('равный конец: результат не зависит от порядка детей во входе', () => {
  const a = sp('a', 'r', 0, 100);
  const b = sp('b', 'r', 50, 100);
  const r = sp('r', null, 0, 100);
  expect(criticalPath([r, a, b])).toEqual([row('a', 50), row('b', 50)]);
  expect(criticalPath([r, b, a])).toEqual([row('a', 50), row('b', 50)]);
});
it('равный startTime у нескольких span-ов: порядок как во входе', () => {
  const r = sp('r', null, 0, 100);
  const a = sp('a', 'r', 0, 50);
  const c = sp('c', 'a', 0, 20);
  expect(criticalPath([r, a, c])).toEqual([row('r', 50), row('a', 30), row('c', 20)]);
  expect(criticalPath([c, a, r])).toEqual([row('c', 20), row('a', 30), row('r', 50)]);
  expect(criticalPath([a, r, c])).toEqual([row('a', 30), row('r', 50), row('c', 20)]);
});
it('span, у которого всё время ушло в детей, в ответ не попадает', () => {
  expect(criticalPath([sp('r', null, 0, 100), sp('a', 'r', 0, 100), sp('g', 'a', 0, 100)])).toEqual([row('g', 100)]);
});
it('общее положение: сумма ms равна длительности корня, ms целые и положительные', () => {
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let round = 0; round < 60; round++) {
    const n = 1 + Math.floor(rnd() * 14);
    const spans = [sp('s0', null, 0, 1000)];
    for (let i = 1; i < n; i++) {
      const parent = spans[Math.floor(rnd() * spans.length)];
      const a = Math.floor(rnd() * 1200) - 100;
      const b = a + Math.floor(rnd() * 600);
      spans.push(sp('s' + i, parent.spanId, a, b));
    }
    const got = criticalPath(spans);
    let sum = 0;
    for (const r of got) {
      expect(Number.isInteger(r.ms)).toBe(true);
      expect(r.ms).toBeGreaterThan(0);
      expect(spans.some((s) => s.spanId === r.spanId)).toBe(true);
      sum += r.ms;
    }
    expect(new Set(got.map((r) => r.spanId)).size).toBe(got.length);
    expect(sum).toBe(1000);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем критический путь', text: 'Родитель ждёт детей. Если два запроса идут одновременно, родитель ждёт **самого медленного** из них. Ускоришь быстрый — общее время не изменится. Критический путь — это цепочка span-ов, ускорение которых действительно сокращает трассу. Его и ищут в первую очередь.' },
      { title: 'Идём с конца', text: 'Берём отрезок родителя `[lo, hi]` и ставим `cursor = hi`. Кто закончился последним — тот и держал родителя в конце. Время между его концом и `cursor` родитель потратил сам. Затем «заглядываем» в этого ребёнка тем же способом (рекурсия на его отрезке).', code: 'add(span, cursor - bestEnd);\nwalk(best, bestStart, bestEnd);' },
      { title: 'Сдвиг назад', text: 'После ребёнка `cursor` переходит в его начало: всё, что раньше, определяют уже другие дети. Тот, кто шёл параллельно с найденным, но закончился раньше, отсеивается сам: после обрезки по `cursor` его конец оказывается не позже начала. Тот, кто успевал до начала найденного, подберётся на следующем круге.', code: 'cursor = bestStart;' },
      { title: 'Обрезка по родителю', text: 'У разных машин часы расходятся, поэтому ребёнок может «вылезти» за родителя. Мы обрезаем: начало не раньше `lo`, конец не позже `cursor`. Благодаря этому сумма времени по всем span-ам всегда равна длительности корня — это удобная проверка самому себе.', code: 'const cStart = Math.max(c.startTime, lo);\nconst cEnd = Math.min(c.endTime, cursor);' },
      { title: 'Результат', text: 'Складываем собственное время по `spanId`, оставляем только положительное и сортируем по `startTime` (при равенстве — по порядку во входе). Это и есть то, что показывает инструмент трассировки как «критический путь».' },
    ],
    mistakes: [
      'Брать «самого длинного ребёнка», а не «закончившегося последним»: длинный, но раньше всех закончившийся ребёнок родителя не держит.',
      'Считать сумму длительностей детей: параллельные дети перекрываются, сумма окажется больше времени родителя.',
      'Не обрезать детей по границам родителя: сумма перестанет сходиться с длительностью корня.',
      'Забыть про собственное время родителя между детьми и после последнего: время «исчезнет».',
    ],
  },
  hints: [
    'Для каждого span-а храните отрезок `[lo, hi]` и `cursor`, начиная с `hi`. Цикл: найти подходящего ребёнка → записать разрыв родителю → зайти в ребёнка → `cursor = его начало`.',
    'Подходящий ребёнок: после обрезки `start < end`, ещё не использован, максимальный `end` (при равенстве — больший `start`).',
    'Проверяйте себя суммой: все `ms` вместе должны давать длительность корня.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const traceparentQuiz = quiz({
  id: 'obs-traceparent-quiz',
  level: 'M',
  question:
    'Бэкенд получил запрос с заголовком traceparent: 00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01 (идентификатор трассы написан заглавными буквами). Как правильно поступить по спецификации W3C Trace Context?',
  options: [
    {
      text: 'Игнорировать этот заголовок целиком, начать новую трассу (свой traceId) и спокойно обработать запрос.',
      correct: true,
      explain:
        'По грамматике спецификации hex-символы в заголовке только строчные (0-9, a-f), поэтому такой заголовок невалиден; невалидный traceparent игнорируют и трассу начинают заново. Запрос при этом обслуживается как обычно: наблюдаемость не должна ломать продукт.',
    },
    { text: 'Привести идентификатор к нижнему регистру и продолжить ту же трассу.', explain: 'Это «вежливость», которая ломает договорённость: один сервис примет заглавные, другой нет, и трасса оборвётся в случайном месте. Спецификация требует строгого формата.' },
    { text: 'Ответить ошибкой 400: заголовок испорчен.', explain: 'Из-за сломанного служебного заголовка нельзя отказывать пользователю. Заголовок трассы вспомогательный, его проблемы не должны становиться проблемами запроса.' },
    { text: 'Взять только parent-id, а trace-id сгенерировать заново.', explain: 'Спецификация требует игнорировать заголовок целиком, а не разбирать его кусками: половина трассы с чужим родителем будет вводить в заблуждение.' },
  ],
});

export const loggingQuiz = quiz({
  id: 'obs-logging-quiz',
  level: 'M',
  question: 'Какой набор полей можно безопасно писать в клиентский лог, который отправляется на сервер сбора?',
  options: [
    {
      text: 'traceId, версия релиза, шаблон маршрута (/orders/:id), числовой id заказа, код ошибки.',
      correct: true,
      explain:
        'Это технические идентификаторы: по ним можно найти нужные события, а сами они не раскрывают личные данные. Номер заказа сам по себе — не секрет; значимее то, что по нему нельзя войти в аккаунт.',
    },
    { text: 'Тело формы оплаты целиком — чтобы воспроизвести ошибку.', explain: 'В теле номер карты, CVC, адрес. Лог хранится месяцами, его читают многие; номера карт там быть не должно никогда (стандарт PCI DSS это запрещает).' },
    { text: 'Заголовок Authorization и cookie — чтобы повторить запрос.', explain: 'Токен из лога — это готовый вход в аккаунт для любого, кто лог прочтёт. Заголовки с секретами вычёркивают до записи (как `redact` в нашем логгере).' },
    { text: 'Email пользователя в каждой строке — удобно искать.', explain: 'Email — персональные данные: их нельзя хранить без нужды, а лог неудобно чистить по запросу пользователя об удалении. Пишите внутренний id пользователя или хеш и связывайтесь с человеком через систему с нужными правами.' },
  ],
});

export const samplingQuiz = quiz({
  id: 'obs-sampling-quiz',
  level: 'S',
  question:
    'Фронтенд записывает 10% трасс и ставит в traceparent флаги 01 (записывать) или 00 (не записывать). Бэкенд получил запрос с флагом 00. Почему он должен уважать флаг, а не бросать собственную монетку «записывать с вероятностью 10%»?',
  options: [
    {
      text: 'Иначе в хранилище окажутся обрывки: у одной трассы span-ы фронтенда не записаны, а бэкенда записаны (или наоборот). Решение принимает начало трассы, остальные его наследуют — тогда трасса либо целая, либо её нет.',
      correct: true,
      explain:
        'Это «выборка по голове» (head-based sampling). Вероятности независимых решений перемножаются: целых трасс (где записали все сервисы) было бы около 1% вместо 10%, а остальные остались бы бесполезными обрезками.',
    },
    { text: 'Потому что бэкенд не умеет генерировать случайные числа.', explain: 'Умеет. Дело не в технике, а в согласованности: решение должно быть одно на всю трассу.' },
    { text: 'Чтобы сэкономить на трафике между сервисами: флаг 00 делает запрос короче.', explain: 'Флаг занимает те же два символа. Он нужен для согласованного решения, а не для экономии байтов.' },
    { text: 'Решение вообще нельзя принимать позже: все выборки всегда делаются на фронтенде.', explain: 'Бывает и «выборка по хвосту» (tail-based): отдельный сборщик собирает трассу целиком и решает после, например оставляет все трассы с ошибками. Но решает один сборщик для всей трассы, а не каждый сервис по отдельности.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const tracingLab = lab({
  id: 'obs-tracing-lab',
  title: 'Трасса через два сервиса и настоящий OpenTelemetry',
  level: 'M',
  goal: 'Запустить два маленьких сервиса на Node.js (api вызывает stock), послать запрос с заголовком traceparent и найти в журнале обоих сервисов строки одной трассы по traceId; увидеть, что испорченный заголовок начинает новую трассу; затем повторить то же с настоящей библиотекой OpenTelemetry.',
  requires: ['Node.js 22+', 'curl', 'npm (идёт вместе с Node.js)'],
  steps: [
    {
      title: 'Два сервиса в одном файле',
      text: 'Файл `trace-demo.mjs` поднимает два HTTP-сервера: `api` (порт 4611) и `stock` (порт 4612). `api` берёт `traceparent` из запроса, делает свой span (новый `spanId`, `parentId` — тот, что пришёл) и вызывает `stock`, передав новый заголовок. Оба пишут строки журнала в виде JSON в один общий массив (в настоящей системе у каждого сервиса свои логи, а потом их собирают в одно хранилище). Запусти в отдельном окне терминала и оставь работать.',
      file: {
        path: 'trace-demo.mjs',
        code: `import http from 'node:http';
import { randomBytes } from 'node:crypto';

const logs = []; // сюда копятся строки журнала обоих сервисов

function log(service, span, message) {
  logs.push(JSON.stringify({ service, traceId: span.traceId, spanId: span.spanId, parentId: span.parentId, message }));
}

// traceparent: 00-<32 hex>-<16 hex>-<2 hex>, всё строчными, нули запрещены
const RE = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;
const hex = (n) => randomBytes(n).toString('hex');

function startSpan(header) {
  const m = RE.exec(header || '');
  const bad = !m || /^0+$/.test(m[1]) || /^0+$/.test(m[2]);
  if (bad) return { traceId: hex(16), spanId: hex(8), parentId: null, flags: '01' }; // новая трасса
  return { traceId: m[1], spanId: hex(8), parentId: m[2], flags: m[3] };
}

const header = (s) => '00-' + s.traceId + '-' + s.spanId + '-' + s.flags;

// сервис stock (порт 4612)
http
  .createServer((req, res) => {
    const span = startSpan(req.headers.traceparent);
    log('stock', span, 'считаю остаток');
    res.end('{"left":3}');
  })
  .listen(4612);

// сервис api (порт 4611)
http
  .createServer(async (req, res) => {
    if (req.url === '/logs') return res.end(logs.join('\\n') + '\\n');
    const span = startSpan(req.headers.traceparent);
    log('api', span, 'получил ' + req.url);
    const r = await fetch('http://localhost:4612/stock', { headers: { traceparent: header(span) } });
    log('api', span, 'stock ответил ' + (await r.text()));
    res.end('ok\\n');
  })
  .listen(4611, () => console.log('api на :4611, stock на :4612'));`,
      },
      commands: `
node trace-demo.mjs
`,
      expected: 'В окне терминала напечатано `api на :4611, stock на :4612`, команда не завершается. Остальные команды выполняй в другом окне терминала, в той же папке.',
      hints: ['Если порт занят (ошибка `EADDRINUSE`), поменяй 4611 и 4612 на другие числа в файле и в командах curl.'],
    },
    {
      title: 'Запрос «из браузера» и поиск трассы в журнале',
      text: 'Команда `curl` играет роль браузера, который уже начал трассу: он шлёт заголовок `traceparent` (пример из спецификации W3C). Затем ты забираешь журнал и ищешь в нём строки с этим `traceId` — так выглядит поиск по трассе в настоящей системе.',
      commands: `
curl -s -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' localhost:4611/cart
curl -s localhost:4611/logs | grep 4bf92f3577b34da6a3ce929d0e0e4736
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод второй команды (строки журнала с этим traceId):',
        rules: [
          { re: '"service":"api","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"[0-9a-f]{16}","parentId":"00f067aa0ba902b7"', fail: 'Нужна строка сервиса `api` с `parentId` равным `00f067aa0ba902b7`: это span «браузера» из заголовка.' },
          { re: '"service":"api","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"([0-9a-f]{16})"[\\s\\S]*"service":"stock","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"[0-9a-f]{16}","parentId":"\\1"', fail: 'В строке сервиса `stock` `parentId` должен совпадать со `spanId` сервиса `api`: так видно, кто кого вызвал. Если не совпадает, проверь, что `api` передаёт `header(span)`, а не исходный заголовок.' },
        ],
        reject: [{ re: 'Failed to connect|Connection refused|Could not resolve', fail: 'Сервер не запущен: в другом окне выполни `node trace-demo.mjs`.' }],
        sample: `{"service":"api","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"748e410d637701e7","parentId":"00f067aa0ba902b7","message":"получил /cart"}
{"service":"stock","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"7366daa0206c4159","parentId":"748e410d637701e7","message":"считаю остаток"}
{"service":"api","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"748e410d637701e7","parentId":"00f067aa0ba902b7","message":"stock ответил {\\"left\\":3}"}`,
      },
      hints: ['Если вывод пустой, проверь, что первая команда напечатала `ok`, и что `traceId` в grep совпадает с заголовком буква в букву.'],
    },
    {
      title: 'Испорченный заголовок: новая трасса',
      text: 'Пошлём тот же запрос, но с `traceId` заглавными буквами: по спецификации такой заголовок невалиден. Сервис не должен упасть; он начинает новую трассу. Выведи три последние строки журнала.',
      commands: `
curl -s -H 'traceparent: 00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01' localhost:4611/cart
curl -s localhost:4611/logs | tail -3
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод второй команды:',
        rules: [
          { re: '"service":"api","traceId":"(?!4bf92f3577b34da6a3ce929d0e0e4736)[0-9a-f]{32}","spanId":"[0-9a-f]{16}","parentId":null', fail: 'У `api` должна появиться НОВАЯ трасса: другой `traceId` и `"parentId":null` (родителя нет).' },
          { re: '"service":"stock"', fail: 'Среди трёх последних строк должна быть строка сервиса `stock`.' },
        ],
        reject: [{ re: '4bf92f3577b34da6a3ce929d0e0e4736', fail: 'Старый `traceId` просочился: сервис принял испорченный заголовок. Проверь регулярку `RE` (в ней только `[0-9a-f]`, без флага `i`).' }],
        sample: `{"service":"api","traceId":"81a59bc85a1a50ab56d586a2133748d0","spanId":"c7b4a42ee575a2a8","parentId":null,"message":"получил /cart"}
{"service":"stock","traceId":"81a59bc85a1a50ab56d586a2133748d0","spanId":"74f906bbb955f9a7","parentId":"c7b4a42ee575a2a8","message":"считаю остаток"}
{"service":"api","traceId":"81a59bc85a1a50ab56d586a2133748d0","spanId":"c7b4a42ee575a2a8","parentId":null,"message":"stock ответил {\\"left\\":3}"}`,
      },
    },
    {
      title: 'Что ты увидел',
      text: 'Сравни строки `stock` в шагах 2 и 3.',
      check: {
        type: 'question',
        question: 'Почему в строке `stock` поле `parentId` равно `spanId` сервиса `api`, а не `00f067aa0ba902b7` из исходного запроса?',
        options: [
          { text: 'Потому что `api` создал свой span и передал в заголовке именно его `spanId`; для `stock` родитель — тот, кто вызвал его непосредственно. Цепочка родителей `stock → api → браузер` восстанавливается по этим связям.', correct: true, explain: 'Именно так строится дерево span-ов: `traceId` одинаков у всей трассы, а `parentId` указывает на ближайшего вызывающего.' },
          { text: 'Это ошибка: `stock` должен был записать исходный `00f067aa0ba902b7`.', explain: 'Нет: исходный родитель — родитель `api`, а не `stock`. Если бы все писали одного и того же родителя, дерево превратилось бы в плоский список.' },
          { text: 'Потому что заголовок `traceparent` меняется случайным образом при каждой передаче.', explain: 'Меняется не случайно: каждый сервис ставит в заголовок `spanId` своего span-а. `traceId` при этом остаётся неизменным.' },
        ],
      },
    },
    {
      title: 'То же с настоящим OpenTelemetry',
      text: 'Библиотека OpenTelemetry делает то же самое: разбирает и пишет `traceparent` (`propagation.extract` и `propagation.inject`), ведёт span-ы и передаёт «текущий span» внутри асинхронного кода. Установи пакеты. **Ловушка:** если поставить все четыре пакета командой без версий, `npm` может упасть с `ERESOLVE`: у последних версий пакетов разные допустимые диапазоны `@opentelemetry/api`. Проверено на связке ниже; если у тебя другие версии, поддерживаемую связку можно найти в документации OpenTelemetry для JavaScript. Затем запусти пример: он принимает заголовок, создаёт два span-а (`GET /cart` и вложенный `stock.lookup`) и печатает исходящий заголовок.',
      file: {
        path: 'otel-demo.mjs',
        code: `import { trace, context, propagation, SpanKind } from '@opentelemetry/api';
import { BasicTracerProvider, SimpleSpanProcessor, ConsoleSpanExporter } from '@opentelemetry/sdk-trace-base';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { W3CTraceContextPropagator } from '@opentelemetry/core';

context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
propagation.setGlobalPropagator(new W3CTraceContextPropagator());
trace.setGlobalTracerProvider(new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(new ConsoleSpanExporter())] }));

const tracer = trace.getTracer('demo');

// «пришёл запрос с заголовком» → достаём контекст → делаем span-ы
const incoming = { traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' };
const parentCtx = propagation.extract(context.active(), incoming);

await context.with(parentCtx, async () => {
  await tracer.startActiveSpan('GET /cart', { kind: SpanKind.SERVER }, async (span) => {
    await tracer.startActiveSpan('stock.lookup', async (child) => {
      await new Promise((r) => setTimeout(r, 20));
      child.end();
    });
    const out = {};
    propagation.inject(context.active(), out); // заголовок для следующего сервиса
    console.log('исходящий заголовок:', out.traceparent);
    span.end();
  });
});`,
      },
      commands: `
npm init -y
npm i @opentelemetry/api@1.9.1 @opentelemetry/sdk-trace-base@2 @opentelemetry/context-async-hooks@2 @opentelemetry/core@2
node otel-demo.mjs 2>&1 | grep -E "^ *(traceId|name|isRemote)|исходящий|parentSpanContext"
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [
          { re: "name: 'stock\\.lookup'", fail: 'Нужен вложенный span `stock.lookup`.' },
          { re: "name: 'GET /cart'", fail: 'Нужен span `GET /cart`.' },
          { re: 'isRemote: true', fail: 'У корневого span-а родитель должен быть «удалённым» (`isRemote: true`): он пришёл из заголовка.' },
          { re: '^исходящий заголовок: 00-4bf92f3577b34da6a3ce929d0e0e4736-[0-9a-f]{16}-01$', fail: 'Исходящий заголовок должен сохранять `traceId` из входящего и содержать новый `spanId`.' },
        ],
        reject: [{ re: 'ERR_MODULE_NOT_FOUND|Cannot find package|ERESOLVE', fail: 'Пакеты не установились: выполни вторую команду из списка полностью, с версиями.' }],
        sample: `  traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
  parentSpanContext: {
    traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
  name: 'stock.lookup',
исходящий заголовок: 00-4bf92f3577b34da6a3ce929d0e0e4736-e1a8026a588ded62-01
  traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
  parentSpanContext: {
    traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
    isRemote: true
  name: 'GET /cart',`,
      },
      hints: ['`npm init -y` создаёт `package.json`; без него `npm i` поставит пакеты не туда.', 'Сначала выведи весь результат (без `grep`): увидишь полный объект span-а — время начала, длительность, атрибуты.'],
    },
  ],
  cleanup: `# останови сервер (Ctrl+C в его окне) и удали файлы
rm trace-demo.mjs otel-demo.mjs package.json package-lock.json
rm -r node_modules`,
});
