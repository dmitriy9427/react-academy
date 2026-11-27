import { exercise, playground, quiz } from '../../src/data/types';

// Часы Motion под управлением теста (как в 35/01): время стоит, пока тест не вызовет processFrame(ms).
const CLOCK = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withClock = async (fn) => {
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  MOTION_REF.processFrame(NOW);
  const tick = async (ms) => {
    for (let left = ms; left > 0; left -= 50) {
      NOW += Math.min(50, left);
      await act(async () => { MOTION_REF.processFrame(NOW); });
    }
  };
  try { await fn(tick); } finally { MOTION_REF.MotionGlobalConfig.useManualTiming = false; }
};
// Число из transform: read('translateX(40px)', 'translateX') -> 40; нет функции -> 0.
const read = (transform, fn) => {
  const m = new RegExp(fn + '\\(([-\\d.e]+)').exec(transform || '');
  return m ? Number(m[1]) : 0;
};
`;

export const plainDivQuiz = quiz({
  id: 'motion-values-plain-quiz',
  level: 'J',
  question: 'Что будет на экране после нажатия на кнопку?',
  code: `const x = useMotionValue(0);

<button onClick={() => x.set(100)}>сдвинуть</button>
<motion.div style={{ x }}>A</motion.div>      {/* 1 */}
<div style={{ x }}>B</div>                    {/* 2 */}
<p>{x.get()}</p>                              {/* 3 */}`,
  options: [
    {
      text: 'A уезжает на 100px, B стоит, в абзаце остаётся 0',
      correct: true,
      explain:
        'Только `motion`-элемент умеет подписываться на motion value. Обычный `div` получает объект вместо значения, а `x.get()` в JSX прочитан один раз во время рендера — нового рендера не было.',
    },
    {
      text: 'A и B уезжают на 100px, в абзаце появляется 100',
      explain: '`x.set` не перерисовывает компонент, а обычный `div` про motion value ничего не знает.',
    },
    {
      text: 'A уезжает на 100px, в абзаце появляется 100, B стоит',
      explain: 'Абзац обновился бы только при новом рендере. Чтобы текст менялся сам, motion value передают ребёнком в `motion.p`.',
    },
    {
      text: 'Ничего не меняется: без `setState` React не обновит экран',
      explain: 'React здесь и не участвует: Motion сам пишет новое значение в `style` элемента A.',
    },
  ],
});

export const derivedQuiz = quiz({
  id: 'motion-values-derived-quiz',
  level: 'M',
  question: 'Что напечатает обработчик при первом нажатии?',
  code: `const x = useMotionValue(0);
const double = useTransform(x, (v) => v * 2);

function onClick() {
  x.set(10);
  console.log(x.get(), double.get());
}`,
  options: [
    {
      text: '10 0',
      correct: true,
      explain: 'Своё значение `x` меняется сразу. Производное Motion пересчитывает в ближайшем кадре — в момент `console.log` кадра ещё не было.',
    },
    { text: '10 20', explain: 'Так было бы, если бы производное считалось сразу внутри `set`. Motion откладывает расчёт до кадра.' },
    { text: '0 0', explain: '`set` меняет само значение синхронно: это не `setState`.' },
    { text: 'Ошибка: у производного значения нет `get`', explain: '`useTransform` возвращает обычный motion value, `get` у него есть.' },
  ],
});

export const condQuiz = quiz({
  id: 'motion-values-cond-quiz',
  level: 'S',
  question: 'Компонент после монтирования не перерисовывается. Чему равно `shown.get()` в конце?',
  code: `const useSecond = useMotionValue(0);
const a = useMotionValue(1);
const b = useMotionValue(10);
const shown = useTransform(() => (useSecond.get() ? b.get() : a.get()));

useSecond.set(1);  // прошёл кадр
b.set(77);         // прошёл ещё кадр`,
  options: [
    {
      text: '10',
      correct: true,
      explain:
        'Список источников собирается во время рендера: вызывали `useSecond.get()` и `a.get()`. Переключение пересчитало формулу и прочитало `b` (10), но на `b` никто не подписался — до следующего рендера.',
    },
    { text: '77', explain: 'Так было бы, если бы Motion пересобирал список источников при каждом пересчёте. Он делает это только при рендере.' },
    { text: '1', explain: 'На `useSecond` подписка есть: его изменение пересчитало формулу, и ветка стала другой.' },
    { text: '88', explain: 'Формула выбирает одно из значений, а не складывает их.' },
  ],
});

export const atQuiz = quiz({
  id: 'motion-values-at-quiz',
  level: 'M',
  question: 'Последовательность `animate` из Motion. На какой секунде начнёт двигаться `c`?',
  code: `animate([
  [a, 100, { duration: 3 }],            // 0 … 3
  [b, 100, { duration: 1, at: 1 }],     // 1 … 2
  [c, 100, { duration: 1, at: '-0.5' }],
]);`,
  options: [
    {
      text: '1.5',
      correct: true,
      explain: 'В Motion `-0.5` отсчитывается от конца предыдущего отрезка (`b` кончается на 2), а не от конца всей последовательности.',
    },
    { text: '2.5', explain: 'Так посчитал бы GSAP: его `-=0.5` берёт конец всего таймлайна (3).' },
    { text: '0.5', explain: 'Так было бы при отсчёте от начала предыдущего отрезка — это запись `<-0.5`.' },
    { text: '2', explain: 'Это старт без `at`: сразу после предыдущего. Сдвиг `-0.5` его меняет.' },
  ],
});

