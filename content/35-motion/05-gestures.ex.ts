import { exercise, playground, quiz } from '../../src/data/types';

// Часы Motion под управлением теста (как в 35/01) и «палец», который тест двигает сам.
// Две подставки нужны только тестовой среде без настоящего браузера (в браузере они ничего не меняют):
// EventTarget — иначе Motion не узнаёт элементы и не вешает на них жесты; pageX / pageY — иначе они равны 0.
const ENV = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const frame = async () => { await act(async () => { MOTION_REF.processFrame(NOW); }); };
const wait = async (ms) => {
  for (let left = ms; left > 0; left -= 50) { NOW += Math.min(50, left); await frame(); }
};
const withGestures = async (fn) => {
  const realEventTarget = globalThis.EventTarget;
  globalThis.EventTarget = Object.getPrototypeOf(Node.prototype).constructor;
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  // часы Motion назад не переводим: начинаем позже последнего кадра, который он видел
  NOW = Math.max(NOW, MOTION_REF.frameData.timestamp) + 1000;
  await frame();
  try { await fn(); } finally {
    // тест мог упасть посреди жеста: «отпускаем палец», иначе Motion считает перетаскивание незаконченным
    await pointer(window, 'pointercancel');
    await frame();
    cleanup();
    MOTION_REF.MotionGlobalConfig.useManualTiming = false;
    globalThis.EventTarget = realEventTarget;
  }
};
const pointer = async (el, type, x = 0, y = 0) => {
  await act(async () => {
    const event = new PointerEvent(type, {
      bubbles: true, isPrimary: true, pointerType: 'mouse', button: 0, clientX: x, clientY: y,
    });
    Object.defineProperty(event, 'pageX', { value: x });
    Object.defineProperty(event, 'pageY', { value: y });
    el.dispatchEvent(event);
  });
};
// Нажали в точке (0, 0). Каждые 20 мс палец оказывается в очередной точке xs. release: false — не отпускать.
const gesture = async (el, xs, { pause = 0, release = true } = {}) => {
  await pointer(el, 'pointerdown', 0);
  for (const x of xs) {
    NOW += 20;
    await frame();
    await pointer(el, 'pointermove', x);
    await frame();
  }
  if (pause) await wait(pause);
  if (release) {
    await pointer(el, 'pointerup', xs.length ? xs[xs.length - 1] : 0);
    await frame();
  }
};
// Число из transform: read(el, 'translateX') -> 50; нет функции -> 0 (для scale -> 1).
const read = (el, fn) => {
  const m = new RegExp(fn + '\\(([-\\d.e]+)').exec(el.style.transform || '');
  return m ? Number(m[1]) : fn.startsWith('scale') ? 1 : 0;
};
`;

export const hoverQuiz = quiz({
  id: 'motion-gest-hover-quiz',
  level: 'J',
  question: 'Человек на телефоне касается кнопки пальцем и отпускает. Какие анимации он увидит?',
  code: `<motion.button
  whileHover={{ scale: 1.1 }}
  whileTap={{ scale: 0.9 }}
>
  Купить
</motion.button>`,
  options: [
    {
      text: 'Только сжатие `whileTap`: касание не считается наведением',
      correct: true,
      explain:
        'Motion проверяет тип указателя и для `touch` жест наведения не запускает. У пальца нет состояния «навёл, но не нажал», поэтому всё важное для телефона вешают на нажатие.',
    },
    { text: 'Увеличение, а после отпускания кнопка так и останется увеличенной', explain: 'Так «залипает» CSS-правило `:hover` на многих телефонах. Motion для этого и отсекает касания.' },
    { text: 'Сначала увеличение, потом сжатие', explain: 'Увеличения не будет: наведения от касания Motion не засчитывает.' },
    { text: 'Ничего: на телефоне нужны события `onTouchStart`', explain: 'Motion слушает события указателя (pointer events): они общие для мыши, пальца и пера.' },
  ],
});

export const spaceQuiz = quiz({
  id: 'motion-gest-space-quiz',
  level: 'M',
  question: 'Пользователь работает без мыши: перешёл на кнопку клавишей Tab и нажал пробел. Что произойдёт?',
  code: `<motion.button whileTap={{ scale: 0.95 }} onTap={buy}>
  Купить
</motion.button>`,
  options: [
    {
      text: 'Покупка не случится: с клавиатуры `onTap` вызывает только Enter',
      correct: true,
      explain:
        'Пробел у кнопки порождает событие `click`, но жест нажатия Motion слушает с клавиатуры лишь Enter. Действие кнопки вешают на `onClick`, а `whileTap` оставляют для вида.',
    },
    { text: 'Сработает `buy`, как при щелчке', explain: 'Сработал бы `onClick`. У жеста `onTap` свой список клавиш, и пробела в нём нет.' },
    { text: 'Сработает `buy` дважды', explain: 'Дважды было бы при `onClick` и `onTap` вместе на Enter: оба реагируют на эту клавишу.' },
    { text: 'Ничего, потому что `motion.button` не получает фокус', explain: 'Это обычная кнопка в разметке, фокус она получает.' },
  ],
});

export const stopQuiz = quiz({
  id: 'motion-gest-stop-quiz',
  level: 'S',
  question: 'Внутри перетаскиваемой карточки есть кнопка. Автор хочет, чтобы протяжка по кнопке карточку не двигала. Что выйдет?',
  code: `<motion.div drag="x">
  <button onPointerDown={(e) => e.stopPropagation()}>
    Меню
  </button>
</motion.div>`,
  options: [
    {
      text: 'Карточка всё равно потащится: обработчик React вызывается позже, чем слушатель Motion на карточке',
      correct: true,
      explain:
        'Motion вешает свой слушатель `pointerdown` прямо на элемент, а React собирает события в корне приложения. Когда ваш обработчик выполняется, событие уже прошло через карточку. Помогает `onPointerDownCapture`: он срабатывает на пути вниз, до карточки.',
    },
    { text: 'Карточка не двинется: всплытие остановлено', explain: 'Так было бы, будь слушатель карточки тоже обработчиком React. Но он «родной», и успевает раньше.' },
    { text: 'Не двинется только на телефоне', explain: 'Порядок слушателей одинаков для мыши и пальца.' },
    { text: 'Ошибка: у кнопки внутри `drag` нельзя останавливать события', explain: 'Ошибки не будет, обработчик просто ничего не меняет.' },
  ],
});

export const touchQuiz = quiz({
  id: 'motion-gest-touch-quiz',
  level: 'M',
  question: 'Лента на телефоне прокручивается по вертикали, каждую карточку можно смахнуть вбок. Что будет с прокруткой, если палец ведут по карточке?',
  code: `<motion.div drag="x" dragSnapToOrigin>
  Письмо от банка
