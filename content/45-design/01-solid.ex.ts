import { exercise, quiz } from '../../src/data/types';

export const solidQuiz = quiz({
  id: 'design-solid-quiz',
  level: 'M',
  question: 'Какой принцип нарушает этот компонент?',
  code: `function Notification({ type, text }) {
  if (type === 'success') return <div className="ok">✓ {text}</div>;
  if (type === 'error') return <div className="bad">✗ {text}</div>;
  if (type === 'warning') return <div className="warn">! {text}</div>;
  return null;
}
// Для типа 'info' придётся открывать и править компонент.`,
  options: [
    { text: 'Open/Closed: чтобы добавить вид уведомления, приходится менять существующий код', correct: true, explain: 'Принцип «открыт для расширения, закрыт для изменения». Таблица видов `{ success: {...}, error: {...} }` или передаваемый компонент иконки позволяют добавлять новый вид, не трогая компонент.' },
    { text: 'Single Responsibility: компонент и рисует, и загружает данные', explain: 'Данные здесь не загружаются, компонент только рисует. Проблема не в количестве причин изменения, а в способе их добавления.' },
    { text: 'Dependency Inversion: компонент зависит от конкретного API', explain: 'Никакого внешнего API нет. Зависимость от конкретики здесь — зашитая в `if` таблица видов, и это про расширяемость.' },
    { text: 'Liskov Substitution: нельзя подставить другой компонент вместо этого', explain: 'Подстановка касается наследников и реализаций контракта. Здесь вопрос другой — как расширять.' },
  ],
});

export const lspIspQuiz = quiz({
  id: 'design-lsp-isp-quiz',
  level: 'M',
  question: 'Какие утверждения верны? (несколько ответов)',
  options: [
    { text: 'Компонент `<Avatar user={user} />`, которому нужны только `name` и `photoUrl`, лучше сделать с props `{ name, photoUrl }` (Interface Segregation)', correct: true, explain: 'Широкий контракт связывает компонент со всей формой `user`: изменили модель — ломается аватар, а в тестах приходится собирать целого пользователя.' },
    { text: 'Если `ReadonlyList` наследует `List`, но бросает ошибку в `add()`, это нарушение Liskov: код, ожидающий `List`, ломается', correct: true, explain: 'Подтип обязан соблюдать контракт базового типа. Бросать исключение там, где базовый тип обещал работу, — классический признак нарушения; обычно решают отдельным узким интерфейсом без `add`.' },
    { text: 'Кнопка-обёртка, которая не вызывает `onClick` при `disabled`, нарушает Liskov: нативная `<button>` ведёт себя иначе', explain: 'Нативная кнопка с `disabled` тоже не вызывает обработчик клика, так что подстановка не нарушена. Нарушением был бы, наоборот, вызов `onClick` у «отключённой» обёртки.' },
    { text: 'Принцип единственной ответственности означает «одна функция — одна строка»', explain: 'Нет: ответственность — это причина изменения. Функция из десяти строк, которая меняется по одной причине, соблюдает SRP, а из трёх, смешивающая валидацию и сеть, — нет.' },
  ],
});