export const cursorFollow = exercise({
  id: 'motion-values-cursor-follow',
  title: 'Точка следует за курсором',
  level: 'J',
  env: 'react',
  starter: `
import { motion, useMotionValue } from 'motion/react';

let renders = 0; // не удаляй: тест считает рендеры

// Точка должна стоять под курсором внутри серого поля:
// x = координата курсора по горизонтали минус левый край поля, y — так же по вертикали.
// Рендеров при движении мыши быть не должно.
export default function Follower() {
  renders++;
  return (
    <div data-testid="area" style={{ position: 'relative', width: 300, height: 200, background: '#e9e9f7' }}>
      <div data-testid="dot" style={{ position: 'absolute', left: 0, top: 0, width: 20, height: 20, margin: -10, borderRadius: '50%', background: 'tomato' }} />
    </div>
  );
}
`,
  solution: `
import { motion, useMotionValue } from 'motion/react';

let renders = 0; // не удаляй: тест считает рендеры

export default function Follower() {
  renders++;
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  function move(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(event.clientX - rect.left);
    y.set(event.clientY - rect.top);
  }

  return (
    <div data-testid="area" onPointerMove={move} style={{ position: 'relative', width: 300, height: 200, background: '#e9e9f7' }}>
      <motion.div data-testid="dot" style={{ x, y, position: 'absolute', left: 0, top: 0, width: 20, height: 20, margin: -10, borderRadius: '50%', background: 'tomato' }} />
    </div>
  );
}
`,
  tests:
    CLOCK +
    `
const setup = async (tick, left = 10, top = 20) => {
  render(<Follower />);
  const area = screen.getByTestId('area');
  area.getBoundingClientRect = () => ({ left, top, width: 300, height: 200 });
  await tick(50);
  renders = 0;
  return area;
};
const pos = () => {
  const t = screen.getByTestId('dot').style.transform;
  return [read(t, 'translateX'), read(t, 'translateY')];
};

it('точка встаёт под курсор: координаты считаются от левого верхнего угла поля', async () => {
  await withClock(async (tick) => {
    const area = await setup(tick);
    fireEvent.pointerMove(area, { clientX: 40, clientY: 60 });
    await tick(50);
    expect(pos()).toEqual([30, 40]);
  });
});

it('положение поля на странице читается при каждом движении', async () => {
  await withClock(async (tick) => {
    const area = await setup(tick);
    fireEvent.pointerMove(area, { clientX: 100, clientY: 100 });
    await tick(50);
    area.getBoundingClientRect = () => ({ left: 10, top: -80, width: 300, height: 200 }); // страницу прокрутили
    fireEvent.pointerMove(area, { clientX: 150, clientY: 100 });
    await tick(50);
    expect(pos()).toEqual([140, 180]);
  });
});

it('30 движений мыши — ни одного рендера', async () => {
  await withClock(async (tick) => {
    const area = await setup(tick);
    for (let i = 1; i <= 30; i++) fireEvent.pointerMove(area, { clientX: 10 + i * 5, clientY: 20 + i * 2 });
    await tick(50);
    expect(pos()).toEqual([150, 60]);
    expect(renders).toBe(0);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Где хранить позицию',
        text: 'Позиция меняется десятки раз в секунду и нужна только стилю одного элемента. Значит, не `useState`, а два motion value.',
        code: `const x = useMotionValue(0);
const y = useMotionValue(0);`,
      },
      {
        title: 'Подключить к элементу',
        text: 'Подписываться на motion value умеют только `motion`-элементы: `div` меняем на `motion.div`, а значения кладём в `style`.',
        code: `<motion.div data-testid="dot" style={{ x, y, position: 'absolute' }} />`,
      },
      {
        title: 'Координаты внутри поля',
        text: '`clientX` считается от левого края окна. Вычитаем левый край поля; его положение берём в обработчике, потому что при прокрутке оно меняется.',
        code: `const rect = event.currentTarget.getBoundingClientRect();
x.set(event.clientX - rect.left);
y.set(event.clientY - rect.top);`,
      },
      {
        title: 'Проверить рендеры',
        text: '`set` не трогает состояние React: Motion сам запишет новый `transform` в ближайшем кадре. Счётчик рендеров остаётся на месте.',
      },
    ],
    mistakes: [
      'Хранить `{ x, y }` в `useState`: каждое движение мыши перерисовывает компонент и всех его детей.',
      'Брать `event.clientX` как есть: точка уедет на расстояние от края окна до поля.',
      'Менять `left`/`top` вместо `x`/`y`: это пересчёт раскладки на каждое движение (33/02), а `transform` обходится без него.',
    ],
  },
  hints: [
    'Какой хук даёт значение, изменение которого не перерисовывает компонент?',
    'Motion value подключается через `style` у `motion.div`.',
    'Координата внутри поля: `event.clientX - event.currentTarget.getBoundingClientRect().left`.',
  ],
});

export const stateBug = exercise({
  id: 'motion-values-state-bug',
  title: 'Ползунок громкости перерисовывает всё',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useState } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';

let renders = 0; // не удаляй: тест считает рендеры

// Работает правильно, но каждый сдвиг ползунка перерисовывает весь компонент.
// Сделайте так, чтобы при движении ползунка рендеров не было, а на экране
// всё менялось как раньше:
//   полоса: scaleX от 0 до 1;  прозрачность: от 0.2 (тишина) до 1 (максимум);
//   подпись: целое число и знак %, например 40%.
export default function Volume() {
  const [volume, setVolume] = useState(0);
  renders++;
  return (
    <div>
      <input type="range" aria-label="Громкость" min={0} max={100} step={0.1} defaultValue={0}
        onChange={(e) => setVolume(Number(e.target.value))} />
      <div style={{ width: 200, height: 12, background: '#ddd' }}>
        <motion.div data-testid="bar"
          style={{ height: 12, background: 'tomato', originX: 0, scaleX: volume / 100, opacity: 0.2 + 0.8 * (volume / 100) }} />
      </div>
      <span data-testid="label">{Math.round(volume)}%</span>
    </div>
  );
}
`,
  solution: `
import { motion, useMotionValue, useTransform } from 'motion/react';

let renders = 0; // не удаляй: тест считает рендеры

export default function Volume() {
  const volume = useMotionValue(0);
  const scaleX = useTransform(volume, [0, 100], [0, 1]);
  const opacity = useTransform(volume, [0, 100], [0.2, 1]);
  const label = useTransform(volume, (v) => Math.round(v) + '%');
  renders++;
  return (
    <div>
      <input type="range" aria-label="Громкость" min={0} max={100} step={0.1} defaultValue={0}
        onChange={(e) => volume.set(Number(e.target.value))} />
      <div style={{ width: 200, height: 12, background: '#ddd' }}>
        <motion.div data-testid="bar"
          style={{ height: 12, background: 'tomato', originX: 0, scaleX, opacity }} />
      </div>
      <motion.span data-testid="label">{label}</motion.span>
    </div>
  );
}
`,
  tests:
    CLOCK +
    `
const bar = () => screen.getByTestId('bar');
const move = (value) => fireEvent.change(screen.getByLabelText('Громкость'), { target: { value: String(value) } });

it('начальное состояние: пусто, 0%, прозрачность 0.2', async () => {
  await withClock(async (tick) => {
    render(<Volume />);
    await tick(50);
    expect(bar().style.transform).toContain('scaleX(0)');
    expect(Number(bar().style.opacity)).toBeCloseTo(0.2, 3);
    expect(screen.getByTestId('label').textContent).toBe('0%');
  });
});

it('ползунок двигает полосу, прозрачность и подпись', async () => {
  await withClock(async (tick) => {
    render(<Volume />);
    await tick(50);
    move(40);
    await tick(50);
    expect(read(bar().style.transform, 'scaleX')).toBeCloseTo(0.4, 3);
    expect(Number(bar().style.opacity)).toBeCloseTo(0.52, 3);
    expect(screen.getByTestId('label').textContent).toBe('40%');
    move(75.6);
    await tick(50);
    expect(read(bar().style.transform, 'scaleX')).toBeCloseTo(0.756, 3);
    expect(screen.getByTestId('label').textContent).toBe('76%');
  });
});

it('20 сдвигов ползунка — ни одного рендера', async () => {
  await withClock(async (tick) => {
    render(<Volume />);
    await tick(50);
    renders = 0;
    for (let v = 4; v <= 80; v += 4) move(v);
    await tick(50);
    expect(screen.getByTestId('label').textContent).toBe('80%');
    expect(renders).toBe(0);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Кому нужно значение',
        text: 'Громкость нужна только трём местам на экране: масштабу, прозрачности и тексту. Ни одно условие в JSX от неё не зависит, поэтому состояние React не требуется.',
        code: `const volume = useMotionValue(0);`,
      },
      {
        title: 'Производные для стиля',
        text: 'Формулы `volume / 100` и `0.2 + 0.8 * …` — это переводы из диапазона в диапазон. Для них есть `useTransform`.',
        code: `const scaleX = useTransform(volume, [0, 100], [0, 1]);
const opacity = useTransform(volume, [0, 100], [0.2, 1]);`,
      },
      {
        title: 'Текст без рендера',
        text: 'Строку тоже делаем производным значением и отдаём **ребёнком** в `motion.span`: Motion сам меняет его текст.',
        code: `const label = useTransform(volume, (v) => Math.round(v) + '%');
<motion.span data-testid="label">{label}</motion.span>`,
      },
      {
        title: 'Запись',
        text: 'В обработчике `setVolume` заменяем на `volume.set`.',
        code: `onChange={(e) => volume.set(Number(e.target.value))}`,
      },
    ],
    mistakes: [
      'Оставить `<span>{label}</span>`: обычный элемент не умеет подписываться, React бросит ошибку «Objects are not valid as a React child».',
      'Написать `scaleX: volume.get() / 100`: число прочитано один раз при рендере и больше не меняется.',
      'Держать и `useState`, и motion value «на всякий случай»: рендеры остаются.',
    ],
  },
  hints: [
    'Замените состояние на motion value, а три формулы — на производные от него.',
    'Две формулы — `useTransform` с диапазонами, подпись — `useTransform` с функцией.',
    'Чтобы текст менялся без рендера, motion value передают ребёнком в `motion.span`.',
  ],
});

export const mapRange = exercise({
  id: 'motion-values-map-range',
  title: 'Диапазон в диапазон, как useTransform',
  level: 'M',
  env: 'react',
  starter: `
// mapRange(value, input, output, options) -> число — то, что считает useTransform(x, input, output).
//   input  — не меньше двух разных чисел, идущих строго по возрастанию или строго по убыванию;
//   output — столько же чисел;
//   точки input[i] переходят в output[i], между соседними точками значение идёт по прямой.
//   options.clamp (по умолчанию true): за краями input значение «прижимается» к крайнему output;
//   clamp: false — прямая крайнего отрезка продолжается дальше.
// Входные массивы не изменять.
function mapRange(value, input, output, options = {}) {
  return 0;
}
`,
  solution: `
function mapRange(value, input, output, { clamp = true } = {}) {
  let from = input;
  let to = output;
  if (from[0] > from[from.length - 1]) {
    from = [...from].reverse();
    to = [...to].reverse();
  }
  const last = from.length - 1;
  const v = clamp ? Math.min(Math.max(value, from[0]), from[last]) : value;

  // Номер отрезка: между from[i] и from[i + 1]. Крайние отрезки «ловят» и всё, что за краями.
  let i = 0;
  while (i < last - 1 && v >= from[i + 1]) i++;

  const progress = (v - from[i]) / (from[i + 1] - from[i]);
  return to[i] + (to[i + 1] - to[i]) * progress;
}
`,
  tests: `
import { transform as realTransform } from 'motion';

it('один отрезок', () => {
  expect(mapRange(50, [0, 100], [0, 1])).toBeCloseTo(0.5, 9);
  expect(mapRange(25, [0, 100], [10, 30])).toBeCloseTo(15, 9);
  expect(mapRange(30, [20, 40], [100, 0])).toBeCloseTo(50, 9);
});

it('несколько отрезков: считается тот, где лежит значение', () => {
  const input = [-200, 0, 100, 300];
  const output = [0.2, 1, 0.5, 0];
  expect(mapRange(-100, input, output)).toBeCloseTo(0.6, 9);
  expect(mapRange(0, input, output)).toBeCloseTo(1, 9);
  expect(mapRange(50, input, output)).toBeCloseTo(0.75, 9);
  expect(mapRange(200, input, output)).toBeCloseTo(0.25, 9);
});

it('по умолчанию значение прижато к краям', () => {
  expect(mapRange(-50, [0, 100], [10, 20])).toBeCloseTo(10, 9);
  expect(mapRange(500, [0, 100, 200], [0, 5, 7])).toBeCloseTo(7, 9);
});

it('clamp: false — крайние отрезки продолжаются', () => {
  expect(mapRange(-50, [0, 100], [10, 20], { clamp: false })).toBeCloseTo(5, 9);
  expect(mapRange(300, [0, 100, 200], [0, 5, 7], { clamp: false })).toBeCloseTo(9, 9);
  expect(mapRange(-100, [0, 100, 200], [0, 5, 7], { clamp: false })).toBeCloseTo(-5, 9);
});

it('input по убыванию', () => {
  expect(mapRange(75, [100, 0], [0, 1])).toBeCloseTo(0.25, 9);
  expect(mapRange(150, [100, 50, 0], [1, 2, 4])).toBeCloseTo(1, 9);
  expect(mapRange(25, [100, 50, 0], [1, 2, 4])).toBeCloseTo(3, 9);
});

it('массивы не изменяются', () => {
  const input = [100, 0];
  const output = [0, 1];
  mapRange(75, input, output);
  expect(input).toEqual([100, 0]);
  expect(output).toEqual([0, 1]);
});

it('совпадает с transform из Motion на сетке значений', () => {
  const cases = [
    [[0, 1], [0, 360]],
    [[-10, 0, 10], [5, -5, 20]],
    [[0, 10, 40, 100], [1, 0, 0, 2]],
    [[300, 120, 0], [0, 50, -50]],
  ];
  for (const [input, output] of cases) {
    for (const clamp of [true, false]) {
      for (let v = -60; v <= 360; v += 7) {
        expect(mapRange(v, input, output, { clamp })).toBeCloseTo(realTransform(v, input, output, { clamp }), 6);
      }
    }
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один отрезок',
        text: 'Сначала доля пути по входу (от 0 до 1), потом та же доля по выходу. Эти два шага в 37/03 называются `invLerp` и `lerp`.',
        code: `const progress = (v - from[i]) / (from[i + 1] - from[i]);
return to[i] + (to[i + 1] - to[i]) * progress;`,
      },
      {
        title: 'Убывающий вход',
        text: 'Если первое число больше последнего, переворачиваем **оба** массива (копии): пары точек не меняются, а искать отрезок удобнее по возрастанию.',
        code: `if (from[0] > from[from.length - 1]) {
  from = [...from].reverse();
  to = [...to].reverse();
}`,
      },
      {
        title: 'Прижать к краям',
        text: 'При `clamp` ограничиваем само входное значение — тогда выход не выйдет за крайние точки.',
        code: `const v = clamp ? Math.min(Math.max(value, from[0]), from[last]) : value;`,
      },
      {
        title: 'Найти отрезок',
        text: 'Идём вправо, пока значение не меньше правого конца текущего отрезка. Дальше последнего отрезка не шагаем: он обслуживает и всё, что правее. Поэтому `clamp: false` получается сам.',
        code: `let i = 0;
while (i < last - 1 && v >= from[i + 1]) i++;`,
      },
    ],
    mistakes: [
      'Считать долю по всему диапазону `[первый, последний]` — при трёх и более точках средние точки теряются.',
      '`input.reverse()` без копии: функция портит массив вызывающего, и следующий вызов считает по перевёрнутым данным.',
      'Не ограничить номер отрезка: за правым краем `from[i + 1]` окажется `undefined`, а результат — `NaN`.',
    ],
  },
  hints: [
    'Две задачи: найти отрезок, в котором лежит значение, и посчитать долю пути внутри него.',
    'Убывающий `input` проще один раз перевернуть вместе с `output`.',
    'Цикл по отрезкам останавливается на предпоследней точке — тогда значения за краем попадают в крайний отрезок.',
  ],
});

