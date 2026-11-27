import { exercise, playground, quiz } from '../../src/data/types';

// Часы Motion под управлением теста (находка 35/01): с MotionGlobalConfig.useManualTiming = true время Motion
// стоит, пока тест не вызовет processFrame(ms), и все анимации, даже opacity и transform, считаются в JS —
// значения в el.style можно читать сразу после tick(). Время идёт вперёд и между тестами (NOW общий).
const CLOCK = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withClock = async (fn) => {
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  MOTION_REF.processFrame(NOW);
  const tick = (ms) => { NOW += ms; act(() => { MOTION_REF.processFrame(NOW); }); };
  try { await fn(tick); } finally { MOTION_REF.MotionGlobalConfig.useManualTiming = false; }
};
// Число из transform: read('translateY(10px) scale(1.02)', 'scale') -> 1.02; нет функции -> значение по умолчанию.
const read = (transform, fn) => {
  const m = new RegExp(fn + '\\(([-\\d.e]+)').exec(transform || '');
  return m ? Number(m[1]) : fn.startsWith('scale') ? 1 : 0;
};
`;

export const defaultsQuiz = quiz({
  id: 'motion-defaults-quiz',
  level: 'M',
  question: 'Как поедут `x` и `opacity`, если `transition` не задан?',
  code: `<motion.div initial={{ x: 0, opacity: 1 }} animate={{ x: 100, opacity: 0 }} />`,
  options: [
    {
      text: '`x` — пружиной с небольшим перелётом за 100, `opacity` — плавно за 0.3 с без перелёта',
      correct: true,
      explain:
        'Motion подбирает переход по свойству. Для трансформаций (`x`, `y`, `rotate`) — пружина stiffness 500, damping 25 (ζ ≈ 0.56, перелёт около 12 %). Для остальных свойств — tween 0.3 с с кривой `[0.25, 0.1, 0.35, 1]`: у прозрачности перелёт за 0 выглядел бы как мигание.',
    },
    {
      text: 'Оба свойства — tween 0.3 с, как у CSS `transition` по умолчанию',
      explain: 'У CSS по умолчанию вообще нет перехода (`0s`). Motion выбирает по свойству: трансформации получают пружину.',
    },
    {
      text: 'Оба свойства — одинаковой пружиной',
      explain: 'Пружина с перелётом у `opacity` ушла бы ниже 0 и обратно — элемент мигнул бы. Поэтому не-трансформации получают tween.',
    },
    {
      text: 'Ничего не поедет: без `transition` значения ставятся сразу',
      explain: 'Так ведёт себя `style`. Всё, что в `animate`, анимируется всегда; отключить можно `transition={{ duration: 0 }}` или `type: false`.',
    },
  ],
});

export const card = exercise({
  id: 'motion-card',
  title: 'Карточка: появление и выделение',
  level: 'J',
  env: 'react',
  starter: `
import { motion } from 'motion/react';

// Card({ selected, children }) — карточка товара, корневой элемент с data-testid="card".
// 1. Появление при монтировании: из opacity 0 и y = 20 в opacity 1 и y = 0,
//    tween 0.4 с с кривой 'easeOut'.
// 2. Выделение: selected → scale 1.05, иначе 1. Для scale — своя пружина:
//    visualDuration 0.3, bounce 0.4. При монтировании scale = 1 без анимации.
// Нужен motion.div вместо div, initial, animate и transition.
export default function Card({ selected = false, children }) {
  return <div data-testid="card">{children}</div>;
}
`,
  solution: `
import { motion } from 'motion/react';

export default function Card({ selected = false, children }) {
  return (
    <motion.div
      data-testid="card"
      initial={{ opacity: 0, y: 20, scale: 1 }}
      animate={{ opacity: 1, y: 0, scale: selected ? 1.05 : 1 }}
      transition={{
        duration: 0.4,
        ease: 'easeOut',
        scale: { type: 'spring', visualDuration: 0.3, bounce: 0.4 },
      }}
    >
      {children}
    </motion.div>
  );
}
`,
  tests:
    CLOCK +
    `
it('сразу после монтирования карточка прозрачная и ниже на 20px', async () => {
  await withClock(async () => {
    render(<Card>Nova S1</Card>);
    const el = screen.getByTestId('card');
    expect(Number(el.style.opacity)).toBe(0);
    expect(read(el.style.transform, 'translateY')).toBe(20);
    expect(el.textContent).toBe('Nova S1');
  });
});