export const srpImport = exercise({
  id: 'design-srp-import',
  title: 'Один модуль — одна причина меняться: импорт CSV',
  level: 'J',
  starter: `
// Строка файла: "имя;возраст;email". Нужно четыре функции с ОДНОЙ ответственностью каждая:
//
// parseLine(line)    — разбить по ';', обрезать пробелы: { name, age, email } (age — пока строка)
// validateRow(row)   — массив сообщений об ошибках (пустой — всё в порядке):
//                      имя пустое              -> 'Имя обязательно'
//                      age не целое 0..150     -> 'Возраст: целое число 0–150'
//                      email без '@'           -> 'Неверный email'
// formatRow(row)     — строка вида 'Анна (30) <anna@x.ru>'
// importRows(text)   — склеивает остальные: { ok: [строки formatRow], errors: [{ line, messages }] }
//                      пустые строки пропускаются, но номер строки (line, с 1) считается по исходному тексту
function parseLine(line) {
  return null;
}

function validateRow(row) {
  return null;
}

function formatRow(row) {
  return null;
}

function importRows(text) {
  return null;
}
`,
  solution: `
function parseLine(line) {
  const [name = '', age = '', email = ''] = line.split(';').map((s) => s.trim());
  return { name, age, email };
}

function validateRow(row) {
  const errors = [];
  if (!row.name) errors.push('Имя обязательно');
  const n = Number(row.age);
  if (row.age === '' || !Number.isInteger(n) || n < 0 || n > 150) errors.push('Возраст: целое число 0–150');
  if (!row.email.includes('@')) errors.push('Неверный email');
  return errors;
}

function formatRow(row) {
  return row.name + ' (' + row.age + ') <' + row.email + '>';
}

function importRows(text) {
  const ok = [];
  const errors = [];
  text.split('\\n').forEach((line, i) => {
    if (line.trim() === '') return;
    const row = parseLine(line);
    const messages = validateRow(row);
    if (messages.length) errors.push({ line: i + 1, messages });
    else ok.push(formatRow(row));
  });
  return { ok, errors };
}
`,
  tests: `
it('parseLine обрезает пробелы и не проверяет значения', () => {
  expect(parseLine(' Анна ; 30 ; anna@x.ru ')).toEqual({ name: 'Анна', age: '30', email: 'anna@x.ru' });
  expect(parseLine('Борис;abc;нет')).toEqual({ name: 'Борис', age: 'abc', email: 'нет' });
});

it('parseLine: недостающие поля — пустые строки', () => {
  expect(parseLine('Анна')).toEqual({ name: 'Анна', age: '', email: '' });
});

it('validateRow: корректная строка', () => {
  expect(validateRow({ name: 'Анна', age: '30', email: 'a@b.c' })).toEqual([]);
  expect(validateRow({ name: 'Ян', age: '0', email: 'a@b.c' })).toEqual([]);
});

it('validateRow: все ошибки сразу, в фиксированном порядке', () => {
  expect(validateRow({ name: '', age: 'abc', email: 'x' })).toEqual([
    'Имя обязательно',
    'Возраст: целое число 0–150',
    'Неверный email',
  ]);
  expect(validateRow({ name: 'А', age: '151', email: 'a@b' })).toEqual(['Возраст: целое число 0–150']);
  expect(validateRow({ name: 'А', age: '2.5', email: 'a@b' })).toEqual(['Возраст: целое число 0–150']);
  expect(validateRow({ name: 'А', age: '', email: 'a@b' })).toEqual(['Возраст: целое число 0–150']);
});

it('formatRow', () => {
  expect(formatRow({ name: 'Анна', age: '30', email: 'anna@x.ru' })).toBe('Анна (30) <anna@x.ru>');
});

it('importRows: объединяет шаги и нумерует строки по исходному тексту', () => {
  const text = 'Анна;30;anna@x.ru\\n\\nБорис;abc;boris\\nВера;25;vera@x.ru';
  expect(importRows(text)).toEqual({
    ok: ['Анна (30) <anna@x.ru>', 'Вера (25) <vera@x.ru>'],
    errors: [{ line: 3, messages: ['Возраст: целое число 0–150', 'Неверный email'] }],
  });
});

it('importRows: пустой текст', () => {
  expect(importRows('')).toEqual({ ok: [], errors: [] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Причины меняться', text: 'Принцип единственной ответственности — не «функция маленькая», а «у модуля одна причина для изменения». Формат файла поменяется (разделитель), правила проверки поменяются (допустимый возраст), вывод поменяется (формат строки) — три независимые причины. В одной большой функции каждая правка рискует задеть остальные.' },
      { title: 'Чистые шаги', text: '`parseLine`, `validateRow`, `formatRow` — чистые функции: нет ввода-вывода, нет скрытого состояния. Их проверяют одной строкой теста, без подготовки.', code: `const row = parseLine(line);\nconst messages = validateRow(row);` },
      { title: 'Композиция в одном месте', text: '`importRows` ничего не знает про формат строки и правила — только порядок шагов и учёт номеров строк. Сменили правила — трогаем только `validateRow`.', code: `if (messages.length) errors.push({ line: i + 1, messages });\nelse ok.push(formatRow(row));` },
      { title: 'Нумерация', text: 'Номер строки берём из исходного массива строк (`i + 1`), а пустые строки пропускаем уже после этого, иначе номера в сообщениях об ошибках «поедут».' },
    ],
    mistakes: [
      'Проверять значения прямо в `parseLine`: разбор снова знает о правилах предметной области.',
      'Считать номера строк после фильтрации пустых: пользователь ищет ошибку не там.',
      'Останавливаться на первой ошибке: пользователю удобнее увидеть все сразу.',
      'Сравнивать `Number(\'\') === 0`: пустой возраст превращается в корректный 0.',
    ],
  },
  hints: [
    '`parseLine`: `split(\';\')`, затем `map(s => s.trim())`; отсутствующие поля — значения по умолчанию `\'\'`.',
    '`Number.isInteger(Number(age))`, но пустая строка превращается в 0 — проверь её отдельно.',
    'В `importRows` порядок: разбить на строки → пропустить пустые → parse → validate → format или ошибка.',
  ],
});

