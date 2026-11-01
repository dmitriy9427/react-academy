import { exercise, quiz } from '../../src/data/types';

export const moneyQuiz = quiz({
  id: 'sd-store-money-quiz',
  level: 'J',
  question: 'Как хранить и считать цены в корзине интернет-магазина? (несколько ответов)',
  options: [
    { text: 'Хранить деньги целым числом минимальных единиц (копейки, центы) и округлять в одном известном месте', correct: true, explain: 'Целые числа не копят ошибку: `0.1 + 0.2 !== 0.3` в числах с плавающей точкой.' },
    { text: 'Итоговую сумму и скидки считать на сервере; клиентский расчёт — только для показа', correct: true, explain: 'Клиенту верить нельзя: цену можно подменить в запросе. Сервер пересчитывает заказ из идентификаторов и количества.' },
    { text: 'Хранить цены строками «12.99 ₽» и складывать их через `parseFloat`', explain: 'Потеря точности и зависимость от формата; форматирование — только на выводе (`Intl.NumberFormat`).' },
    { text: 'Считать корзину только в `localStorage`, сервер о ней не знать', explain: 'Корзина пропадёт при смене устройства, а цены и остатки устареют. Для гостей локальное хранение допустимо, но после входа корзины сливают.' },
  ],
});

export const dashboardQuiz = quiz({
  id: 'sd-dashboard-quiz',
  level: 'M',
  question: 'Дашборд с 12 виджетами показывает метрики, которые обновляются раз в несколько секунд. Какая стратегия обновления разумна?',
  options: [
    { text: 'Каждый виджет запрашивает свои данные независимо и показывает собственные загрузку и ошибку; опрос приостанавливается, когда вкладка скрыта (`visibilitychange`), а рост интервала при ошибках защищает сервер', correct: true, explain: 'Один упавший виджет не ломает остальные, а скрытая вкладка не жжёт трафик и батарею.' },
    { text: 'Один общий запрос «всё сразу» раз в секунду для всех виджетов', explain: 'Тяжёлый запрос, одна ошибка роняет весь экран, а редкие метрики обновляются зря.' },
    { text: 'Перерисовывать весь дашборд при любом новом значении любого виджета', explain: 'Обновления должны затрагивать только свой виджет: состояние живёт рядом с виджетом или в нормализованном хранилище.' },
    { text: 'Опрашивать всех подряд без ограничений: серверу всё равно', explain: 'Тысячи пользователей по 12 запросов в секунду — это нагрузка; нужны разные интервалы, кэш, а для частых данных — SSE/WebSocket.' },
  ],
});

