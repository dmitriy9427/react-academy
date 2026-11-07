import { exercise, playground, quiz } from '../../src/data/types';

export const massQuiz = quiz({
  id: 'anim-spring-mass',
  level: 'M',
  question:
    'Пружина `{ stiffness: 200, damping: 20, mass: 1 }` нравится дизайнеру. Чтобы «утяжелить» модалку, массу подняли до 4, жёсткость и затухание не трогали. Что произойдёт?',
  options: [
    {
      text: 'Частота ω₀ = √(k/m) упадёт вдвое: движение станет вдвое медленнее',
      correct: true,
      explain: '√(200/1) ≈ 14,1 рад/с против √(200/4) ≈ 7,1 рад/с. Время одного «качания» выросло в 2 раза.',
    },
    {
      text: 'ζ = c / (2√(km)) упадёт вдвое (с 0,71 до 0,35): появятся заметные колебания',
      correct: true,
      explain:
        'Масса входит и в знаменатель ζ. Хотели «тяжелее» — получили «тяжелее и пружинистее». Чтобы сохранить характер, затухание тоже надо удвоить: c = 40.',
    },
    {
      text: 'Ничего не изменится: масса влияет только на начальную скорость',
      explain: 'Масса — делитель ускорения a = (−kx − cv) / m: при той же силе тяжёлое тело разгоняется и тормозит медленнее.',
    },
    {
      text: 'Перелёт исчезнет: тяжёлое тело инертнее и не проскакивает',
      explain: 'Наоборот: инерция тянет дальше, а затухание не выросло — перелёт увеличится.',
    },
  ],
});

export const eulerQuiz = quiz({
  id: 'anim-spring-euler',
  level: 'S',
  question:
    'Пружинная анимация на ноутбуке плавная, а на телефоне в режиме энергосбережения (30 кадров в секунду) жёсткая пружина раскачивается всё сильнее и улетает за экран. Интегратор: `x += v * dt; v += a * dt`, где `dt` — время с прошлого кадра. Что верно?',
  options: [
    {
      text: 'Это явный Эйлер: позиция обновляется старой скоростью, и на крупном шаге каждый шаг добавляет энергию',
      correct: true,
      explain: 'Явный Эйлер неустойчив для колебаний: амплитуда растёт как (1 + (ω·dt)²)^(n/2). Чем жёстче пружина и крупнее шаг, тем быстрее разнос.',
    },
    {
      text: 'Поменять порядок: `v += a * dt; x += v * dt` (полунеявный Эйлер) — энергия перестаёт расти',
      correct: true,
      explain: 'Полунеявный (симплектический) Эйлер сохраняет энергию в среднем: он устойчив, пока ω·dt < 2. Цена — одна переставленная строка.',
    },
    {
      text: 'Делить большой `dt` на несколько подшагов по 1/120 с и ограничивать `dt` сверху (вкладка была в фоне)',
      correct: true,
      explain: 'Физика не должна зависеть от частоты кадров. Подшаги делают результат одинаковым на 30 и 144 Гц, а ограничение спасает от «прыжка» после фоновой вкладки.',
    },
    {
      text: 'Это нормально: на 30 Гц анимация просто должна выглядеть хуже',
      explain: 'Хуже — значит дёрганнее, а не «улетает». Разнос — ошибка интегратора, а не свойство низкой частоты.',
    },
  ],
});

export const reducedMotionQuiz = quiz({
  id: 'anim-reduced-motion-what',
  level: 'M',
  question: 'У пользователя включено «Уменьшить движение» (`prefers-reduced-motion: reduce`). Что из этого правильно сделать?',
  options: [
    {
      text: 'Заменить въезд модалки сбоку на плавное появление (`opacity`)',
      correct: true,
      explain: 'Вестибулярные реакции вызывает движение через экран, масштаб и параллакс. Перекрёстное затухание передаёт ту же смену состояния без движения.',
    },
    {
      text: 'Отключить параллакс фона и автоматически запускающиеся бесконечные анимации',
      correct: true,
      explain: 'Это декоративное движение, не связанное с действием пользователя, — главный кандидат на удаление (WCAG 2.3.3 и 2.2.2).',
    },
    {
      text: 'Убрать все переходы через `* { transition: none !important; animation: none !important }`',
      explain:
        '«Уменьшить» не значит «удалить всё». Пропадут индикатор загрузки, подсветка фокуса, смена цвета кнопки — интерфейс станет менее понятным. А `animationend`/`transitionend`, на которые опирается код, перестанут приходить.',
    },
    {
      text: 'Оставить индикатор загрузки, но заменить вращение на пульсацию прозрачности',
      correct: true,
      explain: 'Индикатор несёт смысл («идёт работа») — его оставляют, но выбирают наименее «двигательный» вариант.',
    },
  ],
});

