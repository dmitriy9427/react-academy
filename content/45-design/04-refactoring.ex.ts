import { exercise, quiz } from '../../src/data/types';

export const smellsQuiz = quiz({
  id: 'design-smells-quiz',
  level: 'M',
  question: 'Какой запах кода (code smell) здесь лучше всего описывает проблему?',
  code: `function Report({ user, orders }) {
  // 1. Считаем итоги
  let total = 0;
  for (const o of orders) total += o.sum;
  // 2. Форматируем
  const label = user.profile.address.city + ', ' + user.profile.address.street;
  // 3. Скидка для постоянных клиентов
  if (user.type === 'vip' && total > 5000) total *= 0.9;
  else if (user.type === 'vip' && total > 1000) total *= 0.95;
  // ...ещё 200 строк разметки и ещё 6 useState
}`,
  options: [
    { text: 'Long Function / God Component: один блок делает расчёты, форматирование и отображение', correct: true, explain: 'Несколько причин меняться в одном месте. Лечится выделением функций (Extract Function) и хука для расчётов.' },
    { text: 'Primitive Obsession: все данные — строки и числа', explain: 'Признак есть (`user.type === \'vip\'`), но главная проблема — размер и смешение ответственностей.' },
    { text: 'Shotgun Surgery: одна правка требует изменений во многих файлах', explain: 'Здесь всё в одном месте; Shotgun Surgery — это противоположность (изменение размазано по коду).' },
    { text: 'Dead Code: часть строк никогда не выполняется', explain: 'Ничто в фрагменте не указывает на недостижимый код.' },
  ],
});

export const safeStepsQuiz = quiz({
  id: 'design-safe-steps-quiz',
  level: 'M',
  question: 'Какие приёмы делают рефакторинг легаси безопасным? (несколько ответов)',
  options: [
    { text: 'Сначала зафиксировать текущее поведение характеризационными тестами, затем менять структуру', correct: true, explain: 'Характеризационный тест записывает, что код делает сейчас, а не что «должен». Если после шага вывод тот же — поведение сохранено.' },
    { text: 'Делать мелкие шаги и запускать тесты после каждого; коммитить рефакторинг отдельно от новой фичи', correct: true, explain: 'Мелкий шаг легко откатить, а при падении ясно, какое изменение виновато. Смешанный коммит делает ревью и откат невозможными.' },
    { text: 'Заменять систему постепенно (strangler): новый код обслуживает часть маршрутов, старый — остальные', correct: true, explain: 'Переключение по частям и сравнение результатов в «теневом» режиме снижают риск по сравнению с полной переписью.' },
    { text: 'Заодно «починить» очевидные баги, которые встретились по пути', explain: 'Исправление поведения в рефакторинге смешивает два вида изменений. Баг заводят отдельной задачей и чинят отдельным коммитом с тестом.' },
  ],
});

