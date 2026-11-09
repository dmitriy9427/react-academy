import { exercise, quiz } from '../../src/data/types';

export const whichStages = quiz({
  id: 'which-stages',
  level: 'J',
  question: 'Нужно плавно выдвинуть боковую панель. Как анимировать, чтобы не нагружать главный поток?',
  options: [
    { text: 'Менять `left` от `-300px` до `0`', explain: '`left` — свойство геометрии, каждый кадр запускает layout.' },
    { text: 'Менять `width` от `0` до `300px`', explain: 'Ещё хуже: меняется размер, текст внутри переносится, layout каскадом затрагивает соседей.' },
    { text: 'Менять `transform: translateX(-100%)` → `translateX(0)`', correct: true, explain: 'Только composite: анимация может идти в потоке композитора на GPU, даже если JS занят.' },
    { text: 'Менять `margin-left`', explain: 'Тоже layout.' },
  ],
});

export const forcedLayoutQuiz = quiz({
  id: 'forced-layout-lines',
  level: 'M',
  question: 'Какие строки заставляют браузер **синхронно пересчитать layout**, если перед этим стили менялись?',
  code: `box.style.width = '200px';                 // 1
const h = box.offsetHeight;                // 2
box.classList.add('active');               // 3
const r = box.getBoundingClientRect();     // 4
const c = getComputedStyle(box).color;     // 5
box.style.opacity = '0.5';                 // 6`,
  options: [
    { text: 'Строка 2 (`offsetHeight`)', correct: true, explain: 'Читает геометрию. Ширину только что меняли, значит, браузер обязан пересчитать layout прямо сейчас, иначе вернёт устаревшую высоту.' },
    { text: 'Строка 4 (`getBoundingClientRect()`)', correct: true, explain: 'К этому моменту класс `active` добавлен (строка 3), и стили снова «грязные», так что layout будет пересчитан второй раз.' },
    { text: 'Строка 5 (`getComputedStyle(...).color`)', explain: 'Чтение цвета требует пересчёта стилей (style), но не геометрии. Принудительный layout вызывает чтение свойств вроде `width` из `getComputedStyle`, а не любое свойство.' },
    { text: 'Строки 1, 3 и 6 (записи)', explain: 'Запись ничего не пересчитывает сразу: браузер лишь помечает данные «грязными» и откладывает работу до кадра.' },
  ],
});

export const animateTopBug = quiz({
  id: 'animate-top-bug',
  level: 'M',
  question: 'Меню выезжает рывками на дешёвом телефоне. Что здесь не так и как это починить?',
  code: `.menu {
  position: absolute;
  top: 0;
  left: -280px;
  width: 280px;
  transition: left 0.3s ease;
}
.menu.open { left: 0; }`,
  options: [
    { text: '`left` меняет геометрию: на каждом кадре идут style → layout → paint → composite, и всё это в главном потоке', correct: true, explain: 'Именно поэтому анимация зависит от нагрузки главного потока: любой тяжёлый скрипт рядом даст пропущенные кадры.' },
    { text: 'Нужно заменить `left` на `transform: translateX(-280px)` → `translateX(0)`', correct: true, explain: 'Геометрия не меняется, остаётся только composite. Меню получит свой слой, и сдвигать его будет композитор.' },
    { text: 'Нужно увеличить время перехода до 1 с — тогда кадров станет больше', explain: 'Количество кадров в секунду от длительности не зависит, зависит от стоимости каждого кадра. Рывки останутся, только растянутся.' },
    { text: 'Нужно добавить `will-change: left`', explain: '`will-change` подготавливает слой для свойств, которые композитор умеет менять сам (`transform`, `opacity`). Для `left` слой не поможет: layout всё равно считается каждый кадр.' },
  ],
});