export const motionPreference = exercise({
  id: 'anim-motion-preference',
  title: 'Какую анимацию показать при prefers-reduced-motion',
  level: 'J',
  starter: `
// motionPreference(anim, reduce) -> 'full' | 'reduced' | 'none'
//   anim = { kind, distance = 0, loop = false, essential = false }
//     kind: 'move' | 'scale' | 'rotate' | 'parallax' | 'fade' | 'color'
//     distance — насколько пикселей элемент смещается (для move/scale/rotate — видимое смещение краёв)
//     loop — бесконечная анимация, запускается сама; essential — несёт смысл (индикатор загрузки)
//   reduce — пользователь включил «Уменьшить движение».
// Правила, по порядку:
//   1. reduce === false → 'full'.
//   2. parallax → 'none'.
//   3. loop → 'reduced', если essential, иначе 'none'.
//   4. fade и color → 'full' (не движение — безопасны).
//   5. move, scale, rotate: distance <= 8 → 'full' (микро-движение), иначе 'reduced' (заменить на fade).
function motionPreference(anim, reduce) {
  return 'full';
}
`,
  solution: `
function motionPreference(anim, reduce) {
  const { kind, distance = 0, loop = false, essential = false } = anim;
  if (!reduce) return 'full';
  if (kind === 'parallax') return 'none';
  if (loop) return essential ? 'reduced' : 'none';
  if (kind === 'fade' || kind === 'color') return 'full';
  return distance <= 8 ? 'full' : 'reduced';
}
`,
  tests: `
it('без reduce — всё как задумано', () => {
  expect(motionPreference({ kind: 'parallax' }, false)).toBe('full');
  expect(motionPreference({ kind: 'move', distance: 400 }, false)).toBe('full');
});

it('параллакс при reduce убираем всегда', () => {
  expect(motionPreference({ kind: 'parallax', distance: 2 }, true)).toBe('none');
});

it('бесконечные: декоративные убираем, смысловые смягчаем', () => {
  expect(motionPreference({ kind: 'rotate', loop: true }, true)).toBe('none');
  expect(motionPreference({ kind: 'rotate', loop: true, essential: true }, true)).toBe('reduced');
  expect(motionPreference({ kind: 'fade', loop: true }, true)).toBe('none');
});

it('fade и color безопасны', () => {
  expect(motionPreference({ kind: 'fade' }, true)).toBe('full');
  expect(motionPreference({ kind: 'color' }, true)).toBe('full');
});

it('движение: микро — оставляем, крупное — заменяем', () => {
  expect(motionPreference({ kind: 'move', distance: 8 }, true)).toBe('full');
  expect(motionPreference({ kind: 'move', distance: 9 }, true)).toBe('reduced');
  expect(motionPreference({ kind: 'scale', distance: 120 }, true)).toBe('reduced');
  expect(motionPreference({ kind: 'move' }, true)).toBe('full');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Настройка «Уменьшить движение» — сигнал «движение мне вредит», а не «выключи интерфейс». Ответ — не одно правило на всё приложение, а решение для каждого вида анимации. Функция-политика делает это решение явным и тестируемым, а компоненты просто спрашивают её.',
      },
      {
        title: 'Сначала — общий случай',
        text: 'Без `reduce` ничего не меняем. Значения по умолчанию задаём деструктуризацией: в вызовах `distance` часто опускают.',
        code: `const { kind, distance = 0, loop = false, essential = false } = anim;
if (!reduce) return 'full';`,
      },
      {
        title: 'Порядок правил важен',
        text: 'Параллакс опаснее всего и не несёт смысла — убираем первым. Бесконечные проверяем до «безопасных» видов: пульсирующий скелетон — это `fade`, но он мелькает бесконечно, и без смысловой нагрузки его тоже выключают.',
        code: `if (kind === 'parallax') return 'none';
if (loop) return essential ? 'reduced' : 'none';`,
      },
      {
        title: 'Движение по расстоянию',
        text: 'Смещение на несколько пикселей (кнопка «вдавливается», галочка слегка подпрыгивает) не вызывает вестибулярных реакций — его оставляют. Крупное движение заменяют на появление.',
        code: `if (kind === 'fade' || kind === 'color') return 'full';
return distance <= 8 ? 'full' : 'reduced';`,
      },
    ],
    mistakes: [
      'Проверить `fade` раньше `loop` — бесконечное мерцание останется включённым.',
      'Возвращать `none` для всего при `reduce`: пропадут смена состояния и обратная связь, интерфейс станет «мёртвым».',
      'Сравнивать `distance < 8` вместо `<= 8` — граница по условию входит в «микро».',
    ],
  },
  hints: ['Каждое правило — ранний `return` в порядке из комментария.', 'Не забудьте значения по умолчанию для `distance`, `loop`, `essential`.'],
});

export const springStepEx = exercise({
  id: 'anim-spring-step',
  title: 'Шаг пружины: полунеявный Эйлер и подшаги',
  level: 'M',
  starter: `
// Пружина: сила F = −stiffness·(x − target) − damping·v, ускорение a = F / mass.
//
// springStep(state, cfg, dt) -> { x, v }
//   state = { x, v }; cfg = { stiffness, damping, mass, target }; dt — секунды.
//   Полунеявный Эйлер: сначала новая скорость v + a·dt, потом позиция x + (новая v)·dt.
//   state не мутировать.
//
// advance(state, cfg, elapsed, maxStep = 1 / 120) -> { x, v }
//   Продвинуть пружину на elapsed секунд, не завися от частоты кадров:
//   - elapsed <= 0 → вернуть state как есть;
//   - elapsed больше 0.1 (вкладка была в фоне) → считать как 0.1;
//   - разбить на n = Math.ceil(elapsed / maxStep) равных шагов и выполнить springStep n раз.
function springStep(state, cfg, dt) {
  return state;
}

function advance(state, cfg, elapsed, maxStep = 1 / 120) {
  return state;
}
`,
  solution: `
function springStep(state, cfg, dt) {
  const a = (-cfg.stiffness * (state.x - cfg.target) - cfg.damping * state.v) / cfg.mass;
  const v = state.v + a * dt;
  return { x: state.x + v * dt, v };
}

function advance(state, cfg, elapsed, maxStep = 1 / 120) {
  if (elapsed <= 0) return state;
  const time = Math.min(elapsed, 0.1);
  const n = Math.ceil(time / maxStep);
  let s = state;
  for (let i = 0; i < n; i++) s = springStep(s, cfg, time / n);
  return s;
}
`,
  tests: `
const cfg = { stiffness: 100, damping: 10, mass: 1, target: 1 };

it('один шаг: скорость, потом позиция новой скоростью', () => {
  const s = springStep({ x: 0, v: 0 }, cfg, 0.1);
  expect(s.v).toBeCloseTo(10);
  expect(s.x).toBeCloseTo(1); // явный Эйлер дал бы 0
});

it('учитывает затухание и массу', () => {
  const s = springStep({ x: 1, v: 2 }, { ...cfg, mass: 2 }, 0.01);
  expect(s.v).toBeCloseTo(2 + (-10 * 2 / 2) * 0.01);
  expect(s.x).toBeCloseTo(1 + s.v * 0.01);
});

it('в равновесии стоит на месте и не мутирует state', () => {
  const st = { x: 1, v: 0 };
  expect(springStep(st, cfg, 0.016)).toEqual({ x: 1, v: 0 });
  springStep({ x: 0, v: 0 }, cfg, 0.016);
  expect(st).toEqual({ x: 1, v: 0 });
});

it('жёсткая пружина на шаге 1/30 не разносится', () => {
  const stiff = { stiffness: 900, damping: 4, mass: 1, target: 1 };
  let s = { x: 0, v: 0 };
  let worst = 0;
  for (let i = 0; i < 120; i++) {
    s = springStep(s, stiff, 1 / 30);
    if (i > 90) worst = Math.max(worst, Math.abs(s.x - 1));
  }
  expect(worst).toBeLessThan(1);
});

it('advance: результат почти не зависит от частоты кадров', () => {
  const run = (hz) => {
    let s = { x: 0, v: 0 };
    for (let i = 0; i < hz / 2; i++) s = advance(s, cfg, 1 / hz);
    return s.x;
  };
  expect(run(30)).toBeCloseTo(run(144), 2);
});

it('advance: равные подшаги не крупнее maxStep', () => {
  let s = { x: 0, v: 0 };
  for (let i = 0; i < 4; i++) s = springStep(s, cfg, 0.04 / 4);
  const a = advance({ x: 0, v: 0 }, cfg, 0.04, 0.011);
  expect(a.x).toBeCloseTo(s.x, 10);
  expect(a.v).toBeCloseTo(s.v, 10);
});

it('advance: долгая пауза обрезается до 0.1 с, нулевой шаг — без изменений', () => {
  const a = advance({ x: 0, v: 0 }, cfg, 5);
  const b = advance({ x: 0, v: 0 }, cfg, 0.1);
  expect(a.x).toBeCloseTo(b.x, 10);
  const st = { x: 0.3, v: 2 };
  expect(advance(st, cfg, 0)).toBe(st);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'У пружины нет длительности: её положение в следующий момент зависит от текущего положения и скорости. Анимация на каждом кадре делает шаг численного интегрирования. От того, как написан этот шаг, зависит, будет ли анимация одинаковой на 30, 60 и 144 Гц и не «разнесёт» ли её.',
      },
      {
        title: 'Сила и ускорение',
        text: 'Закон Гука тянет к цели пропорционально отклонению, затухание тормозит пропорционально скорости. Делим на массу — получаем ускорение.',
        code: `const a = (-cfg.stiffness * (state.x - cfg.target) - cfg.damping * state.v) / cfg.mass;`,
      },
      {
        title: 'Порядок: сначала скорость',
        text: 'Явный Эйлер двигает позицию **старой** скоростью — для колебаний это каждый шаг подкачивает энергию. Полунеявный сначала обновляет скорость и двигает позицию **новой**. Разница в одной строке, а устойчивость — до ω·dt < 2.',
        code: `const v = state.v + a * dt;
return { x: state.x + v * dt, v };`,
      },
      {
        title: 'Подшаги и ограничение',
        text: 'Кадр на 30 Гц — это 33 мс, на 144 Гц — 7 мс. Делим прошедшее время на равные куски не больше `maxStep` — результат одинаков на любом экране. Ограничение 0,1 с спасает от прыжка после фоновой вкладки, где rAF не вызывался секундами.',
        code: `const time = Math.min(elapsed, 0.1);
const n = Math.ceil(time / maxStep);
for (let i = 0; i < n; i++) s = springStep(s, cfg, time / n);`,
      },
    ],
    mistakes: [
      'Двигать позицию до обновления скорости — явный Эйлер, жёсткая пружина на 30 Гц улетает.',
      'Шаг `maxStep` вместо `time / n`: последний кусок «съедает» лишнее время, и движение зависит от частоты кадров.',
      'Не ограничивать `elapsed`: вернулись на вкладку через 10 секунд — 1200 подшагов в одном кадре или прыжок в конец.',
    ],
  },
  hints: ['`springStep` — три строки: ускорение, скорость, позиция.', 'В `advance` шаг подшага — `time / n`, а не `maxStep`.'],
});