</motion.div>`,
  options: [
    {
      text: 'Вертикальный жест прокрутит ленту, горизонтальный подвинет карточку: Motion сам поставил `touch-action: pan-y`',
      correct: true,
      explain:
        '`touch-action: pan-y` говорит браузеру: «вертикальную прокрутку делай сам, остальное отдай странице». Для `drag="y"` Motion ставит `pan-x`, для `drag` по двум осям — `none`.',
    },
    { text: 'Лента перестанет прокручиваться: все касания забирает карточка', explain: 'Так будет при `drag` без оси (`touch-action: none`).' },
    { text: 'Карточка не сдвинется: браузер отдаст касание прокрутке', explain: 'Горизонтальное движение браузер оставляет странице, потому что разрешил себе только вертикальное.' },
    { text: 'Сдвинутся и лента, и карточка при любом направлении', explain: 'Браузер выбирает по первому движению: либо прокручивает, либо отдаёт события странице.' },
  ],
});

export const gesturesDemo = playground({
  id: 'motion-gest-while-demo',
  env: 'react',
  title: 'Наведение, нажатие, фокус и журнал колбэков',
  code: `
import { useState } from 'react';
import { motion } from 'motion/react';

// Наведите мышь, нажмите и отпустите на кнопке; нажмите, уведите курсор и отпустите в стороне.
// Перейдите на кнопку клавишей Tab и нажмите Enter, потом пробел: сравните журнал.
export default function App() {
  const [log, setLog] = useState([]);
  const add = (name) => setLog((prev) => [name, ...prev].slice(0, 7));
  return (
    <div style={{ minHeight: 260, padding: 24 }}>
      <motion.button
        whileHover={{ scale: 1.15, backgroundColor: '#a78bfa' }}
        whileTap={{ scale: 0.9 }}
        whileFocus={{ boxShadow: '0 0 0 6px #fbbf24' }}
        onHoverStart={() => add('onHoverStart')}
        onHoverEnd={() => add('onHoverEnd')}
        onTapStart={() => add('onTapStart')}
        onTap={() => add('onTap')}
        onTapCancel={() => add('onTapCancel')}
        onClick={() => add('onClick (событие React)')}
        style={{ padding: '14px 28px', border: 0, borderRadius: 12, background: '#7c5cff', color: 'white' }}
      >
        Нажми меня
      </motion.button>
      <ol style={{ marginTop: 20 }}>
        {log.map((line, i) => (
          <li key={log.length - i}>{line}</li>
        ))}
      </ol>
    </div>
  );
}
`,
});

export const dragDemo = playground({
  id: 'motion-gest-drag-demo',
  env: 'react',
  title: 'Границы, резинка и инерция',
  code: `
import { useRef, useState } from 'react';
import { motion, useMotionValue, useMotionValueEvent } from 'motion/react';

// Тяните квадрат за край поля и отпускайте. Потом выключите инерцию, поставьте резинку 0 и 1.
// «Бросьте» квадрат резким движением и отпустите, затем повторите с паузой перед отпусканием.
export default function App() {
  const area = useRef(null);
  const [elastic, setElastic] = useState(0.35);
  const [momentum, setMomentum] = useState(true);
  const [info, setInfo] = useState('ещё не отпускали');
  const x = useMotionValue(0);
  const text = useRef(null);
  useMotionValueEvent(x, 'change', (value) => {
    if (text.current) text.current.textContent = 'x = ' + Math.round(value);
  });
  return (
    <div style={{ minHeight: 300 }}>
      <label>
        dragElastic: {elastic}{' '}
        <input type="range" min="0" max="1" step="0.05" value={elastic} onChange={(e) => setElastic(Number(e.target.value))} />
      </label>
      <label style={{ marginLeft: 16 }}>
        <input type="checkbox" checked={momentum} onChange={(e) => setMomentum(e.target.checked)} /> dragMomentum
      </label>
      <div ref={area} style={{ margin: '12px auto', width: 280, height: 140, border: '2px dashed #94a3b8', borderRadius: 12 }}>
        <motion.div
          key={String(elastic) + momentum}
          drag
          dragConstraints={area}
          dragElastic={elastic}
          dragMomentum={momentum}
          whileDrag={{ scale: 1.1 }}
          onDragStart={() => setInfo('тащим…')}
          onDragEnd={(event, i) =>
            setInfo('отпустили: offset.x = ' + Math.round(i.offset.x) + ', velocity.x = ' + Math.round(i.velocity.x) + ' px/с')
          }
          style={{ x, width: 60, height: 60, borderRadius: 12, background: '#7c5cff', cursor: 'grab' }}
        />
      </div>
      <p ref={text}>x = 0</p>
      <p>{info}</p>
    </div>
  );
}
`,
});

export const handleDemo = playground({
  id: 'motion-gest-handle-demo',
  env: 'react',
  title: 'Список с перестановкой за «ручку»',
  code: `
import { useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';

// Тяните за значок ⠿: за текст строка не двигается. С клавиатуры: Tab, пробел — взять,
// стрелки — переставить, пробел — положить, Escape — вернуть как было.
function Row({ task }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={task}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.04, boxShadow: '0 8px 20px rgba(0,0,0,0.25)' }}
      style={{ position: 'relative', display: 'flex', gap: 12, padding: 12, marginBottom: 8, background: '#ede9fe', color: '#1e1b4b', borderRadius: 10, userSelect: 'none' }}
    >
      <span onPointerDown={(e) => controls.start(e)} style={{ cursor: 'grab', touchAction: 'none' }}>
        ⠿
      </span>
      {task}
    </Reorder.Item>
  );
}