it('на середине появления (0.2 с) значения идут по easeOut', async () => {
  await withClock(async (tick) => {
    render(<Card />);
    tick(200);
    const el = screen.getByTestId('card');
    const p = MOTION_REF.easeOut(0.5);
    expect(Number(el.style.opacity)).toBeCloseTo(p, 3);
    expect(read(el.style.transform, 'translateY')).toBeCloseTo(20 * (1 - p), 2);
  });
});

it('через 0.4 с карточка на месте и видна', async () => {
  await withClock(async (tick) => {
    render(<Card />);
    tick(450);
    const el = screen.getByTestId('card');
    expect(Number(el.style.opacity)).toBe(1);
    expect(read(el.style.transform, 'translateY')).toBe(0);
    expect(read(el.style.transform, 'scale')).toBe(1);
  });
});

it('выделение — пружина visualDuration 0.3, bounce 0.4 (сверка с настоящим spring)', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Card />);
    tick(500);
    rerender(<Card selected />);
    const ref = MOTION_REF.spring({ keyframes: [1, 1.05], visualDuration: 0.3, bounce: 0.4 });
    let passed = 0;
    let peak = 0;
    for (const step of [50, 50, 100, 100, 200]) {
      tick(step);
      passed += step;
      const scale = read(screen.getByTestId('card').style.transform, 'scale');
      peak = Math.max(peak, scale);
      expect(scale).toBeCloseTo(ref.next(passed).value, 3);
    }
    expect(peak).toBeGreaterThan(1.05); // пружина с bounce перелетает
  });
});

it('снятие выделения возвращает scale 1, прозрачность не трогается', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Card selected />);
    tick(1000);
    rerender(<Card />);
    tick(1500);
    const el = screen.getByTestId('card');
    expect(read(el.style.transform, 'scale')).toBe(1);
    expect(Number(el.style.opacity)).toBe(1);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'motion.div вместо div', text: '`motion.div` рендерит обычный `div`, но понимает пропсы `initial`, `animate` и `transition`. Остальные пропсы (`data-testid`, `children`) проходят в DOM как есть.' },
      { title: 'Откуда и куда', text: '`initial` — значения на первом кадре, `animate` — куда ехать. Пока `animate` не меняется, Motion ничего не делает; новое значение в нём запускает анимацию от текущего.', code: `initial={{ opacity: 0, y: 20, scale: 1 }}\nanimate={{ opacity: 1, y: 0, scale: selected ? 1.05 : 1 }}` },
      { title: 'Общий переход и переход свойства', text: 'Ключи верхнего уровня `transition` — для всех свойств. Ключ с именем свойства (`scale`) задаёт ему свой переход и полностью заменяет общий.', code: `transition={{ duration: 0.4, ease: 'easeOut', scale: { type: 'spring', visualDuration: 0.3, bounce: 0.4 } }}` },
      { title: 'Почему scale 1 в initial', text: 'Без него при монтировании было бы так же (scale по умолчанию 1), но явная запись защищает от сюрприза: если `selected` придёт `true` уже при монтировании, карточка вырастет из 1, а не появится сразу увеличенной.' },
    ],
    mistakes: [
      'Написать `visualDuration` без `bounce`: Motion 14 тогда молча берёт физику по умолчанию (stiffness 100, damping 10), и пружина выходит медленной и качающейся.',
      'Положить `duration` внутрь `animate`: это не значение свойства, Motion его проигнорирует. Настройки движения — только в `transition`.',
      'Анимировать `top` вместо `y`: `top` пересчитывает раскладку на каждом кадре (33/02), `y` — только трансформация.',
    ],
  },
  hints: [
    'Замените `div` на `motion.div` и добавьте `initial` и `animate`.',
    'Своя настройка для одного свойства: `transition={{ ..., scale: { ... } }}`.',
    'Пружине нужен `type: \'spring\'`, `visualDuration` и `bounce` вместе.',
  ],
});

