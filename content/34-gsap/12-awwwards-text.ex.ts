import { exercise, playground, quiz } from '../../src/data/types';

export const counterQuiz = quiz({
  id: 'gsap-awwwards-counter-quiz',
  level: 'J',
  question: 'Счётчик загрузки сделан так. Что увидит посетитель на экране в середине анимации?',
  code: `const state = { value: 0 };
gsap.to(state, {
  value: 100,
  duration: 2,
  ease: 'none',
  onUpdate: () => { counter.textContent = state.value; },
});`,
  options: [
    {
      text: 'Числа с длинным дробным хвостом, например `33.73455` (и столько знаков, сколько насчитает GSAP)',
      correct: true,
      explain: 'Твин плавно меняет число, а плавное число почти никогда не целое. Записывая его в текст как есть, вы показываете все знаки. Лечится двумя способами: `snap: { value: 1 }` в твине (GSAP сам округлит) или `Math.round(state.value)` в `onUpdate`. Первый удобнее: в `state.value` лежит уже целое, и его можно использовать дальше (например, для полосы).',
    },
    {
      text: 'Целые числа от 0 до 100, потому что `100` — целое',
      explain: 'Целым будет только конец. Промежуточные значения твин считает как `0 + (100 − 0) · прогресс`, и на каждом кадре там дробь.',
    },
    {
      text: 'Ничего: `textContent` нельзя писать из `onUpdate`',
      explain: 'Можно. `onUpdate` вызывается после каждого кадра твина и сам по себе безопасен; проблема не в нём, а в том, что записывается дробное число.',
    },
    {
      text: 'Только `0` и `100`: GSAP не умеет твинить обычные объекты',
      explain: 'Умеет: целью твина может быть любой объект, меняются его числовые свойства (так делают счётчики, камеры three.js, параметры шейдеров).',
    },
  ],
});

export const masksQuiz = quiz({
  id: 'gsap-awwwards-masks-quiz',
  level: 'M',
  question: 'Строки абзаца должны выезжать снизу из-за невидимой линии. Разработчик разрезал текст так: `new SplitText(p, { type: "lines", mask: "lines" })`, а анимирует `split.masks`: `gsap.from(split.masks, { yPercent: 110, stagger: 0.1 })`. Что получится?',
  options: [
    {
      text: 'Эффекта «из-за линии» не будет: двигается сама маска, а вместе с ней уезжает и её «окно» с `overflow: clip`; строки просто выезжают целиком, ничем не обрезаясь',
      correct: true,
      explain: 'Маска — это неподвижное окно, а двигать нужно содержимое окна, то есть сами строки (`split.lines`). Если сдвинуть окно, вместе с ним едет всё, что в нём лежит, и срезать нечего. Так и запомните: двигаем `lines` (или `words`, `chars`), `masks` не трогаем.',
    },
    {
      text: 'Всё работает правильно: маски и есть то, что нужно двигать',
      explain: 'Нет. Маска задаёт границу обрезки. Движение внутри неё создаёт эффект «из-за линии»; движение самой маски его убивает.',
    },
    {
      text: 'Строки не двигаются, так как у `masks` нет `transform`',
      explain: 'Маски — обычные `div`-обёртки, у них `transform` работает. Они двигаются, но без нужного эффекта.',
    },
    {
      text: 'Ошибка: `masks` существует только при `type: "chars"`',
      explain: '`masks` заполняется для любого уровня, указанного в `mask` (`lines`, `words` или `chars`).',
    },
  ],
});

export const autoAlphaQuiz = quiz({
  id: 'gsap-awwwards-autoalpha-quiz',
  level: 'M',
  question: 'Заставка-занавес убирается так: `gsap.to(curtain, { opacity: 0, duration: 0.5 })`. Занавес исчез с экрана, но ссылки и кнопки на странице под ним не нажимаются. Почему и как исправить?',
  options: [
    {
      text: 'Невидимый элемент (`opacity: 0`) остаётся на странице и перехватывает клики; заменить на `autoAlpha: 0` (в конце он получает ещё и `visibility: hidden`) или добавить `display: none` / `pointer-events: none`',
      correct: true,
      explain: '`opacity` меняет только прозрачность: размеры и «осязаемость» остаются, клик попадает в занавес. `autoAlpha` — это `opacity` плюс `visibility`: на нуле GSAP ставит `visibility: hidden`, и элемент перестаёт ловить клики. В заставке ещё надёжнее `display: none` в момент окончания.',
    },
    {
      text: 'Не хватило длительности: клики заработают, когда пройдёт больше 0.5 с',
      explain: 'Длительность тут ни при чём: после окончания твина занавес прозрачный, но по-прежнему лежит поверх страницы.',
    },
    {
      text: 'Браузер блокирует клики, пока работает анимация, и снимает блокировку после перезагрузки страницы',
      explain: 'Такой блокировки нет. Клики не проходят из-за слоя поверх страницы.',
    },
    {
      text: 'Нужно было анимировать `z-index` до `-1`: GSAP не умеет скрывать элементы',
      explain: 'Умеет (`autoAlpha`, `display` через `set`). `z-index` не твинится плавно и нужен совсем для другого.',
    },
  ],
});