export default function App() {
  const [tasks, setTasks] = useState(['Разобрать почту', 'Сделать ревью', 'Написать тесты', 'Выкатить релиз']);
  return (
    <div style={{ minHeight: 280 }}>
      <Reorder.Group axis="y" values={tasks} onReorder={setTasks} style={{ listStyle: 'none', padding: 0, maxWidth: 280 }}>
        {tasks.map((task) => (
          <Row key={task} task={task} />
        ))}
      </Reorder.Group>
    </div>
  );
}
`,
});

export const sortableList = exercise({
  id: 'motion-gest-sortable',
  title: 'Список треков, который можно переставлять',
  level: 'J',
  env: 'react',
  starter: `
import { useState } from 'react';
import { Reorder } from 'motion/react';

// tracks: [{ id: 't1', title: 'Интро' }, …] — начальный порядок.
// 1. Список <ul> из <li>; порядок меняют перетаскиванием и с клавиатуры (Reorder из motion/react).
// 2. После каждой перестановки вызвать onChange с массивом id в новом порядке.
// 3. Взятый элемент увеличивается: scale 1.03, пока его держат.
export default function Playlist({ tracks, onChange }) {
  return (
    <ul>
      {tracks.map((track) => (
        <li key={track.id}>{track.title}</li>
      ))}
    </ul>
  );
}
`,
  solution: `
import { useState } from 'react';
import { Reorder } from 'motion/react';