export const ocpPricer = exercise({
  id: 'design-ocp-pricer',
  title: 'Новая скидка без правки ядра',
  level: 'M',
  starter: `
// Корзина: [{ price, qty }]. Сумма = Σ price·qty. Скидки — это ПРАВИЛА, ядро их не знает.
//   rule = { name, apply(total, cart) -> новая сумма }
//   createPricer()      — { addRule(rule), price(cart) }; правила применяются в порядке добавления
//   price(cart)         — { total, applied }: итоговая сумма (не ниже 0) и имена правил, которые изменили сумму
//   percentOff(p, min)  — правило «p% скидки, если текущая сумма >= min» (name: 'percentOff')
//   fixedOff(amount)    — правило «минус amount» (name: 'fixedOff')
// Нужно, чтобы новое правило (например, бесплатная доставка) добавлялось СНАРУЖИ, без правок createPricer.
function createPricer() {
  return {
    addRule(rule) {},
    price(cart) {
      return null;
    },
  };
}

function percentOff(p, min) {
  return null;
}

function fixedOff(amount) {
  return null;
}
`,
  solution: `
function createPricer() {
  const rules = [];
  return {
    addRule(rule) {
      rules.push(rule);
    },
    price(cart) {
      let total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
      const applied = [];
      for (const rule of rules) {
        const next = rule.apply(total, cart);
        if (next !== total) applied.push(rule.name);
        total = next;
      }
      return { total: Math.max(0, total), applied };
    },
  };
}

function percentOff(p, min = 0) {
  return {
    name: 'percentOff',
    apply: (total) => (total >= min ? total * (1 - p / 100) : total),
  };
}

function fixedOff(amount) {
  return { name: 'fixedOff', apply: (total) => total - amount };
}
`,
  tests: `
const cart = [{ price: 100, qty: 2 }, { price: 50, qty: 1 }];

it('без правил — просто сумма', () => {
  expect(createPricer().price(cart)).toEqual({ total: 250, applied: [] });
  expect(createPricer().price([])).toEqual({ total: 0, applied: [] });
});

it('percentOff учитывает порог', () => {
  const p = createPricer();
  p.addRule(percentOff(10, 200));
  expect(p.price(cart)).toEqual({ total: 225, applied: ['percentOff'] });
  expect(p.price([{ price: 100, qty: 1 }])).toEqual({ total: 100, applied: [] });
});

it('правила применяются по порядку добавления к текущей сумме', () => {
  const a = createPricer();
  a.addRule(percentOff(10, 0));
  a.addRule(fixedOff(30));
  expect(a.price(cart).total).toBe(195);
  const b = createPricer();
  b.addRule(fixedOff(30));
  b.addRule(percentOff(10, 0));
  expect(b.price(cart).total).toBe(198);
});

it('порог для percentOff считается от текущей, а не от исходной суммы', () => {
  const p = createPricer();
  p.addRule(fixedOff(100));
  p.addRule(percentOff(50, 200));
  expect(p.price(cart)).toEqual({ total: 150, applied: ['fixedOff'] });
});

it('сумма не уходит ниже нуля', () => {
  const p = createPricer();
  p.addRule(fixedOff(1000));
  expect(p.price(cart).total).toBe(0);
});

it('собственное правило, написанное снаружи, работает без правок ядра', () => {
  const p = createPricer();
  const bulk = {
    name: 'bulk',
    apply: (total, c) => (c.reduce((n, i) => n + i.qty, 0) >= 3 ? total - 20 : total),
  };
  p.addRule(bulk);
  expect(p.price(cart)).toEqual({ total: 230, applied: ['bulk'] });
  expect(p.price([{ price: 10, qty: 1 }])).toEqual({ total: 10, applied: [] });
});

it('разные экземпляры не делят правила', () => {
  const a = createPricer();
  const b = createPricer();
  a.addRule(fixedOff(50));
  expect(b.price(cart).total).toBe(250);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что болит', text: 'Первая версия — функция `price` с цепочкой `if (promo === \'NY\') ...`. Каждая акция — правка ядра: можно сломать соседние, надо перетестировать всё, конфликты в git. Принцип Open/Closed: расширяем добавлением нового кода, а не правкой старого.' },
      { title: 'Контракт правила', text: 'Правило — объект `{ name, apply(total, cart) }`. Ядро знает только этот контракт: «получи сумму и корзину, верни новую сумму». Какие бывают правила, ядру безразлично.', code: `const next = rule.apply(total, cart);\nif (next !== total) applied.push(rule.name);` },
      { title: 'Порядок и текущая сумма', text: 'Правила применяются последовательно, каждое видит результат предыдущих. Поэтому «10% потом −30» и «−30 потом 10%» дают разные суммы — это осознанное поведение, его фиксируют тестом.' },
      { title: 'Фабрики правил', text: '`percentOff` и `fixedOff` — функции, возвращающие правила. Это обычная замена иерархии классов: функция с параметрами возвращает объект с нужным поведением.', code: `const percentOff = (p, min = 0) => ({\n  name: 'percentOff',\n  apply: (total) => (total >= min ? total * (1 - p / 100) : total),\n});` },
    ],
    mistakes: [
      'Хранить массив правил на уровне модуля: два экземпляра начнут делить скидки (последний тест).',
      'Считать порог от исходной суммы: правила перестают быть независимыми и порядок теряет смысл.',
      'Не ограничить снизу: большая фиксированная скидка даёт отрицательную цену.',
      'Заводить в ядре `switch` по `rule.name`: это возвращает проблему, от которой уходили.',
    ],
  },
  hints: [
    'Внутри `createPricer` заведи массив `rules` и отдай `addRule`, который просто добавляет в него.',
    'В `price` начни с суммы корзины и в цикле `total = rule.apply(total, cart)`.',
    'Имя правила в `applied` записывай только если сумма изменилась: сравни до и после.',
  ],
});

