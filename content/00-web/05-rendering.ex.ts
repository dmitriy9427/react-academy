import { exercise, quiz } from '../../src/data/types';

export const whichStages = quiz({
  id: 'which-stages',
  question: 'Нужно плавно выдвинуть боковую панель. Как анимировать, чтобы не нагружать главный поток?',
  options: [
    { text: 'Менять `left` от `-300px` до `0`', explain: '`left` — свойство геометрии, каждый кадр запускает layout.' },
    { text: 'Менять `width` от `0` до `300px`', explain: 'Ещё хуже: меняется размер, текст внутри переносится, layout каскадом затрагивает соседей.' },
    { text: 'Менять `transform: translateX(-100%)` → `translateX(0)`', correct: true, explain: 'Только composite: анимация может идти в потоке композитора на GPU, даже если JS занят.' },
    { text: 'Менять `margin-left`', explain: 'Тоже layout.' },
  ],
});

export const scriptsQuiz = quiz({
  id: 'scripts',
  question: 'Чем `<script defer>` отличается от `<script async>`?',
  options: [
    {
      text: 'Оба грузятся параллельно с парсингом. `defer` выполняется после разбора HTML и строго по порядку, `async` — сразу по готовности, в любом порядке',
      correct: true,
      explain: 'Для кода приложения — `defer` (или `type="module"`, он отложен по умолчанию). Для независимых скриптов вроде аналитики — `async`.',
    },
    { text: 'Ничем, это синонимы', explain: 'Различаются момент выполнения и гарантии порядка.' },
    { text: '`async` блокирует парсинг, а `defer` нет', explain: 'Загрузка не блокирует ни там, ни там. Но выполнение `async` может прервать парсинг, если скрипт загрузился раньше, чем HTML разобран.' },
  ],
});

export const renderBlocking = quiz({
  id: 'render-blocking',
  question: 'Что из этого **блокирует первую отрисовку** страницы?',
  options: [
    { text: '`<link rel="stylesheet">` в `<head>`', correct: true, explain: 'CSS блокирует рендеринг: без стилей нечего рисовать (иначе был бы «вспыхивающий» нестилизованный контент).' },
    { text: 'Синхронный `<script src>` в `<head>`', correct: true, explain: 'Он останавливает парсер — всё, что ниже, ещё не попало в DOM.' },
    { text: '`<img src>` без размеров', explain: 'Картинки не блокируют отрисовку, но без width/height вызывают сдвиги макета (CLS).' },
    { text: '`<script type="module">`', explain: 'Модули отложены по умолчанию, как `defer`.' },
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
});
`,
  hints: [
    'Каждое чтение `offsetWidth` после записи в `style` заставляет браузер синхронно пересчитать layout.',
    'Раздели цикл на два: сначала собери все ширины, потом выставь все высоты.',
  ],
});