export const bounceToPhysics = exercise({
  id: 'motion-bounce-to-physics',
  title: 'Из visualDuration и bounce — в stiffness и damping',
  level: 'M',
  env: 'react',
  starter: `
// bounceToPhysics(visualDuration, bounce) -> { stiffness, damping, mass: 1 }
// visualDuration — в секундах, bounce — от 0 до 1.
// Результат должен давать ту же кривую, что { type: 'spring', visualDuration, bounce } в Motion.
// Формулы — в уроке: период колебаний в 1.2 раза длиннее visualDuration, ζ = 1 − bounce.
export function bounceToPhysics(visualDuration, bounce) {
  return { stiffness: 100, damping: 10, mass: 1 };
}
`,
  solution: `
export function bounceToPhysics(visualDuration, bounce) {
  const w0 = (2 * Math.PI) / (1.2 * visualDuration); // собственная частота, рад/с
  const zeta = 1 - bounce; // коэффициент затухания
  const stiffness = w0 * w0; // при mass = 1: ω₀ = √k
  return { stiffness, damping: 2 * zeta * Math.sqrt(stiffness), mass: 1 };
}
`,
  tests:
    CLOCK +
    `
// Две пружины Motion: заданная «для людей» и заданная твоей физикой. Сравниваем, пока первая не остановилась.
const same = (T, b) => {
  const human = MOTION_REF.spring({ keyframes: [0, 100], visualDuration: T, bounce: b });
  const p = bounceToPhysics(T, b);
  const phys = MOTION_REF.spring({ keyframes: [0, 100], ...p });
  for (let ms = 0; ms < 3000 && !human.next(ms).done; ms += 25) {
    expect(phys.next(ms).value).toBeCloseTo(human.next(ms).value, 1);
  }
};

it('масса всегда 1', () => {
  expect(bounceToPhysics(0.5, 0.25).mass).toBe(1);
});

it('0.5 с и 0.25: k ≈ 109.66, c ≈ 15.71', () => {
  const p = bounceToPhysics(0.5, 0.25);
  expect(p.stiffness).toBeCloseTo(109.66, 1);
  expect(p.damping).toBeCloseTo(15.71, 1);
});

it('кривая совпадает с Motion: 0.5 с, bounce 0.25', () => same(0.5, 0.25));
it('кривая совпадает с Motion: 0.3 с, bounce 0 (критическая)', () => same(0.3, 0));
it('кривая совпадает с Motion: 0.8 с, bounce 0.6', () => same(0.8, 0.6));

it('bounce 0 — критическое затухание: damping = 2√k', () => {
  const p = bounceToPhysics(0.4, 0);
  expect(p.damping).toBeCloseTo(2 * Math.sqrt(p.stiffness), 6);
});
`,
  walkthrough: {
    steps: [
      { title: 'Частота из длительности', text: 'Motion считает, что один полный период колебаний длится `1.2 · visualDuration` секунд. Угол за период — `2π`, отсюда собственная частота.', code: `const w0 = (2 * Math.PI) / (1.2 * visualDuration);` },
      { title: 'Жёсткость', text: 'Из 33/06: `ω₀ = √(k / m)`. При `m = 1` получаем `k = ω₀²`.', code: `const stiffness = w0 * w0;` },
      { title: 'Затухание', text: 'Упругость — это «сколько не хватает до критического затухания»: `ζ = 1 − bounce`. Из `ζ = c / (2√(k·m))` при `m = 1`: `c = 2ζ√k`.', code: `return { stiffness, damping: 2 * (1 - bounce) * Math.sqrt(stiffness), mass: 1 };` },
    ],
    mistakes: [
      'Взять период равным `visualDuration` (формула SwiftUI): пружина выйдет в 1.2 раза быстрее, чем у Motion.',
      'Подставить `ζ = bounce`: при `bounce: 0` получится пружина без трения, которая качается вечно, хотя должна быть критической.',
    ],
  },
  hints: [
    'Сначала собственная частота: `2π`, делённое на длину периода в секундах.',
    'Период у Motion — `1.2 · visualDuration`.',
    '`damping = 2 · (1 − bounce) · √stiffness` при массе 1.',
  ],
});