export const dipService = exercise({
  id: 'design-dip-service',
  title: '🔧 Внедрение зависимостей: сервис пользователей с кэшем',
  level: 'S',
  starter: `
// createUserService({ http, storage, now }) — сервис, который НЕ знает про fetch, localStorage и Date.
// Всё нужное приходит снаружи (Dependency Inversion): в приложении — настоящие, в тестах — фейки.
//   http.get(url)         -> Promise<данные>
//   storage.get(key)      -> значение или undefined;  storage.set(key, value)
//   now()                 -> текущее время в мс
// getUser(id):
//   - запрашивает http.get('/users/' + id);
//   - ответ кладёт в storage под ключом 'user:' + id вместе с временем: { value, at };
//   - если в storage есть запись младше 60 000 мс — возвращает её БЕЗ запроса;
//   - при ошибке запроса ошибка пробрасывается и в кэш ничего не попадает;
//   - два одновременных getUser с одним id делают ОДИН запрос.
function createUserService({ http, storage, now }) {
  return {
    async getUser(id) {
      return null;
    },
  };
}
`,
  solution: `
function createUserService({ http, storage, now }) {
  const TTL = 60000;
  const inflight = new Map();
  return {
    async getUser(id) {
      const key = 'user:' + id;
      const hit = storage.get(key);
      if (hit && now() - hit.at < TTL) return hit.value;
      if (inflight.has(key)) return inflight.get(key);
      const request = http
        .get('/users/' + id)
        .then((value) => {
          storage.set(key, { value, at: now() });
          return value;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, request);
      return request;
    },
  };
}
`,
  tests: `
function makeDeps(responses = {}) {
  const store = new Map();
  let time = 1000;
  const calls = [];
  return {
    calls,
    store,
    advance: (ms) => { time += ms; },
    http: {
      get: (url) => {
        calls.push(url);
        const r = responses[url];
        return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
      },
    },
    storage: { get: (k) => store.get(k), set: (k, v) => store.set(k, v) },
    now: () => time,
  };
}

it('первый вызов идёт в сеть и кладёт ответ в хранилище', async () => {
  const d = makeDeps({ '/users/1': { name: 'Анна' } });
  const s = createUserService(d);
  expect(await s.getUser(1)).toEqual({ name: 'Анна' });
  expect(d.calls).toEqual(['/users/1']);
  expect(d.store.get('user:1')).toEqual({ value: { name: 'Анна' }, at: 1000 });
});

it('повторный вызов в пределах минуты берёт из кэша', async () => {
  const d = makeDeps({ '/users/1': { name: 'Анна' } });
  const s = createUserService(d);
  await s.getUser(1);
  d.advance(59999);
  expect(await s.getUser(1)).toEqual({ name: 'Анна' });
  expect(d.calls).toHaveLength(1);
});

it('после минуты запись устаревает и запрашивается заново', async () => {
  const d = makeDeps({ '/users/1': { name: 'Анна' } });
  const s = createUserService(d);
  await s.getUser(1);
  d.advance(60000);
  await s.getUser(1);
  expect(d.calls).toHaveLength(2);
});

it('разные id кэшируются отдельно', async () => {
  const d = makeDeps({ '/users/1': { n: 1 }, '/users/2': { n: 2 } });
  const s = createUserService(d);
  expect(await s.getUser(1)).toEqual({ n: 1 });
  expect(await s.getUser(2)).toEqual({ n: 2 });
  expect(d.calls).toEqual(['/users/1', '/users/2']);
});

it('ошибка пробрасывается и не кэшируется', async () => {
  const d = makeDeps({ '/users/1': new Error('500') });
  const s = createUserService(d);
  await expect(s.getUser(1)).rejects.toThrow('500');
  expect(d.store.size).toBe(0);
  await expect(s.getUser(1)).rejects.toThrow('500');
  expect(d.calls).toHaveLength(2);
});

it('одновременные вызовы делают один запрос', async () => {
  const d = makeDeps({ '/users/1': { name: 'Анна' } });
  const s = createUserService(d);
  const [a, b] = await Promise.all([s.getUser(1), s.getUser(1)]);
  expect(a).toEqual(b);
  expect(d.calls).toHaveLength(1);
});

it('после неудачи «в полёте» новый вызов делает новый запрос', async () => {
  const d = makeDeps({ '/users/1': new Error('boom') });
  const s = createUserService(d);
  await Promise.allSettled([s.getUser(1), s.getUser(1)]);
  expect(d.calls).toHaveLength(1);
  await s.getUser(1).catch(() => {});
  expect(d.calls).toHaveLength(2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что мешает тестировать', text: 'Сервис, который внутри зовёт `fetch`, `localStorage.getItem` и `Date.now()`, не проверить без сети, браузера и реального времени. Зависимость от конкретики делает код хрупким. Принцип инверсии зависимостей: верхний уровень зависит от **контракта** (`get`, `set`, `now`), а не от реализации.' },
      { title: 'Зависимости — аргументы', text: 'Фабрика принимает объект зависимостей. В приложении передают настоящие (`fetch`-обёртку, `localStorage`), в тесте — фейки в десять строк, которыми управляет тест, например часами: `advance(60000)`.', code: `function createUserService({ http, storage, now }) { ... }` },
      { title: 'Кэш с временем жизни', text: 'В хранилище кладём `{ value, at }`. Запись свежая, если `now() - at < 60000`. Граница строгая: ровно через минуту уже устарело.', code: `if (hit && now() - hit.at < TTL) return hit.value;` },
      { title: 'Один запрос на всех', text: 'Пока запрос идёт, храним его промис в `Map`. Второй вызов с тем же ключом получает тот же промис. Из `Map` запись убираем в `finally`, и успех, и ошибка освобождают место. Ошибку не кэшируем: `storage.set` вызывается только в ветке успеха.', code: `inflight.set(key, request);\n...\n.finally(() => inflight.delete(key));` },
    ],
    mistakes: [
      'Обращаться к `Date.now()` или `localStorage` напрямую: тест уже не управляет временем и не изолирован.',
      'Кэшировать ошибку: временный сбой станет постоянным на минуту.',
      'Забыть удалять запись «в полёте» после ответа: все дальнейшие вызовы получат один и тот же старый промис.',
      'Сравнивать `<=` вместо `<`: запись живёт на миллисекунду дольше договорённого.',
    ],
  },
  hints: [
    'Сначала проверь хранилище: запись есть и `now() - at < 60000` → верни `value` без запроса.',
    'Заведи `Map` «ключ → промис»; если запрос по ключу уже идёт, верни его же.',
    'Кладя в хранилище, сохраняй `{ value, at: now() }`; убирать запись из `Map` удобно в `finally`.',
  ],
});