export const loader = exercise({
  id: 'gsap-awwwards-loader',
  title: 'Счётчик загрузки: число и полоса',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';

// loader(counter, bar) -> твин на паузе, 2 секунды, ease 'none'.
// counter — элемент с текстом: от «000» до «100» (всегда три знака, целые числа).
// bar — полоса: растёт от scaleX 0 до 1 вместе с числом («050» <-> scaleX 0.5), растёт слева (transformOrigin).
// Число и полоса не должны расходиться: в каждый момент scaleX = число / 100.
export function loader(counter, bar) {
  return gsap.to({}, { paused: true });
}
`,
  solution: `
import gsap from 'gsap';

export function loader(counter, bar) {
  const state = { value: 0 };
  counter.textContent = '000';
  gsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });
  return gsap.to(state, {
    value: 100,
    duration: 2,
    ease: 'none',
    paused: true,
    snap: { value: 1 },
    onUpdate() {
      counter.textContent = String(state.value).padStart(3, '0');
      gsap.set(bar, { scaleX: state.value / 100 });
    },
  });
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = () => {
  const counter = document.createElement('span');
  const bar = document.createElement('div');
  document.body.append(counter, bar);
  return { counter, bar };
};

it('твин на паузе и идёт 2 секунды', () => {
  const { counter, bar } = make();
  const tween = loader(counter, bar);
  expect(tween.paused()).toBe(true);
  expect(tween.duration()).toBeCloseTo(2, 5);
});

it('до старта видно «000» и пустую полосу', () => {
  const { counter, bar } = make();
  loader(counter, bar);
  expect(counter.textContent).toBe('000');
  expect(gsap.getProperty(bar, 'scaleX')).toBe(0);
});

it('полоса растёт слева, а не от середины (transform-origin: left)', () => {
  const { counter, bar } = make();
  loader(counter, bar).progress(0.5);
  expect(bar.style.transformOrigin).toMatch(/^(0%|0px|left)/);
});

it('на середине «050» и полоса наполовину', () => {
  const { counter, bar } = make();
  loader(counter, bar).progress(0.5);
  expect(counter.textContent).toBe('050');
  expect(gsap.getProperty(bar, 'scaleX')).toBeCloseTo(0.5, 4);
});

it('число целое: на 33.7 % показано «034», а полоса стоит на 0.34', () => {
  const { counter, bar } = make();
  loader(counter, bar).progress(0.337);
  expect(counter.textContent).toBe('034');
  expect(gsap.getProperty(bar, 'scaleX')).toBeCloseTo(0.34, 4);
});

it('в конце «100» и полоса полная', () => {
  const { counter, bar } = make();
  loader(counter, bar).progress(1);
  expect(counter.textContent).toBe('100');
  expect(gsap.getProperty(bar, 'scaleX')).toBeCloseTo(1, 4);
});

it('число и полоса согласованы в 42 точках, в том числе при перемотке назад', () => {
  const { counter, bar } = make();
  const tween = loader(counter, bar);
  const order = [];
  for (let i = 0; i <= 41; i++) order.push(i / 41); // не кратно 0.005: на «ровно полпроцента» округление зависит от дробей
  order.push(0.9, 0.2, 0.6, 0);
  for (const p of order) {
    tween.progress(p);
    const shown = Number(counter.textContent);
    expect(counter.textContent).toMatch(/^\\d{3}$/);
    expect(shown).toBe(Math.round(p * 100));
    expect(gsap.getProperty(bar, 'scaleX')).toBeCloseTo(shown / 100, 4);
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Твинить нужно не текст, а число',
        text: 'У строки нет промежуточных значений, а у числа есть. Заводим объект `state = { value: 0 }` и анимируем его свойство: GSAP умеет менять числовые поля любого объекта. Текст и полоса — только «проекция» этого числа на экран, они обновляются в `onUpdate`.',
        code: 'const state = { value: 0 };\ngsap.to(state, { value: 100, duration: 2, ease: "none", paused: true });',
      },
      {
        title: 'Целое число: snap',
        text: 'Без округления в тексте окажется `33.73455`. Параметр `snap: { value: 1 }` говорит: «значение свойства `value` всегда округляй до кратного 1». Теперь в `state.value` лежит уже целое, и текст, и полоса берут одно и то же число.',
        code: 'snap: { value: 1 },',
      },
      {
        title: 'Три знака: padStart',
        text: '`String(7).padStart(3, "0")` даёт `"007"`: короткую строку дополняют нулями слева до нужной длины. Так число не «дёргает» вёрстку, потому что ширина не меняется.',
        code: "counter.textContent = String(state.value).padStart(3, '0');",
      },
      {
        title: 'Полоса и начальное состояние',
        text: 'Полоса — это `scaleX` от 0 до 1 с `transformOrigin: "left center"`, иначе она растёт от середины. Пока твин на паузе, onUpdate не вызывался, поэтому начальное состояние («000» и пустая полоса) задайте сами.',
        code: "counter.textContent = '000';\ngsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });",
      },
    ],
    mistakes: [
      'Записать `state.value` в текст без `snap` или `Math.round`: на экране дробные числа.',
      'Анимировать полосу и число двумя разными твинами с разными кривыми: они расходятся. Один источник числа — несколько проекций.',
      'Не задать начальное состояние: до первого `onUpdate` в счётчике лежит то, что было в разметке.',
      'Забыть `paused: true`: твин стартует сам, и тест, который сразу двигает `progress`, получит неожиданное время.',
    ],
  },
  hints: [
    'Анимируйте объект `{ value: 0 }`, а не элементы: `gsap.to(state, { value: 100, ... })`.',
    '`snap: { value: 1 }` даёт целые числа; `String(n).padStart(3, "0")` — ведущие нули.',
    'Всё, что рисует число на экране, делайте внутри `onUpdate`; начальные «000» и scaleX 0 поставьте до твина.',
  ],
});