export const cartExercise = exercise({
  id: 'sd-cart-total',
  title: 'Итог корзины: целые деньги, скидка, доставка',
  level: 'J',
  starter: `
// cartTotal(items, options) -> { subtotal, discount, shipping, total }, все суммы — целые копейки.
//   items — [{ price, qty }] (price в копейках за штуку);
//   options.promoPercent — скидка в процентах от subtotal (0 по умолчанию), округляется вниз до копейки;
//   options.freeShippingFrom — порог (в копейках) суммы после скидки, с которого доставка бесплатна;
//   options.shippingFee — стоимость доставки ниже порога.
//   Пустая корзина: доставка не берётся, всё по нулям.
function cartTotal(items, options = {}) {
  return { subtotal: 0, discount: 0, shipping: 0, total: 0 };
}
`,
  solution: `
function cartTotal(items, options = {}) {
  const { promoPercent = 0, freeShippingFrom = Infinity, shippingFee = 0 } = options;
  const subtotal = items.reduce((sum, it) => sum + it.price * it.qty, 0);
  if (subtotal === 0) return { subtotal: 0, discount: 0, shipping: 0, total: 0 };
  const discount = Math.floor((subtotal * promoPercent) / 100);
  const afterDiscount = subtotal - discount;
  const shipping = afterDiscount >= freeShippingFrom ? 0 : shippingFee;
  return { subtotal, discount, shipping, total: afterDiscount + shipping };
}
`,
  tests: `
it('сумма позиций без скидок и доставки', () => {
  expect(cartTotal([{ price: 1999, qty: 2 }, { price: 500, qty: 1 }])).toEqual({ subtotal: 4498, discount: 0, shipping: 0, total: 4498 });
});

it('скидка в процентах округляется вниз до копейки', () => {
  const r = cartTotal([{ price: 999, qty: 1 }], { promoPercent: 15 });
  expect(r.discount).toBe(149);
  expect(r.total).toBe(850);
});

it('доставка бесплатна от порога суммы после скидки', () => {
  const opts = { freeShippingFrom: 5000, shippingFee: 400 };
  expect(cartTotal([{ price: 4000, qty: 1 }], opts)).toMatchObject({ shipping: 400, total: 4400 });
  expect(cartTotal([{ price: 5000, qty: 1 }], opts)).toMatchObject({ shipping: 0, total: 5000 });
});

it('порог проверяется после скидки', () => {
  const r = cartTotal([{ price: 5500, qty: 1 }], { promoPercent: 20, freeShippingFrom: 5000, shippingFee: 400 });
  expect(r).toEqual({ subtotal: 5500, discount: 1100, shipping: 400, total: 4800 });
});

it('пустая корзина и нулевые количества — всё по нулям, доставка не берётся', () => {
  const opts = { shippingFee: 400 };
  expect(cartTotal([], opts)).toEqual({ subtotal: 0, discount: 0, shipping: 0, total: 0 });
  expect(cartTotal([{ price: 100, qty: 0 }], opts)).toEqual({ subtotal: 0, discount: 0, shipping: 0, total: 0 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Деньги — целые', text: 'Цена хранится в копейках: 19.99 ₽ — это `1999`. Сложение и умножение целых точны, а дробные числа дают `0.1 + 0.2 = 0.30000000000000004`. В рубли переводят только при выводе.' },
      { title: 'Округление в одном месте', text: 'Скидку считаем один раз от общей суммы и округляем вниз (`Math.floor`) — так покупатель не получит лишнюю копейку скидки, а итог всегда целый.', code: `const discount = Math.floor((subtotal * promoPercent) / 100);` },
      { title: 'Порядок правил', text: 'Порог бесплатной доставки проверяется **после** скидки: именно эту сумму платит человек. Порядок правил — часть спецификации, его нужно проговорить на собеседовании.' },
    ],
    mistakes: [
      'Хранить цены дробными числами и округлять в каждой строке: ошибки копятся и итог расходится с серверным.',
      'Брать доставку для пустой корзины: итог будет ненулевым при нуле товаров.',
      'Проверять порог по сумме до скидки: человек видит одну сумму, а правила применяют другую.',
    ],
  },
  hints: [
    'Сумма позиций — `reduce` по `price * qty`.',
    'Скидка: `Math.floor(subtotal * promoPercent / 100)`.',
    'Доставку добавляйте только если `subtotal > 0` и сумма после скидки меньше порога.',
  ],
});

export const positionExercise = exercise({
  id: 'sd-board-position',
  title: 'Trello: позиция карточки между соседями',
  level: 'M',
  starter: `
// Карточки на доске хранят число position, порядок в колонке — сортировка по нему.
// Чтобы переместить карточку, меняем позицию ТОЛЬКО у неё (а не у всех соседей) — это дробные индексы.
// positionFor(positions, index) -> position для карточки, которая встанет на место index
//   в колонке с отсортированными по возрастанию positions (перемещаемой карточки в массиве уже нет):
//   • в пустую колонку (positions пуст) -> 1024;
//   • в начало (index <= 0) -> половина первой позиции;
//   • в конец (index >= длины) -> последняя позиция + 1024;
//   • между соседями -> середина между positions[index - 1] и positions[index].
function positionFor(positions, index) {
  return 0;
}

// needsRebalance(positions, epsilon) -> true, если какие-то две соседние позиции ближе друг к другу, чем epsilon
// (числа с плавающей точкой кончаются: после многих делений пополам середина совпадёт с краем).
function needsRebalance(positions, epsilon) {
  return false;
}
`,
  solution: `
function positionFor(positions, index) {
  if (positions.length === 0) return 1024;
  if (index <= 0) return positions[0] / 2;
  if (index >= positions.length) return positions[positions.length - 1] + 1024;
  return (positions[index - 1] + positions[index]) / 2;
}

function needsRebalance(positions, epsilon) {
  for (let i = 1; i < positions.length; i++) {
    if (positions[i] - positions[i - 1] < epsilon) return true;
  }
  return false;
}
`,
  tests: `
it('пустая колонка', () => {
  expect(positionFor([], 0)).toBe(1024);
});

it('в начало и в конец', () => {
  expect(positionFor([1024, 2048], 0)).toBe(512);
  expect(positionFor([1024, 2048], 2)).toBe(3072);
  expect(positionFor([1024, 2048], 99)).toBe(3072);
  expect(positionFor([1024, 2048], -3)).toBe(512);
});

it('между соседями — середина', () => {
  expect(positionFor([1024, 2048, 4096], 1)).toBe(1536);
  expect(positionFor([1024, 2048, 4096], 2)).toBe(3072);
});

it('перемещение меняет порядок, не трогая остальных', () => {
  const cards = [{ id: 'a', p: 1024 }, { id: 'b', p: 2048 }, { id: 'c', p: 3072 }];
  const rest = cards.filter((c) => c.id !== 'c').map((c) => c.p);
  const moved = { id: 'c', p: positionFor(rest, 0) };
  const order = [moved, ...cards.filter((c) => c.id !== 'c')].sort((x, y) => x.p - y.p).map((c) => c.id);
  expect(order).toEqual(['c', 'a', 'b']);
  expect(cards[0].p).toBe(1024);
});

it('много вставок в одно место сближают позиции: нужна перебалансировка', () => {
  let positions = [1024, 2048];
  for (let i = 0; i < 60; i++) positions = [positions[0], positionFor(positions, 1), positions[1]].sort((a, b) => a - b).slice(0, 2);
  expect(needsRebalance(positions, 1e-6)).toBe(true);
  expect(needsRebalance([1024, 2048, 3072], 1)).toBe(false);
  expect(needsRebalance([], 1)).toBe(false);
  expect(needsRebalance([5], 1)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не индексы 0, 1, 2…', text: 'При перемещении карточки в начало колонки из 500 карточек пришлось бы обновить 500 записей и отправить 500 изменений. Дробная позиция превращает перемещение в **одно** обновление: ставим новое число между соседями.' },
      { title: 'Середина между соседями', text: 'Для вставки в середину берём среднее двух ближайших позиций; для краёв — половину первой или последнюю плюс шаг. Шаг 1024 даёт запас делений пополам.', code: `return (positions[index - 1] + positions[index]) / 2;` },
      { title: 'Перебалансировка', text: 'Если вставлять в одно место много раз, разница уменьшается вдвое каждый раз и когда-нибудь станет меньше точности числа. Тогда колонку один раз перенумеровывают шагом 1024 — это редкая операция. Варианты: Linked List (id предыдущего) или строковые ключи (`fractional-indexing`), которые не кончаются.' },
    ],
    mistakes: [
      'Хранить порядок индексами массива и пересчитывать их все при каждом перемещении.',
      'Забыть, что перемещаемой карточки уже нет в списке соседей: иначе позиция вычисляется относительно неё самой.',
      'Никогда не перебалансировать: после сотни вставок в одно место карточки получат одинаковые позиции.',
    ],
  },
  hints: [
    'Для пустой колонки, начала и конца — отдельные ветки.',
    'Для середины — полусумма `positions[index - 1]` и `positions[index]`.',
    'Перебалансировка нужна, если хоть одна разность соседних меньше `epsilon`.',
  ],
});

export const notifierExercise = exercise({
  id: 'sd-create-notifier',
  title: '🔧 createNotifier: очередь уведомлений (toast)',
  level: 'S',
  starter: `
// Очередь уведомлений. Время передаётся снаружи (now в мс), таймеры не нужны — всё детерминировано.
// createNotifier({ maxVisible, ttl }) -> { push, tick, dismiss, visible, pending }
//   push(note, now) — note = { key, text, level }, level: 'info' | 'error'; возвращает id (1, 2, 3…);
//   • если уведомление с таким key уже показано: счётчик count этого уведомления +1, его срок жизни
//     продлевается (expiresAt = now + ttl), новое не создаётся, возвращается id существующего;
//   • иначе, если показано меньше maxVisible, уведомление показывается: { id, key, text, level, count: 1, expiresAt };
//   • иначе уходит в очередь ожидания (FIFO), но уведомление level 'error' вытесняет самое старое показанное
//     'info' (оно просто удаляется), а если все показанные — error, ждёт в очереди как обычное;
//   tick(now) — убирает показанные уведомления с expiresAt <= now, освободившиеся места занимают ожидающие
//     (expiresAt = now + ttl на момент показа);
//   dismiss(id) — убирает показанное или ожидающее уведомление по id; место занимает следующее ожидающее
//     (его expiresAt = текущее «now», последнее переданное в push или tick, плюс ttl);
//   visible() — массив показанных в порядке показа; pending() — массив ожидающих по порядку.
function createNotifier({ maxVisible, ttl }) {
  return {
    push: () => 0,
    tick: () => {},
    dismiss: () => {},
    visible: () => [],
    pending: () => [],
  };
}
`,
  solution: `
function createNotifier({ maxVisible, ttl }) {
  let nextId = 1;
  let clock = 0;
  let shown = [];
  let waiting = [];

  function fill() {
    while (shown.length < maxVisible && waiting.length > 0) {
      const n = waiting.shift();
      shown.push({ ...n, expiresAt: clock + ttl });
    }
  }

  return {
    push(note, now) {
      clock = now;
      const same = shown.find((n) => n.key === note.key);
      if (same) {
        same.count += 1;
        same.expiresAt = now + ttl;
        return same.id;
      }
      const waitingSame = waiting.find((n) => n.key === note.key);
      if (waitingSame) {
        waitingSame.count += 1;
        return waitingSame.id;
      }
      const item = { id: nextId++, key: note.key, text: note.text, level: note.level, count: 1, expiresAt: 0 };
      if (shown.length < maxVisible) {
        shown.push({ ...item, expiresAt: now + ttl });
      } else if (note.level === 'error') {
        const victim = shown.findIndex((n) => n.level === 'info');
        if (victim >= 0) {
          shown.splice(victim, 1);
          shown.push({ ...item, expiresAt: now + ttl });
        } else {
          waiting.push(item);
        }
      } else {
        waiting.push(item);
      }
      return item.id;
    },
    tick(now) {
      clock = now;
      shown = shown.filter((n) => n.expiresAt > now);
      fill();
    },
    dismiss(id) {
      shown = shown.filter((n) => n.id !== id);
      waiting = waiting.filter((n) => n.id !== id);
      fill();
    },
    visible: () => shown.map((n) => ({ ...n })),
    pending: () => waiting.map((n) => ({ ...n })),
  };
}
`,
  tests: `
const info = (key, text = key) => ({ key, text, level: 'info' });
const error = (key, text = key) => ({ key, text, level: 'error' });

it('показывает до maxVisible, остальные ждут в очереди', () => {
  const n = createNotifier({ maxVisible: 2, ttl: 1000 });
  expect(n.push(info('a'), 0)).toBe(1);
  expect(n.push(info('b'), 0)).toBe(2);
  expect(n.push(info('c'), 0)).toBe(3);
  expect(n.visible().map((x) => x.key)).toEqual(['a', 'b']);
  expect(n.pending().map((x) => x.key)).toEqual(['c']);
});

it('одинаковый key не плодит уведомления, а увеличивает счётчик и продлевает срок', () => {
  const n = createNotifier({ maxVisible: 3, ttl: 1000 });
  const id = n.push(info('save'), 0);
  expect(n.push(info('save'), 400)).toBe(id);
  const [v] = n.visible();
  expect(v).toMatchObject({ id, count: 2, expiresAt: 1400 });
  expect(n.visible().length).toBe(1);
});

it('tick убирает просроченные и пускает ожидающих; срок отсчитывается с момента показа', () => {
  const n = createNotifier({ maxVisible: 1, ttl: 1000 });
  n.push(info('a'), 0);
  n.push(info('b'), 100);
  n.tick(999);
  expect(n.visible().map((x) => x.key)).toEqual(['a']);
  n.tick(1000);
  expect(n.visible().map((x) => x.key)).toEqual(['b']);
  expect(n.visible()[0].expiresAt).toBe(2000);
  expect(n.pending()).toEqual([]);
});

it('error вытесняет самое старое info; если все error — ждёт', () => {
  const n = createNotifier({ maxVisible: 2, ttl: 1000 });
  n.push(info('a'), 0);
  n.push(info('b'), 0);
  n.push(error('e1'), 10);
  expect(n.visible().map((x) => x.key)).toEqual(['b', 'e1']);
  n.push(error('e2'), 20);
  expect(n.visible().map((x) => x.key)).toEqual(['e1', 'e2']);
  n.push(error('e3'), 30);
  expect(n.visible().map((x) => x.key)).toEqual(['e1', 'e2']);
  expect(n.pending().map((x) => x.key)).toEqual(['e3']);
});

it('dismiss убирает показанное и подтягивает ожидающее; убирает и из очереди', () => {
  const n = createNotifier({ maxVisible: 1, ttl: 500 });
  const a = n.push(info('a'), 0);
  const b = n.push(info('b'), 0);
  const c = n.push(info('c'), 0);
  n.dismiss(b);
  expect(n.pending().map((x) => x.key)).toEqual(['c']);
  n.tick(100);
  n.dismiss(a);
  expect(n.visible().map((x) => x.id)).toEqual([c]);
  expect(n.visible()[0].expiresAt).toBe(600);
});

it('повтор ожидающего key увеличивает его счётчик, не создавая дубля', () => {
  const n = createNotifier({ maxVisible: 1, ttl: 1000 });
  n.push(info('a'), 0);
  const id = n.push(info('b'), 0);
  expect(n.push(info('b'), 5)).toBe(id);
  expect(n.pending()).toHaveLength(1);
  expect(n.pending()[0].count).toBe(2);
});

it('возвращаемые массивы — копии: внешние изменения не портят состояние', () => {
  const n = createNotifier({ maxVisible: 2, ttl: 1000 });
  n.push(info('a'), 0);
  n.visible()[0].text = 'hacked';
  n.visible().pop();
  expect(n.visible()[0].text).toBe('a');
});
`,
  walkthrough: {
    steps: [
      { title: 'Время снаружи', text: 'Класс уведомлений, который сам вызывает `setTimeout`, трудно тестировать и легко «утечь». Если `now` передаётся параметром, а таймер в приложении лишь вызывает `tick(Date.now())`, логика становится чистой и проверяется без ожидания.' },
      { title: 'Два списка', text: '`shown` — то, что видно сейчас (не больше `maxVisible`), `waiting` — очередь FIFO. Любое освобождение места (истёк срок, закрыли) вызывает `fill()`: ожидающие занимают места и получают свой `expiresAt`.', code: `while (shown.length < maxVisible && waiting.length > 0) {\n  shown.push({ ...waiting.shift(), expiresAt: clock + ttl });\n}` },
      { title: 'Дедупликация и приоритет', text: 'Одинаковые уведомления (десять раз «Не удалось сохранить») сворачиваются в одно со счётчиком — так экран не заливает спам. Ошибка важнее подсказки, поэтому она вытесняет старое `info`, но не другую ошибку. На собеседовании стоит упомянуть ещё: `aria-live` (`role="status"` для info, `role="alert"` для error), паузу таймера при наведении и фокусе, кнопку закрытия с клавиатуры.' },
    ],
    mistakes: [
      'Запускать `setTimeout` на каждое уведомление и не очищать: при повторе key срок «продлён», а старый таймер всё равно закрывает уведомление.',
      'Показывать неограниченное число уведомлений: они перекрывают интерфейс.',
      'Не объявлять тосты для скринридеров: сообщения без `aria-live` для части пользователей невидимы.',
      'Отдавать наружу внутренние объекты: компонент React может случайно изменить состояние очереди.',
    ],
  },
  hints: [
    'Храните два массива: показанные и ожидающие, плюс `clock` — последний переданный `now`.',
    'Вынесите в функцию `fill()` и вызывайте её из `tick` и `dismiss`.',
    'Сначала ищите одинаковый key среди показанных, потом среди ожидающих, и только потом создавайте новое.',
    '`visible()` и `pending()` должны возвращать копии объектов.',
  ],
});

export const hitExercise = exercise({
  id: 'sd-hit-test',
  title: '🔧 Canvas-редактор: hit-test с z-порядком и поворотом',
  level: 'S',
  starter: `
// Редактор фигур на canvas: DOM-элементов нет, поэтому «куда кликнули» считаем сами.
// shapes — массив по порядку отрисовки (последний рисуется сверху):
//   { id, type: 'rect',   x, y, w, h, angle? }   — x, y: левый верхний угол; angle в радианах вокруг центра;
//   { id, type: 'circle', cx, cy, r }
// hitTest(shapes, point) -> id верхней фигуры, в которую попала точка { x, y }, или null.
//   Границы считаются попаданием. Поворот прямоугольника учитывайте: точку переводят
//   в локальные координаты прямоугольника (обратный поворот вокруг центра).
function hitTest(shapes, point) {
  return null;
}

// hitTestAll(shapes, rectSelection) -> id всех фигур, чей ограничивающий прямоугольник пересекает рамку выделения
//   { x, y, w, h } (касание границ считается пересечением); порядок — как в shapes.
//   Ограничивающий прямоугольник повёрнутого rect — по четырём вершинам; circle — квадрат со стороной 2r.
function hitTestAll(shapes, selection) {
  return [];
}
`,
  solution: `
function corners(s) {
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const a = s.angle || 0;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return [[-s.w / 2, -s.h / 2], [s.w / 2, -s.h / 2], [s.w / 2, s.h / 2], [-s.w / 2, s.h / 2]].map(([dx, dy]) => ({
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  }));
}

function hits(s, p) {
  if (s.type === 'circle') {
    const dx = p.x - s.cx;
    const dy = p.y - s.cy;
    return dx * dx + dy * dy <= s.r * s.r + 1e-9;
  }
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const a = -(s.angle || 0);
  const dx = p.x - cx;
  const dy = p.y - cy;
  const lx = dx * Math.cos(a) - dy * Math.sin(a);
  const ly = dx * Math.sin(a) + dy * Math.cos(a);
  const eps = 1e-9;
  return Math.abs(lx) <= s.w / 2 + eps && Math.abs(ly) <= s.h / 2 + eps;
}

function hitTest(shapes, point) {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (hits(shapes[i], point)) return shapes[i].id;
  }
  return null;
}

function bounds(s) {
  if (s.type === 'circle') return { x1: s.cx - s.r, y1: s.cy - s.r, x2: s.cx + s.r, y2: s.cy + s.r };
  const c = corners(s);
  const xs = c.map((p) => p.x);
  const ys = c.map((p) => p.y);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

function hitTestAll(shapes, selection) {
  const eps = 1e-9;
  const sx2 = selection.x + selection.w;
  const sy2 = selection.y + selection.h;
  return shapes
    .filter((s) => {
      const b = bounds(s);
      return b.x1 <= sx2 + eps && b.x2 >= selection.x - eps && b.y1 <= sy2 + eps && b.y2 >= selection.y - eps;
    })
    .map((s) => s.id);
}
`,
  tests: `
const shapes = [
  { id: 'bg', type: 'rect', x: 0, y: 0, w: 200, h: 200 },
  { id: 'dot', type: 'circle', cx: 100, cy: 100, r: 30 },
  { id: 'bar', type: 'rect', x: 80, y: 90, w: 40, h: 20 },
];

it('возвращает самую верхнюю фигуру (последнюю в списке)', () => {
  expect(hitTest(shapes, { x: 100, y: 100 })).toBe('bar');
  expect(hitTest(shapes, { x: 100, y: 75 })).toBe('dot');
  expect(hitTest(shapes, { x: 10, y: 10 })).toBe('bg');
});

it('мимо всех фигур — null; пустой список — null', () => {
  expect(hitTest(shapes, { x: 300, y: 300 })).toBe(null);
  expect(hitTest([], { x: 1, y: 1 })).toBe(null);
});

it('границы — попадание', () => {
  expect(hitTest([shapes[0]], { x: 200, y: 200 })).toBe('bg');
  expect(hitTest([shapes[1]], { x: 130, y: 100 })).toBe('dot');
  expect(hitTest([shapes[1]], { x: 131, y: 100 })).toBe(null);
});

it('круг: попадание по расстоянию, а не по квадрату вокруг него', () => {
  expect(hitTest([shapes[1]], { x: 125, y: 125 })).toBe(null);
  expect(hitTest([shapes[1]], { x: 120, y: 120 })).toBe('dot');
});

it('поворот прямоугольника учитывается', () => {
  const rot = { id: 'r', type: 'rect', x: 0, y: 0, w: 100, h: 20, angle: Math.PI / 2 };
  // центр (50, 10); после поворота на 90° прямоугольник стал вертикальным: x от 40 до 60, y от -40 до 60
  expect(hitTest([rot], { x: 50, y: 50 })).toBe('r');
  expect(hitTest([rot], { x: 50, y: -30 })).toBe('r');
  expect(hitTest([rot], { x: 90, y: 10 })).toBe(null);
  expect(hitTest([rot], { x: 5, y: 10 })).toBe(null);
});

it('hitTestAll: фигуры, пересекающие рамку выделения', () => {
  expect(hitTestAll(shapes, { x: 140, y: 140, w: 10, h: 10 })).toEqual(['bg']);
  expect(hitTestAll(shapes, { x: 90, y: 95, w: 10, h: 10 })).toEqual(['bg', 'dot', 'bar']);
  expect(hitTestAll(shapes, { x: 200, y: 200, w: 10, h: 10 })).toEqual(['bg']);
  expect(hitTestAll(shapes, { x: 500, y: 500, w: 5, h: 5 })).toEqual([]);
});

it('hitTestAll: ограничивающий прямоугольник повёрнутой фигуры', () => {
  const rot = { id: 'r', type: 'rect', x: 0, y: 0, w: 100, h: 20, angle: Math.PI / 2 };
  expect(hitTestAll([rot], { x: 45, y: -41, w: 2, h: 2 })).toEqual(['r']);
  expect(hitTestAll([rot], { x: 0, y: 0, w: 30, h: 30 })).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему считаем сами', text: 'У `<canvas>` нет объектов: это набор пикселей. Браузер знает только «клик в точке (x, y)», а какая фигура там нарисована, должен вычислить редактор. Поэтому рядом с рисованием живёт модель сцены и функция hit-test.' },
      { title: 'Сверху вниз', text: 'Рисуют снизу вверх (последний — сверху), а искать попадание нужно **с конца**: первая найденная фигура и есть видимая. Для круга достаточно сравнить квадрат расстояния с `r²`.', code: `for (let i = shapes.length - 1; i >= 0; i--) {\n  if (hits(shapes[i], point)) return shapes[i].id;\n}` },
      { title: 'Поворот', text: 'Проверять попадание в повёрнутый прямоугольник напрямую неудобно. Приём: перевести точку в локальные координаты фигуры (вычесть центр и повернуть на `-angle`) — и там прямоугольник снова обычный, с центром в нуле. Тот же приём работает для масштаба и отражений.' },
      { title: 'Масштабирование сцены', text: 'В настоящем редакторе сотни тысяч фигур: перебор всего списка медленный. Добавляют пространственный индекс (сетка, квадродерево, R-tree), чтобы смотреть только фигуры рядом с курсором; в [44/02](/learn/44-algorithms/02-trees-graphs) — деревья, на которых это строится. Перерисовка — на `requestAnimationFrame` и только изменённых областей; тяжёлую графику выносят в `OffscreenCanvas` и Worker.' },
    ],
    mistakes: [
      'Искать попадание с начала списка: вернётся нижняя фигура, а пользователь кликал по верхней.',
      'Считать попадание в круг по описанному квадрату: углы квадрата не относятся к кругу.',
      'Забыть про поворот: после вращения фигура «кликается» в старых границах.',
      'Сравнивать числа с плавающей точкой через строгое равенство на границах: добавляйте маленький допуск.',
    ],
  },
  hints: [
    'Обход `shapes` с конца: `for (let i = shapes.length - 1; ...)`.',
    'Для круга сравните `dx*dx + dy*dy` с `r*r`.',
    'Для повёрнутого rect: вычтите центр, поверните точку на `-angle`, затем сравните `|lx| <= w/2` и `|ly| <= h/2`.',
    'Для `hitTestAll` вычислите ограничивающий прямоугольник каждой фигуры (минимум и максимум по вершинам) и проверьте пересечение интервалов по обеим осям.',
  ],
});