export default function Playlist({ tracks, onChange }) {
  const [items, setItems] = useState(tracks);

  const reorder = (next) => {
    setItems(next);
    onChange(next.map((track) => track.id));
  };

  return (
    <Reorder.Group axis="y" values={items} onReorder={reorder}>
      {items.map((track) => (
        <Reorder.Item
          key={track.id}
          value={track}
          whileDrag={{ scale: 1.03 }}
          style={{ position: 'relative' }}
        >
          {track.title}
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}
`,
  tests: ENV + String.raw`
const TRACKS = [
  { id: 't1', title: 'Интро' },
  { id: 't2', title: 'Куплет' },
  { id: 't3', title: 'Припев' },
];
const row = (title) => screen.getByText(title).closest('li');
const titles = () => screen.getAllByRole('listitem').map((li) => li.textContent);
const press = async (key) => {
  fireEvent.keyDown(document.activeElement, { key });
  await wait(100);
};
const setup = async () => {
  const calls = [];
  render(<Playlist tracks={TRACKS} onChange={(ids) => calls.push(ids.join(' '))} />);
  await wait(100);
  return calls;
};

it('показывает треки в исходном порядке', async () => withGestures(async () => {
  await setup();
  expect(titles()).toEqual(['Интро', 'Куплет', 'Припев']);
}));

it('пробел берёт строку, стрелка переставляет, onChange получает id', async () => withGestures(async () => {
  const calls = await setup();
  expect(row('Интро').getAttribute('tabindex')).toBe('0');
  await act(async () => row('Интро').focus());
  await press(' ');
  await press('ArrowDown');
  expect(titles()).toEqual(['Куплет', 'Интро', 'Припев']);
  expect(calls).toEqual(['t2 t1 t3']);
}));

it('вторая стрелка двигает ту же строку дальше, а элемент в DOM тот же', async () => withGestures(async () => {
  const calls = await setup();
  expect(row('Интро').getAttribute('tabindex')).toBe('0');
  const first = row('Интро');
  await act(async () => first.focus());
  await press(' ');
  await press('ArrowDown');
  await press('ArrowDown');
  expect(titles()).toEqual(['Куплет', 'Припев', 'Интро']);
  expect(calls[calls.length - 1]).toBe('t2 t3 t1');
  expect(row('Интро')).toBe(first);
}));

it('взятая строка увеличена, положенная — снова обычная', async () => withGestures(async () => {
  await setup();
  expect(row('Интро').getAttribute('tabindex')).toBe('0');
  await act(async () => row('Интро').focus());
  await press(' ');
  await wait(1000);
  expect(read(row('Интро'), 'scale')).toBeCloseTo(1.03, 3);
  await press(' ');
  await wait(1000);
  expect(read(row('Интро'), 'scale')).toBeCloseTo(1, 3);
}));
`,
  walkthrough: {
    steps: [
      { title: 'Где живёт порядок', text: 'Порядок — это состояние React: `useState(tracks)`. `Reorder` сам массив не меняет, он только **предлагает** новый порядок через `onReorder`.' },
      { title: 'Группа и элементы', text: '`Reorder.Group` рисует `<ul>`, получает массив `values` и `onReorder`. Каждый `Reorder.Item` рисует `<li>` и получает `value` — тот самый элемент массива.', code: `<Reorder.Group axis="y" values={items} onReorder={reorder}>
  <Reorder.Item key={track.id} value={track}>` },
      { title: 'Один обработчик на всё', text: 'Новый порядок сохраняем в состояние и тут же сообщаем наружу. Этот путь общий для мыши, пальца и клавиатуры.', code: `const reorder = (next) => {
  setItems(next);
  onChange(next.map((track) => track.id));
};` },
      { title: 'Стабильный ключ', text: '`key={track.id}`: элемент в DOM переезжает вместе с данными, и взятая строка остаётся взятой. `position: relative` нужен, чтобы перетаскиваемая строка рисовалась поверх соседей (`z-index` действует только на позиционированные элементы).' },
    ],
    mistakes: [
      '`key={index}`: после перестановки React переиспользует элементы по номерам, и вторая стрелка двигает уже чужую строку.',
      '`value={{ ...track }}`: каждый рендер создаёт новый объект, группа не находит его в `values`, и порядок не меняется.',
      '`onReorder={onChange}` без своего состояния: родитель узнаёт о порядке, а список на экране остаётся прежним.',
    ],
  },
  hints: [
    'Нужны два компонента: `Reorder.Group` (получает `values` и `onReorder`) и `Reorder.Item` (получает `value`).',
    '`whileDrag={{ scale: 1.03 }}` работает и когда строку взяли с клавиатуры.',
    '`value` — сам объект трека из массива, а `key` — его `id`.',
  ],
});

export const elasticTask = exercise({
  id: 'motion-gest-elastic',
  title: 'Где окажется элемент за границей: резинка',
  level: 'M',
  env: 'react',
  starter: `
// Положение по оси x во время перетаскивания, как его считает Motion.
//   origin      — где элемент был, когда начали тащить (значение x)
//   offset      — на сколько ушёл палец от точки нажатия
//   constraints — { left, right }; любая из границ (или весь объект) может отсутствовать
//   elastic     — dragElastic: число 0…1, true, false, объект { left, right } или не задан
// Пока origin + offset внутри границ — это и есть ответ.
// За границей элемент проходит только долю k от «лишнего» пути.
//   k: не задан или true — 0.35; false — 0; число — оно само;
//      объект — значение нужной стороны, а если сторона не названа — 0.
export function dragPosition({ origin = 0, offset, constraints = {}, elastic }) {
  return origin + offset;
}
`,
  solution: `
function sideElastic(elastic, side) {
  if (elastic === undefined || elastic === true) return 0.35;
  if (elastic === false) return 0;
  if (typeof elastic === 'number') return elastic;
  return elastic[side] || 0;
}

export function dragPosition({ origin = 0, offset, constraints = {}, elastic }) {
  const next = origin + offset;
  const { left, right } = constraints;
  if (left !== undefined && next < left) {
    return left + (next - left) * sideElastic(elastic, 'left');
  }
  if (right !== undefined && next > right) {
    return right + (next - right) * sideElastic(elastic, 'right');
  }
  return next;
}
`,
  tests: ENV + String.raw`
import { motion } from 'motion/react';

it('внутри границ положение равно origin + offset', () => {
  const constraints = { left: -100, right: 100 };
  expect(dragPosition({ offset: 40, constraints })).toBe(40);
  expect(dragPosition({ origin: 40, offset: -90, constraints })).toBe(-50);
});

it('за правой и левой границей по умолчанию проходит 35 % лишнего', () => {
  const constraints = { left: -100, right: 100 };
  expect(dragPosition({ offset: 300, constraints })).toBeCloseTo(170, 6);
  expect(dragPosition({ offset: -300, constraints })).toBeCloseTo(-170, 6);
  expect(dragPosition({ offset: 300, constraints, elastic: true })).toBeCloseTo(170, 6);
});

it('false и 0 — жёсткая стенка, 1 — границы не мешают', () => {
  const constraints = { left: -100, right: 100 };
  expect(dragPosition({ offset: 300, constraints, elastic: false })).toBe(100);
  expect(dragPosition({ offset: -300, constraints, elastic: 0 })).toBe(-100);
  expect(dragPosition({ offset: 300, constraints, elastic: 1 })).toBe(300);
});

it('объект задаёт стороны по отдельности, неназванная сторона жёсткая', () => {
  const constraints = { left: -100, right: 100 };
  expect(dragPosition({ offset: 300, constraints, elastic: { right: 0.5 } })).toBe(200);
  expect(dragPosition({ offset: -300, constraints, elastic: { right: 0.5 } })).toBe(-100);
});

it('граница 0 — тоже граница; без границы ограничения нет', () => {
  expect(dragPosition({ offset: -300, constraints: { left: 0 }, elastic: 0.5 })).toBe(-150);
  expect(dragPosition({ offset: 300, constraints: { left: 0 }, elastic: 0.5 })).toBe(300);
  expect(dragPosition({ offset: 40, constraints: { right: 0 }, elastic: 0.5 })).toBe(20);
  expect(dragPosition({ offset: 500 })).toBe(500);
});

it('совпадает с настоящим перетаскиванием Motion', async () => withGestures(async () => {
  const cases = [
    { origin: 0, offset: 300, constraints: { left: -100, right: 100 } },
    { origin: 40, offset: 220, constraints: { left: -100, right: 100 }, elastic: 0.2 },
    { origin: -30, offset: -250, constraints: { left: -80, right: 60 }, elastic: { left: 0.6 } },
    { origin: 10, offset: 90, constraints: { left: -80, right: 60 }, elastic: false },
    { origin: 20, offset: 25, constraints: { left: -80, right: 60 } },
  ];
  for (const options of cases) {
    const extra = options.elastic === undefined ? {} : { dragElastic: options.elastic };
    render(
      <motion.div data-testid="box" drag="x" initial={{ x: options.origin }} dragConstraints={options.constraints} {...extra} />,
    );
    await wait(50);
    const box = screen.getByTestId('box');
    await gesture(box, [options.offset / 2, options.offset], { release: false });
    await wait(50);
    expect(read(box, 'translateX')).toBeCloseTo(dragPosition(options), 3);
    await pointer(box, 'pointerup', options.offset);
    await wait(50);
    cleanup();
  }
}));
`,
  walkthrough: {
    steps: [
      { title: 'Сначала без границ', text: 'Куда элемент «хочет»: `origin + offset`. `offset` считается от точки нажатия, а не от предыдущего события, поэтому ошибки не накапливаются.' },
      { title: 'Узнать долю для стороны', text: 'Разные формы `dragElastic` сводим к одному числу `k` для нужной стороны.', code: `if (elastic === undefined || elastic === true) return 0.35;
if (elastic === false) return 0;
if (typeof elastic === 'number') return elastic;
return elastic[side] || 0;` },
      { title: 'Смешать границу и желаемое', text: 'За границей берём долю `k` от лишнего пути. При `k = 0` остаётся сама граница, при `k = 1` — желаемое положение. Пример: граница 100, хотим 300, `k = 0.35`: `100 + (300 − 100) · 0.35 = 170`.', code: `return right + (next - right) * k;` },
    ],
    mistakes: [
      '`if (left && next < left)`: граница `0` считается отсутствующей.',
      '`const k = elastic || 0.35`: `0` и `false` превращаются в 0.35, и стенка становится резиновой.',
      'Умножать на `k` всё положение (`next * k`), а не только часть за границей: элемент прыгнет назад, едва пересечёт черту.',
    ],
  },
  hints: [
    'Напиши маленькую функцию «доля для стороны» и вызывай её с `\'left\'` или `\'right\'`.',
    'Проверяй границы через `!== undefined`.',
  ],
});

export const releaseTask = exercise({
  id: 'motion-gest-release',
  title: 'Куда докатится после отпускания',
  level: 'M',
  env: 'react',
  starter: `
// 1. Скорость пальца в момент отпускания, px/с.
//    history — [{ t: мс, x: px }, …], по записи на кадр (даже если палец стоит); последняя — отпускание.
//    last — последняя запись. sample — самая поздняя запись, которая СТАРШЕ last больше чем на 100 мс.
//    Если такой нет, sample — первая запись.
//    Скорость = путь от sample до last / прошедшее время в секундах.
//    Меньше двух записей или время 0 — скорость 0.
export function pointerVelocity(history) {
  return 0;
}

// 2. Где остановится элемент.
//    position — где он в момент отпускания, velocity — скорость пальца.
//    Отпустили за границей — вернётся к этой границе, скорость не важна.
//    Иначе цель = position + power * velocity; потом modifyTarget (если есть); потом зажать в границы.
export function releaseTarget(position, velocity, { power = 0.8, left, right, modifyTarget } = {}) {
  return position;
}
`,
  solution: `
export function pointerVelocity(history) {
  if (history.length < 2) return 0;
  const last = history[history.length - 1];
  let sample = history[0];
  for (let i = history.length - 1; i >= 0; i--) {
    if (last.t - history[i].t > 100) {
      sample = history[i];
      break;
    }
  }
  const seconds = (last.t - sample.t) / 1000;
  return seconds === 0 ? 0 : (last.x - sample.x) / seconds;
}

export function releaseTarget(position, velocity, { power = 0.8, left, right, modifyTarget } = {}) {
  const clamp = (value) => {
    if (left !== undefined && value < left) return left;
    if (right !== undefined && value > right) return right;
    return value;
  };
  if (clamp(position) !== position) return clamp(position);
  const natural = position + power * velocity;
  return clamp(modifyTarget ? modifyTarget(natural) : natural);
}
`,
  tests: ENV + String.raw`
import { motion } from 'motion/react';

// записи по кадрам через 20 мс: палец в точках xs, начало в (0, 0)
const frames = (xs) => [{ t: 0, x: 0 }, ...xs.map((x, i) => ({ t: (i + 1) * 20, x }))];

it('скорость берётся по последним 100 мс с небольшим, а не по всему жесту', () => {
  // последняя запись t = 160; старше на 100+ мс — t = 40 (x = 4): (80 - 4) / 0.12
  expect(pointerVelocity(frames([2, 4, 6, 8, 20, 35, 55, 80]))).toBeCloseTo(76 / 0.12, 6);
});

it('короткий жест считается от первой записи', () => {
  expect(pointerVelocity(frames([30, 90]))).toBeCloseTo(2250, 6);
});

it('после паузы скорость 0, пустая и одиночная история — тоже', () => {
  const still = [...frames([50, 100]), { t: 120, x: 100 }, { t: 200, x: 100 }, { t: 300, x: 100 }];
  expect(pointerVelocity(still)).toBe(0);
  expect(pointerVelocity([])).toBe(0);
  expect(pointerVelocity([{ t: 5, x: 7 }])).toBe(0);
  expect(pointerVelocity([{ t: 5, x: 7 }, { t: 5, x: 9 }])).toBe(0);
});

it('цель — позиция плюс power × скорость', () => {
  expect(releaseTarget(80, 500)).toBe(480);
  expect(releaseTarget(80, -500, { power: 0.2 })).toBe(-20);
});

it('границы: зажимают цель, а отпущенный за границей возвращается к ней', () => {
  const bounds = { left: -100, right: 100 };
  expect(releaseTarget(80, 500, bounds)).toBe(100);
  expect(releaseTarget(-80, -500, bounds)).toBe(-100);
  expect(releaseTarget(165, -417, bounds)).toBe(100);
  expect(releaseTarget(-130, 900, bounds)).toBe(-100);
  expect(releaseTarget(10, -500, { left: 0 })).toBe(0);
  expect(releaseTarget(10, 500, { left: 0 })).toBe(410);
});

it('modifyTarget получает естественную цель, а границы действуют после него', () => {
  const grid = (value) => Math.round(value / 150) * 150;
  expect(releaseTarget(70, 400, { modifyTarget: grid })).toBe(450);
  expect(releaseTarget(70, 400, { modifyTarget: grid, left: -200, right: 200 })).toBe(200);
});

it('совпадает с настоящим броском Motion', async () => withGestures(async () => {
  const cases = [
    { xs: [10, 20, 30, 40, 50, 60, 70, 80] },
    { xs: [30, 90] },
    { xs: [5, 10, 15, 20, 25, 30, 100, 170] },
    { xs: [20, 40, 60, 80, 100, 120, 140], pause: 150 },
    { xs: [-20, -40, -60, -80, -100, -120, -140], limits: { left: -200, right: 200 } },
    { xs: [10, 20, 30, 40, 50, 60, 70], modifyTarget: (v) => Math.round(v / 150) * 150 },
  ];
  for (const { xs, pause, limits, modifyTarget } of cases) {
    const props = {};
    if (limits) props.dragConstraints = limits;
    if (modifyTarget) props.dragTransition = { modifyTarget };
    render(<motion.div data-testid="box" drag="x" {...props} />);
    await wait(50);
    const box = screen.getByTestId('box');
    await gesture(box, xs, { pause });
    await wait(10000);
    const history = frames(xs);
    if (pause) history.push({ t: history[history.length - 1].t + pause, x: xs[xs.length - 1] });
    const position = xs[xs.length - 1];
    const expected = releaseTarget(position, pointerVelocity(history), { ...limits, modifyTarget });
    expect(read(box, 'translateX')).toBeCloseTo(expected, 1);
    cleanup();
  }
}));
`,
  walkthrough: {
    steps: [
      { title: 'Почему не по всему жесту', text: 'Палец мог долго ползти и в конце рвануть, или наоборот замереть. Для броска важна скорость **в самом конце**, поэтому берём только свежий отрезок.' },
      { title: 'Найти точку отсчёта', text: 'Идём с конца и берём первую запись, которая старше последней больше чем на 100 мс. По умолчанию — самая первая запись (короткий жест).', code: `let sample = history[0];
for (let i = history.length - 1; i >= 0; i--) {
  if (last.t - history[i].t > 100) { sample = history[i]; break; }
}` },
      { title: 'Разделить путь на время', text: 'Время переводим в секунды, чтобы получить px/с. Пример: `(80 − 4) / 0.12 ≈ 633`.', code: `return (last.x - sample.x) / seconds;` },
      { title: 'Цель броска', text: 'Уже за границей — только назад к ней. Иначе `position + 0.8 · velocity`: при 80 px и 500 px/с это `80 + 400 = 480`. Затем привязка и зажим.', code: `const natural = position + power * velocity;
return clamp(modifyTarget ? modifyTarget(natural) : natural);` },
    ],
    mistakes: [
      'Скорость «от первой до последней записи»: остановил палец, а элемент всё равно улетел.',
      'Скорость по двум последним записям: одно дрожание пальца даёт случайный бросок.',
      'Забыть деление миллисекунд на 1000: скорость в тысячу раз меньше.',
      'Зажать границы до `modifyTarget`: привязка снова вытолкнет элемент наружу.',
    ],
  },
  hints: [
    'Условие строгое: `last.t - запись.t > 100`.',
    'Заведи функцию `clamp`: она пригодится и чтобы узнать, не отпустили ли за границей.',
  ],
});

export const swipeCardBug = exercise({
  id: 'motion-gest-swipe-bug',
  title: '🐞 Смахнул карточку — открылся заказ',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { motion } from 'motion/react';

// Карточку можно смахнуть в сторону (она вернётся на место) или нажать, чтобы открыть заказ.
// Жалоба: после каждого смахивания открывается заказ.
// Исправь: перетаскивание остаётся, а onOpen вызывается только на нажатие (мышью и клавишей Enter).
export default function SwipeCard({ onOpen }) {
  return (
    <motion.article
      drag="x"
      dragSnapToOrigin
      onTap={() => onOpen()}
      style={{ width: 240, padding: 16, border: '2px solid #7c5cff', borderRadius: 12 }}
    >
      Заказ №42
    </motion.article>
  );
}
`,
  solution: `
import { motion } from 'motion/react';

export default function SwipeCard({ onOpen }) {
  return (
    <motion.article
      drag="x"
      dragSnapToOrigin
      style={{ width: 240, border: '2px solid #7c5cff', borderRadius: 12 }}
    >
      {/* нажатие — на ребёнке перетаскиваемого элемента: сдвиг больше 3 px его отменяет */}
      <motion.div onTap={() => onOpen()} style={{ padding: 16 }}>
        Заказ №42
      </motion.div>
    </motion.article>
  );
}
`,
  tests: ENV + String.raw`
const setup = async () => {
  const calls = [];
  const view = render(<SwipeCard onOpen={() => calls.push('open')} />);
  await wait(50);
  return { calls, card: view.container.firstElementChild, text: screen.getByText('Заказ №42') };
};

it('нажатие открывает заказ один раз', async () => withGestures(async () => {
  const { calls, text } = await setup();
  await gesture(text, []);
  await wait(100);
  expect(calls).toEqual(['open']);
}));

it('смахивание не открывает заказ, а карточка по-прежнему едет за пальцем', async () => withGestures(async () => {
  const { calls, card, text } = await setup();
  await gesture(text, [30, 60, 90], { release: false });
  await wait(100);
  expect(read(card, 'translateX')).toBeCloseTo(90, 3);
  await pointer(text, 'pointerup', 90);
  await wait(2000);
  expect(read(card, 'translateX')).toBeCloseTo(0, 1);
  expect(calls).toEqual([]);
}));

it('увёл и вернул палец на место — это всё равно перетаскивание', async () => withGestures(async () => {
  const { calls, text } = await setup();
  await gesture(text, [40, 80, 40, 0]);
  await wait(2000);
  expect(calls).toEqual([]);
}));

it('дрожание пальца в 2 px не мешает нажатию', async () => withGestures(async () => {
  const { calls, text } = await setup();
  await gesture(text, [2]);
  await wait(100);
  expect(calls).toEqual(['open']);
}));

it('после смахивания следующее нажатие работает', async () => withGestures(async () => {
  const { calls, text } = await setup();
  await gesture(text, [30, 60]);
  await wait(2000);
  expect(calls).toEqual([]);
  await gesture(text, []);
  await wait(100);
  expect(calls).toEqual(['open']);
}));

it('Enter с клавиатуры открывает заказ, в том числе после смахивания', async () => withGestures(async () => {
  const { calls, text } = await setup();
  await gesture(text, [30, 60]);
  await wait(2000);
  const focusable = text.closest('[tabindex]');
  expect(focusable).toBeTruthy();
  await act(async () => focusable.focus());
  fireEvent.keyDown(focusable, { key: 'Enter' });
  await wait(50);
  fireEvent.keyUp(focusable, { key: 'Enter' });
  await wait(100);
  expect(calls).toEqual(['open']);
}));
`,
  walkthrough: {
    steps: [
      { title: 'Что говорит симптом', text: 'Перетаскивание и нажатие начинаются одинаково: палец опустился на элемент. В конце палец всё ещё над карточкой (она ехала вместе с ним), поэтому для жеста нажатия это «отпустили там же».' },
      { title: 'Правило Motion', text: 'Нажатие отменяется само, только когда элемент с `onTap` — **ребёнок** перетаскиваемого. Если `drag` и `onTap` висят на одном элементе, `onTap` вызывается и после перетаскивания.' },
      { title: 'Перенести нажатие внутрь', text: 'Внешний элемент таскают, внутренний нажимают. Отступы переносим на внутренний, чтобы нажималась вся карточка.', code: `<motion.article drag="x" dragSnapToOrigin>
  <motion.div onTap={() => onOpen()} style={{ padding: 16 }}>` },
      { title: 'Другой способ', text: 'Флажок в `useRef`: поднимать в `onDragStart`, сбрасывать в `onPointerDownCapture`, проверять в `onTap`. Он годится, когда разметку менять нельзя.' },
    ],
    mistakes: [
      'Сравнивать в обработчике положение карточки с нулём: увели и вернули палец — положение 0, а это было перетаскивание.',
      'Убрать `drag`: ошибка пропала вместе с функцией.',
      'Заменить `onTap` на `onClick`: браузер тоже считает это щелчком, потому что нажали и отпустили на одном элементе.',
      'Поднять флажок в `onDragStart` и нигде не сбросить: после первого смахивания карточка перестаёт открываться.',
    ],
  },
  hints: [
    'Прочитай в уроке раздел «Нажатие внутри перетаскиваемого»: важно, на каком элементе висит `onTap`.',
    'Добавь внутрь карточки ещё один `motion.div`.',
  ],
});

export const miniDrag = exercise({
  id: 'motion-gest-mini-drag',
  title: '🔧 Своё перетаскивание: порог, оси, резинка, бросок',
  level: 'S',
  starter: `
// createDrag(options) → { down(p), move(p), up(p), position() }
//   p = { id, x, y, t }   — номер пальца, координаты, время в мс
//   options = {
//     axis,            // 'x' | 'y' | не задана (обе оси)
//     constraints,     // { left, right, top, bottom } — любые могут отсутствовать
//     elastic = 0.35,  // доля пути за границей, 0…1
//     threshold = 3,   // сколько пикселей пройти (по прямой), чтобы нажатие стало перетаскиванием
//     power = 0.8,
//   }
// position() → { x, y }, вначале { x: 0, y: 0 }.
// down: начинает жест. Пока жест идёт, чужие down игнорируются (второй палец).
// move: события чужого id и move без жеста игнорируются. Пока от точки нажатия меньше threshold,
//       положение не меняется. Дальше это перетаскивание (даже если палец вернулся назад):
//       положение = где было при down + смещение пальца, с резинкой за границами.
// up:   чужой id или нет жеста → undefined. Не было перетаскивания → { type: 'tap' }.
//       Иначе учесть точку up как последнее движение и вернуть
//       { type: 'drag', velocity: { x, y }, target: { x, y } }; position() становится равной target.
//       position() и target отдают копии: следующие жесты не меняют уже полученные объекты.
// velocity — по всем записям жеста (down, move, up): от самой поздней записи, которая старше
//       последней больше чем на 100 мс (нет такой — от первой). px/с.
// target — отпустили за границей: эта граница; иначе положение + power * velocity, зажатое в границы.
// По запрещённой оси: положение не меняется, velocity равна 0.
function createDrag(options = {}) {
  return {
    down(p) {},
    move(p) {},
    up(p) {},
    position: () => ({ x: 0, y: 0 }),
  };
}
`,
  solution: `
function createDrag({ axis, constraints = {}, elastic = 0.35, threshold = 3, power = 0.8 } = {}) {
  const AXES = {
    x: [constraints.left, constraints.right],
    y: [constraints.top, constraints.bottom],
  };
  const active = axis ? [axis] : ['x', 'y'];
  const position = { x: 0, y: 0 };
  let session = null;

  const clamp = (value, [min, max]) => {
    if (min !== undefined && value < min) return min;
    if (max !== undefined && value > max) return max;
    return value;
  };
  const stretch = (value, limits) => {
    const edge = clamp(value, limits);
    return edge + (value - edge) * elastic;
  };
  const velocityOf = (history, key) => {
    const last = history[history.length - 1];
    let sample = history[0];
    for (let i = history.length - 1; i >= 0; i--) {
      if (last.t - history[i].t > 100) {
        sample = history[i];
        break;
      }
    }
    const seconds = (last.t - sample.t) / 1000;
    return seconds === 0 ? 0 : (last[key] - sample[key]) / seconds;
  };
  const track = (p) => {
    session.history.push(p);
    const dx = p.x - session.start.x;
    const dy = p.y - session.start.y;
    if (!session.dragging && Math.hypot(dx, dy) < threshold) return;
    session.dragging = true;
    const offset = { x: dx, y: dy };
    for (const key of active) {
      position[key] = stretch(session.origin[key] + offset[key], AXES[key]);
    }
  };

  return {
    down(p) {
      if (session) return;
      session = { start: p, origin: { ...position }, history: [p], dragging: false };
    },
    move(p) {
      if (!session || p.id !== session.start.id) return;
      track(p);
    },
    up(p) {
      if (!session || p.id !== session.start.id) return undefined;
      track(p);
      const { history, dragging } = session;
      session = null;
      if (!dragging) return { type: 'tap' };
      const velocity = { x: 0, y: 0 };
      for (const key of active) {
        velocity[key] = velocityOf(history, key);
        const inside = clamp(position[key], AXES[key]) === position[key];
        const natural = inside ? position[key] + power * velocity[key] : position[key];
        position[key] = clamp(natural, AXES[key]);
      }
      return { type: 'drag', velocity, target: { ...position } };
    },
    position: () => ({ ...position }),
  };
}
`,
  tests: `
const at = (t, x, y = 0, id = 1) => ({ id, x, y, t });

it('меньше порога — нажатие, положение не меняется', () => {
  const drag = createDrag();
  drag.down(at(0, 100, 100));
  drag.move(at(20, 102, 101));
  expect(drag.position()).toEqual({ x: 0, y: 0 });
  expect(drag.up(at(40, 102, 101))).toEqual({ type: 'tap' });
});

it('порог считается по прямой от точки нажатия', () => {
  const drag = createDrag({ threshold: 5 });
  drag.down(at(0, 10, 10));
  drag.move(at(20, 13, 13));
  expect(drag.position()).toEqual({ x: 0, y: 0 });
  drag.move(at(40, 14, 13));
  expect(drag.position()).toEqual({ x: 4, y: 3 });
});

it('начав перетаскивать, обратно в нажатие не превращаемся', () => {
  const drag = createDrag();
  drag.down(at(0, 0));
  drag.move(at(20, 50));
  drag.move(at(40, 0));
  expect(drag.position().x).toBe(0);
  expect(drag.up(at(400, 0)).type).toBe('drag');
});

it('положение отсчитывается от точки нажатия, а ось ограничивает движение', () => {
  const drag = createDrag({ axis: 'y' });
  drag.down(at(0, 200, 300));
  drag.move(at(200, 260, 330));
  drag.move(at(400, 280, 340));
  expect(drag.position()).toEqual({ x: 0, y: 40 });
  const end = drag.up(at(700, 280, 340));
  expect(end.velocity).toEqual({ x: 0, y: 0 });
  expect(end.target).toEqual({ x: 0, y: 40 });
});

it('за границами работает резинка по обеим осям', () => {
  const drag = createDrag({ constraints: { left: -10, right: 100, top: 0, bottom: 50 }, elastic: 0.5 });
  drag.down(at(0, 0, 0));
  drag.move(at(20, 300, -40));
  expect(drag.position()).toEqual({ x: 200, y: -20 });
  drag.move(at(40, -50, 90));
  expect(drag.position()).toEqual({ x: -30, y: 70 });
});

it('бросок: скорость по свежему отрезку и цель с power', () => {
  const drag = createDrag();
  drag.down(at(0, 0, 0));
  [2, 4, 6, 8, 20, 35, 55, 80].forEach((x, i) => drag.move(at((i + 1) * 20, x, -x)));
  const end = drag.up(at(160, 80, -80));
  expect(end.velocity.x).toBeCloseTo(76 / 0.12, 6);
  expect(end.velocity.y).toBeCloseTo(-76 / 0.12, 6);
  expect(end.target.x).toBeCloseTo(80 + 0.8 * (76 / 0.12), 6);
  expect(drag.position()).toEqual(end.target);
});

it('точка отпускания тоже движение', () => {
  const drag = createDrag({ power: 0.1 });
  drag.down(at(0, 0));
  const end = drag.up(at(50, 40));
  expect(end.type).toBe('drag');
  expect(end.velocity.x).toBeCloseTo(800, 6);
  expect(end.target.x).toBeCloseTo(120, 6);
});

it('пауза перед отпусканием гасит бросок', () => {
  const drag = createDrag();
  drag.down(at(0, 0));
  drag.move(at(20, 60));
  drag.move(at(40, 120));
  const end = drag.up(at(500, 120));
  expect(end.velocity.x).toBe(0);
  expect(end.target.x).toBe(120);
});

it('границы зажимают цель, а из-за границы элемент возвращается к ней', () => {
  const drag = createDrag({ axis: 'x', constraints: { left: -100, right: 100 }, elastic: 0.5 });
  drag.down(at(0, 0));
  drag.move(at(20, 40));
  expect(drag.up(at(40, 80)).target.x).toBe(100);
  drag.down(at(1000, 0));
  drag.move(at(1020, 200));
  drag.move(at(1200, 150));
  expect(drag.position().x).toBe(175);
  expect(drag.up(at(1220, 120)).target.x).toBe(100);
});

it('следующий жест начинается там, где остановился прошлый', () => {
  const drag = createDrag();
  drag.down(at(0, 0));
  drag.move(at(200, 30));
  const first = drag.up(at(500, 30));
  const saved = drag.position();
  drag.down(at(1000, 500));
  drag.move(at(1200, 510));
  expect(drag.position().x).toBe(40);
  expect(first.target.x).toBe(30);
  expect(saved.x).toBe(30);
});

it('второй палец и события без жеста не мешают', () => {
  const drag = createDrag();
  drag.move(at(0, 90));
  expect(drag.up(at(0, 90))).toBe(undefined);
  expect(drag.position()).toEqual({ x: 0, y: 0 });
  drag.down(at(10, 0, 0, 1));
  drag.down(at(20, 500, 0, 2));
  drag.move(at(30, 700, 0, 2));
  expect(drag.position().x).toBe(0);
  expect(drag.up(at(40, 700, 0, 2))).toBe(undefined);
  drag.move(at(200, 25, 0, 1));
  expect(drag.position().x).toBe(25);
  expect(drag.up(at(500, 25, 0, 1)).type).toBe('drag');
});
`,
  walkthrough: {
    steps: [
      { title: 'Три состояния', text: '«Ничего» (`session === null`), «нажали» и «тащим» (`dragging`). Все проверки «чужой палец» и «нет жеста» — сразу в начале методов.', code: `session = { start: p, origin: { ...position }, history: [p], dragging: false };` },
      { title: 'Общий шаг движения', text: '`move` и `up` делают одно и то же: записать точку, проверить порог, посчитать положение. Вынесите это в `track`.', code: `if (!session.dragging && Math.hypot(dx, dy) < threshold) return;
session.dragging = true;` },
      { title: 'Положение от начала жеста', text: '`origin` — где элемент был в момент нажатия. Прибавляем **всё** смещение пальца, а не разницу с прошлым событием: за границей разницы накапливались бы неверно.', code: `position[key] = stretch(session.origin[key] + offset[key], AXES[key]);` },
      { title: 'Резинка через зажим', text: '`edge` — ближайшая допустимая точка. Внутри границ `value - edge` равно 0, и формула годится для обоих случаев.', code: `return edge + (value - edge) * elastic;` },
      { title: 'Отпускание', text: 'Скорость по истории, затем цель: за границей — сама граница, внутри — с прибавкой `power * velocity` и зажимом. Положение запоминаем для следующего жеста.' },
    ],
    mistakes: [
      'Копить положение прибавками `position += p.x - prev.x`: после резинки палец и элемент расходятся.',
      'Проверять порог на каждом событии, без флажка `dragging`: вернувшись к точке нажатия, элемент замирает.',
      'Сохранить `origin: position` без копии: начальная точка меняется вместе с положением, и элемент улетает.',
      'Не сбросить `session` в `up`: следующее нажатие игнорируется как «второй палец».',
    ],
  },
  hints: [
    'Начни с `track(p)`: его вызывают и `move`, и `up`.',
    'Для расстояния есть `Math.hypot(dx, dy)`.',
    'Скорость считай той же функцией, что в предыдущей задаче, отдельно для `x` и `y`.',
  ],
});