export const maskReveal = exercise({
  id: 'gsap-awwwards-mask-reveal',
  title: 'Раскрытие картинки маской',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// revealMask(box, img) -> таймлайн на паузе.
// box (рамка с картинкой) открывается слева направо: clip-path с inset(0% 100% 0% 0%) до inset(0% 0% 0% 0%),
//   1.2 с, ease 'power4.inOut'. (inset(верх право низ лево): справа закрыто 100 % -> 0 %.)
// img (картинка внутри) в это же время сжимается: scale 1.3 -> 1, та же длительность и та же кривая, в том же такте.
// Это один таймлайн: перемотка (progress) двигает и маску, и картинку вместе.
export function revealMask(box, img) {
  return gsap.timeline({ paused: true });
}
`,
  solution: `
import gsap from 'gsap';

export function revealMask(box, img) {
  const tl = gsap.timeline({ paused: true, defaults: { duration: 1.2, ease: 'power4.inOut' } });
  tl.fromTo(box, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' });
  tl.fromTo(img, { scale: 1.3 }, { scale: 1 }, '<');
  return tl;
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = () => {
  const box = document.createElement('div');
  const img = document.createElement('div');
  box.append(img);
  document.body.append(box);
  return { box, img };
};
// сколько процентов закрыто справа: из «inset(0% 25% 0% 0%)» — второе число. Браузер сокращает запись, как
// margin: «inset(0% 25% 0%)», «inset(0% 25%)», «inset(0%)» — недостающая правая сторона равна верхней.
const rightInset = (box) => {
  const n = /inset\\(([^)]*)\\)/.exec(box.style.clipPath)[1].trim().split(/\\s+/).map(parseFloat);
  return n.length > 1 ? n[1] : n[0];
};

it('один таймлайн на паузе длиной 1.2 с', () => {
  const { box, img } = make();
  const tl = revealMask(box, img);
  expect(tl.paused()).toBe(true);
  expect(tl.duration()).toBeCloseTo(1.2, 5);
});

it('в начале справа закрыто 100 %, картинка увеличена на 30 %', () => {
  const { box, img } = make();
  const tl = revealMask(box, img);
  tl.progress(0);
  expect(rightInset(box)).toBeCloseTo(100, 2);
  expect(gsap.getProperty(img, 'scale')).toBeCloseTo(1.3, 4);
});

it('на середине (power4.inOut даёт ровно половину): закрыто 50 %, масштаб 1.15', () => {
  const { box, img } = make();
  revealMask(box, img).progress(0.5);
  expect(rightInset(box)).toBeCloseTo(50, 2);
  expect(gsap.getProperty(img, 'scale')).toBeCloseTo(1.15, 4);
});

it('на 25 % времени кривая power4.inOut прошла лишь 1.5625 % пути: закрыто 98.4375 %, масштаб 1.29531', () => {
  const { box, img } = make();
  revealMask(box, img).progress(0.25);
  expect(rightInset(box)).toBeCloseTo(98.4375, 2);
  expect(gsap.getProperty(img, 'scale')).toBeCloseTo(1.2953125, 4);
});

it('в конце маска открыта, масштаб 1', () => {
  const { box, img } = make();
  revealMask(box, img).progress(1);
  expect(rightInset(box)).toBeCloseTo(0, 2);
  expect(gsap.getProperty(img, 'scale')).toBeCloseTo(1, 4);
});

it('маска и картинка идут синхронно при перемотке туда и обратно', () => {
  const { box, img } = make();
  const tl = revealMask(box, img);
  for (const p of [0.8, 0.3, 1, 0.1, 0.6]) {
    tl.progress(p);
    const eased = 1 - rightInset(box) / 100;
    expect(gsap.getProperty(img, 'scale')).toBeCloseTo(1.3 - 0.3 * eased, 3);
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое clip-path: inset',
        text: '`clip-path` обрезает элемент по фигуре: всё, что снаружи, не рисуется. `inset(верх право низ лево)` — прямоугольник, у которого каждая сторона отодвинута внутрь на указанную долю. `inset(0% 100% 0% 0%)` — справа отрезано 100 %, ширина видимой части нулевая; `inset(0% 0% 0% 0%)` — ничего не отрезано. Меняем второе число от 100 к 0: окно открывается слева направо.',
        code: "gsap.fromTo(box, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' });",
      },
      {
        title: 'Встречный масштаб',
        text: 'Если открывать только окно, картинка стоит неподвижно, и эффект выглядит плоско. Лёгкое сжатие внутри (`scale 1.3 → 1`) создаёт ощущение глубины: картинка «садится» в рамку. Масштабируют именно `img` внутри `box`: масштаб самой рамки дал бы не маску, а растущий прямоугольник.',
        code: "tl.fromTo(img, { scale: 1.3 }, { scale: 1 }, '<');",
      },
      {
        title: 'Один таймлайн и общие defaults',
        text: 'Длительность и кривая у обеих частей одинаковые, поэтому выносим их в `defaults` таймлайна, а второй твин ставим в то же время позицией `"<"` (начало предыдущего). Перемотка таймлайна двигает обе части вместе, как нужно для слайдера или скролла.',
        code: "gsap.timeline({ paused: true, defaults: { duration: 1.2, ease: 'power4.inOut' } })",
      },
      {
        title: 'Почему проверки именно такие числа',
        text: 'Кривая `power4.inOut` в GSAP — пятая степень: на середине она даёт ровно 0.5, а на четверти времени — `0.5 · (2 · 0.25)⁵ = 0.015625`, то есть лишь 1.5625 % пути. Тест проверяет оба числа: так видно и маску, и кривую (с `power1.out` по умолчанию цифры были бы другими).',
      },
    ],
    mistakes: [
      'Анимировать `scale` рамки вместо `img`: это не маска, а растягивание блока.',
      'Поставить `<` не туда или забыть: картинка начнёт сжиматься после раскрытия, а не вместе с ним.',
      'Написать значения в разном формате (`inset(0 100% 0 0)` в начале и `inset(0% 0% 0% 0%)` в конце): GSAP сравнивает числа по порядку, и строки с разным числом значений склеятся неверно. Пишите оба края одинаково.',
      'Забыть `paused: true`: перемотка тестом совпадёт со временем кадров, результат плавает.',
    ],
  },
  hints: [
    'Нужен `gsap.timeline({ paused: true })`; внутри два `fromTo`: один для `box` с `clipPath`, второй для `img` со `scale`.',
    'Общие `duration` и `ease` удобно положить в `defaults` таймлайна.',
    'Второй твин ставится в то же время, что и первый, позицией `"<"`.',
  ],
});

export const introTimeline = exercise({
  id: 'gsap-awwwards-intro-timeline',
  title: 'Заставка: занавес, заголовок, подзаголовок',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

// intro({ curtain, title, sub }) -> таймлайн на паузе
//  1. curtain (чёрный занавес поверх страницы): yPercent 0 -> -100, 0.9 с, 'power3.inOut', с самого начала (время 0).
//  2. Сразу после занавеса: display 'none' (иначе невидимый занавес перехватывает клики). Это не отдельный по времени шаг,
//     а мгновенная установка в момент, когда занавес доехал. Перемотка назад должна возвращать занавес.
//  3. Заголовок: new SplitText(title, { type: 'lines,chars', mask: 'lines' }) — буквы поднимаются из-за линии:
//     yPercent 110 -> 0, 0.8 с, 'power3.out', stagger 0.03. Старт на 0.3 с РАНЬШЕ конца занавеса.
//  4. sub: autoAlpha 0 -> 1, 0.6 с. Старт на 0.3 с раньше конца последней буквы заголовка.
export function intro({ curtain, title, sub }) {
  return gsap.timeline({ paused: true });
}
`,
  solution: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

export function intro({ curtain, title, sub }) {
  const split = new SplitText(title, { type: 'lines,chars', mask: 'lines' });
  const tl = gsap.timeline({ paused: true });
  tl.to(curtain, { yPercent: -100, duration: 0.9, ease: 'power3.inOut' }, 0);
  tl.set(curtain, { display: 'none' });
  tl.from(split.chars, { yPercent: 110, duration: 0.8, ease: 'power3.out', stagger: 0.03 }, '-=0.3');
  tl.from(sub, { autoAlpha: 0, duration: 0.6 }, '-=0.3');
  return tl;
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = () => {
  const curtain = document.createElement('div');
  const title = document.createElement('h1');
  title.textContent = 'GSAP';
  const sub = document.createElement('p');
  sub.textContent = 'Заставка';
  document.body.append(curtain, title, sub);
  return { curtain, title, sub };
};
// буквы — элементы без детей (обёртки уровней lines и маски содержат других)
const chars = (title) => [...title.querySelectorAll('*')].filter((n) => n.children.length === 0 && n.textContent.length === 1);

it('таймлайн на паузе; общая длина 1.79 с (занавес 0.9, заголовок с 0.6 до 1.49, подзаголовок с 1.19 до 1.79)', () => {
  const tl = intro(make());
  expect(tl.paused()).toBe(true);
  expect(tl.duration()).toBeCloseTo(1.79, 4);
});

it('заголовок разрезан на 4 буквы', () => {
  const els = make();
  intro(els);
  expect(chars(els.title).map((c) => c.textContent).join('')).toBe('GSAP');
});

it('на 0.45 с занавес прошёл половину пути (power3.inOut на середине даёт 0.5): -50 %', () => {
  const els = make();
  intro(els).time(0.45);
  expect(gsap.getProperty(els.curtain, 'yPercent')).toBeCloseTo(-50, 3);
});

it('кривая занавеса power3.inOut: на четверти пути (0.225 с) пройдено лишь 3.125 %, то есть -3.125', () => {
  const els = make();
  intro(els).time(0.225);
  expect(gsap.getProperty(els.curtain, 'yPercent')).toBeCloseTo(-3.125, 2);
});

it('кривая букв power3.out: через 0.4 с после старта первой буквы (время 1.0 с) она прошла 93.75 % пути, осталось 6.875 %', () => {
  const els = make();
  intro(els).time(1.0);
  expect(gsap.getProperty(chars(els.title)[0], 'yPercent')).toBeCloseTo(6.875, 2);
});

it('пока занавес едет, буквы ещё внизу (до 0.6 с), а подзаголовок прозрачен', () => {
  const els = make();
  intro(els).time(0.59);
  for (const c of chars(els.title)) expect(gsap.getProperty(c, 'yPercent')).toBeCloseTo(110, 3);
  expect(Number(gsap.getProperty(els.sub, 'opacity'))).toBe(0);
});

it('заголовок идёт с перекрытием: к моменту конца занавеса (0.9 с) первая буква уже поднялась', () => {
  const els = make();
  intro(els).time(0.9);
  expect(gsap.getProperty(chars(els.title)[0], 'yPercent')).toBeLessThan(110);
});

it('буквы стартуют по очереди с паузой 0.03 с: в момент 0.69 с первая буква ушла дальше всех, последняя только стартовала', () => {
  const els = make();
  intro(els).time(0.69);
  const ys = chars(els.title).map((c) => Number(gsap.getProperty(c, 'yPercent')));
  expect(ys[0]).toBeLessThan(ys[1]);
  expect(ys[1]).toBeLessThan(ys[2]);
  expect(ys[3]).toBeCloseTo(110, 3);
});

it('подзаголовок: прозрачен до 1.19 с, виден после 1.79 с', () => {
  const els = make();
  const tl = intro(els);
  tl.time(1.18);
  expect(Number(gsap.getProperty(els.sub, 'opacity'))).toBe(0);
  tl.time(1.79);
  expect(Number(gsap.getProperty(els.sub, 'opacity'))).toBe(1);
});

it('подзаголовок скрывается через autoAlpha: до начала он ещё и visibility: hidden, в конце виден', () => {
  const els = make();
  const tl = intro(els);
  tl.time(0);
  expect(els.sub.style.visibility).toBe('hidden');
  tl.progress(1);
  expect(els.sub.style.visibility).not.toBe('hidden');
});

it('в конце все буквы на месте', () => {
  const els = make();
  intro(els).progress(1);
  for (const c of chars(els.title)) expect(gsap.getProperty(c, 'yPercent')).toBeCloseTo(0, 3);
});

it('занавес после окончания не мешает кликам (display: none), а при перемотке назад возвращается', () => {
  const els = make();
  const tl = intro(els);
  tl.time(0.89);
  expect(els.curtain.style.display).not.toBe('none');
  tl.time(0.95);
  expect(els.curtain.style.display).toBe('none');
  tl.time(0.3);
  expect(els.curtain.style.display).not.toBe('none');
});

it('буквы спрятаны маской: у строки заголовка есть обёртка с overflow: clip', () => {
  const els = make();
  intro(els);
  const clipped = [...els.title.querySelectorAll('*')].some((n) => n.style.overflow === 'clip');
  expect(clipped).toBe(true);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один таймлайн вместо цепочки onComplete',
        text: 'Заставка — это четыре шага в определённом порядке с перекрытием. Цепочка `onComplete` не умеет перематываться и плохо читается; таймлайн ([34/02](/learn/34-gsap/02-timeline)) складывает шаги на одну шкалу времени, и все они двигаются одним `progress`.',
        code: 'const tl = gsap.timeline({ paused: true });',
      },
      {
        title: 'Занавес и его конец',
        text: 'Занавес уезжает вверх: `yPercent: -100` (на целую свою высоту). Сразу после него ставим `set(display: none)`: у `set` нулевая длина, он выполнится в момент, когда занавес доехал. У таймлайна `set` обратим: при перемотке назад `display` вернётся, и занавес снова будет закрывать страницу.',
        code: "tl.to(curtain, { yPercent: -100, duration: 0.9, ease: 'power3.inOut' }, 0);\ntl.set(curtain, { display: 'none' });",
      },
      {
        title: 'Перекрытие: «-=0.3»',
        text: 'Позиция `"-=0.3"` — «за 0.3 с до конца таймлайна на данный момент». Конец после `set` всё ещё 0.9 (у `set` нулевая длина), поэтому заголовок стартует на 0.6 с. Без перекрытия (`">"`) заставка выглядит как три отдельных анимации; с перекрытием — как одно движение.',
        code: "tl.from(split.chars, { yPercent: 110, duration: 0.8, ease: 'power3.out', stagger: 0.03 }, '-=0.3');",
      },
      {
        title: 'Откуда 1.79 с',
        text: 'Твин с `stagger` длится `duration + stagger · (букв − 1)`: `0.8 + 0.03 · 3 = 0.89`. Заголовок идёт с 0.6 до 1.49. Подзаголовок стартует на 0.3 с раньше этого конца (1.19) и длится 0.6 с: 1.79.',
      },
      {
        title: 'Маска строки',
        text: '`mask: "lines"` оборачивает каждую строку в элемент с `overflow: clip`. Буквы лежат со сдвигом 110 % вниз, и пока они там, маска их не показывает. Без маски до старта они были бы видны под строкой.',
      },
    ],
    mistakes: [
      'Поставить `display: none` через `onComplete` занавеса: при перемотке назад занавес не вернётся. `set` в таймлайне обратим.',
      'Использовать `">"` вместо `"-=0.3"`: шаги идут впритык, перекрытия нет, а длина становится 2.39 с.',
      'Анимировать `split.lines` вместо `split.chars`, либо `masks` вместо букв (см. квиз выше): эффект «из-за линии» пропадает.',
      'Убирать занавес через `opacity: 0`: он остаётся поверх страницы и ловит клики (см. квиз об `autoAlpha`).',
    ],
  },
  hints: [
    'Порядок: `to(curtain, …, 0)`, потом `set(curtain, { display: "none" })`, потом два `from` с позицией `"-=0.3"`.',
    'Позиция `"-=0.3"` отсчитывается от конца таймлайна на данный момент; у `set` нулевая длина, конец не сдвигается.',
    'Буквы — `split.chars`; `stagger` увеличивает длину твина на `0.03 · (букв − 1)`.',
  ],
});

export const scrambleBug = exercise({
  id: 'gsap-awwwards-scramble-bug',
  title: 'Ссылка «портится» после быстрых наведений',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
gsap.registerPlugin(ScrambleTextPlugin);

// Ссылка меню: при наведении буквы перемешиваются и возвращаются на место.
// Баг: если быстро убрать мышь и навести снова, пока идёт перемешивание, ссылка навсегда остаётся с «мусором»
// в тексте: «КонтUZSN». Исправьте так, чтобы после любого числа наведений в конце снова был исходный текст,
// а живых твинов на ссылке было не больше одного.
export function initScramble(el) {
  el.addEventListener('mouseenter', () => {
    gsap.to(el, {
      duration: 0.6,
      ease: 'none',
      scrambleText: { text: el.textContent, chars: 'upperCase' },
    });
  });
}
`,
  solution: `
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
gsap.registerPlugin(ScrambleTextPlugin);

export function initScramble(el) {
  const original = el.textContent;
  el.addEventListener('mouseenter', () => {
    gsap.killTweensOf(el);
    gsap.to(el, {
      duration: 0.6,
      ease: 'none',
      scrambleText: { text: original, chars: 'upperCase' },
    });
  });
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = (text = 'Контакты') => {
  const el = document.createElement('a');
  el.textContent = text;
  document.body.append(el);
  return el;
};
const enter = (el) => el.dispatchEvent(new MouseEvent('mouseenter'));
const finishAll = (el) => gsap.getTweensOf(el).forEach((t) => t.progress(1));

it('при наведении текст перемешивается, а не остаётся прежним', () => {
  const el = make();
  initScramble(el);
  enter(el);
  gsap.getTweensOf(el)[0].progress(0.3);
  expect(el.textContent).not.toBe('Контакты');
});

it('одно наведение: в конце исходный текст', () => {
  const el = make();
  initScramble(el);
  enter(el);
  finishAll(el);
  expect(el.textContent).toBe('Контакты');
});

it('повторное наведение посреди перемешивания: в конце снова исходный текст', () => {
  const el = make();
  initScramble(el);
  enter(el);
  gsap.getTweensOf(el)[0].progress(0.5);
  enter(el);
  finishAll(el);
  expect(el.textContent).toBe('Контакты');
});

it('десять быстрых наведений подряд: в конце исходный текст', () => {
  const el = make('Проекты');
  initScramble(el);
  for (let i = 0; i < 10; i++) {
    enter(el);
    gsap.getTweensOf(el).forEach((t) => t.progress(0.3 + (i % 3) * 0.2));
  }
  finishAll(el);
  expect(el.textContent).toBe('Проекты');
});

it('живых твинов на ссылке не больше одного, сколько бы ни наводили', () => {
  const el = make();
  initScramble(el);
  enter(el);
  enter(el);
  enter(el);
  expect(gsap.getTweensOf(el).length).toBeLessThanOrEqual(1);
});

it('у каждой ссылки свой исходный текст', () => {
  const a = make('Студия');
  const b = make('Блог');
  initScramble(a);
  initScramble(b);
  enter(a);
  gsap.getTweensOf(a)[0].progress(0.5);
  enter(b);
  finishAll(a);
  finishAll(b);
  expect(a.textContent).toBe('Студия');
  expect(b.textContent).toBe('Блог');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизвести',
        text: 'Наведите (твин A идёт к целевому тексту «Контакты»). На половине уберите и снова наведите: в этот момент в `el.textContent` лежит «КонтUZSN». Новый твин B берёт `text: el.textContent`, то есть целью объявляется уже испорченный текст. Он честно «раскрывает» его, и в конце на ссылке остаётся «КонтUZSN».',
      },
      {
        title: 'Причина: источник истины',
        text: 'Целевой текст должен храниться отдельно от экрана. То, что сейчас показано, — результат анимации, а не исходные данные. Запоминаем `original` один раз при инициализации и всегда анимируем к нему.',
        code: 'const original = el.textContent;\n// …\nscrambleText: { text: original }',
      },
      {
        title: 'Второй дефект: накопление твинов',
        text: 'Каждое наведение создаёт ещё один твин на том же элементе, и они борются за `textContent`. Перед новым твином убиваем старые: `gsap.killTweensOf(el)`. Убитый твин остановится там, где был (в тексте шум), но новый твин стартует из этого шума и пойдёт к `original`.',
        code: 'gsap.killTweensOf(el);',
      },
      {
        title: 'Почему тест смотрит на конец',
        text: 'Шум случаен, поэтому тест не сравнивает промежуточные кадры. Он проверяет инвариант: сколько бы раз ни наводили, после доигрывания остаётся исходный текст, и живых твинов не больше одного.',
      },
    ],
    mistakes: [
      'Брать целевой текст из `el.textContent` в момент события: к этому моменту там может быть что угодно, кроме исходника.',
      'Починить только `killTweensOf`, оставив `text: el.textContent`: после убийства твина в элементе шум, и целью снова станет шум.',
      'Хранить исходный текст в одной общей переменной на все ссылки: у каждой своя (`original` внутри `initScramble`).',
      'Не вернуть исходный текст при `mouseleave`: стоит продумать отдельно, нужен ли возврат сразу (в тесте только наведение).',
    ],
  },
  hints: [
    'Запомните исходный текст один раз, до обработчика: `const original = el.textContent;`.',
    'Цель твина — `original`, а не текущий `el.textContent`.',
    'Перед новым твином уберите прежние: `gsap.killTweensOf(el)`.',
  ],
});

export const loaderModel = exercise({
  id: 'gsap-awwwards-loader-model',
  title: '🔧 Честный прогресс загрузки',
  level: 'S',
  starter: `
// createLoader(minDuration) — то, что стоит за счётчиком загрузки.
//   setReal(p)  — сообщить РЕАЛЬНЫЙ прогресс (доля от 0 до 1: сколько файлов или байтов загружено).
//                 Реальный прогресс не бывает меньше уже полученного: меньшее значение игнорируем.
//                 Больше 1 считаем за 1, отрицательные значения игнорируем.
//   tick(dt)    — прошло dt секунд; вернуть, сколько процентов показать: ЦЕЛОЕ число от 0 до 100.
//                 Правила показа:
//                  · показываем не больше реального (если реально загружено 30 %, на экране не больше 30);
//                  · растёт не быстрее, чем 100 / minDuration процентов в секунду (быстрая загрузка не мигает за долю секунды);
//                  · никогда не убывает; целое число — округление вниз (100 только если действительно 100);
//                  · dt <= 0 ничего не меняет (возвращает текущее значение).
//                  · minDuration <= 0 — без ограничения скорости: показываем реальный прогресс как есть.
//   isDone()    — на экране ровно 100.
function createLoader(minDuration) {
  return {
    setReal(p) {},
    tick(dt) {
      return 0;
    },
    isDone() {
      return false;
    },
  };
}
`,
  solution: `
function createLoader(minDuration) {
  let real = 0;
  let shown = 0;
  return {
    setReal(p) {
      if (p > real) real = Math.min(p, 1);
    },
    tick(dt) {
      if (dt > 0) {
        const target = real * 100;
        shown = minDuration > 0 ? Math.min(target, shown + (100 * dt) / minDuration) : target;
      }
      return Math.floor(shown + 1e-6);
    },
    isDone() {
      return Math.floor(shown + 1e-6) === 100;
    },
  };
}
`,
  tests: `
it('сначала на экране 0, даже если время идёт, а реального прогресса нет', () => {
  const l = createLoader(2);
  expect(l.tick(0.5)).toBe(0);
  expect(l.tick(5)).toBe(0);
  expect(l.isDone()).toBe(false);
});

it('мгновенная загрузка не мигает: за minDuration = 2 с показ растёт по 25 % за полсекунды', () => {
  const l = createLoader(2);
  l.setReal(1);
  expect([l.tick(0.5), l.tick(0.5), l.tick(0.5), l.tick(0.5)]).toEqual([25, 50, 75, 100]);
  expect(l.isDone()).toBe(true);
});

it('после 100 остаётся 100', () => {
  const l = createLoader(1);
  l.setReal(1);
  l.tick(10);
  expect(l.tick(1)).toBe(100);
});

it('показ не обгоняет реальный прогресс', () => {
  const l = createLoader(2);
  l.setReal(0.3);
  expect(l.tick(100)).toBe(30);
  expect(l.isDone()).toBe(false);
  l.setReal(0.6);
  expect(l.tick(0.1)).toBe(35);
  expect(l.tick(100)).toBe(60);
});

it('медленная загрузка: показ идёт за реальным значением', () => {
  const l = createLoader(2);
  l.setReal(0.1);
  expect(l.tick(10)).toBe(10);
  l.setReal(0.35);
  expect(l.tick(0.1)).toBe(15);
});

it('если сообщили меньшее значение (общий размер вырос), показ не убывает и реальное не падает', () => {
  const l = createLoader(2);
  l.setReal(0.5);
  expect(l.tick(100)).toBe(50);
  l.setReal(0.2);
  expect(l.tick(1)).toBe(50);
  l.setReal(0.55);
  expect(l.tick(100)).toBe(55);
});

it('значения вне диапазона: больше 1 — это 1, отрицательные и NaN игнорируются', () => {
  const l = createLoader(1);
  l.setReal(-0.5);
  l.setReal(NaN);
  expect(l.tick(10)).toBe(0);
  l.setReal(5);
  expect(l.tick(10)).toBe(100);
});

it('округление вниз: 99.9 на экране — ещё 99, а не 100', () => {
  const l = createLoader(0);
  l.setReal(0.999);
  expect(l.tick(1)).toBe(99);
  expect(l.isDone()).toBe(false);
});

it('dt <= 0 ничего не меняет', () => {
  const l = createLoader(2);
  l.setReal(1);
  expect(l.tick(1)).toBe(50);
  expect(l.tick(0)).toBe(50);
  expect(l.tick(-3)).toBe(50);
});

it('minDuration = 0: без ограничения скорости показываем реальный прогресс, но при dt = 0 всё равно ничего не меняется', () => {
  const l = createLoader(0);
  l.setReal(0.42);
  expect(l.tick(0)).toBe(0);
  expect(l.tick(0.01)).toBe(42);
});

it('случайная загрузка: показ растёт монотонно, не обгоняет реальное и не превышает лимит скорости', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let round = 0; round < 50; round++) {
    const min = 0.5 + rnd() * 3;
    const l = createLoader(min);
    let real = 0;
    let prev = 0;
    for (let i = 0; i < 80; i++) {
      if (rnd() < 0.4) { real = Math.min(1, real + rnd() * 0.15); l.setReal(real); }
      const dt = rnd() * 0.1;
      const v = l.tick(dt);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(Math.floor(real * 100 + 1e-6));
      expect(v - prev).toBeLessThanOrEqual(Math.ceil((100 * dt) / min) + 1);
      prev = v;
    }
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем это нужно',
        text: 'Счётчик, привязанный напрямую к реальной загрузке, дёргается: «37, 38, 91, 92, 100». Если всё в кэше, он мигает за доли секунды, и посетитель не успевает понять, что это было. Поэтому показываемое число — не реальное, а **догоняющее** его, с ограничением скорости.',
      },
      {
        title: 'Два числа: real и shown',
        text: '`real` — что реально загрузилось (его присылают снаружи через `setReal`). `shown` — что видит человек. Правило одно: `shown` едет к `real`, но не быстрее `100 / minDuration` процентов в секунду. За `dt` секунд шаг не больше `100 · dt / minDuration`.',
        code: 'shown = Math.min(real * 100, shown + (100 * dt) / minDuration);',
      },
      {
        title: 'Пример на числах',
        text: '`minDuration = 2`, `real = 1` сразу. Шаг за 0.5 с: `100 · 0.5 / 2 = 25`. Показ: 25, 50, 75, 100. Если `real = 0.3`, то `min(30, …)` останавливает показ на 30, пока реальность не продвинется.',
      },
      {
        title: 'Монотонность и целые',
        text: '`real` обновляем только вверх (`if (p > real)`): общий размер может вырасти, и «реальные» 50 % вдруг станут 20 %, а на экране число назад не ходит. `shown` не убывает само, потому что `real · 100 ≥ shown`. Для экрана берём `Math.floor`: 99.9 % — это ещё 99, а не 100 (маленькая добавка `1e-6` гасит ошибки накопления дробных чисел: `29.999999…` не должно стать 29).',
        code: 'return Math.floor(shown + 1e-6);',
      },
      {
        title: 'Без ограничения',
        text: 'При `minDuration <= 0` делить нельзя (и смысла нет): показываем реальное значение. Это отдельная ветка, а не деление на ноль.',
      },
    ],
    mistakes: [
      'Округлять `Math.round` вместо `Math.floor`: на 99.6 % экран покажет 100 и страница закроет заставку раньше, чем всё загрузилось.',
      'Считать шаг без `dt` (фиксированный `+1` на тик): скорость зависит от частоты кадров (на 144 Гц вдвое быстрее, чем на 60). Скорость всегда умножают на время кадра.',
      'Позволить `real` убывать: показ при этом не убывает, но следующая загрузка «застревает» до того, как реальность догонит прежнее значение.',
      'Забыть про `dt <= 0`: после возврата во вкладку отрицательное или нулевое время ломает накопление.',
    ],
  },
  hints: [
    'Нужны две переменные: `real` (от `setReal`, только вверх, не больше 1) и `shown` (дробное, для плавности).',
    'Шаг за `dt`: `shown = Math.min(real * 100, shown + 100 * dt / minDuration)`.',
    'Вернуть `Math.floor(shown + 1e-6)`; `isDone` — когда это значение равно 100.',
  ],
});