export const characterize = exercise({
  id: 'design-characterize',
  title: '🔧 Мини-golden master: запись и сверка поведения',
  level: 'S',
  starter: `
// Инструмент характеризационных тестов.
//
// grid(...lists) — декартово произведение: grid([1, 2], ['a']) -> [[1, 'a'], [2, 'a']]
//                  (порядок: первый список меняется медленнее всего); без аргументов -> [[]]
//
// record(fn, argLists) — для каждого набора аргументов вызывает fn(...args) и записывает
//                        { args, result }, где result = { value } либо { error: message } (если fn бросила)
//
// compare(fn, snapshot) — заново вызывает fn на записанных args и возвращает массив различий
//                         { index, args, expected, actual } (expected/actual — это result-объекты);
//                         пустой массив — поведение сохранено. Сравнение по JSON.stringify.
function grid(...lists) {
  return null;
}

function record(fn, argLists) {
  return null;
}

function compare(fn, snapshot) {
  return null;
}
`,
  solution: `
function grid(...lists) {
  return lists.reduce(
    (acc, list) => acc.flatMap((prefix) => list.map((item) => [...prefix, item])),
    [[]],
  );
}

function run(fn, args) {
  try {
    return { value: fn(...args) };
  } catch (e) {
    return { error: e.message };
  }
}

function record(fn, argLists) {
  return argLists.map((args) => ({ args, result: run(fn, args) }));
}

function compare(fn, snapshot) {
  const diffs = [];
  snapshot.forEach(({ args, result }, index) => {
    const actual = run(fn, args);
    if (JSON.stringify(actual) !== JSON.stringify(result)) {
      diffs.push({ index, args, expected: result, actual });
    }
  });
  return diffs;
}
`,
  tests: `
const legacy = (a, b) => {
  if (b === 0) throw new Error('деление на ноль');
  return Math.floor(a / b);
};

it('grid строит декартово произведение', () => {
  expect(grid([1, 2], ['a', 'b'])).toEqual([[1, 'a'], [1, 'b'], [2, 'a'], [2, 'b']]);
  expect(grid([1])).toEqual([[1]]);
  expect(grid()).toEqual([[]]);
  expect(grid([1, 2], [])).toEqual([]);
});

it('record записывает значения и ошибки', () => {
  const snap = record(legacy, [[7, 2], [1, 0]]);
  expect(snap).toEqual([
    { args: [7, 2], result: { value: 3 } },
    { args: [1, 0], result: { error: 'деление на ноль' } },
  ]);
});

it('compare для неизменённой функции возвращает []', () => {
  const snap = record(legacy, grid([0, 5, 9], [1, 2, 0]));
  expect(snap).toHaveLength(9);
  expect(compare(legacy, snap)).toEqual([]);
});

it('compare находит изменение значения', () => {
  const snap = record(legacy, [[7, 2], [8, 2]]);
  const changed = (a, b) => (a === 7 ? 4 : legacy(a, b));
  const diffs = compare(changed, snap);
  expect(diffs).toEqual([
    { index: 0, args: [7, 2], expected: { value: 3 }, actual: { value: 4 } },
  ]);
});

it('compare находит исчезнувшую ошибку', () => {
  const snap = record(legacy, [[1, 0]]);
  const diffs = compare(() => 0, snap);
  expect(diffs).toHaveLength(1);
  expect(diffs[0].expected).toEqual({ error: 'деление на ноль' });
  expect(diffs[0].actual).toEqual({ value: 0 });
});

it('compare находит появившуюся ошибку', () => {
  const snap = record(() => 1, [[1]]);
  const diffs = compare(() => { throw new Error('упало'); }, snap);
  expect(diffs[0].actual).toEqual({ error: 'упало' });
});

it('сохранённый снимок можно сериализовать и вернуть', () => {
  const snap = JSON.parse(JSON.stringify(record(legacy, [[10, 3]])));
  expect(compare(legacy, snap)).toEqual([]);
});

it('функция вызывается с распакованными аргументами', () => {
  const seen = [];
  record((...a) => seen.push(a), [[1, 2, 3], []]);
  expect(seen).toEqual([[1, 2, 3], []]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем фиксировать поведение', text: 'Легаси без тестов: никто не знает, какие странности код «обещает» пользователям. Прежде чем что-то менять, записываем **текущие** ответы на набор входов (golden master / snapshot). После каждого мелкого шага сверяем: если записи совпали — поведение сохранено.' },
      { title: 'Перебор входов', text: '`grid` строит все комбинации значений. Берём граничные: ноль, на границе порога, чуть выше, отрицательное, пустое. Баги живут на краях.', code: `lists.reduce((acc, list) => acc.flatMap((p) => list.map((x) => [...p, x])), [[]])` },
      { title: 'Ошибка — тоже поведение', text: 'Если функция бросает исключение, это часть её поведения и записывается как `{ error }`. Иначе рефакторинг, «починивший» исключение, пройдёт мимо проверки.' },
      { title: 'Сверка', text: '`compare` повторно вызывает функцию и сравнивает результат с записью. JSON-сравнение достаточно для данных; снимок можно сохранить в файл и положить в репозиторий.' },
    ],
    mistakes: [
      'Записывать то, что код «должен» возвращать: характеризационный тест фиксирует **как есть**, включая странности.',
      'Брать мало входов или только «типичные»: граничные случаи не попадают в снимок.',
      'Не записывать исключения: рефакторинг незаметно меняет контракт ошибок.',
      'Использовать недетерминированный вход (`Date.now()`, случайность) без подмены: снимок не воспроизводится.',
    ],
  },
  hints: [
    '`grid` — свёртка по спискам: для каждого префикса добавь каждый элемент очередного списка.',
    'Вынеси общую функцию `run(fn, args)`, которая возвращает `{ value }` или `{ error }`.',
    'В `compare` сравнивай `JSON.stringify` двух result-объектов.',
  ],
});

export const refactorThenExtend = exercise({
  id: 'design-refactor-extend',
  title: 'Рефакторинг под защитой тестов и новая фича',
  level: 'M',
  starter: `
// Легаси-функция расчёта цены заказа. Тесты ниже делятся на две группы:
//  1) «закреплённое поведение» — проходят уже сейчас и должны остаться зелёными (даже странности);
//  2) новая фича: промокод order.promo === 'MINUS500' вычитает 500 после скидки клиента, но не меньше 0;
//     неизвестный промокод игнорируется. Доставка (+300, если итог после скидок и промокода < 3000) считается ПОСЛЕ промокода.
//
// Сначала расчистите код (выделите шаги: подытог, скидка, промокод, доставка), потом добавьте промокод.
function price(order) {
  var t = 0;
  for (var i = 0; i < order.items.length; i++) {
    t = t + order.items[i].price * order.items[i].qty;
  }
  if (order.customer.type == 'vip') {
    t = t - t * 0.1;
  } else if (order.customer.type == 'regular') {
    if (t > 5000) t = t - t * 0.05;
  }
  if (t < 3000) {
    t = t + 300;
  }
  return Math.round(t * 100) / 100;
}
`,
  solution: `
const subtotal = (items) => items.reduce((sum, i) => sum + i.price * i.qty, 0);

function customerDiscount(type, amount) {
  if (type === 'vip') return amount * 0.1;
  if (type === 'regular' && amount > 5000) return amount * 0.05;
  return 0;
}

const promos = {
  MINUS500: (amount) => Math.max(0, amount - 500),
};

const applyPromo = (code, amount) => (promos[code] ? promos[code](amount) : amount);

const withShipping = (amount) => (amount < 3000 ? amount + 300 : amount);

const round2 = (x) => Math.round(x * 100) / 100;

function price(order) {
  const sub = subtotal(order.items);
  const discounted = sub - customerDiscount(order.customer.type, sub);
  return round2(withShipping(applyPromo(order.promo, discounted)));
}
`,
  tests: `
const order = (items, type = 'guest', promo) => ({
  items: items.map(([price, qty]) => ({ price, qty })),
  customer: { type },
  promo,
});

describe('закреплённое поведение', () => {
  it('пустой заказ стоит только доставку', () => {
    expect(price(order([]))).toBe(300);
  });

  it('гость: без скидки, доставка ниже 3000', () => {
    expect(price(order([[1000, 2]]))).toBe(2300);
    expect(price(order([[3000, 1]]))).toBe(3000);
    expect(price(order([[2999.99, 1]]))).toBe(3299.99);
  });

  it('vip: скидка 10%, доставка считается после скидки', () => {
    expect(price(order([[1000, 3]], 'vip'))).toBe(3000);
    expect(price(order([[3000, 1]], 'vip'))).toBe(3000);
    expect(price(order([[3300, 1]], 'vip'))).toBe(3270);
  });

  it('vip: 3200 даёт 2880 и платную доставку', () => {
    expect(price(order([[3200, 1]], 'vip'))).toBe(3180);
  });

  it('regular: скидка 5% только строго выше 5000', () => {
    expect(price(order([[5000, 1]], 'regular'))).toBe(5000);
    expect(price(order([[5001, 1]], 'regular'))).toBe(4750.95);
    expect(price(order([[4000, 1]], 'regular'))).toBe(4000);
  });

  it('неизвестный тип клиента — как гость', () => {
    expect(price(order([[1000, 1]], 'student'))).toBe(1300);
  });

  it('округление до копеек', () => {
    expect(price(order([[333.33, 3]], 'vip'))).toBe(1199.99);
  });
});

describe('новая фича: промокод', () => {
  it('MINUS500 вычитает 500 после скидки клиента', () => {
    expect(price(order([[4000, 1]], 'guest', 'MINUS500'))).toBe(3500);
    expect(price(order([[4000, 1]], 'vip', 'MINUS500'))).toBe(3100);
  });

  it('доставка считается после промокода', () => {
    expect(price(order([[3200, 1]], 'guest', 'MINUS500'))).toBe(3000);
    expect(price(order([[3400, 1]], 'guest', 'MINUS500'))).toBe(2900 + 300);
  });

  it('итог не уходит ниже нуля (остаётся только доставка)', () => {
    expect(price(order([[100, 1]], 'guest', 'MINUS500'))).toBe(300);
  });

  it('неизвестный промокод игнорируется', () => {
    expect(price(order([[1000, 1]], 'guest', 'FREE'))).toBe(1300);
    expect(price(order([[1000, 1]], 'guest', undefined))).toBe(1300);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Порядок работ', text: 'Рефакторинг (меняем структуру, поведение то же) и новая фича (меняем поведение) — разные виды работы. Сначала приводим код в порядок под защитой тестов закреплённого поведения, затем добавляем промокод. В реальном репозитории это два коммита.' },
      { title: 'Extract Function', text: 'Каждый шаг расчёта получает имя: подытог, скидка клиента, доставка, округление. Сначала выносим как есть, **вместе со странностями** (`regular` получает скидку только строго выше 5000, неизвестный тип — без скидки). После каждого выноса прогоняем тесты.', code: `const withShipping = (amount) => (amount < 3000 ? amount + 300 : amount);` },
      { title: 'Таблица вместо цепочки if', text: 'Промокоды — таблица «код → функция». Новый промокод добавляется записью, ядро не меняется (OCP из 45/01). Неизвестный код — `promos[code]` равно `undefined`, сумма проходит без изменений.', code: `const applyPromo = (code, amount) => (promos[code] ? promos[code](amount) : amount);` },
      { title: 'Порядок шагов — часть контракта', text: 'Скидка → промокод → доставка. Перестановка даёт другие числа: например, доставка до промокода делает заказ в 3200 с промокодом дороже на 300. Именно такие тесты ловят неверный порядок.' },
    ],
    mistakes: [
      'Править поведение по ходу рефакторинга («здесь же очевидная ошибка»): потеряна гарантия, что структура поменялась без последствий.',
      'Прогонять тесты только в конце: при падении неясно, какой из десяти шагов виноват.',
      'Заменить `>` на `>=` «для красоты»: граничный тест 5000 сразу покажет.',
      'Считать доставку до промокода или до скидки: сумма порога меняется.',
    ],
  },
  hints: [
    'Сначала выдели `subtotal`, `customerDiscount`, `withShipping`, `round2` — тесты первой группы должны оставаться зелёными.',
    'Промокод применяется к сумме после скидки клиента и до доставки.',
    'Оформи промокоды таблицей `{ MINUS500: (amount) => Math.max(0, amount - 500) }`.',
  ],
});

export const strangler = exercise({
  id: 'design-strangler',
  title: '🔧 Strangler: постепенная замена старого модуля',
  level: 'S',
  starter: `
// createStrangler({ legacy, modern, useModern, shadow, onMismatch, fallback }) -> объект с теми же методами, что у legacy.
//   legacy, modern — объекты с функциями (синхронными); у modern могут быть не все методы
//   useModern(method, args) -> boolean — если true И у modern есть такой метод, вызываем modern
//   иначе вызываем legacy; если при этом shadow === true и у modern есть метод,
//     то дополнительно вызываем modern (его исключения гасим) и сравниваем результат с legacy
//     по JSON.stringify; при расхождении (или если modern бросил) — onMismatch({ method, args, legacy, modern })
//     (modern — это значение, либо { error: message } при исключении). Вернуть всегда результат legacy.
//   fallback === true: если modern (как основной) бросил — вызвать legacy и вернуть его результат,
//     а ошибку не пробрасывать. Без fallback ошибка пробрасывается.
function createStrangler(options) {
  return null;
}
`,
  solution: `
function createStrangler({ legacy, modern, useModern = () => false, shadow = false, onMismatch = () => {}, fallback = false }) {
  const result = {};
  for (const method of Object.keys(legacy)) {
    if (typeof legacy[method] !== 'function') continue;
    result[method] = (...args) => {
      const hasModern = typeof modern[method] === 'function';
      if (hasModern && useModern(method, args)) {
        if (!fallback) return modern[method](...args);
        try {
          return modern[method](...args);
        } catch {
          return legacy[method](...args);
        }
      }
      const expected = legacy[method](...args);
      if (shadow && hasModern) {
        let actual;
        try {
          actual = modern[method](...args);
        } catch (e) {
          actual = { error: e.message };
        }
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
          onMismatch({ method, args, legacy: expected, modern: actual });
        }
      }
      return expected;
    };
  }
  return result;
}
`,
  tests: `
const legacy = {
  double: (x) => x * 2,
  greet: (name) => 'Привет, ' + name,
  version: () => 1,
};

it('по умолчанию всё идёт в legacy', () => {
  const modern = { double: () => { throw new Error('не должен вызываться'); } };
  const s = createStrangler({ legacy, modern });
  expect(s.double(4)).toBe(8);
  expect(s.greet('Аня')).toBe('Привет, Аня');
});

it('useModern переключает отдельные методы', () => {
  const modern = { double: (x) => x + x, greet: () => 'новый' };
  const s = createStrangler({ legacy, modern, useModern: (m) => m === 'greet' });
  expect(s.greet('Аня')).toBe('новый');
  expect(s.double(5)).toBe(10);
});

it('useModern получает метод и аргументы', () => {
  const seen = [];
  const s = createStrangler({
    legacy, modern: { double: (x) => x * 2 },
    useModern: (method, args) => { seen.push([method, args]); return false; },
  });
  s.double(3);
  expect(seen).toEqual([['double', [3]]]);
});

it('если у modern нет метода, всегда legacy', () => {
  const s = createStrangler({ legacy, modern: {}, useModern: () => true });
  expect(s.version()).toBe(1);
});

it('shadow: возвращает legacy, а расхождение сообщает', () => {
  const mismatches = [];
  const modern = { double: (x) => x * 2 + 1 };
  const s = createStrangler({ legacy, modern, shadow: true, onMismatch: (m) => mismatches.push(m) });
  expect(s.double(5)).toBe(10);
  expect(mismatches).toEqual([{ method: 'double', args: [5], legacy: 10, modern: 11 }]);
});

it('shadow без расхождения молчит', () => {
  const mismatches = [];
  const s = createStrangler({
    legacy, modern: { double: (x) => x * 2 }, shadow: true, onMismatch: (m) => mismatches.push(m),
  });
  s.double(2);
  expect(mismatches).toEqual([]);
});

it('shadow: исключение modern не ломает вызов и сообщается как расхождение', () => {
  const mismatches = [];
  const modern = { double: () => { throw new Error('баг'); } };
  const s = createStrangler({ legacy, modern, shadow: true, onMismatch: (m) => mismatches.push(m) });
  expect(s.double(2)).toBe(4);
  expect(mismatches[0].modern).toEqual({ error: 'баг' });
});

it('shadow не вызывает modern, если включена modern-ветка', () => {
  let calls = 0;
  const modern = { double: (x) => { calls++; return x * 2; } };
  const s = createStrangler({ legacy, modern, useModern: () => true, shadow: true });
  s.double(1);
  expect(calls).toBe(1);
});

it('без fallback ошибка modern пробрасывается', () => {
  const modern = { double: () => { throw new Error('упал'); } };
  const s = createStrangler({ legacy, modern, useModern: () => true });
  expect(() => s.double(1)).toThrow('упал');
});

it('fallback: при ошибке modern отвечает legacy', () => {
  const modern = { double: () => { throw new Error('упал'); } };
  const s = createStrangler({ legacy, modern, useModern: () => true, fallback: true });
  expect(s.double(7)).toBe(14);
});

it('контракт сохраняется: у результата те же методы, что у legacy', () => {
  const s = createStrangler({ legacy, modern: {} });
  expect(Object.keys(s).sort()).toEqual(['double', 'greet', 'version']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея Strangler Fig', text: 'Переписывать систему целиком опасно: годы работы, ноль ценности до конца, множество новых багов. Вместо этого вокруг старой системы вырастает новая: фасад направляет часть вызовов в новый код, остальное — в старый. Когда старый код больше не вызывается, его удаляют.' },
      { title: 'Фасад с тем же интерфейсом', text: 'Потребители видят прежние методы. Для каждого метода фасад решает, куда идти. `useModern(method, args)` — это «флаг»: его можно включать по методу, по проценту пользователей, по окружению.', code: `if (hasModern && useModern(method, args)) { ... }` },
      { title: 'Теневой режим', text: 'До переключения запускаем новый код **рядом**: пользователь получает ответ старого, а расхождения уходят в лог. Так находят отличия на реальных данных без риска. Исключение нового кода гасится и считается расхождением.', code: `if (JSON.stringify(actual) !== JSON.stringify(expected)) onMismatch({ ... });` },
      { title: 'Аварийный возврат', text: 'После переключения полезен `fallback`: если новый код падает, отвечает старый. Это временная страховка, а не постоянная схема: при ошибках в логе причину нужно чинить.' },
    ],
    mistakes: [
      'Менять сигнатуру методов в фасаде: потребителям приходится переписываться, и смысл постепенности теряется.',
      'Запускать новый код в теневом режиме и возвращать его результат: «тень» должна быть безопасной.',
      'Не гасить исключения новой ветки в shadow: баг в черновике ломает пользователей.',
      'Оставить фасад и старый код навсегда: временная конструкция должна иметь срок удаления.',
    ],
  },
  hints: [
    'Пройди по `Object.keys(legacy)` и для каждой функции создай обёртку.',
    'Сначала реализуй ветку `useModern`, потом `shadow`, затем `fallback`.',
    'Для shadow: вызови legacy, затем `try { modern(...) } catch (e) { { error: e.message } }`, сравни `JSON.stringify`.',
  ],
});