export const sequenceTimes = exercise({
  id: 'motion-values-sequence-times',
  title: 'Когда стартует каждый отрезок последовательности',
  level: 'M',
  env: 'react',
  starter: `
// sequenceTimes(sequence) -> { starts: number[], duration: number }
// Модель расчёта времени в animate([...]) из Motion. Всё время — в секундах.
// Элементы sequence:
//   строка                     — метка: ставится на «текущее время», starts не пополняет;
//   { name, at? }              — метка с именем на время at (без at — на текущее), starts не пополняет;
//                                «текущее время» и «начало предыдущего» не меняет;
//   { duration?, delay?, at? } — анимация; duration по умолчанию 0.3, delay — 0.
// Для анимации: at (если есть) задаёт «текущее время»; она начинается через delay после него,
// это число и попадает в starts. «Начало предыдущего» становится равно текущему времени БЕЗ delay,
// а «текущее время» — концу анимации.
// Значения at:
//   число               — это время;
//   '+0.5' / '-0.5'     — сдвиг от текущего времени;
//   '<'                 — начало предыдущей анимации;
//   '<0.5', '<-0.5', '<+0.5' — сдвиг от начала предыдущей;
//   'имя'               — время метки;
//   'имя+0.5', 'имя-0.5' — сдвиг от метки;
//   незнакомое имя      — текущее время (как будто at нет).
// Сдвиги не уходят раньше нуля.
// duration — самый поздний конец анимации.
function sequenceTimes(sequence) {
  return { starts: [], duration: 0 };
}
`,
  solution: `
function sequenceTimes(sequence) {
  const labels = new Map();
  let current = 0; // конец предыдущей анимации
  let prev = 0;    // её начало (без delay)
  let duration = 0;
  const starts = [];

  const shift = (base, text) => Math.max(0, base + parseFloat(text));

  const resolve = (at) => {
    if (typeof at === 'number') return at;
    if (at.startsWith('+') || at.startsWith('-')) return shift(current, at);
    if (at === '<') return prev;
    if (at.startsWith('<')) return shift(prev, at.slice(1));
    if (labels.has(at)) return labels.get(at);
    const match = /^(.+?)([+-][\\d.]+)$/.exec(at);
    if (match && labels.has(match[1])) return shift(labels.get(match[1]), match[2]);
    return current;
  };

  for (const item of sequence) {
    if (typeof item === 'string') {
      labels.set(item, current);
    } else if (item.name !== undefined) {
      labels.set(item.name, item.at === undefined ? current : resolve(item.at));
    } else {
      const { duration: length = 0.3, delay = 0, at } = item;
      if (at !== undefined) current = resolve(at);
      const start = current + delay;
      starts.push(start);
      duration = Math.max(duration, start + length);
      prev = current;
      current = start + length;
    }
  }
  return { starts, duration };
}
`,
  tests: `
import { animate as realAnimate, motionValue as realValue, processFrame as realFrame, MotionGlobalConfig as realConfig } from 'motion';

const check = (sequence, starts, duration) => {
  const got = sequenceTimes(sequence);
  expect(got.starts.length).toBe(starts.length);
  starts.forEach((s, i) => expect(got.starts[i]).toBeCloseTo(s, 9));
  expect(got.duration).toBeCloseTo(duration, 9);
};

it('без at анимации идут друг за другом, длительность по умолчанию 0.3', () => {
  check([{}, {}, { duration: 1 }], [0, 0.3, 0.6], 1.6);
});

it('число и «<»', () => {
  check([{ duration: 3 }, { duration: 1, at: 1 }, { duration: 1, at: '<' }], [0, 1, 1], 3);
});

it('«+» и «-» считаются от конца предыдущей, а не всей последовательности', () => {
  check([{ duration: 3 }, { duration: 1, at: 1 }, { duration: 1, at: '-0.5' }], [0, 1, 1.5], 3);
  check([{ duration: 1 }, { duration: 1, at: '+0.5' }], [0, 1.5], 2.5);
});

it('сдвиги от начала предыдущей', () => {
  check([{ duration: 1 }, { duration: 1, at: '<0.2' }, { duration: 1, at: '<+0.5' }, { duration: 1, at: '<-0.6' }], [0, 0.2, 0.7, 0.1], 1.7);
});

it('раньше нуля сдвинуться нельзя', () => {
  check([{ duration: 1 }, { duration: 1, at: '-5' }, { duration: 1, at: '<-2' }], [0, 0, 0], 1);
});

it('метки: строка, объект, сдвиг от метки', () => {
  check([{ duration: 1 }, 'mid', { duration: 1 }, { duration: 1, at: 'mid+0.5' }], [0, 1, 1.5], 2.5);
  check([{ duration: 2 }, { name: 'q', at: 0.5 }, { duration: 1, at: 'q' }, { duration: 1, at: 'q-0.2' }], [0, 0.5, 0.3], 2);
  check([{ duration: 1 }, { name: 'q', at: 4 }, { duration: 1 }, { duration: 1, at: 'q' }], [0, 1, 4], 5);
});

it('незнакомая метка — как будто at нет', () => {
  check([{ duration: 1 }, { duration: 1, at: 'oops' }], [0, 1], 2);
});

it('delay сдвигает старт, но «<» отсчитывается от начала без delay', () => {
  check([{ duration: 1, delay: 0.5 }, { duration: 1, at: '<' }, { duration: 1 }], [0.5, 0, 1], 2);
});

it('сверка с настоящим animate: каждый отрезок на середине в расчётный момент', async () => {
  const sequences = [
    [{ duration: 3 }, { duration: 1, at: 1 }, { duration: 1, at: '-0.5' }],
    [{ duration: 1 }, 'a', { duration: 0.6, delay: 0.4 }, { duration: 1, at: '<0.2' }, { duration: 0.4, at: 'a+1.5' }],
    [{ duration: 1, delay: 0.5 }, { duration: 1, at: '<' }, { name: 'b', at: '+0.2' }, { duration: 0.2 }, { duration: 1, at: 'b' }, {}],
  ];
  realConfig.useManualTiming = true; // часы Motion под управлением теста
  let clock = 1000;
  try {
  for (const sequence of sequences) {
    const got = sequenceTimes(sequence);
    const values = [];
    const segments = sequence.map((item) => {
      if (typeof item === 'string' || item.name !== undefined) return item;
      const value = realValue(0);
      values.push({ value, length: item.duration ?? 0.3 });
      return [value, 100, { ...item, ease: 'linear' }];
    });
    const controls = realAnimate(segments);
    controls.pause();
    expect(got.duration).toBeCloseTo(controls.duration, 6);
    for (let i = 0; i < values.length; i++) {
      controls.time = got.starts[i] + values[i].length / 2; // перемотка применяется в кадре
      realFrame((clock += 16));
      await Promise.resolve();
      expect(values[i].value.get()).toBeCloseTo(50, 3);
    }
    controls.stop();
  }
  } finally {
    realConfig.useManualTiming = false;
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Две опорные точки',
        text: 'Всё расписание держится на двух числах: `current` — конец предыдущей анимации, `prev` — её начало. Плюс словарь меток.',
        code: `const labels = new Map();
let current = 0;
let prev = 0;`,
      },
      {
        title: 'Разбор at',
        text: 'Порядок проверок важен: знак в начале → сдвиг от `current`; `<` → от `prev`; затем точное имя метки и только потом «имя ± число». Всё незнакомое означает `current`.',
        code: `if (at.startsWith('+') || at.startsWith('-')) return shift(current, at);
if (at === '<') return prev;
if (at.startsWith('<')) return shift(prev, at.slice(1));
if (labels.has(at)) return labels.get(at);`,
      },
      {
        title: 'Метки',
        text: 'Метка только записывается в словарь. Двигать `current` и `prev` она не должна — иначе следующая анимация встанет не туда.',
        code: `labels.set(item.name, item.at === undefined ? current : resolve(item.at));`,
      },
      {
        title: 'Анимация',
        text: '`at` переставляет `current`, старт — это `current + delay`. Затем начало предыдущего получает значение `current` (ещё без delay), а `current` уезжает в конец.',
        code: `if (at !== undefined) current = resolve(at);
const start = current + delay;
prev = current;
current = start + length;`,
      },
      {
        title: 'Общая длительность',
        text: 'Последняя в списке анимация может кончиться раньше первой, поэтому берём максимум всех концов.',
        code: `duration = Math.max(duration, start + length);`,
      },
    ],
    mistakes: [
      'Считать `-0.5` от конца всей последовательности (привычка из GSAP).',
      'Вернуть в `duration` значение `current` после цикла: длинная ранняя анимация потеряется.',
      'Записать в `prev` уже сдвинутый на `delay` старт — тогда `<` расходится с Motion.',
    ],
  },
  hints: [
    'Заведите `current`, `prev` и `Map` меток; пройдите по массиву одним циклом.',
    '`parseFloat("-0.5")` и `parseFloat("+0.5")` дают число со знаком — разбирать знак руками не нужно.',
    '`duration` — это `Math.max` всех `start + length`.',
  ],
});

export const createMotionValue = exercise({
  id: 'motion-values-create-runtime',
  title: '🔧 Свои motion value с производными',
  level: 'S',
  env: 'react',
  starter: `
// createRuntime() -> { value, derive, frame } — мини-ядро motion value со своими часами (мс).
//
// value(initial) -> объект:
//   get()            — текущее значение;
//   set(v)           — записать; подписчики получают v сразу же, но только если значение изменилось;
//   on('change', cb) — подписаться; возвращает функцию отписки;
//   jump(v)          — как set, но скорость после этого 0;
//   getVelocity()    — скорость, единиц в СЕКУНДУ:
//        запоминайте значение и время «прошлой отметки»: при записи, если время изменилось
//        с прошлой записи, прежние значение и время записи становятся этой отметкой;
//        скорость = (текущее − отметка) / delta · 1000, где delta = мс между последней записью
//        и отметкой, но не больше 30;
//        0 — если отметки ещё нет, delta = 0 или после последней записи прошло больше 30 мс.
//
// derive(sources, compute) -> обычный motion value:
//   сразу равен compute(); когда меняется любой из sources, пересчёт откладывается до
//   ближайшего frame и выполняется ОДИН раз, сколько бы изменений ни было;
//   производные от производных досчитываются в том же кадре.
//
// frame(ms) — сдвинуть часы на ms и выполнить отложенные пересчёты.
function createRuntime() {
  return {
    value(initial) {
      return { get: () => initial, set(v) {}, jump(v) {}, on(event, cb) { return () => {}; }, getVelocity: () => 0 };
    },
    derive(sources, compute) {
      return this.value(compute());
    },
    frame(ms) {},
  };
}
`,
  solution: `
function createRuntime() {
  let now = 0;
  const queue = new Set(); // отложенные пересчёты; Set не даёт записать один дважды

  function value(initial) {
    let current = initial;
    let updatedAt = now;
    let mark;   // значение «прошлой отметки»
    let markAt;
    const listeners = new Set();

    function set(v) {
      if (updatedAt !== now) {
        mark = current;
        markAt = updatedAt;
      }
      const changed = v !== current;
      current = v;
      updatedAt = now;
      if (changed) for (const cb of listeners) cb(v);
    }

    return {
      get: () => current,
      set,
      jump(v) {
        set(v);
        mark = undefined;
      },
      on(event, cb) {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
      getVelocity() {
        if (mark === undefined || now - updatedAt > 30) return 0;
        const delta = Math.min(updatedAt - markAt, 30);
        return delta ? ((current - mark) / delta) * 1000 : 0;
      },
    };
  }

  function derive(sources, compute) {
    const out = value(compute());
    const update = () => out.set(compute());
    for (const source of sources) source.on('change', () => queue.add(update));
    return out;
  }

  function frame(ms) {
    now += ms;
    // Обход Set посещает и то, что добавили во время обхода: цепочка производных
    for (const job of queue) {
      queue.delete(job);
      job();
    }
  }

  return { value, derive, frame };
}
`,
  tests: `
import { motionValue as realValue, processFrame, MotionGlobalConfig } from 'motion';

it('get и set; подписчик получает значение сразу', () => {
  const rt = createRuntime();
  const x = rt.value(1);
  const seen = [];
  x.on('change', (v) => seen.push(v));
  x.set(5);
  expect(x.get()).toBe(5);
  expect(seen).toEqual([5]);
});

it('то же самое значение подписчиков не будит', () => {
  const rt = createRuntime();
  const x = rt.value(1);
  const seen = [];
  x.on('change', (v) => seen.push(v));
  x.set(1);
  x.set(2);
  x.set(2);
  expect(seen).toEqual([2]);
});

it('on возвращает отписку, остальные подписчики остаются', () => {
  const rt = createRuntime();
  const x = rt.value(0);
  const a = [];
  const b = [];
  const offA = x.on('change', (v) => a.push(v));
  x.on('change', (v) => b.push(v));
  x.set(1);
  offA();
  x.set(2);
  expect(a).toEqual([1]);
  expect(b).toEqual([1, 2]);
});

it('скорость в единицах в секунду', () => {
  const rt = createRuntime();
  const x = rt.value(0);
  expect(x.getVelocity()).toBe(0);
  rt.frame(10);
  x.set(5);
  expect(x.getVelocity()).toBeCloseTo(500, 6);
  rt.frame(20);
  x.set(1);
  expect(x.getVelocity()).toBeCloseTo(-200, 6);
});

it('две записи в один момент: скорость считается от отметки до них', () => {
  const rt = createRuntime();
  const x = rt.value(0);
  rt.frame(10);
  x.set(2);
  x.set(7);
  expect(x.getVelocity()).toBeCloseTo(700, 6);
});

it('delta не больше 30 мс, а после 30 мс тишины скорость 0', () => {
  const rt = createRuntime();
  const x = rt.value(0);
  rt.frame(1000);
  x.set(60);
  expect(x.getVelocity()).toBeCloseTo(2000, 6);
  rt.frame(30);
  expect(x.getVelocity()).toBeCloseTo(2000, 6);
  rt.frame(1);
  expect(x.getVelocity()).toBe(0);
});

it('jump меняет значение, но не даёт скорости', () => {
  const rt = createRuntime();
  const x = rt.value(0);
  const seen = [];
  x.on('change', (v) => seen.push(v));
  rt.frame(10);
  x.jump(500);
  expect(x.get()).toBe(500);
  expect(seen).toEqual([500]);
  expect(x.getVelocity()).toBe(0);
});

it('производное: сразу посчитано, обновляется только в кадре', () => {
  const rt = createRuntime();
  const x = rt.value(2);
  const double = rt.derive([x], () => x.get() * 2);
  expect(double.get()).toBe(4);
  x.set(10);
  expect(double.get()).toBe(4);
  rt.frame(16);
  expect(double.get()).toBe(20);
});

it('много изменений двух источников за кадр — один пересчёт', () => {
  const rt = createRuntime();
  const x = rt.value(1);
  const y = rt.value(1);
  let calls = 0;
  const sum = rt.derive([x, y], () => (calls++, x.get() + y.get()));
  calls = 0;
  x.set(2);
  x.set(3);
  y.set(10);
  expect(calls).toBe(0);
  rt.frame(16);
  expect(calls).toBe(1);
  expect(sum.get()).toBe(13);
  rt.frame(16);
  expect(calls).toBe(1);
});

it('цепочка производных досчитывается за один кадр', () => {
  const rt = createRuntime();
  const x = rt.value(1);
  const a = rt.derive([x], () => x.get() + 1);
  const b = rt.derive([a], () => a.get() * 10);
  const seen = [];
  b.on('change', (v) => seen.push(v));
  x.set(4);
  rt.frame(16);
  expect(b.get()).toBe(50);
  expect(seen).toEqual([50]);
  x.set(5);
  rt.frame(16);
  expect(seen).toEqual([50, 60]);
});

it('скорость совпадает с motionValue из Motion', async () => {
  MotionGlobalConfig.useManualTiming = true;
  try {
    let time = 100000;
    const frameTo = async (ms) => {
      time += ms;
      processFrame(time);
      await Promise.resolve();
    };
    await frameTo(100);
    const real = realValue(0);
    const rt = createRuntime();
    const mine = rt.value(0);
    for (const [ms, v] of [[16, 8], [16, 20], [4, 21], [200, 90], [10, 80], [30, 140]]) {
      await frameTo(ms);
      rt.frame(ms);
      real.set(v);
      mine.set(v);
      expect(mine.getVelocity()).toBeCloseTo(real.getVelocity(), 6);
    }
  } finally {
    MotionGlobalConfig.useManualTiming = false;
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Значение и подписчики',
        text: '`current` и `Set` функций. `set` сначала сравнивает, потом пишет и обходит подписчиков. `on` возвращает функцию, которая удаляет подписчика.',
        code: `const changed = v !== current;
current = v;
if (changed) for (const cb of listeners) cb(v);`,
      },
      {
        title: 'Отметка для скорости',
        text: 'Пока время не изменилось, отметку не трогаем: две записи в один момент считаются одним перемещением.',
        code: `if (updatedAt !== now) {
  mark = current;
  markAt = updatedAt;
}`,
      },
      {
        title: 'Скорость',
        text: 'Разделить пройденное на время и перевести миллисекунды в секунды. `delta` ограничена 30 мс: после долгой паузы первое движение не должно выглядеть медленным.',
        code: `if (mark === undefined || now - updatedAt > 30) return 0;
const delta = Math.min(updatedAt - markAt, 30);
return delta ? ((current - mark) / delta) * 1000 : 0;`,
      },
      {
        title: 'Производное с очередью',
        text: 'На изменение источника кладём в `Set` одну и ту же функцию `update`: повторное добавление ничего не меняет, поэтому пересчёт будет один.',
        code: `const update = () => out.set(compute());
source.on('change', () => queue.add(update));`,
      },
      {
        title: 'Кадр',
        text: 'Выполняя очередь, удаляем задание до запуска. Когда `a` пересчитан, его подписчик добавляет в очередь пересчёт `b`, и тот же цикл его подхватывает.',
        code: `for (const job of queue) {
  queue.delete(job);
  job();
}`,
      },
    ],
    mistakes: [
      'Пересчитывать производное прямо в подписчике: два источника — два пересчёта, и промежуточное значение успевает попасть наружу.',
      'Скопировать очередь перед обходом (`[...queue]`): цепочка производных растянется на несколько кадров.',
      'Хранить отметку при каждой записи: две записи в один момент дадут `delta = 0` и скорость 0.',
    ],
  },
  hints: [
    'Начните с `value`: переменная, `Set` подписчиков, сравнение перед оповещением.',
    'Для скорости нужны два числа «до»: значение и время. Обновляйте их, только когда часы ушли вперёд.',
    'Очередь пересчётов — `Set` функций; обход `Set` в JavaScript посещает и элементы, добавленные во время обхода.',
  ],
});

export const followDemo = playground({
  id: 'motion-values-render-demo',
  env: 'react',
  title: 'Состояние против motion value: считаем рендеры',
  code: `
import { useRef, useState } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';

// Проведите мышью по обоим полям и сравните счётчики.
const field = { position: 'relative', height: 120, borderRadius: 12, background: '#e9e9f7', overflow: 'hidden' };
const dot = { position: 'absolute', left: 0, top: 0, width: 24, height: 24, margin: -12, borderRadius: '50%', pointerEvents: 'none' };

const point = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};

function WithState() {
  const renders = useRef(0);
  renders.current++; // только для демонстрации
  const [pos, setPos] = useState([40, 60]);
  return (
    <div>
      <p>useState — рендеров: <b>{renders.current}</b>, x = {Math.round(pos[0])}</p>
      <div style={field} onPointerMove={(e) => setPos(point(e))}>
        <div style={{ ...dot, background: 'tomato', transform: 'translate(' + pos[0] + 'px, ' + pos[1] + 'px)' }} />
      </div>
    </div>
  );
}

function WithValue() {
  const renders = useRef(0);
  renders.current++;
  const x = useMotionValue(40);
  const y = useMotionValue(60);
  const label = useTransform(x, (v) => 'x = ' + Math.round(v));
  return (
    <div>
      <p>motion value — рендеров: <b>{renders.current}</b>, <motion.span>{label}</motion.span></p>
      <div style={field} onPointerMove={(e) => { const [px, py] = point(e); x.set(px); y.set(py); }}>
        <motion.div style={{ ...dot, x, y, background: '#4f46e5' }} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <WithState />
      <WithValue />
    </div>
  );
}
`,
});

export const springDemo = playground({
  id: 'motion-values-spring-demo',
  env: 'react',
  title: 'Догонялка: useSpring, useVelocity, useMotionTemplate',
  code: `
import { useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform, useVelocity } from 'motion/react';

// Водите мышью по полю. Меняйте жёсткость и затухание.
// Серая точка стоит там, где курсор; карточка догоняет её пружиной,
// наклоняется по скорости, а тень растягивается в обратную сторону.
export default function App() {
  const [stiffness, setStiffness] = useState(200);
  const [damping, setDamping] = useState(20);
  const x = useMotionValue(150);
  const y = useMotionValue(110);
  const springX = useSpring(x, { stiffness, damping });
  const springY = useSpring(y, { stiffness, damping });
  const velocity = useVelocity(springX);
  const rotate = useTransform(velocity, [-1500, 1500], [-25, 25]);
  const shadow = useTransform(velocity, [-1500, 1500], [30, -30]);
  const boxShadow = useMotionTemplate\`\${shadow}px 12px 20px rgba(0, 0, 0, 0.25)\`;

  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <label>stiffness {stiffness}{' '}
        <input type="range" min="20" max="800" value={stiffness} onChange={(e) => setStiffness(Number(e.target.value))} />
      </label>{' '}
      <label>damping {damping}{' '}
        <input type="range" min="2" max="80" value={damping} onChange={(e) => setDamping(Number(e.target.value))} />
      </label>
      <div
        style={{ position: 'relative', height: 220, marginTop: 8, borderRadius: 12, background: '#e9e9f7', overflow: 'hidden', touchAction: 'none' }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          x.set(e.clientX - r.left);
          y.set(e.clientY - r.top);
        }}
      >
        <motion.div style={{ x: springX, y: springY, rotate, boxShadow, position: 'absolute', left: 0, top: 0, width: 70, height: 90, margin: '-45px 0 0 -35px', borderRadius: 10, background: '#4f46e5' }} />
        <motion.div style={{ x, y, position: 'absolute', left: 0, top: 0, width: 10, height: 10, margin: -5, borderRadius: '50%', background: '#555' }} />
      </div>
    </div>
  );
}
`,
});

export const sequenceDemo = playground({
  id: 'motion-values-sequence-demo',
  env: 'react',
  title: 'useAnimate: сцена по кнопке и пауза',
  code: `
import { useRef, useState } from 'react';
import { animate, motion, stagger, useAnimate, useMotionValue, useTransform } from 'motion/react';

// 1) «Запустить» — сцена из трёх шагов. Поменяйте at у второго шага: '<', '+0.5', '-0.2'.
// 2) Во время сцены нажмите «Пауза», потом «Дальше».
// 3) Число считает animate() прямо в motion value — без единого рендера.
export default function App() {
  const [scope, run] = useAnimate();
  const controls = useRef(null);
  const [turn, setTurn] = useState(0);
  const count = useMotionValue(0);
  const rounded = useTransform(count, (v) => Math.round(v));

  function start() {
    setTurn(turn + 1);
    controls.current = run([
      ['h4', { x: [-40, 0], opacity: [0, 1] }, { duration: 0.6 }],
      ['li', { x: [0, 60, 0] }, { duration: 0.8, delay: stagger(0.15), at: '<0.3' }],
      ['button.buy', { scale: [1, 1.2, 1] }, { duration: 0.5 }],
    ]);
    animate(count, (turn + 1) * 1000, { duration: 1.5 });
  }

  const item = { margin: '6px 0', padding: '8px 12px', borderRadius: 8, background: '#e9e9f7', width: 160 };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <button onClick={start}>Запустить</button>{' '}
      <button onClick={() => controls.current && controls.current.pause()}>Пауза</button>{' '}
      <button onClick={() => controls.current && controls.current.play()}>Дальше</button>
      <p>Бонусы: <motion.b>{rounded}</motion.b></p>
      <div ref={scope}>
        <h4>Nova S1</h4>
        <ul style={{ listStyle: 'none', padding: 0 }}>
          <li style={item}>Экран 6.1″</li>
          <li style={item}>Камера 50 Мп</li>
          <li style={item}>Два дня без зарядки</li>
        </ul>
        <button className="buy">В корзину</button>
      </div>
    </div>
  );
}
`,
});