export const introDemo = playground({
  id: 'gsap-awwwards-intro-demo',
  env: 'react',
  title: 'Заставка целиком: счётчик, занавес, заголовок, подзаголовок',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

export default function App() {
  const stage = useRef(null);
  const tlRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [overlap, setOverlap] = useState(0.3);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(stage);
      const state = { n: 0 };
      const count = q('.count')[0];
      const bar = q('.bar')[0];
      const split = new SplitText(q('.title')[0], { type: 'lines,chars', mask: 'lines' });
      const tl = gsap.timeline({ paused: true, onUpdate: () => setProgress(tl.progress()) });

      // 1. счётчик и полоса: один источник числа
      tl.to(state, {
        n: 100, duration: 1.2, ease: 'power2.inOut', snap: { n: 1 },
        onUpdate: () => {
          count.textContent = String(state.n).padStart(3, '0');
          gsap.set(bar, { scaleX: state.n / 100 });
        },
      });
      // 2. надписи на занавесе гаснут, занавес уезжает вверх и пропадает из вёрстки
      tl.to(q('.curtain-ui'), { autoAlpha: 0, duration: 0.25 }, '>0.1');
      tl.to(q('.curtain'), { yPercent: -100, duration: 0.9, ease: 'power3.inOut' }, '>');
      tl.set(q('.curtain'), { display: 'none' });
      // 3. заголовок поднимается из-за линии, начиная до конца занавеса
      tl.from(split.chars, { yPercent: 110, duration: 0.8, ease: 'power3.out', stagger: 0.03 }, '-=' + overlap);
      // 4. подзаголовок
      tl.from(q('.sub'), { autoAlpha: 0, y: 10, duration: 0.6 }, '-=0.3');
      tlRef.current = tl;
    }, stage);
    return () => ctx.revert();
  }, [overlap]);

  const play = () => tlRef.current.restart();
  const scrub = (e) => tlRef.current.pause().progress(Number(e.target.value));

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <button onClick={play} style={{ marginRight: 12 }}>Играть</button>
      <label style={{ marginRight: 12 }}>
        Перекрытие заголовка: {overlap.toFixed(1)} с{' '}
        <input type="range" min="0" max="0.8" step="0.1" value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} />
      </label>
      <label>
        Время:{' '}
        <input type="range" min="0" max="1" step="0.001" value={progress} onChange={scrub} />
      </label>
      <div ref={stage} style={{ position: 'relative', overflow: 'hidden', height: 220, marginTop: 10, background: '#f4f1ea', color: '#1a1a1a', borderRadius: 8 }}>
        <div style={{ padding: 28 }}>
          <h1 className="title" style={{ margin: 0, fontSize: 48, lineHeight: 1.1 }}>Студия движения</h1>
          <p className="sub" style={{ margin: '12px 0 0', fontSize: 18 }}>Сайты, которые хочется потрогать</p>
        </div>
        <div className="curtain" style={{ position: 'absolute', inset: 0, background: '#111', color: '#fff' }}>
          <div className="curtain-ui">
            <div className="count" style={{ position: 'absolute', left: 24, bottom: 36, fontSize: 56, fontFamily: 'ui-monospace, monospace' }}>000</div>
            <div className="bar" style={{ position: 'absolute', left: 24, right: 24, bottom: 20, height: 4, background: '#fff', transformOrigin: 'left center', transform: 'scaleX(0)' }} />
          </div>
        </div>
      </div>
    </div>
  );
}
`,
});

export const linesDemo = playground({
  id: 'gsap-awwwards-lines-demo',
  env: 'react',
  title: 'Reveal по строкам: ритм, маска и кривая',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

const EASES = ['power3.out', 'expo.out', 'back.out(1.7)', 'power1.inOut'];

export default function App() {
  const box = useRef(null);
  const info = useRef(null);
  const tlRef = useRef(null);
  const [stagger, setStagger] = useState(0.1);
  const [duration, setDuration] = useState(0.9);
  const [ease, setEase] = useState('power3.out');
  const [mask, setMask] = useState(true);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const split = new SplitText(box.current.querySelector('p'), {
        type: 'lines',
        mask: mask ? 'lines' : undefined,
        autoSplit: true,
        onSplit(self) {
          info.current.textContent = 'строк: ' + self.lines.length + (mask ? ' · масок: ' + self.masks.length : '');
          const tween = gsap.from(self.lines, mask
            ? { yPercent: 110, duration, ease, stagger }
            : { y: 30, autoAlpha: 0, duration, ease, stagger });
          tlRef.current = tween;
          return tween;
        },
      });
    }, box);
    return () => ctx.revert();
  }, [stagger, duration, ease, mask]);

  const field = { marginRight: 12, marginBottom: 6, display: 'inline-block' };

  return (
    <div ref={box} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={field}>Пауза между строками: {stagger.toFixed(2)} с{' '}
        <input type="range" min="0" max="0.3" step="0.01" value={stagger} onChange={(e) => setStagger(Number(e.target.value))} />
      </label>
      <label style={field}>Длительность: {duration.toFixed(1)} с{' '}
        <input type="range" min="0.3" max="2" step="0.1" value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
      </label>
      <label style={field}>Кривая:{' '}
        <select value={ease} onChange={(e) => setEase(e.target.value)}>
          {EASES.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <label style={field}>
        <input type="checkbox" checked={mask} onChange={(e) => setMask(e.target.checked)} /> маска
      </label>
      <button onClick={() => tlRef.current && tlRef.current.restart()} style={{ marginBottom: 6 }}>Повторить</button>
      <p style={{ maxWidth: 420, fontSize: 22, lineHeight: 1.4, margin: '8px 0', padding: 8, border: '1px dashed #999' }}>
        Хороший абзац на лендинге появляется не разом, а строка за строкой: взгляд сам идёт сверху вниз и успевает прочитать.
      </p>
      <div ref={info} style={{ fontSize: 13, color: '#555' }} />
    </div>
  );
}
`,
});