export const springAt = exercise({
  id: 'motion-spring-at',
  title: 'Значение пружины в момент времени',
  level: 'M',
  env: 'react',
  starter: `
// springAt({ stiffness, damping, mass }, from, to, ms) -> значение пружины через ms миллисекунд.
// Старт из покоя (скорость 0). Должно совпадать с MOTION.spring({ keyframes: [from, to], ... }).next(ms).value
// пока пружина движется. Три режима: ζ < 1 (качается), ζ = 1 (критическая), ζ > 1 (вязкая).
// ω₀ = √(k / m), ζ = c / (2√(k·m)); формулы решения — в уроке.
export function springAt({ stiffness, damping, mass }, from, to, ms) {
  return to;
}
`,
  solution: `
export function springAt({ stiffness, damping, mass }, from, to, ms) {
  const t = ms / 1000; // формулы — в секундах
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const d = from - to; // отклонение от цели в начале
  if (Math.abs(zeta - 1) < 1e-9) {
    return to + d * Math.exp(-w0 * t) * (1 + w0 * t);
  }
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return to + d * Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  const s = w0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * w0 + s; // медленная экспонента
  const r2 = -zeta * w0 - s; // быстрая
  const c2 = (-r1 * d) / (r2 - r1);
  return to + (d - c2) * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
}
`,
  tests:
    CLOCK +
    `
const check = (p, from, to) => {
  const ref = MOTION_REF.spring({ keyframes: [from, to], ...p });
  let steps = 0;
  for (let ms = 0; ms < 4000 && !ref.next(ms).done; ms += 20) {
    expect(springAt(p, from, to, ms)).toBeCloseTo(ref.next(ms).value, 2);
    steps++;
  }
  expect(steps).toBeGreaterThan(5);
};

it('в момент 0 — начальное значение', () => {
  expect(springAt({ stiffness: 100, damping: 10, mass: 1 }, 0, 100, 0)).toBeCloseTo(0, 6);
});
it('ζ < 1 (пружина Motion по умолчанию 100 / 10 / 1) совпадает с Motion', () => check({ stiffness: 100, damping: 10, mass: 1 }, 0, 100));
it('ζ < 1 с массой 3 совпадает с Motion', () => check({ stiffness: 300, damping: 12, mass: 3 }, 0, 100));
it('ζ = 1 (критическая) совпадает с Motion', () => check({ stiffness: 400, damping: 40, mass: 1 }, 0, 100));
it('ζ > 1 (вязкая) совпадает с Motion', () => check({ stiffness: 100, damping: 50, mass: 1 }, 0, 100));
it('движение назад (from > to) и не от нуля', () => check({ stiffness: 170, damping: 15, mass: 1 }, 250, -40));
`,
  walkthrough: {
    steps: [
      { title: 'Сначала числа', text: 'Переводим время в секунды и считаем две величины из 33/06: собственную частоту `ω₀` и коэффициент затухания `ζ`. Дальше всё зависит только от `ζ`.', code: `const t = ms / 1000;\nconst w0 = Math.sqrt(stiffness / mass);\nconst zeta = damping / (2 * Math.sqrt(stiffness * mass));` },
      { title: 'Работаем с отклонением', text: 'Удобнее считать не само значение, а отклонение от цели `d = from − to`: оно затухает к нулю. Ответ — `to + отклонение(t)`.' },
      { title: 'ζ < 1', text: 'Колебания с частотой `ωd = ω₀√(1 − ζ²)` под затухающей огибающей `e^(−ζω₀t)`. Второе слагаемое с синусом нужно, чтобы скорость в момент 0 была нулевой.', code: `to + d * Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t))` },
      { title: 'ζ = 1 и ζ > 1', text: 'Критическая: `d·e^(−ω₀t)·(1 + ω₀t)`. Вязкая — сумма двух экспонент с показателями `r₁,₂ = −ζω₀ ± ω₀√(ζ² − 1)`; коэффициенты подбираются так, чтобы в нуле было `d` и скорость 0.' },
    ],
    mistakes: [
      'Подставлять миллисекунды в формулы: `ω₀` в радианах в секунду, и пружина «пролетит» за доли миллисекунды.',
      'Забыть синус в недозатухании: значение в момент 0 верное, но пружина стартует с ненулевой скоростью и опережает Motion.',
      'Сравнивать `ζ === 1` для критического режима: из-за округления `40 / (2·√400)` может дать 0.9999999. Нужен допуск.',
    ],
  },
  hints: [
    'Переведите `ms` в секунды и посчитайте `ω₀` и `ζ`.',
    'Считайте отклонение от цели `d = from − to` и прибавьте `to` в конце.',
    'Для `ζ < 1`: `d · e^(−ζω₀t) · (cos(ωd·t) + (ζω₀/ωd)·sin(ωd·t))`.',
  ],
});