export const willChangeQuiz = quiz({
  id: 'will-change-cost',
  level: 'M',
  question: 'Разработчик добавил `will-change: transform` каждой из 1000 карточек списка (300 × 200 px), «чтобы всё было плавно». Что произойдёт на телефоне с экраном плотности 2×?',
  options: [
    { text: 'Каждая карточка получит свой слой — это около 300·2 × 200·2 × 4 ≈ 0,96 МБ видеопамяти на слой, до 1 ГБ на 1000. Память растёт по мере прокрутки, сборка кадра тормозит, на слабом телефоне вкладка может упасть', correct: true, explain: 'Слой — это текстура: пиксели × 4 байта на пиксель (красный, зелёный, синий, прозрачность). Поэтому `will-change` ставят точечно и снимают после анимации.' },
    { text: 'Ничего страшного: слои бесплатны, GPU для этого и создан', explain: 'Слои бесплатны только по времени, но не по памяти. Видеопамять на телефоне общая с остальной системой и ограничена.' },
    { text: 'Все карточки сольются в один слой, поэтому ничего не изменится', explain: 'Наоборот: `will-change: transform` просит отдельный слой для каждого элемента.' },
  ],
});

export const stagesForProps = exercise({
  id: 'stages-for-props',
  title: 'Какие стадии запустятся',
  level: 'J',
  starter: `
// Тебе дают список CSS-свойств, которые поменялись за кадр.
// Верни, какие стадии пайплайна придётся выполнить — массив строк в порядке
// 'style', 'layout', 'paint', 'composite' (только нужные).
//
// Правила:
// - свойство из LAYOUT   → запускает всё: style, layout, paint, composite
// - свойство из PAINT    → style, paint, composite (layout пропускаем)
// - свойство из COMPOSITE → style, composite
// - незнакомое свойство считай «геометрией» (безопаснее переоценить стоимость)
// - если изменилось несколько свойств, берётся объединение стадий (в том же порядке)
// - пустой список → пустой массив
// Свойство совпадает со списком, если оно равно записи или начинается с «запись-»
// (margin-top подходит под margin).
const LAYOUT = ['width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'top', 'left', 'right', 'bottom', 'margin', 'padding', 'border-width', 'display', 'position', 'font-size', 'line-height', 'flex', 'gap', 'float'];
const PAINT = ['color', 'background', 'box-shadow', 'border-color', 'border-radius', 'outline', 'visibility', 'text-decoration'];
const COMPOSITE = ['transform', 'opacity'];

function stagesForProps(props) {
  return null;
}
`,
  solution: `
const LAYOUT = ['width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'top', 'left', 'right', 'bottom', 'margin', 'padding', 'border-width', 'display', 'position', 'font-size', 'line-height', 'flex', 'gap', 'float'];
const PAINT = ['color', 'background', 'box-shadow', 'border-color', 'border-radius', 'outline', 'visibility', 'text-decoration'];
const COMPOSITE = ['transform', 'opacity'];

function matches(list, prop) {
  return list.some((name) => prop === name || prop.startsWith(name + '-'));
}

function stagesForProps(props) {
  const need = { style: false, layout: false, paint: false, composite: false };
  for (const prop of props) {
    need.style = true;
    need.composite = true;
    if (matches(COMPOSITE, prop)) continue;
    if (matches(PAINT, prop)) {
      need.paint = true;
    } else {
      // LAYOUT и незнакомые свойства
      need.layout = true;
      need.paint = true;
    }
  }
  return ['style', 'layout', 'paint', 'composite'].filter((s) => need[s]);
}
`,
  tests: `
describe('stagesForProps', () => {
  it('transform и opacity — только style и composite', () => {
    expect(stagesForProps(['transform'])).toEqual(['style', 'composite']);
    expect(stagesForProps(['opacity', 'transform'])).toEqual(['style', 'composite']);
  });
  it('цвета и тени — без layout', () => {
    expect(stagesForProps(['color'])).toEqual(['style', 'paint', 'composite']);
    expect(stagesForProps(['box-shadow'])).toEqual(['style', 'paint', 'composite']);
    expect(stagesForProps(['border-color'])).toEqual(['style', 'paint', 'composite']);
  });
  it('геометрия запускает всё', () => {
    expect(stagesForProps(['width'])).toEqual(['style', 'layout', 'paint', 'composite']);
    expect(stagesForProps(['top'])).toEqual(['style', 'layout', 'paint', 'composite']);
  });
  it('margin-top подходит под margin, background-color — под background', () => {
    expect(stagesForProps(['margin-top'])).toEqual(['style', 'layout', 'paint', 'composite']);
    expect(stagesForProps(['background-color'])).toEqual(['style', 'paint', 'composite']);
  });
  it('border-radius — paint, border-width — layout (общий префикс border не путает)', () => {
    expect(stagesForProps(['border-radius'])).toEqual(['style', 'paint', 'composite']);
    expect(stagesForProps(['border-width'])).toEqual(['style', 'layout', 'paint', 'composite']);
  });
  it('несколько свойств — объединение', () => {
    expect(stagesForProps(['transform', 'color'])).toEqual(['style', 'paint', 'composite']);
    expect(stagesForProps(['opacity', 'height'])).toEqual(['style', 'layout', 'paint', 'composite']);
  });
  it('незнакомое свойство считается геометрией', () => {
    expect(stagesForProps(['grid-template-columns'])).toEqual(['style', 'layout', 'paint', 'composite']);
  });
  it('свойство, начинающееся так же, как запись, но без дефиса, — другое свойство', () => {
    // «colorful» не начинается с «color-», значит это незнакомое свойство
    expect(stagesForProps(['colorful'])).toEqual(['style', 'layout', 'paint', 'composite']);
  });
  it('пустой список — пустой массив', () => {
    expect(stagesForProps([])).toEqual([]);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно вернуть', text: 'Для каждого свойства определяем «самую дорогую» стадию, которую оно запускает. Всё, что дороже, тянет за собой и всё, что идёт после неё: после layout всегда нужен paint и composite, после paint — composite.' },
      { title: 'Совпадение по префиксу', text: '`margin-top` — это тоже `margin`. Поэтому свойство подходит под запись, если оно равно ей или начинается с `запись-`. Дефис важен: без него `colorful` совпало бы с `color`.', code: `list.some((name) => prop === name || prop.startsWith(name + '-'))` },
      { title: 'Порядок проверок', text: 'Сначала проверяем самые дешёвые (`COMPOSITE`), потом `PAINT`; всё остальное, включая незнакомое, — геометрия. Проверка PAINT идёт до слова «border»: `border-color` и `border-radius` перечислены в PAINT отдельно, а layout у нас — `border-width`.' },
      { title: 'Объединение', text: 'Для нескольких свойств ведём флаги по четырём стадиям и в конце отфильтровываем фиксированный порядок `style → layout → paint → composite`. Так результат не зависит от порядка свойств в списке.', code: `return ['style', 'layout', 'paint', 'composite'].filter((s) => need[s]);` },
    ],
    mistakes: [
      'Забыть, что layout тянет за собой paint: если элемент поменял размер, его надо перерисовать.',
      'Сопоставлять по `startsWith(name)` без дефиса: `colorful` или `top-secret` совпадут с `color` и `top`.',
      'Возвращать стадии в порядке появления свойств, а не в порядке пайплайна.',
    ],
  },
  hints: [
    'Для каждого свойства отметь флагами, какие стадии нужны; в конце собери только отмеченные.',
    'Порядок: сначала спроси, входит ли свойство в COMPOSITE, затем в PAINT; иначе это layout.',
    'Совпадение со списком: `prop === name || prop.startsWith(name + "-")`.',
  ],
});

export const thrashing = exercise({
  id: 'layout-thrashing',
  title: 'Почини layout thrashing',
  kind: 'bug',
  level: 'M',
  starter: `
// Функция выставляет каждому элементу высоту, равную половине его ширины.
// Работает правильно, но на 1000 карточках страница подвисает.
// Почини: результат должен остаться тем же, а layout — пересчитываться один раз.
function syncHeights(elements) {
  for (const el of elements) {
    const width = el.offsetWidth;
    el.style.height = width / 2 + 'px';
  }
}
`,
  solution: `
function syncHeights(elements) {
  // Сначала все чтения: layout посчитается один раз
  const widths = elements.map((el) => el.offsetWidth);
  // Потом все записи
  elements.forEach((el, i) => {
    el.style.height = widths[i] / 2 + 'px';
  });
}
`,
  tests: `
// Фейковые элементы: чтение offsetWidth после записи стиля вызывает «принудительный layout»
function makeElements(count) {
  const stats = { layouts: 0 };
  let dirty = true;
  const elements = Array.from({ length: count }, (_, i) => {
    const el = {};
    el.style = new Proxy({}, { set(target, key, value) { target[key] = value; dirty = true; return true; } });
    Object.defineProperty(el, 'offsetWidth', {
      get() {
        if (dirty) { stats.layouts++; dirty = false; }
        return 100 + i * 10;
      },
    });
    return el;
  });
  return { elements, stats };
}

describe('syncHeights', () => {
  it('выставляет высоту = половине ширины', () => {
    const { elements } = makeElements(3);
    syncHeights(elements);
    expect(elements.map((el) => el.style.height)).toEqual(['50px', '55px', '60px']);
  });
  it('пересчитывает layout один раз на 50 элементов', () => {
    const { elements, stats } = makeElements(50);
    syncHeights(elements);
    expect(stats.layouts).toBe(1);
  });
  it('пустой список не ломается и не вызывает layout', () => {
    const { stats } = makeElements(0);
    syncHeights([]);
    expect(stats.layouts).toBe(0);
  });
  it('один элемент — один layout', () => {
    const { elements, stats } = makeElements(1);
    syncHeights(elements);
    expect(elements[0].style.height).toBe('50px');
    expect(stats.layouts).toBe(1);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Где ломается', text: 'Браузер откладывает пересчёт layout до кадра. Но запись `el.style.height` делает геометрию «грязной», а следующее чтение `offsetWidth` требует актуального ответа — и браузер считает layout **прямо сейчас**. В цикле «чтение → запись → чтение → запись» это происходит на каждом элементе.' },
      { title: 'Считаем цену', text: 'Допустим, один принудительный layout стоит 2 мс. Для 50 карточек: 50 × 2 = 100 мс — пять пропущенных кадров на 60 Гц. Для 1000 карточек — две секунды, страница замерзает.' },
      { title: 'Разделяем фазы', text: 'Сначала проходим по всем элементам и читаем ширины в массив: первое чтение считает layout, остальные 49 бесплатны — данные чистые, никто ничего не писал.', code: `const widths = elements.map((el) => el.offsetWidth);` },
      { title: 'Пишем пачкой', text: 'Потом проходим второй раз и выставляем высоты. Чтений больше нет, значит, принудительных layout нет. Браузер пересчитает всё один раз перед кадром.', code: `elements.forEach((el, i) => {\n  el.style.height = widths[i] / 2 + 'px';\n});` },
    ],
    mistakes: [
      'Заменить цикл на `forEach`, оставив чтение и запись внутри одной итерации: порядок операций тот же, а значит, thrashing остался.',
      'Читать `offsetWidth` один раз до цикла для первого элемента: для остальных ширины разные.',
      'Думать, что проблема в самом `offsetWidth`. Чтение дёшево, если перед ним ничего не писали; дорого именно чередование.',
    ],
  },
  hints: [
    'Каждое чтение `offsetWidth` после записи в `style` заставляет браузер синхронно пересчитать layout.',
    'Раздели цикл на два: сначала собери все ширины, потом выставь все высоты.',
  ],
});

export const domBatch = exercise({
  id: 'dom-batch',
  title: '🔧 Мини-fastdom: очереди чтений и записей',
  level: 'S',
  starter: `
// Библиотека fastdom решает thrashing для всего приложения: код из разных мест
// не пишет в DOM сам, а кладёт работу в две очереди.
//
// createDomBatch(raf) — raf(колбэк) просит выполнить колбэк в следующем кадре.
// Возвращает { measure(fn), mutate(fn) }:
// - measure(fn) — поставить в очередь ЧТЕНИЕ (offsetWidth и т. п.);
// - mutate(fn)  — поставить в очередь ЗАПИСЬ (style, классы).
// В кадре сначала выполняются ВСЕ чтения в порядке добавления, потом ВСЕ записи
// в порядке добавления — независимо от того, в каком порядке их ставили.
// - на один кадр запрашивается один raf, сколько бы задач ни поставили;
// - после кадра очереди пусты: новая задача снова запросит raf;
// - задача, поставленная ВО ВРЕМЯ выполнения кадра (например, mutate внутри
//   measure), выполняется в СЛЕДУЮЩЕМ кадре, а не в этом.
function createDomBatch(raf) {
  return {
    measure(fn) {},
    mutate(fn) {},
  };
}
`,
  solution: `
function createDomBatch(raf) {
  let reads = [];
  let writes = [];
  let scheduled = false;

  function flush() {
    // Забираем очереди и сразу сбрасываем: что поставят во время flush — уйдёт в следующий кадр
    const r = reads;
    const w = writes;
    reads = [];
    writes = [];
    scheduled = false;
    r.forEach((fn) => fn());
    w.forEach((fn) => fn());
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    raf(flush);
  }

  return {
    measure(fn) {
      reads.push(fn);
      schedule();
    },
    mutate(fn) {
      writes.push(fn);
      schedule();
    },
  };
}
`,
  tests: `
function makeRaf() {
  const queue = [];
  return {
    raf: (cb) => { queue.push(cb); },
    frame: () => { const q = queue.splice(0); q.forEach((cb) => cb()); },
    pending: () => queue.length,
  };
}

describe('createDomBatch', () => {
  it('до кадра ничего не выполняется', () => {
    const { raf, pending } = makeRaf();
    const b = createDomBatch(raf);
    const log = [];
    b.measure(() => log.push('r'));
    b.mutate(() => log.push('w'));
    expect(log).toEqual([]);
    expect(pending()).toBe(1);
  });
  it('чтения идут перед записями, внутри очереди порядок сохраняется', () => {
    const { raf, frame } = makeRaf();
    const b = createDomBatch(raf);
    const log = [];
    b.mutate(() => log.push('w1'));
    b.measure(() => log.push('r1'));
    b.mutate(() => log.push('w2'));
    b.measure(() => log.push('r2'));
    frame();
    expect(log).toEqual(['r1', 'r2', 'w1', 'w2']);
  });
  it('на кадр запрашивается один raf', () => {
    const { raf, pending } = makeRaf();
    const b = createDomBatch(raf);
    for (let i = 0; i < 10; i++) { b.measure(() => {}); b.mutate(() => {}); }
    expect(pending()).toBe(1);
  });
  it('после кадра новая задача снова запрашивает raf и выполняется один раз', () => {
    const { raf, frame, pending } = makeRaf();
    const b = createDomBatch(raf);
    const log = [];
    b.measure(() => log.push('a'));
    frame();
    expect(pending()).toBe(0);
    b.measure(() => log.push('b'));
    expect(pending()).toBe(1);
    frame();
    frame();
    expect(log).toEqual(['a', 'b']);
  });
  it('mutate, поставленный внутри measure, уходит в следующий кадр', () => {
    const { raf, frame, pending } = makeRaf();
    const b = createDomBatch(raf);
    const log = [];
    b.measure(() => {
      log.push('read');
      b.mutate(() => log.push('write-later'));
    });
    frame();
    expect(log).toEqual(['read']);
    expect(pending()).toBe(1);
    frame();
    expect(log).toEqual(['read', 'write-later']);
  });
  it('measure внутри mutate тоже уходит в следующий кадр', () => {
    const { raf, frame } = makeRaf();
    const b = createDomBatch(raf);
    const log = [];
    b.mutate(() => {
      log.push('write');
      b.measure(() => log.push('read-later'));
    });
    frame();
    expect(log).toEqual(['write']);
    frame();
    expect(log).toEqual(['write', 'read-later']);
  });
  it('реальный выигрыш: 50 элементов — один принудительный layout', () => {
    const { raf, frame } = makeRaf();
    const b = createDomBatch(raf);
    const stats = { layouts: 0 };
    let dirty = true;
    const elements = Array.from({ length: 50 }, (_, i) => {
      const el = {};
      el.style = new Proxy({}, { set(t, k, v) { t[k] = v; dirty = true; return true; } });
      Object.defineProperty(el, 'offsetWidth', {
        get() { if (dirty) { stats.layouts++; dirty = false; } return 100 + i; },
      });
      return el;
    });
    for (const el of elements) {
      b.measure(() => {
        const w = el.offsetWidth;
        b.mutate(() => { el.style.height = w / 2 + 'px'; });
      });
    }
    frame();
    frame();
    expect(stats.layouts).toBe(1);
    expect(elements[0].style.height).toBe('50px');
    expect(elements[49].style.height).toBe('74.5px');
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Thrashing возникает, когда чтения и записи перемешаны. Если все чтения приложения выполнять пачкой, а затем все записи пачкой, layout посчитается один раз — неважно, из скольких мест кода задачи пришли.' },
      { title: 'Две очереди и один флаг', text: 'Заводим массивы `reads` и `writes` и флаг `scheduled`: «raf уже запрошен». Вызов `measure` или `mutate` кладёт функцию в свою очередь и, если флага нет, запрашивает `raf(flush)`.', code: `function schedule() {\n  if (scheduled) return;\n  scheduled = true;\n  raf(flush);\n}` },
      { title: 'flush: сначала сбросить, потом выполнять', text: 'В начале `flush` забираем очереди в локальные переменные и **сразу** заменяем свои пустыми, а флаг гасим. Тогда задачи, поставленные во время выполнения, попадут в новые очереди и запросят новый raf — то есть уйдут в следующий кадр.', code: `const r = reads, w = writes;\nreads = []; writes = []; scheduled = false;\nr.forEach((fn) => fn());\nw.forEach((fn) => fn());` },
      { title: 'Порядок: все чтения, потом все записи', text: 'Выполняем `r`, затем `w`. Порядок внутри очереди сохраняется (`forEach` идёт по порядку добавления).' },
    ],
    mistakes: [
      'Сбрасывать очереди ПОСЛЕ выполнения: задача, поставленная внутри, окажется в том же массиве, который обходится, и выполнится в этом же кадре — а то и затрёт новую.',
      'Не гасить `scheduled` в `flush`: после первого кадра новые задачи никогда не запросят raf.',
      'Запрашивать `raf` на каждую задачу: на 100 задач получится 100 запросов — а смысл батчинга в одном кадре.',
    ],
  },
  hints: [
    'Нужны три переменные: очередь чтений, очередь записей и флаг «raf уже запрошен».',
    'В flush сначала забери очереди и замени их пустыми, потом выполняй — так поставленное во время flush попадёт в следующий кадр.',
    'Не забудь снять флаг в flush, иначе следующие задачи никогда не запросят новый кадр.',
  ],
});

export const frameBudget = exercise({
  id: 'frame-budget',
  title: 'Бюджет кадра: сколько кадров пропущено',
  level: 'M',
  starter: `
// Экран с частотой hz обновляется hz раз в секунду, значит, на кадр отводится 1000 / hz мс.
// Главный поток выполняет задачи (JS, layout...) длиной в миллисекундах — массив tasks.
// Пока задача выполняется, кадры не рисуются.
//
// frameBudget(hz, tasks) возвращает { budget, skipped, jank }:
// - budget — длина кадра в мс, округлённая до сотых (60 Гц → 16.67);
// - skipped — сколько кадров пропущено всего: задача длиной d занимает
//   ceil(d * hz / 1000) кадров, один из них «её собственный», остальные пропущены.
//   Задача, которая влезла в кадр (или длиной 0), пропусков не даёт;
// - jank — сколько задач дали хотя бы один пропуск.
function frameBudget(hz, tasks) {
  return null;
}
`,
  solution: `
function frameBudget(hz, tasks) {
  const budget = Math.round((1000 / hz) * 100) / 100;
  let skipped = 0;
  let jank = 0;
  for (const d of tasks) {
    const lost = Math.max(0, Math.ceil((d * hz) / 1000) - 1);
    skipped += lost;
    if (lost > 0) jank++;
  }
  return { budget, skipped, jank };
}
`,
  tests: `
describe('frameBudget', () => {
  it('бюджет кадра на 60, 120 и 100 Гц', () => {
    expect(frameBudget(60, []).budget).toBe(16.67);
    expect(frameBudget(120, []).budget).toBe(8.33);
    expect(frameBudget(100, []).budget).toBe(10);
  });
  it('короткие задачи кадров не пропускают', () => {
    expect(frameBudget(60, [1, 5, 10])).toEqual({ budget: 16.67, skipped: 0, jank: 0 });
  });
  it('60 Гц: 10, 50 и 17 мс дают 0 + 2 + 1 пропусков', () => {
    expect(frameBudget(60, [10, 50, 17])).toEqual({ budget: 16.67, skipped: 3, jank: 2 });
  });
  it('120 Гц строже: те же 10 и 50 мс дают 1 + 5 пропусков', () => {
    expect(frameBudget(120, [10, 50])).toEqual({ budget: 8.33, skipped: 6, jank: 2 });
  });
  it('граница: задача ровно в бюджет — не пропуск, на 1 мс больше — пропуск', () => {
    expect(frameBudget(100, [10])).toEqual({ budget: 10, skipped: 0, jank: 0 });
    expect(frameBudget(100, [11])).toEqual({ budget: 10, skipped: 1, jank: 1 });
  });
  it('нулевая задача и пустой список не дают отрицательных пропусков', () => {
    expect(frameBudget(60, [0])).toEqual({ budget: 16.67, skipped: 0, jank: 0 });
    expect(frameBudget(60, [])).toEqual({ budget: 16.67, skipped: 0, jank: 0 });
  });
  it('длинная задача 100 мс на 60 Гц — пропущено 5 кадров', () => {
    expect(frameBudget(60, [100]).skipped).toBe(5);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Бюджет кадра', text: 'Секунда — 1000 мс, делим на число кадров. 60 Гц: 1000 / 60 = 16,666… мс; 120 Гц: 8,333… мс. Округляем до сотых: `Math.round(x * 100) / 100`.', code: `const budget = Math.round((1000 / hz) * 100) / 100;` },
      { title: 'Сколько кадров заняла задача', text: 'Задача в `d` мс занимает `d * hz / 1000` кадров (в долях), а целиком — округляем вверх: даже 17 мс при бюджете 16,67 «залезают» во второй кадр. Пример: 50 мс на 60 Гц → 50·60/1000 = 3 кадра.' },
      { title: 'Пропущено — это занято минус один', text: 'Один кадр задача «честно» использует, остальные пропущены: 3 кадра → 2 пропуска. Для коротких задач `ceil` даёт 1 (или 0 для нуля) — пропусков нет, поэтому берём `Math.max(0, …)`.', code: `const lost = Math.max(0, Math.ceil((d * hz) / 1000) - 1);` },
      { title: 'Суммируем', text: 'Складываем пропуски по всем задачам и считаем «рывковые» (с пропуском больше нуля).' },
    ],
    mistakes: [
      'Делить `d` на уже округлённый бюджет 16,67: ошибка округления может сместить результат на целый кадр. Считай по формуле `d * hz / 1000` — только целые числа в числителе.',
      'Забыть `Math.max(0, …)`: для `d = 0` формула даст −1.',
      'Не вычитать единицу: тогда любая короткая задача «пропускает кадр».',
    ],
  },
  hints: [
    'Бюджет кадра: `1000 / hz`, округлить до сотых.',
    'Кадров занято `Math.ceil(d * hz / 1000)`; пропущено — на один меньше, но не меньше нуля.',
    'jank считай по задачам, а не по кадрам: сколько задач дали хотя бы один пропуск.',
  ],
});