export const scrambleLinksDemo = playground({
  id: 'gsap-awwwards-scramble-links-demo',
  env: 'react',
  title: 'Меню с перемешиванием при наведении: с багом и без',
  code: `
import { useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
gsap.registerPlugin(ScrambleTextPlugin);

const ITEMS = ['Проекты', 'Студия', 'Контакты', 'Блог'];

export default function App() {
  const menu = useRef(null);
  const [bug, setBug] = useState(false);
  const bugRef = useRef(false);
  bugRef.current = bug;

  const enter = (e) => {
    const el = e.currentTarget;
    if (!bugRef.current) gsap.killTweensOf(el);
    // с багом цель берётся с экрана, без бага — из data-text, где лежит исходник
    const text = bugRef.current ? el.textContent : el.dataset.text;
    gsap.to(el, { duration: 0.6, ease: 'none', scrambleText: { text, chars: 'upperCase' } });
  };

  const reset = () => {
    menu.current.querySelectorAll('a').forEach((el) => {
      gsap.killTweensOf(el);
      el.textContent = el.dataset.text;
    });
  };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={{ marginRight: 12 }}>
        <input type="checkbox" checked={bug} onChange={(e) => setBug(e.target.checked)} /> версия с багом
      </label>
      <button onClick={reset}>Вернуть тексты</button>
      <p style={{ fontSize: 13, color: '#555' }}>Проведите мышью по ссылке туда-обратно несколько раз подряд, не дожидаясь конца эффекта.</p>
      <nav ref={menu} style={{ display: 'flex', gap: 24, fontSize: 24, fontFamily: 'ui-monospace, monospace' }}>
        {ITEMS.map((t) => (
          <a key={t} data-text={t} href="#" onClick={(e) => e.preventDefault()} onMouseEnter={enter} style={{ color: '#111', textDecoration: 'none', minWidth: 120 }}>{t}</a>
        ))}
      </nav>
    </div>
  );
}
`,
});