export const restartBug = exercise({
  id: 'motion-restart-bug',
  title: 'Колокольчик качается только один раз',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useState } from 'react';
import { motion } from 'motion/react';

// Колокольчик (data-testid="bell") должен качаться при КАЖДОМ нажатии «Позвонить»:
// rotate по ключевым кадрам 0 → −20 → 20 → 0 за 0.6 с, ease 'linear'. При загрузке он не качается.
// Нажатие посреди качания начинает качание заново.
// Баг: качается после первого нажатия, дальше — нет. Почему и как исправить?
export default function Bell() {
  const [rings, setRings] = useState(0);
  return (
    <div>
      <motion.span
        data-testid="bell"
        style={{ display: 'inline-block' }}
        animate={{ rotate: rings > 0 ? [0, -20, 20, 0] : 0 }}
        transition={{ duration: 0.6, ease: 'linear' }}
      >
        🔔
      </motion.span>
      <button onClick={() => setRings(rings + 1)}>Позвонить</button>
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';
import { motion } from 'motion/react';

export default function Bell() {
  const [rings, setRings] = useState(0);
  return (
    <div>
      {/* Новый key — новый элемент: Motion монтирует его и проигрывает ключевые кадры с начала */}
      <motion.span
        key={rings}
        data-testid="bell"
        style={{ display: 'inline-block' }}
        animate={{ rotate: rings > 0 ? [0, -20, 20, 0] : 0 }}
        transition={{ duration: 0.6, ease: 'linear' }}
      >
        🔔
      </motion.span>
      <button onClick={() => setRings(rings + 1)}>Позвонить</button>
    </div>
  );
}
`,
  tests:
    CLOCK +
    `
const angle = () => read(screen.getByTestId('bell').style.transform, 'rotate');
const ring = () => fireEvent.click(screen.getByRole('button', { name: 'Позвонить' }));

it('при загрузке не качается', async () => {
  await withClock(async (tick) => {
    render(<Bell />);
    tick(100);
    expect(angle()).toBe(0);
    tick(300);
    expect(angle()).toBe(0);
  });
});

it('первое нажатие: через 0.1 с угол −10°, к концу — 0', async () => {
  await withClock(async (tick) => {
    render(<Bell />);
    tick(16);
    ring();
    tick(100);
    expect(angle()).toBeCloseTo(-10, 1);
    tick(200); // 0.3 с — середина пути от −20 к 20
    expect(angle()).toBeCloseTo(0, 1);
    tick(400);
    expect(angle()).toBe(0);
  });
});

it('второе и третье нажатия тоже качают', async () => {
  await withClock(async (tick) => {
    render(<Bell />);
    tick(16);
    for (let i = 0; i < 3; i++) {
      ring();
      tick(100);
      expect(angle()).toBeCloseTo(-10, 1);
      tick(700);
      expect(angle()).toBe(0);
    }
  });
});

it('нажатие посреди качания начинает заново', async () => {
  await withClock(async (tick) => {
    render(<Bell />);
    tick(16);
    ring();
    tick(250);
    ring();
    tick(100);
    expect(angle()).toBeCloseTo(-10, 1);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видит Motion', text: 'После каждого рендера Motion сравнивает новое `animate` с прошлым **по значениям**. После второго нажатия там снова `[0, −20, 20, 0]` — те же числа, что и раньше. Для Motion «ничего не изменилось», запускать нечего.' },
      { title: 'Почему не помогает новый массив', text: 'Массив создаётся заново на каждом рендере, но сравнение идёт по содержимому, а не по ссылке. Иначе любая перерисовка родителя перезапускала бы анимации.' },
      { title: 'Исправление: key', text: 'Новый `key` говорит React, что это другой элемент: старый размонтируется, новый монтируется, и Motion проигрывает `animate` с первого кадра.', code: `<motion.span key={rings} ... />` },
      { title: 'Другой путь', text: 'Императивно: `const [scope, animate] = useAnimate()` и в обработчике `animate(scope.current, { rotate: [0, -20, 20, 0] }, { duration: 0.6, ease: \'linear\' })`. Подходит, когда пересоздавать элемент нельзя (у него своё состояние или фокус). Подробно — в 35/06.' },
    ],
    mistakes: [
      'Менять `transition` на каждом нажатии: Motion перезапускает анимацию только при новом значении цели, смена `transition` сама по себе её не запускает.',
      'Ставить `key` на обёртку `<div>` вместе с кнопкой: кнопка пересоздаётся и теряет фокус, пользователю с клавиатуры придётся искать её заново.',
    ],
  },
  hints: [
    'Motion запускает анимацию, только когда значение в `animate` стало другим. Каким оно стало после второго нажатия?',
    'Как заставить React считать элемент новым?',
    'Проп `key` у `motion.span`.',
  ],
});

export const createAnimate = exercise({
  id: 'motion-create-animate',
  title: '🔧 Свой мини-animate',
  level: 'S',
  starter: `
// createLoop() -> { animate, frame } — мини-Motion над обычными объектами, со своими часами.
//
// animate(target, values, options) — анимировать числовые свойства target к значениям из values.
//   Начало — текущее target[key]. Возвращает { stop(), done }: done — true, когда все свойства этого
//   вызова доехали или остановлены.
//   options (как transition в Motion):
//     tween:  { duration = 300, ease = (p) => p, delay = 0 }   — миллисекунды
//     spring: { type: 'spring', stiffness = 100, damping = 10, mass = 1 }
//     options[key] — своя настройка свойства, полностью заменяет общую.
//   Пружина: шаги полунеявного Эйлера по 1 мс (33/06), скорость в единицах в секунду;
//     остановка, когда |x − цель| < 0.01 и |v| < 0.1, — тогда ставим ровно цель.
//   Новая анимация свойства останавливает прежнюю анимацию ЭТОГО свойства (у любого вызова) и стартует
//     с текущего значения, а пружина — ещё и с текущей скоростью. Остальные свойства едут дальше.
// frame(ms) — сдвинуть время на ms и записать новые значения в объекты (как processFrame в Motion).
function createLoop() {
  return {
    animate(target, values, options = {}) {
      return { stop() {}, done: false };
    },
    frame(ms) {},
  };
}
`,
  solution: `
function createLoop() {
  // Одна запись на свойство объекта — как motion value в Motion: { key -> текущая анимация }
  const running = new Map(); // target -> Map(key -> anim)
  const velocity = new WeakMap(); // target -> { key: скорость } — переживает прерывание

  const stopKey = (target, key) => {
    const anim = running.get(target)?.get(key);
    if (anim) anim.stopped = true;
    running.get(target)?.delete(key);
  };

  function animate(target, values, options = {}) {
    const anims = [];
    if (!running.has(target)) running.set(target, new Map());
    if (!velocity.has(target)) velocity.set(target, {});
    for (const key of Object.keys(values)) {
      const opts = options[key] ?? options;
      const v0 = velocity.get(target)[key] ?? 0;
      stopKey(target, key);
      const anim = {
        key, from: target[key], to: values[key], elapsed: 0, x: target[key], v: v0,
        spring: opts.type === 'spring',
        duration: opts.duration ?? 300, ease: opts.ease ?? ((p) => p), delay: opts.delay ?? 0,
        k: opts.stiffness ?? 100, c: opts.damping ?? 10, m: opts.mass ?? 1,
        finished: false, stopped: false,
      };
      if (!anim.spring) velocity.get(target)[key] = 0;
      running.get(target).set(key, anim);
      anims.push(anim);
    }
    return {
      stop() { for (const a of anims) if (!a.finished && !a.stopped) stopKey(target, a.key); },
      get done() { return anims.every((a) => a.finished || a.stopped); },
    };
  }

  function step(target, a, ms) {
    if (a.spring) {
      for (let i = 0; i < ms; i++) {
        const acc = (-a.k * (a.x - a.to) - a.c * a.v) / a.m;
        a.v += acc * 0.001; // сначала скорость (полунеявный Эйлер)
        a.x += a.v * 0.001;
        if (Math.abs(a.x - a.to) < 0.01 && Math.abs(a.v) < 0.1) {
          a.x = a.to; a.v = 0; a.finished = true; break;
        }
      }
      target[a.key] = a.x;
      velocity.get(target)[a.key] = a.v;
      return;
    }
    a.elapsed += ms;
    const p = Math.min(1, Math.max(0, (a.elapsed - a.delay) / a.duration));
    target[a.key] = p === 1 ? a.to : a.from + (a.to - a.from) * a.ease(p);
    if (p === 1) a.finished = true;
  }

  function frame(ms) {
    for (const [target, keys] of running) {
      for (const [key, a] of keys) {
        step(target, a, ms);
        if (a.finished) keys.delete(key);
      }
    }
  }

  return { animate, frame };
}
`,
  tests: `
// Точная пружина из покоя (33/06) — эталон для шагов Эйлера
const exact = ({ stiffness: k, damping: c, mass: m }, from, to, t) => {
  const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m)), d = from - to;
  const wd = w0 * Math.sqrt(1 - z * z);
  return to + d * Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
};

it('tween: от текущего значения к цели за duration, по ease', () => {
  const loop = createLoop();
  const o = { x: 10 };
  loop.animate(o, { x: 110 }, { duration: 1000, ease: (p) => p * p });
  loop.frame(500);
  expect(o.x).toBeCloseTo(10 + 100 * 0.25, 6);
  loop.frame(600);
  expect(o.x).toBe(110);
});

it('значения по умолчанию: 300 мс, линейно', () => {
  const loop = createLoop();
  const o = { opacity: 1 };
  loop.animate(o, { opacity: 0 });
  loop.frame(150);
  expect(o.opacity).toBeCloseTo(0.5, 6);
});

it('delay: до задержки значение стоит', () => {
  const loop = createLoop();
  const o = { x: 0 };
  loop.animate(o, { x: 100 }, { duration: 100, delay: 200 });
  loop.frame(150);
  expect(o.x).toBe(0);
  loop.frame(100);
  expect(o.x).toBeCloseTo(50, 6);
});

it('своя настройка свойства заменяет общую', () => {
  const loop = createLoop();
  const o = { x: 0, opacity: 0 };
  loop.animate(o, { x: 100, opacity: 1 }, { duration: 1000, opacity: { duration: 100 } });
  loop.frame(100);
  expect(o.opacity).toBe(1);
  expect(o.x).toBeCloseTo(10, 6);
});

it('done: true, когда доехали все свойства вызова', () => {
  const loop = createLoop();
  const o = { x: 0, y: 0 };
  const c = loop.animate(o, { x: 1, y: 1 }, { duration: 100, y: { duration: 200 } });
  loop.frame(150);
  expect(c.done).toBe(false);
  loop.frame(100);
  expect(c.done).toBe(true);
});

it('пружина: совпадает с точным решением', () => {
  const p = { stiffness: 170, damping: 12, mass: 1 };
  const loop = createLoop();
  const o = { x: 0 };
  loop.animate(o, { x: 100 }, { type: 'spring', ...p });
  let t = 0;
  for (const ms of [50, 50, 100, 200, 300]) {
    loop.frame(ms);
    t += ms;
    expect(Math.abs(o.x - exact(p, 0, 100, t / 1000))).toBeLessThan(1); // шаги Эйлера по 1 мс: ошибка до 1 % пути
  }
});

it('пружина останавливается ровно на цели', () => {
  const loop = createLoop();
  const o = { x: 0 };
  const c = loop.animate(o, { x: 100 }, { type: 'spring', stiffness: 300, damping: 30 });
  for (let i = 0; i < 300; i++) loop.frame(16);
  expect(o.x).toBe(100);
  expect(c.done).toBe(true);
});

it('прерывание tween: новая анимация стартует с текущего значения, прежняя останавливается', () => {
  const loop = createLoop();
  const o = { x: 0 };
  const first = loop.animate(o, { x: 100 }, { duration: 1000 });
  loop.frame(500);
  loop.animate(o, { x: 0 }, { duration: 1000 });
  loop.frame(500);
  expect(o.x).toBeCloseTo(25, 6);
  expect(first.done).toBe(true);
  loop.frame(600);
  expect(o.x).toBe(0);
});

it('прерывание одного свойства не трогает другие', () => {
  const loop = createLoop();
  const o = { x: 0, y: 0 };
  loop.animate(o, { x: 100, y: 100 }, { duration: 1000 });
  loop.frame(500);
  loop.animate(o, { x: 0 }, { duration: 500 });
  loop.frame(500);
  expect(o.x).toBe(0);
  expect(o.y).toBe(100);
});

it('прерванная пружина сохраняет скорость: значение ещё немного едет вперёд', () => {
  const loop = createLoop();
  const o = { x: 0 };
  const p = { type: 'spring', stiffness: 170, damping: 12 };
  loop.animate(o, { x: 100 }, p);
  loop.frame(100);
  const before = o.x;
  loop.animate(o, { x: 0 }, p);
  loop.frame(16);
  expect(o.x).toBeGreaterThan(before); // скорость не обнулилась
});

it('stop() замораживает значение', () => {
  const loop = createLoop();
  const o = { x: 0 };
  const c = loop.animate(o, { x: 100 }, { duration: 1000 });
  loop.frame(300);
  c.stop();
  loop.frame(500);
  expect(o.x).toBeCloseTo(30, 6);
  expect(c.done).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Анимация на свойство, а не на вызов', text: 'Главная идея Motion: у каждого свойства своя «дорожка» (motion value). Храним `Map` объект → (свойство → текущая анимация). Новый `animate` для `x` выкидывает старую анимацию `x` и не трогает `y`.' },
      { title: 'Состояние одной анимации', text: 'Для tween — `from`, `to`, прошедшее время. Для пружины — положение `x` и скорость `v`. Скорость держим отдельно от анимации (в `WeakMap` по объекту), чтобы следующая пружина её подхватила.', code: `const v0 = velocity.get(target)[key] ?? 0;` },
      { title: 'Шаг tween', text: 'Прогресс — `(elapsed − delay) / duration`, зажатый в `[0, 1]`. Значение — `from + (to − from)·ease(p)`, на конце ровно `to`.' },
      { title: 'Шаг пружины', text: 'Время кадра режем на шаги по 1 мс: сначала скорость, потом положение (полунеявный Эйлер, 33/06). Порог покоя — и по отклонению, и по скорости: иначе пружина «остановится» в момент, когда пролетает через цель на полной скорости.', code: `a.v += acc * 0.001;\na.x += a.v * 0.001;` },
      { title: 'done и stop', text: '`done` — геттер: проверяем все анимации этого вызова. `stop()` снимает их с дорожек, но только если на дорожке всё ещё они: иначе остановим чужую, более новую анимацию.' },
    ],
    mistakes: [
      'Хранить одну анимацию на объект: второй `animate` с `{ x }` остановит и `opacity`, которую никто не просил трогать.',
      'Брать начало из `values` прошлого вызова, а не из `target[key]`: при прерывании значение прыгнет.',
      'Обнулять скорость при прерывании пружины: движение резко сломается — ровно то, от чего пружины спасают (33/06).',
      'Шагать пружину целым кадром (16 мс) явным Эйлером: на жёстких пружинах она раскачается.',
    ],
  },
  hints: [
    'Заведите `Map`: объект → (имя свойства → анимация). Это и есть «motion value на свойство».',
    'Перед стартом новой анимации свойства пометьте старую остановленной и возьмите её скорость.',
    'В `frame(ms)` пружину считайте циклом по 1 мс, tween — по прошедшему времени.',
  ],
});

export const waapiQuiz = quiz({
  id: 'motion-waapi-quiz',
  level: 'S',
  question: 'Какие из этих анимаций Motion 14 в браузере считает в JS на главном потоке, а не отдаёт браузеру (WAAPI)? Выберите все верные.',
  options: [
    {
      text: '`opacity` с `onUpdate={(v) => setLabel(v)}`',
      correct: true,
      explain: 'Колбэку нужно значение на каждом кадре, а у анимации, которую ведёт браузер, его не прочитать. Любой `onUpdate` переводит анимацию в JS.',
    },
    {
      text: '`x` с `type: \'inertia\'` (докат после броска)',
      correct: true,
      explain: 'Инерция зависит от скорости и границ во время движения — её нельзя заранее записать в кривую для браузера.',
    },
    {
      text: '`backgroundColor` из `#000` в `#fff`',
      correct: true,
      explain: 'Цвета Motion смешивает в JS в линейном пространстве: браузер смешал бы их иначе (в sRGB), и при прерывании цвет прыгнул бы. Исключение — цвета, которые умеет только браузер (`oklch()` и т. п.).',
    },
    {
      text: '`opacity` с пружиной `visualDuration: 0.3, bounce: 0.2`',
      explain: 'Пружину Motion заранее пересчитывает в CSS-кривую `linear(…)` (как в 33/06) и отдаёт браузеру.',
    },
    {
      text: '`x` и `scale` у обычного `div` с tween',
      explain: 'В Motion 14 отдельные трансформации одного HTML-элемента собираются в одну анимацию `transform` и уходят в браузер (если он поддерживает `linear()`).',
    },
  ],
});

export const transitionsDemo = playground({
  id: 'motion-transitions-demo',
  env: 'react',
  title: 'Четыре перехода на одном нажатии',
  code: `
import { useState } from 'react';
import { motion } from 'motion/react';

// Нажмите «Туда / обратно» несколько раз подряд — и посреди движения.
// 1) tween: едет по кривой и заново набирает скорость с нуля после прерывания.
// 2) и 3) одна и та же пружина в двух записях — двигаются одинаково.
// 4) без transition: для x Motion сам берёт пружину stiffness 500, damping 25.
const rows = [
  { name: 'tween 0.6 с, easeInOut', transition: { duration: 0.6, ease: 'easeInOut' } },
  { name: 'spring: visualDuration 0.5, bounce 0.25', transition: { type: 'spring', visualDuration: 0.5, bounce: 0.25 } },
  { name: 'spring: stiffness 109.7, damping 15.7', transition: { type: 'spring', stiffness: 109.66, damping: 15.71, mass: 1 } },
  { name: 'по умолчанию', transition: undefined },
];

export default function App() {
  const [right, setRight] = useState(false);
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <button onClick={() => setRight(!right)} style={{ marginBottom: 12 }}>
        Туда / обратно
      </button>
      {rows.map((row) => (
        <div key={row.name} style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 12, color: '#666' }}>{row.name}</div>
          <div style={{ position: 'relative', height: 28, background: '#f1f1f4', borderRadius: 14 }}>
            <motion.div
              initial={false}
              animate={{ x: right ? 220 : 0 }}
              transition={row.transition}
              style={{ width: 28, height: 28, borderRadius: 14, background: '#5b5bd6' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
`,
});