export const settleTimeEx = exercise({
  id: 'anim-spring-settle-time',
  title: 'Когда пружина успокоится',
  level: 'M',
  starter: `
// settleTime(cfg, opts) -> миллисекунды (целое) или Infinity
//   cfg = { stiffness, damping, mass }
//   opts = { from = 0, to = 1, velocity = 0, restDelta = 0.001, restSpeed = 0.01, maxMs = 10000 }
//   Интегрируйте шагом 1 мс (dt = 0.001 с) полунеявным Эйлером (step уже готов).
//   Пружина в покое, когда ОДНОВРЕМЕННО |x − to| < restDelta и |v| < restSpeed.
//   Вернуть номер первого миллисекундного шага, на котором она в покое (проверка — до шага;
//   если в покое сразу — 0). Если до maxMs включительно не успокоилась — Infinity.
function step(s, cfg, to, dt) {
  const a = (-cfg.stiffness * (s.x - to) - cfg.damping * s.v) / cfg.mass;
  const v = s.v + a * dt;
  return { x: s.x + v * dt, v };
}

function settleTime(cfg, opts = {}) {
  return 0;
}
`,
  solution: `
function step(s, cfg, to, dt) {
  const a = (-cfg.stiffness * (s.x - to) - cfg.damping * s.v) / cfg.mass;
  const v = s.v + a * dt;
  return { x: s.x + v * dt, v };
}

function settleTime(cfg, opts = {}) {
  const { from = 0, to = 1, velocity = 0, restDelta = 0.001, restSpeed = 0.01, maxMs = 10000 } = opts;
  let s = { x: from, v: velocity };
  for (let ms = 0; ms <= maxMs; ms++) {
    if (Math.abs(s.x - to) < restDelta && Math.abs(s.v) < restSpeed) return ms;
    s = step(s, cfg, to, 0.001);
  }
  return Infinity;
}
`,
  tests: `
const soft = { stiffness: 100, damping: 10, mass: 1 };

it('мягкая пружина: около 1,3 с', () => {
  const t = settleTime(soft);
  expect(t).toBeGreaterThan(1150);
  expect(t).toBeLessThan(1500);
  expect(Number.isInteger(t)).toBe(true);
});

it('критическое затухание быстрее и недо-, и перезатухания', () => {
  const crit = settleTime({ stiffness: 100, damping: 20, mass: 1 });
  expect(crit).toBeLessThan(settleTime(soft));
  expect(crit).toBeLessThan(settleTime({ stiffness: 100, damping: 60, mass: 1 }));
});

it('пролёт через цель на скорости — ещё не покой', () => {
  // недозатухающая пружина впервые пересекает 1 примерно через 0,24 с — на полной скорости
  expect(settleTime(soft, { restDelta: 0.05 })).toBeGreaterThan(400);
});

it('уже в покое — 0; толчок из покоя — не 0', () => {
  expect(settleTime(soft, { from: 1, to: 1 })).toBe(0);
  expect(settleTime(soft, { from: 1, to: 1, velocity: 5 })).toBeGreaterThan(0);
});

it('пороги в единицах значения: путь 0 → 300 px с порогом 0,5 px', () => {
  const t = settleTime(soft, { to: 300, restDelta: 0.5, restSpeed: 5 });
  expect(t).toBeGreaterThan(1100);
  expect(t).toBeLessThan(settleTime(soft)); // 0,5 из 300 — грубее, чем 0,001 из 1
});

it('без затухания — Infinity, без зависания', () => {
  expect(settleTime({ stiffness: 100, damping: 0, mass: 1 }, { maxMs: 3000 })).toBe(Infinity);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Пружина приближается к цели бесконечно: экспонента никогда не обращается в ноль. Анимации нужно когда-то закончиться — снять `will-change`, вызвать `onComplete`, разблокировать кнопку. Поэтому «покой» — договорённость: достаточно близко **и** достаточно медленно.',
      },
      {
        title: 'Оба условия сразу',
        text: 'Недозатухающая пружина пролетает через цель на полной скорости: расстояние почти ноль, но через миг она будет далеко. А в крайней точке качания скорость ноль, но до цели далеко. Только оба условия вместе означают «остановилась».',
        code: `if (Math.abs(s.x - to) < restDelta && Math.abs(s.v) < restSpeed) return ms;`,
      },
      {
        title: 'Цикл с пределом',
        text: 'Проверяем до шага — тогда «уже в покое» даёт 0. Предел `maxMs` нужен для пружины без затухания: она качается вечно, и цикл без предела повесил бы вкладку.',
        code: `let s = { x: from, v: velocity };
for (let ms = 0; ms <= maxMs; ms++) {
  if (/* покой */) return ms;
  s = step(s, cfg, to, 0.001);
}
return Infinity;`,
      },
      {
        title: 'Пороги — в единицах значения',
        text: 'Для пути в 300 px порог 0,001 px бессмыслен: глаз не видит разницу меньше полпикселя. Библиотеки берут пороги в единицах анимируемого значения (пиксели, градусы), а для долей — маленькие. Оценка без симуляции для недозатухания: t ≈ −ln(ε) / (ζ·ω₀).',
      },
    ],
    mistakes: [
      'Проверять только расстояние — пружина «успокоится» в момент первого пролёта через цель.',
      'Проверять только скорость — в крайней точке колебания скорость ноль.',
      'Цикл без `maxMs` — при `damping: 0` вкладка зависнет.',
    ],
  },
  hints: ['Деструктуризация `opts` со значениями по умолчанию.', 'Номер шага и есть миллисекунды: dt = 1 мс.'],
});

export const springToLinearEx = exercise({
  id: 'anim-spring-to-linear',
  title: 'Пружина в CSS: строка linear()',
  level: 'M',
  starter: `
// springToLinear(cfg, sampleMs = 16) -> { easing, duration }
//   Пружина из 0 в 1 с нулевой начальной скоростью, cfg = { stiffness, damping, mass }.
//   Интегрируйте шагом 1 мс (step готов). Каждые sampleMs миллисекунд (на 0, sampleMs, 2·sampleMs, …)
//   записывайте x, округлённый до 3 знаков. Перед записью проверьте покой
//   (|x − 1| < 0.001 и |v| < 0.01): если покой — остановиться и дописать последнюю точку ровно 1.
//   Если за 10000 мс покоя нет — тоже дописать 1 и остановиться.
//   easing = 'linear(' + точки через ', ' + ')', например 'linear(0, 0.143, …, 1)'
//   duration — время последней точки, мс: (число точек − 1) · sampleMs.
function step(s, cfg, dt) {
  const a = (-cfg.stiffness * (s.x - 1) - cfg.damping * s.v) / cfg.mass;
  const v = s.v + a * dt;
  return { x: s.x + v * dt, v };
}

function springToLinear(cfg, sampleMs = 16) {
  return { easing: 'linear(0, 1)', duration: 0 };
}
`,
  solution: `
function step(s, cfg, dt) {
  const a = (-cfg.stiffness * (s.x - 1) - cfg.damping * s.v) / cfg.mass;
  const v = s.v + a * dt;
  return { x: s.x + v * dt, v };
}

function springToLinear(cfg, sampleMs = 16) {
  const points = [];
  let s = { x: 0, v: 0 };
  for (let ms = 0; ; ms++) {
    if (ms % sampleMs === 0) {
      const rest = Math.abs(s.x - 1) < 0.001 && Math.abs(s.v) < 0.01;
      if (rest || ms >= 10000) break;
      points.push(Math.round(s.x * 1000) / 1000);
    }
    s = step(s, cfg, 0.001);
  }
  points.push(1);
  return { easing: \`linear(\${points.join(', ')})\`, duration: (points.length - 1) * sampleMs };
}
`,
  tests: `
const soft = { stiffness: 100, damping: 10, mass: 1 };
const parse = (easing) => easing.slice('linear('.length, -1).split(', ').map(Number);

it('формат: linear(0, …, 1)', () => {
  const { easing } = springToLinear(soft);
  expect(easing).toMatch(/^linear\\(0, [-\\d., ]+, 1\\)$/);
});

it('точки — пружина с шагом sampleMs, 3 знака', () => {
  const pts = parse(springToLinear(soft, 50).easing);
  expect(pts[1]).toBeCloseTo(0.11, 1); // через 50 мс
  for (const p of pts) expect(Math.round(p * 1000) / 1000).toBe(p);
  expect(Math.max(...pts)).toBeGreaterThan(1.1); // перелёт сохранился
});

it('duration согласован с числом точек', () => {
  const r = springToLinear(soft, 20);
  const n = parse(r.easing).length;
  expect(r.duration).toBe((n - 1) * 20);
  expect(r.duration).toBeGreaterThan(1150);
  expect(r.duration).toBeLessThan(1600);
});

it('критическая пружина — без перелёта и короче', () => {
  const crit = springToLinear({ stiffness: 100, damping: 20, mass: 1 });
  expect(Math.max(...parse(crit.easing))).toBeLessThanOrEqual(1);
  expect(crit.duration).toBeLessThan(springToLinear(soft).duration);
});

it('без затухания — останавливается на 10 с', () => {
  const r = springToLinear({ stiffness: 100, damping: 0, mass: 1 }, 100);
  expect(r.duration).toBe(10000);
  expect(parse(r.easing).at(-1)).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Функция `linear()` в CSS — ломаная по точкам: `linear(0, 0.5, 1)` — значения через равные доли времени. Достаточно частых точек — и ломаная неотличима от любой кривой, в том числе от пружины с перелётом, которую `cubic-bezier` не умеет. Так пружину получают в CSS-переходах и WAAPI без JS на каждом кадре.',
      },
      {
        title: 'Сэмплирование',
        text: 'Интегрируем мелким шагом (1 мс) ради точности, а записываем реже — каждые `sampleMs`. 16 мс — примерно кадр 60 Гц; меньше — длиннее строка, больше — заметны изломы на перелёте.',
        code: `if (ms % sampleMs === 0) {
  /* проверка покоя */
  points.push(Math.round(s.x * 1000) / 1000);
}`,
      },
      {
        title: 'Конец и длительность',
        text: 'Остановка — по тому же правилу покоя, что в `settleTime`. Последняя точка ровно 1, иначе элемент «не доедет» на тысячную. Точки равномерны, значит длительность — их число минус один, умноженное на шаг: это время, которое `transition-duration` должен растянуть на всю ломаную.',
        code: `points.push(1);
return { easing: \`linear(\${points.join(', ')})\`, duration: (points.length - 1) * sampleMs };`,
      },
      {
        title: 'Ограничения',
        text: 'Такая кривая — «запись» пружины для старта из покоя. Скорость при прерывании она не сохраняет: новый `transition` начнётся с той скорости, что зашита в начало строки. Для жестов и частых прерываний пружину всё равно считают в JS.',
      },
    ],
    mistakes: [
      'Не дописать конечную 1 — анимация закончится на 0,999.',
      'Считать `duration` как время покоя, а не по числу точек — ломаная растянется не на то время.',
      'Сэмплировать шагом интегрирования (1 мс) — строка из тысячи чисел, тяжёлый CSS без пользы.',
    ],
  },
  hints: ['Один цикл по миллисекундам; запись и проверка покоя — когда `ms % sampleMs === 0`.', 'Не забудьте предел 10000 мс.'],
});