export const maskDemo = playground({
  id: 'gsap-awwwards-mask-demo',
  env: 'react',
  title: 'Раскрытие маской: направление и встречный масштаб',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const SHAPES = {
  left: ['inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)', 'слева направо'],
  bottom: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)', 'снизу вверх'],
  center: ['inset(50% 50% 50% 50%)', 'inset(0% 0% 0% 0%)', 'из центра'],
  circle: ['circle(0% at 50% 50%)', 'circle(75% at 50% 50%)', 'круг'],
};

export default function App() {
  const root = useRef(null);
  const tlRef = useRef(null);
  const [shape, setShape] = useState('left');
  const [counter, setCounter] = useState(true);
  const [ease, setEase] = useState('power4.inOut');

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const [from, to] = SHAPES[shape];
      const tl = gsap.timeline({ defaults: { duration: 1.2, ease } });
      tl.fromTo('.box', { clipPath: from }, { clipPath: to });
      if (counter) tl.fromTo('.img', { scale: 1.3 }, { scale: 1 }, '<');
      tlRef.current = tl;
    }, root);
    return () => ctx.revert();
  }, [shape, counter, ease]);

  const field = { marginRight: 12, marginBottom: 6, display: 'inline-block' };

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={field}>Форма:{' '}
        <select value={shape} onChange={(e) => setShape(e.target.value)}>
          {Object.entries(SHAPES).map(([key, v]) => <option key={key} value={key}>{v[2]}</option>)}
        </select>
      </label>
      <label style={field}>Кривая:{' '}
        <select value={ease} onChange={(e) => setEase(e.target.value)}>
          <option value="power4.inOut">power4.inOut</option>
          <option value="expo.inOut">expo.inOut</option>
          <option value="none">none (линейно)</option>
        </select>
      </label>
      <label style={field}><input type="checkbox" checked={counter} onChange={(e) => setCounter(e.target.checked)} /> встречный масштаб</label>
      <button onClick={() => tlRef.current.restart()} style={{ marginBottom: 6 }}>Повторить</button>
      <div className="box" style={{ width: 300, height: 190, overflow: 'hidden', background: '#222', marginTop: 8 }}>
        <div className="img" style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #ff7a59, #6c5ce7 60%, #00b894)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 36, fontWeight: 700 }}>
          MASK
        </div>
      </div>
    </div>
  );
}
`,
});

export const loaderDemo = playground({
  id: 'gsap-awwwards-loader-demo',
  env: 'react',
  title: 'Счётчик загрузки: реальный прогресс и показанный',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

// та же модель, что в задаче «Честный прогресс загрузки»
function createLoader(minDuration) {
  let real = 0;
  let shown = 0;
  return {
    setReal(p) { if (p > real) real = Math.min(p, 1); },
    tick(dt) {
      if (dt > 0) {
        const target = real * 100;
        shown = minDuration > 0 ? Math.min(target, shown + (100 * dt) / minDuration) : target;
      }
      return Math.floor(shown + 1e-6);
    },
    isDone() { return Math.floor(shown + 1e-6) === 100; },
  };
}

const NETWORKS = { fast: ['быстрая сеть (0.4 с)', 0.4, 1], normal: ['обычная (4 с)', 4, 1], slow: ['медленная (9 с)', 9, 1], stuck: ['застряла на 80 %', 3, 0.8] };

export default function App() {
  const count = useRef(null);
  const bar = useRef(null);
  const realEl = useRef(null);
  const status = useRef(null);
  const stop = useRef(() => {});
  const [net, setNet] = useState('fast');
  const [min, setMin] = useState(2);

  const draw = (shown, real) => {
    count.current.textContent = String(shown).padStart(3, '0');
    bar.current.style.transform = 'scaleX(' + shown / 100 + ')';
    realEl.current.textContent = 'реально загружено: ' + Math.floor(real * 100) + ' %';
  };

  const start = () => {
    stop.current();
    const [, seconds, cap] = NETWORKS[net];
    const loader = createLoader(min);
    let elapsed = 0;
    status.current.textContent = 'загружаем…';
    draw(0, 0);
    const tick = (time, deltaTime) => {
      const dt = deltaTime / 1000;
      elapsed += dt;
      const real = Math.min(cap, elapsed / seconds);
      loader.setReal(real);
      const shown = loader.tick(dt);
      draw(shown, real);
      if (loader.isDone()) {
        gsap.ticker.remove(tick);
        status.current.textContent = 'готово: заставка может уезжать';
      } else if (cap < 1 && shown >= 80) {
        status.current.textContent = 'ждём: показ упёрся в реальные 80 %';
      }
    };
    gsap.ticker.add(tick);
    stop.current = () => gsap.ticker.remove(tick);
  };

  useEffect(() => () => stop.current(), []);

  const field = { marginRight: 12, marginBottom: 6, display: 'inline-block' };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={field}>Сеть:{' '}
        <select value={net} onChange={(e) => setNet(e.target.value)}>
          {Object.entries(NETWORKS).map(([key, v]) => <option key={key} value={key}>{v[0]}</option>)}
        </select>
      </label>
      <label style={field}>Минимум показа: {min.toFixed(1)} с{' '}
        <input type="range" min="0" max="4" step="0.5" value={min} onChange={(e) => setMin(Number(e.target.value))} />
      </label>
      <button onClick={start} style={{ marginBottom: 6 }}>Загрузить</button>
      <div style={{ background: '#111', color: '#fff', padding: 16, borderRadius: 8, marginTop: 8 }}>
        <div ref={count} style={{ fontSize: 56, fontFamily: 'ui-monospace, monospace' }}>000</div>
        <div style={{ height: 4, background: '#444', marginTop: 8 }}>
          <div ref={bar} style={{ height: 4, background: '#fff', transformOrigin: 'left center', transform: 'scaleX(0)' }} />
        </div>
        <div ref={realEl} style={{ fontSize: 13, marginTop: 10, opacity: 0.8 }}>реально загружено: 0 %</div>
        <div ref={status} style={{ fontSize: 13, opacity: 0.8 }}>нажмите «Загрузить»</div>
      </div>
    </div>
  );
}
`,
});