export const createSpring = exercise({
  id: 'anim-create-spring',
  title: '🔧 Мини-пружина: смена цели без потери скорости',
  level: 'S',
  starter: `
// createSpring(opts) — анимация-пружина с ручными часами (вместо requestAnimationFrame).
//   opts = { from = 0, stiffness = 170, damping = 26, mass = 1,
//            restDelta = 0.001, restSpeed = 0.01, onUpdate, onRest }
// Возвращает объект:
//   get()        — текущее значение;
//   velocity()   — текущая скорость (ед./с);
//   isResting()  — true, если пружина стоит;
//   set(target)  — новая цель. Скорость СОХРАНЯЕТСЯ. Если пружина стоит ровно в target — ничего.
//                  После set пружина не в покое, пока не успокоится.
//   tick(now)    — кадр, now в мс. Если в покое — ничего. Первый tick после покоя только запоминает
//                  время. Дальше: прошло elapsed = min(now − prev, 64) мс; продвинуть на elapsed
//                  подшагами не крупнее 1/120 с (полунеявный Эйлер); вызвать onUpdate(x).
//                  Если |x − target| < restDelta и |v| < restSpeed — поставить x = target, v = 0,
//                  перейти в покой, вызвать onUpdate(target) и затем onRest() (ровно один раз).
//   jump(value)  — мгновенно: x = target = value, v = 0, покой, onUpdate(value). onRest не вызывать.
//                  (Так обрабатывают prefers-reduced-motion и первую отрисовку.)
// Изначально пружина в покое в from.
function createSpring(opts = {}) {
  let x = opts.from ?? 0;
  return {
    get: () => x,
    velocity: () => 0,
    isResting: () => true,
    set(target) {},
    tick(now) {},
    jump(value) {},
  };
}
`,
  solution: `
function createSpring(opts = {}) {
  const {
    from = 0, stiffness = 170, damping = 26, mass = 1,
    restDelta = 0.001, restSpeed = 0.01, onUpdate = () => {}, onRest = () => {},
  } = opts;
  let x = from;
  let v = 0;
  let target = from;
  let resting = true;
  let prev = null;

  function step(dt) {
    const a = (-stiffness * (x - target) - damping * v) / mass;
    v += a * dt;
    x += v * dt;
  }

  return {
    get: () => x,
    velocity: () => v,
    isResting: () => resting,
    set(next) {
      target = next;
      if (resting && x === next) return;
      if (resting) prev = null;
      resting = false;
    },
    tick(now) {
      if (resting) return;
      if (prev === null) {
        prev = now;
        return;
      }
      const elapsed = Math.min(now - prev, 64) / 1000;
      prev = now;
      if (elapsed <= 0) return;
      const n = Math.ceil(elapsed / (1 / 120));
      for (let i = 0; i < n; i++) step(elapsed / n);
      if (Math.abs(x - target) < restDelta && Math.abs(v) < restSpeed) {
        x = target;
        v = 0;
        resting = true;
        onUpdate(x);
        onRest();
        return;
      }
      onUpdate(x);
    },
    jump(value) {
      x = target = value;
      v = 0;
      resting = true;
      onUpdate(value);
    },
  };
}
`,
  tests: `
// гоняем часы с шагом frame мс, пока не пройдёт ms
function run(spring, from, ms, frame = 16) {
  let t = from;
  while (t < from + ms) {
    t += frame;
    spring.tick(t);
  }
  return t;
}

it('стоит в покое в from, первый tick после set только запоминает время', () => {
  const updates = [];
  const s = createSpring({ from: 10, onUpdate: (x) => updates.push(x) });
  expect(s.get()).toBe(10);
  expect(s.isResting()).toBe(true);
  s.tick(0);
  expect(updates).toEqual([]);
  s.set(20);
  expect(s.isResting()).toBe(false);
  s.tick(1000);
  expect(s.get()).toBe(10);
  s.tick(1016);
  expect(s.get()).toBeGreaterThan(10);
  expect(updates.length).toBe(1);
});

it('доезжает до цели, onRest ровно один раз, последнее onUpdate — точная цель', () => {
  const updates = [];
  let rests = 0;
  const s = createSpring({ onUpdate: (x) => updates.push(x), onRest: () => rests++ });
  s.set(1);
  s.tick(0);
  run(s, 0, 3000);
  expect(s.isResting()).toBe(true);
  expect(s.get()).toBe(1);
  expect(s.velocity()).toBe(0);
  expect(updates.at(-1)).toBe(1);
  expect(rests).toBe(1);
  const n = updates.length;
  s.tick(99999);
  expect(updates.length).toBe(n);
});

it('смена цели посреди движения сохраняет скорость', () => {
  const s = createSpring({ stiffness: 170, damping: 20 });
  s.set(100);
  s.tick(0);
  run(s, 0, 160);
  const v = s.velocity();
  const x = s.get();
  expect(v).toBeGreaterThan(100);
  s.set(0);
  expect(s.velocity()).toBe(v);
  s.tick(176);
  expect(s.get()).toBeGreaterThan(x); // по инерции ещё едет вперёд
  run(s, 176, 3000);
  expect(s.get()).toBe(0);
});

it('set в ту же точку из покоя ничего не запускает', () => {
  let rests = 0;
  const s = createSpring({ from: 5, onRest: () => rests++ });
  s.set(5);
  expect(s.isResting()).toBe(true);
  s.tick(0);
  s.tick(100);
  expect(rests).toBe(0);
});

it('пауза вкладки: шаг не больше 64 мс', () => {
  const a = createSpring();
  a.set(1);
  a.tick(0);
  a.tick(10000);
  const b = createSpring();
  b.set(1);
  b.tick(0);
  b.tick(64);
  expect(a.get()).toBeCloseTo(b.get(), 10);
});

it('одинаково на 30 и 144 Гц', () => {
  const at = (frame) => {
    const s = createSpring();
    s.set(1);
    s.tick(0);
    let t = 0;
    while (t + frame <= 300) s.tick((t += frame));
    s.tick(300);
    return s.get();
  };
  expect(at(1000 / 30)).toBeCloseTo(at(1000 / 144), 2);
});

it('масса: ускорение = сила / масса, в 4 раза тяжелее — разгон примерно в 4 раза медленнее', () => {
  const light = createSpring({ mass: 1 });
  const heavy = createSpring({ mass: 4 });
  for (const s of [light, heavy]) {
    s.set(1);
    s.tick(0);
    s.tick(8);
  }
  expect(heavy.get()).toBeGreaterThan(0);
  const ratio = light.get() / heavy.get();
  expect(ratio).toBeGreaterThan(3);
  expect(ratio).toBeLessThan(5);
});

it('покой требует обоих условий: одной скорости мало', () => {
  const s = createSpring({ restSpeed: 1e9 });
  s.set(1);
  s.tick(0);
  s.tick(16);
  expect(s.isResting()).toBe(false);
});

it('jump: мгновенно, без onRest', () => {
  const updates = [];
  let rests = 0;
  const s = createSpring({ onUpdate: (x) => updates.push(x), onRest: () => rests++ });
  s.set(1);
  s.tick(0);
  s.tick(50);
  s.jump(7);
  expect(s.get()).toBe(7);
  expect(s.velocity()).toBe(0);
  expect(s.isResting()).toBe(true);
  expect(updates.at(-1)).toBe(7);
  expect(rests).toBe(0);
  s.tick(100);
  expect(s.get()).toBe(7);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Это ядро `useSpring` в Motion и react-spring: у анимации нет длительности, есть состояние (позиция и скорость) и цель. Смена цели не перезапускает анимацию, а только меняет силу, которая тянет. Поэтому прерывание выглядит физично: элемент тормозит и разворачивается, а не дёргается.',
      },
      {
        title: 'Состояние',
        text: 'Позиция, скорость, цель, флаг покоя и время прошлого кадра. `prev = null` — «ещё не было кадра»: первый `tick` только запоминает время, иначе первый шаг взял бы `now − 0` и прыгнул.',
        code: `let x = from, v = 0, target = from;
let resting = true;
let prev = null;`,
      },
      {
        title: 'set не трогает скорость',
        text: 'Вся разница с анимацией по длительности — в том, чего `set` **не** делает: не обнуляет `v` и не запоминает «откуда». Если пружина стояла, сбрасываем `prev` — иначе после долгого покоя время с прошлого кадра огромно.',
        code: `set(next) {
  target = next;
  if (resting && x === next) return;
  if (resting) prev = null;
  resting = false;
}`,
      },
      {
        title: 'tick: время, подшаги, покой',
        text: 'Ограничиваем шаг 64 мс (вкладка была в фоне), делим на равные подшаги не крупнее 1/120 с — тогда результат одинаков на любом экране. При покое прибиваем значение к цели: без этого элемент остановится на 0,9996 и будет размыт на субпикселе.',
        code: `const elapsed = Math.min(now - prev, 64) / 1000;
const n = Math.ceil(elapsed / (1 / 120));
for (let i = 0; i < n; i++) step(elapsed / n);
if (Math.abs(x - target) < restDelta && Math.abs(v) < restSpeed) {
  x = target; v = 0; resting = true;
  onUpdate(x); onRest(); return;
}
onUpdate(x);`,
      },
      {
        title: 'jump',
        text: 'Мгновенная установка нужна для `prefers-reduced-motion` (не анимируем, но состояние должно поменяться) и для первой отрисовки (элемент должен появиться на месте, а не прилететь из нуля). Это не «конец анимации», поэтому `onRest` не вызывается.',
      },
    ],
    mistakes: [
      'Обнулять скорость в `set` — получится анимация с длительностью и рывком при каждом прерывании.',
      'Считать первый шаг от `0` или от времени давнего покоя — пружина прыгает в конец.',
      'Не прибивать `x = target` в покое — значение «почти» цель, `transform` с дробным пикселем.',
      'Вызывать `onRest` на каждом `tick` после покоя — подписчики получат событие много раз.',
    ],
  },
  hints: [
    'Скорость меняется только в `step` и обнуляется только в покое и в `jump`.',
    'Подшаг — `elapsed / n`, где `n = Math.ceil(elapsed / (1 / 120))`.',
  ],
});

export const springDemo = playground({
  id: 'anim-spring-demo',
  env: 'react',
  title: 'useSpring: пружина в React с учётом prefers-reduced-motion',
  code: `
import { useEffect, useRef, useState } from 'react';

// Пружина пишет в style напрямую: 60 setState в секунду ради transform не нужны
function useSpring(target, { stiffness = 170, damping = 20, mass = 1, reduce = false } = {}) {
  const ref = useRef(null);
  const st = useRef({ x: target, v: 0, raf: 0, prev: 0 });

  useEffect(() => {
    const s = st.current;
    const draw = () => { if (ref.current) ref.current.style.transform = \`translateX(\${s.x}px)\`; };
    if (reduce) {
      cancelAnimationFrame(s.raf);
      s.x = target; s.v = 0; draw();
      return;
    }
    const loop = (now) => {
      const elapsed = Math.min(now - s.prev, 64) / 1000;
      s.prev = now;
      const n = Math.ceil(elapsed / (1 / 120));
      for (let i = 0; i < n; i++) {
        const a = (-stiffness * (s.x - target) - damping * s.v) / mass;
        s.v += a * (elapsed / n);
        s.x += s.v * (elapsed / n);
      }
      if (Math.abs(s.x - target) < 0.5 && Math.abs(s.v) < 5) { s.x = target; s.v = 0; draw(); return; }
      draw();
      s.raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(s.raf);           // новая цель: скорость s.v сохраняется
    s.prev = performance.now();
    s.raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(s.raf);
  }, [target, stiffness, damping, mass, reduce]);

  return ref;
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduce;
}

const css = \`
.bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; font: 14px system-ui; }
.track { position: relative; height: 56px; border-radius: 12px; background: #eef0f6; }
.box { position: absolute; top: 8px; left: 8px; width: 40px; height: 40px; border-radius: 10px; background: #5b5bf6; }
\`;

export default function App() {
  const [x, setX] = useState(0);
  const [damping, setDamping] = useState(20);
  const system = useReducedMotion();
  const [force, setForce] = useState(false);
  const reduce = system || force;
  const ref = useSpring(x, { damping, reduce });

  return (
    <>
      <style>{css}</style>
      <div className="bar">
        <button onClick={() => setX(0)}>Влево</button>
        <button onClick={() => setX(240)}>Вправо</button>
        <label>
          затухание {damping}{' '}
          <input type="range" min="4" max="40" value={damping} onChange={(e) => setDamping(Number(e.target.value))} />
        </label>
        <label>
          <input type="checkbox" checked={reduce} disabled={system} onChange={(e) => setForce(e.target.checked)} />
          reduce motion{system ? ' (включено в системе)' : ''}
        </label>
      </div>
      <div className="track">
        <div ref={ref} className="box" />
      </div>
      <p style={{ font: '13px system-ui', color: '#555' }}>
        Жмите «Влево» и «Вправо» посреди движения: квадрат тормозит и разворачивается, а не дёргается.
      </p>
    </>
  );
}
`,
});
