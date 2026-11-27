import { exercise, playground, quiz } from '../../src/data/types';

// Помощники тестов — те же, что в уроках 03–05.
// Ручные часы Motion (35/01, 35/03): кадр идёт только тогда, когда тест вызвал processFrame.
const CLOCK = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withClock = async (fn) => {
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  NOW = Math.max(NOW, MOTION_REF.frameData.timestamp) + 1000;
  MOTION_REF.processFrame(NOW);
  const tick = async (ms) => {
    for (let left = ms; left > 0; left -= 50) {
      NOW += Math.min(50, left);
      await act(async () => { MOTION_REF.processFrame(NOW); });
    }
  };
  try { await fn(tick); } finally { MOTION_REF.MotionGlobalConfig.useManualTiming = false; }
};
`;

// Раскладка под управлением теста (35/04): в тестовой среде все размеры нулевые, а Motion меряет элементы
// через getBoundingClientRect — подменяем его. rectOf(el) -> { x, y, w, h }.
const LAYOUT = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withLayout = async (rectOf, fn) => {
  const proto = HTMLElement.prototype;
  const orig = proto.getBoundingClientRect;
  proto.getBoundingClientRect = function () {
    const b = rectOf(this) || { x: 0, y: 0, w: 0, h: 0 };
    return { x: b.x, y: b.y, left: b.x, top: b.y, width: b.w, height: b.h, right: b.x + b.w, bottom: b.y + b.h, toJSON() {} };
  };
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  NOW += 100000;
  MOTION_REF.processFrame(NOW);
  const frame = async (ms = 16) => {
    NOW += ms;
    await act(async () => { MOTION_REF.processFrame(NOW); });
  };
  try { await fn(frame); } finally {
    proto.getBoundingClientRect = orig;
    MOTION_REF.MotionGlobalConfig.useManualTiming = false;
  }
};
// 'translate3d(10px, 20px, 0px) scale(0.5, 2)' -> { x: 10, y: 20, scaleX: 0.5, scaleY: 2 }; 'none' -> нули и единицы
const parseT = (t) => {
  const tr = /translate3d\(([-\d.e]+)px, ([-\d.e]+)px/.exec(t || '');
  const sc = /scale\(([-\d.e]+)(?:, ([-\d.e]+))?\)/.exec(t || '');
  return { x: tr ? +tr[1] : 0, y: tr ? +tr[2] : 0, scaleX: sc ? +sc[1] : 1, scaleY: sc ? +(sc[2] || sc[1]) : 1 };
};
`;

// «Палец», который тест двигает сам (35/05), здесь — по вертикали. Две подставки нужны только тестовой среде.
const GESTURE = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const frame = async () => { await act(async () => { MOTION_REF.processFrame(NOW); }); };
const wait = async (ms) => {
  for (let left = ms; left > 0; left -= 50) { NOW += Math.min(50, left); await frame(); }
};
const pointer = async (el, type, y = 0) => {
  await act(async () => {
    const event = new PointerEvent(type, {
      bubbles: true, isPrimary: true, pointerType: 'mouse', button: 0, clientX: 0, clientY: y,
    });
    Object.defineProperty(event, 'pageX', { value: 0 });
    Object.defineProperty(event, 'pageY', { value: y });
    el.dispatchEvent(event);
  });
};
const withGestures = async (fn) => {
  const realEventTarget = globalThis.EventTarget;
  globalThis.EventTarget = Object.getPrototypeOf(Node.prototype).constructor;
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  NOW = Math.max(NOW, MOTION_REF.frameData.timestamp) + 1000;
  await frame();
  try { await fn(); } finally {
    await pointer(window, 'pointercancel');
    await frame();
    cleanup();
    MOTION_REF.MotionGlobalConfig.useManualTiming = false;
    globalThis.EventTarget = realEventTarget;
  }
};
// Нажали в точке y = 0. Каждые step мс палец оказывается в очередной точке ys. release: false — не отпускать.
const swipe = async (el, ys, { step = 20, release = true } = {}) => {
  await pointer(el, 'pointerdown', 0);
  for (const y of ys) {
    NOW += step;
    await frame();
    await pointer(el, 'pointermove', y);
    await frame();
  }
  if (release) {
    await pointer(el, 'pointerup', ys[ys.length - 1]);
    await frame();
  }
};
const translateY = (el) => {
  const m = /translateY\(([-\d.e]+)px/.exec(el.style.transform || '');
  return m ? Number(m[1]) : 0;
};
`;

export const removalQuiz = quiz({
  id: 'motion-rec-modal-no-presence',
  level: 'M',
  question:
    'Карточка и окно связаны общим `layoutId`. Из кода убрали оба `AnimatePresence`, всё остальное на месте. Что увидит пользователь при закрытии окна?',
  code: `<motion.div layoutId="card" onClick={() => setOpen(true)} />
{open && <motion.div key="backdrop" exit={{ opacity: 0 }} className="backdrop" />}
{open && <motion.div key="modal" layoutId="card" onClick={() => setOpen(false)} />}`,
  options: [
    {
      text: 'Затемнение и окно исчезнут сразу, а карточка всё равно прилетит на место из того прямоугольника, где было окно',
      correct: true,
      explain:
        '`layoutId` работает и без `AnimatePresence`: перед удалением Motion запомнил место окна, и карточка начинает анимацию оттуда. А `exit` без `AnimatePresence` не играет, поэтому затемнение пропадает в тот же миг.',
    },
    {
      text: 'Всё исчезнет и появится мгновенно: без `AnimatePresence` общий элемент не работает',
      explain: 'Работает: для переезда между двумя элементами достаточно одинакового `layoutId`.',
    },
    {
      text: 'Ничего не изменится: `exit` играет и без обёртки',
      explain: 'React удаляет элемент сразу. Дождаться конца `exit` может только `AnimatePresence`.',
    },
    {
      text: 'Окно будет уезжать обратно в карточку, а затемнение плавно гаснуть',
      explain: 'Окна в DOM уже нет: уезжать нечему. Движется только карточка.',
    },
  ],
});

export const pillQuiz = quiz({
  id: 'motion-rec-pill-leave',
  level: 'M',
  question:
    'Подсветка наведения — один элемент с `layoutId`. Между кнопками зазор 8 px. Что будет, если вести мышь по кнопкам?',
  code: `<div style={{ display: 'flex', gap: 8 }}>
  {tabs.map((t, i) => (
    <button key={t} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
      {hover === i && <motion.span layoutId="pill" />}
      {t}
    </button>
  ))}
</div>`,
  options: [
    {
      text: 'Подсветка будет появляться на новой кнопке сразу на месте, без переезда',
      correct: true,
      explain:
        'В зазоре состояние становится `null`, и React удаляет подсветку. Следующая появляется отдельным обновлением, когда старой уже нет: лететь ей неоткуда. Уход мыши нужно обрабатывать у всего списка.',
    },
    {
      text: 'Подсветка плавно переедет: `layoutId` помнит прошлое место, сколько бы времени ни прошло',
      explain: 'Проверено запуском: если элемент удалили одним обновлением, а такой же добавили позже, он появляется без анимации.',
    },
    {
      text: 'React бросит ошибку из-за повторного `layoutId`',
      explain: 'Одновременно такой элемент один, и повтор `layoutId` ошибкой не считается.',
    },
  ],
});

export const loaderQuiz = quiz({
  id: 'motion-rec-old-page-data',
  level: 'S',
  question:
    'Роутер в режиме с загрузчиками (`createBrowserRouter` + `RouterProvider`, у маршрутов есть `loader`). Страницы переходят через `AnimatePresence`, внутрь положен `useOutlet()`. Переходим `/p/1` → `/p/2`. Что показывает **уходящая** страница, пока гаснет?',
  code: `function Product() {
  const { id } = useParams();
  const product = useLoaderData(); // loader вернул { name: 'Товар ' + id }
  return <h2>{id}: {product.name}</h2>;
}`,
  options: [
    {
      text: '`1: Товар 2` — адрес в `useParams` старый, а данные загрузчика уже новые',
      correct: true,
      explain:
        '`useOutlet()` сохранил, **какой** маршрут рисовать и с какими параметрами. Но `useLoaderData` читает данные из текущего состояния роутера, а там уже ответ для товара 2. Проверено запуском на React Router 8.5.',
    },
    {
      text: '`1: Товар 1` — `useOutlet` замораживает всё',
      explain: 'Замораживается только элемент и то, что передано вместе с ним. Состояние роутера выше по дереву живое.',
    },
    {
      text: '`2: Товар 2`',
      explain: 'Так было бы с `<Outlet />`. `useOutlet()` сохраняет старые параметры.',
    },
  ],
});

export const hoverTabs = exercise({
  id: 'motion-rec-hover-tabs',
  title: 'Вкладки: подсветка за мышью и полоска выбора',
  level: 'M',
  env: 'react',
  starter: `
import { useState, useId } from 'react';
import { motion, LayoutGroup } from 'motion/react';

// Tabs({ tabs }) — tabs: массив названий. Выбрана первая, выбор по клику (это уже есть).
// 1. Под выбранной вкладкой — motion.span с data-testid="underline" внутри её кнопки.
// 2. Под мышью (и под фокусом клавиатуры) — подсветка: motion.span с data-testid="pill" внутри кнопки.
//    Выбор от наведения не меняется.
// 3. Обе переезжают плавно. Ведёте мышь по соседним вкладкам через зазоры — подсветка едет, а не мигает.
// 4. Мышь или фокус ушли из всего списка — подсветки нет.
// 5. Два списка вкладок на одной странице друг другу не мешают.
export default function Tabs({ tabs }) {
  const [active, setActive] = useState(0);
  return (
    <div role="tablist" style={{ display: 'flex', gap: 8 }}>
      {tabs.map((t, i) => (
        <button key={t} role="tab" aria-selected={i === active} onClick={() => setActive(i)}
          style={{ position: 'relative', padding: '8px 12px' }}>
          <span style={{ position: 'relative' }}>{t}</span>
        </button>
      ))}
    </div>
  );
}
`,
  solution: `
import { useState, useId } from 'react';
import { motion, LayoutGroup } from 'motion/react';

export default function Tabs({ tabs }) {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(null);
  const id = useId();
  return (
    <LayoutGroup id={id}>
      <div role="tablist" style={{ display: 'flex', gap: 8 }}
        onMouseLeave={() => setHover(null)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHover(null); }}>
        {tabs.map((t, i) => (
          <button key={t} role="tab" aria-selected={i === active} onClick={() => setActive(i)}
            onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)}
            style={{ position: 'relative', padding: '8px 12px' }}>
            {i === hover && (
              <motion.span layoutId="pill" data-testid="pill" aria-hidden="true"
                style={{ position: 'absolute', inset: 0, borderRadius: 8, background: 'rgba(124, 92, 255, 0.2)' }} />
            )}
            <span style={{ position: 'relative' }}>{t}</span>
            {i === active && (
              <motion.span layoutId="underline" data-testid="underline" aria-hidden="true"
                style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: 'currentColor' }} />
            )}
          </button>
        ))}
      </div>
    </LayoutGroup>
  );
}
`,
  tests:
    LAYOUT +
    String.raw`
// Кнопка i стоит на x = 120·i, шириной 80 + 20·i (центры 40, 170, 300). Второй список — на 100 px ниже.
const rect = (el) => {
  const tab = el.closest && el.closest('[role="tab"]');
  if (!tab) return null;
  const i = Array.from(tab.parentElement.children).indexOf(tab);
  const top = Array.from(document.querySelectorAll('[role="tablist"]')).indexOf(tab.parentElement) * 100;
  const x = 120 * i;
  const w = 80 + 20 * i;
  if (el.getAttribute('data-testid') === 'underline') return { x, y: top + 38, w, h: 2 };
  return { x, y: top, w, h: 40 };
};
const TABS = ['Все', 'Входящие', 'Отправленные'];
const tabsOf = () => screen.getAllByRole('tab');
// мышь пришла снаружи; перешла между соседями через зазор (зазор — это сам список); ушла совсем
const enter = (el) => fireEvent.mouseOver(el, { relatedTarget: document.body });
const leave = (el) => fireEvent.mouseOut(el, { relatedTarget: document.body });
const toGap = (el) => fireEvent.mouseOut(el, { relatedTarget: el.parentElement });
const fromGap = (el) => fireEvent.mouseOut(el.parentElement, { relatedTarget: el });

it('сначала: полоска на первой вкладке, подсветки нет', () => {
  render(<Tabs tabs={TABS} />);
  expect(screen.getAllByTestId('underline')).toHaveLength(1);
  expect(tabsOf()[0].contains(screen.getByTestId('underline'))).toBe(true);
  expect(screen.queryByTestId('pill')).toBe(null);
});

it('наведение подсвечивает вкладку, но не выбирает её', () => {
  render(<Tabs tabs={TABS} />);
  enter(tabsOf()[2]);
  expect(screen.getAllByTestId('pill')).toHaveLength(1);
  expect(tabsOf()[2].contains(screen.getByTestId('pill'))).toBe(true);
  expect(tabsOf()[0].contains(screen.getByTestId('underline'))).toBe(true);
  expect(tabsOf()[2].getAttribute('aria-selected')).toBe('false');
});

it('через зазор подсветка едет со старой вкладки на новую', async () => {
  await withLayout(rect, async (frame) => {
    render(<Tabs tabs={TABS} />);
    await frame();
    enter(tabsOf()[0]);
    await frame();
    await frame(600);
    toGap(tabsOf()[0]);
    await frame();
    fromGap(tabsOf()[2]);
    await frame();
    expect(screen.getAllByTestId('pill')).toHaveLength(1);
    const t = parseT(screen.getByTestId('pill').style.transform);
    expect(t.x).toBeCloseTo(40 - 300, 0);
    expect(t.scaleX).toBeCloseTo(80 / 120, 2);
  });
});

it('мышь ушла из списка — подсветка убрана, полоска на месте', () => {
  render(<Tabs tabs={TABS} />);
  enter(tabsOf()[1]);
  leave(tabsOf()[1]);
  expect(screen.queryByTestId('pill')).toBe(null);
  expect(screen.getAllByTestId('underline')).toHaveLength(1);
});

it('клик переносит полоску: она едет, а не прыгает', async () => {
  await withLayout(rect, async (frame) => {
    render(<Tabs tabs={TABS} />);
    await frame();
    fireEvent.click(tabsOf()[1]);
    await frame();
    expect(tabsOf()[1].contains(screen.getByTestId('underline'))).toBe(true);
    expect(tabsOf()[1].getAttribute('aria-selected')).toBe('true');
    expect(parseT(screen.getByTestId('underline').style.transform).x).toBeCloseTo(40 - 170, 0);
  });
});

it('фокус клавиатуры: подсветка идёт за ним и пропадает, когда фокус ушёл', async () => {
  render(<><Tabs tabs={TABS} /><button>вне списка</button></>);
  await act(async () => tabsOf()[1].focus());
  expect(tabsOf()[1].contains(screen.getByTestId('pill'))).toBe(true);
  await act(async () => tabsOf()[2].focus());
  expect(screen.getAllByTestId('pill')).toHaveLength(1);
  expect(tabsOf()[2].contains(screen.getByTestId('pill'))).toBe(true);
  await act(async () => screen.getByText('вне списка').focus());
  expect(screen.queryByTestId('pill')).toBe(null);
});

it('фокус переходит между вкладками — подсветка едет за ним', async () => {
  await withLayout(rect, async (frame) => {
    render(<Tabs tabs={TABS} />);
    await frame();
    await act(async () => tabsOf()[0].focus());
    await frame();
    await frame(600);
    // уход и приход фокуса — двумя отдельными обновлениями
    await act(async () => { fireEvent.focusOut(tabsOf()[0], { relatedTarget: tabsOf()[2] }); });
    await frame();
    await act(async () => tabsOf()[2].focus());
    await frame();
    // подсветка в пути: стартует у вкладки 0, на 260 px левее новой
    expect(parseT(screen.getByTestId('pill').style.transform).x).toBeLessThan(-200);
  });
});

it('два списка не мешают: полоска второго едет по своему списку', async () => {
  await withLayout(rect, async (frame) => {
    render(<><Tabs tabs={TABS} /><Tabs tabs={['День', 'Неделя', 'Месяц']} /></>);
    await frame();
    fireEvent.click(tabsOf()[2]);
    await frame();
    for (let i = 0; i < 20; i++) await frame(50);
    const second = screen.getAllByTestId('underline')[1];
    expect(second.style.opacity).not.toBe('0');
    fireEvent.click(screen.getByText('Неделя'));
    await frame();
    const t = parseT(screen.getAllByTestId('underline')[1].style.transform);
    expect(t.y).toBeCloseTo(0, 1);
    expect(t.x).toBeCloseTo(40 - 170, 0);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два состояния — два элемента',
        text: 'Выбор и наведение — разные вещи: выбор меняется по клику и остаётся, наведение живёт, пока мышь здесь. Поэтому два состояния и два элемента с разными `layoutId`.',
        code: `const [active, setActive] = useState(0);
const [hover, setHover] = useState(null);`,
      },
      {
        title: 'Вход — у кнопки, уход — у списка',
        text: 'Кнопка сообщает «мышь на мне». «Мышь ушла» слушаем только у всего списка: тогда в зазоре между кнопками подсветка остаётся на прежней и переезжает из неё.',
        code: `<div onMouseLeave={() => setHover(null)}>
  <button onMouseEnter={() => setHover(i)} />`,
      },
      {
        title: 'Клавиатура',
        text: 'События фокуса в React всплывают, поэтому один `onBlur` на списке видит уход фокуса с любой кнопки. `relatedTarget` — элемент, куда фокус переходит: если он внутри списка, подсветку не трогаем.',
        code: `onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHover(null); }}`,
      },
      {
        title: 'Своё пространство имён',
        text: 'Без `LayoutGroup id` два списка делят имена `pill` и `underline`, и полоска одного списка прячется или прилетает из другого.',
        code: `<LayoutGroup id={useId()}>`,
      },
    ],
    mistakes: [
      '`onMouseLeave` на каждой кнопке: в зазоре подсветка удаляется, и следующая появляется без переезда.',
      'Хранить наведение и выбор в одном состоянии: клик и мышь начинают отменять друг друга.',
      'Подсветка без `position: relative` у текста: абсолютный элемент нарисуется поверх надписи.',
      'Обрабатывать только мышь: с клавиатуры подсветки нет, и непонятно, где находишься (видимую рамку фокуса при этом убирать всё равно нельзя).',
    ],
  },
  hints: [
    'Сначала заведи второе состояние `hover` и рисуй подсветку только в этой кнопке.',
    'Уход мыши обрабатывай на `div` со списком, а не на кнопке.',
    'Чтобы два списка не мешали друг другу, нужен `LayoutGroup` с `id` из `useId`.',
  ],
});

export const cardModal = exercise({
  id: 'motion-rec-card-modal',
  title: 'Карточка раскрывается в окно',
  level: 'M',
  env: 'react',
  starter: `
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

// Gallery({ items }) — items: [{ id, title, text }].
// 1. Карточка — кнопка с data-testid={'card-' + id}. Клик открывает окно с role="dialog".
// 2. Окно вырастает из карточки (общий layoutId) и так же уезжает обратно.
// 3. Затемнение с data-testid="backdrop" плавно появляется и гаснет; клик по нему закрывает окно.
//    Пока оно гаснет, оно не должно ловить клики (pointerEvents: 'none').
// 4. Закрывают также кнопка «Закрыть» и клавиша Escape.
// 5. При открытии фокус — на «Закрыть», после закрытия — на той карточке, с которой открыли.
export default function Gallery({ items }) {
  const [openId, setOpenId] = useState(null);
  const item = items.find((i) => i.id === openId);
  return (
    <>
      <div style={{ display: 'flex', gap: 12 }}>
        {items.map((i) => (
          <button key={i.id} data-testid={'card-' + i.id} onClick={() => setOpenId(i.id)}>
            {i.title}
          </button>
        ))}
      </div>
      {item && (
        <div role="dialog" aria-modal="true" aria-label={item.title}>
          <p>{item.text}</p>
          <button onClick={() => setOpenId(null)}>Закрыть</button>
        </div>
      )}
    </>
  );
}
`,
  solution: `
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export default function Gallery({ items }) {
  const [openId, setOpenId] = useState(null);
  const opener = useRef(null); // кнопка, с которой открыли: туда вернём фокус
  const item = items.find((i) => i.id === openId);

  const close = () => {
    setOpenId(null);
    opener.current?.focus();
  };

  useEffect(() => {
    if (openId === null) return;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openId]);

  return (
    <>
      <div style={{ display: 'flex', gap: 12 }}>
        {items.map((i) => (
          <motion.button key={i.id} layoutId={'card-' + i.id} data-testid={'card-' + i.id}
            onClick={(e) => { opener.current = e.currentTarget; setOpenId(i.id); }}>
            {i.title}
          </motion.button>
        ))}
      </div>
      <AnimatePresence>
        {item && (
          <motion.div key="backdrop" data-testid="backdrop" onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, pointerEvents: 'auto' }}
            exit={{ opacity: 0, pointerEvents: 'none' }}
            transition={{ duration: 0.2 }}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.5)' }} />
        )}
        {item && (
          <motion.div key="modal" layoutId={'card-' + item.id}
            role="dialog" aria-modal="true" aria-label={item.title}
            style={{ position: 'fixed', inset: 0, margin: 'auto', width: 300, height: 200, background: 'white', color: 'black' }}>
            <p>{item.text}</p>
            <button autoFocus onClick={close}>Закрыть</button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
`,
  tests:
    LAYOUT +
    String.raw`
const rect = (el) => {
  const id = el.getAttribute && el.getAttribute('data-testid');
  if (id === 'card-a') return { x: 0, y: 0, w: 100, h: 50 };
  if (id === 'card-b') return { x: 120, y: 0, w: 100, h: 50 };
  if (el.getAttribute && el.getAttribute('role') === 'dialog') return { x: 200, y: 100, w: 400, h: 200 };
  return null;
};
const ITEMS = [{ id: 'a', title: 'Горы', text: 'Про горы' }, { id: 'b', title: 'Море', text: 'Про море' }];
const card = (id) => screen.getByTestId('card-' + id);
const dialog = () => screen.queryByRole('dialog');
const settle = async (frame) => { for (let i = 0; i < 30; i++) await frame(50); };
// Открыть карточку и дождаться конца движения.
const open = async (frame, id = 'a') => {
  render(<Gallery items={ITEMS} />);
  await frame();
  await act(async () => card(id).focus());
  fireEvent.click(card(id));
  await frame();
};

it('клик открывает окно, фокус — на «Закрыть»', async () => {
  await withLayout(rect, async (frame) => {
    await open(frame);
    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('Про горы')).toBeTruthy();
    expect(screen.getByTestId('backdrop')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByText('Закрыть'));
  });
});

it('окно вырастает из карточки', async () => {
  await withLayout(rect, async (frame) => {
    await open(frame);
    const t = parseT(dialog().style.transform);
    expect(t.x).toBeCloseTo(50 - 400, 0); // центр карточки минус центр окна
    expect(t.y).toBeCloseTo(25 - 200, 0);
    expect(t.scaleX).toBeCloseTo(100 / 400, 2);
  });
});

it('«Закрыть»: фокус сразу на карточке, окно и затемнение доигрывают выход и удаляются', async () => {
  await withLayout(rect, async (frame) => {
    await open(frame, 'b');
    await settle(frame);
    fireEvent.click(screen.getByText('Закрыть'));
    expect(document.activeElement).toBe(card('b'));
    await frame();
    await frame(50);
    expect(dialog()).toBeTruthy();
    expect(screen.getByTestId('backdrop').style.pointerEvents).toBe('none');
    await settle(frame);
    expect(dialog()).toBe(null);
    expect(screen.queryByTestId('backdrop')).toBe(null);
  });
});

it('Escape закрывает и возвращает фокус', async () => {
  await withLayout(rect, async (frame) => {
    await open(frame);
    await settle(frame);
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(document.activeElement).toBe(card('a'));
    await frame();
    await settle(frame);
    expect(dialog()).toBe(null);
  });
});

it('клик по затемнению закрывает', async () => {
  await withLayout(rect, async (frame) => {
    await open(frame);
    await settle(frame);
    fireEvent.click(screen.getByTestId('backdrop'));
    await frame();
    await settle(frame);
    expect(dialog()).toBe(null);
    expect(document.activeElement).toBe(card('a'));
  });
});

it('открыли снова посреди закрытия — окно остаётся и ловит клики', async () => {
  await withLayout(rect, async (frame) => {
    await open(frame);
    await settle(frame);
    fireEvent.click(screen.getByText('Закрыть'));
    await frame();
    await frame(50);
    fireEvent.click(card('a'));
    await frame();
    await settle(frame);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(['', 'auto']).toContain(screen.getByTestId('backdrop').style.pointerEvents);
    expect(Number(screen.getByTestId('backdrop').style.opacity || 1)).toBeCloseTo(1, 2);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Общий элемент',
        text: 'Карточка и окно получают одинаковый `layoutId`. Он включает и номер карточки: иначе все карточки были бы «одним элементом».',
        code: `<motion.button layoutId={'card-' + i.id} />
<motion.div layoutId={'card-' + item.id} role="dialog" />`,
      },
      {
        title: 'Выход',
        text: '`AnimatePresence` держит окно и затемнение в DOM до конца выхода. Они — **соседи**, а не вложены друг в друга: иначе прозрачность затемнения гасила бы и окно, а клик в окне всплывал бы до затемнения.',
      },
      {
        title: 'Клики во время выхода',
        text: 'Гаснущее затемнение всё ещё лежит поверх страницы. У `pointerEvents` нет промежуточных значений, поэтому Motion ставит его сразу в начале выхода. Значение `auto` в `animate` обязательно: оно возвращает клики затемнению, открытому заново до конца выхода. Без него Motion записал туда `0` (проверено запуском) — для `pointer-events` это не значение, браузер такую запись пропускает.',
        code: `animate={{ opacity: 1, pointerEvents: 'auto' }}
exit={{ opacity: 0, pointerEvents: 'none' }}`,
      },
      {
        title: 'Клавиатура и фокус',
        text: 'Запоминаем кнопку в `useRef` в момент клика. При любом закрытии вызываем одну функцию `close`: она и меняет состояние, и возвращает фокус. Слушатель Escape вешаем, только пока окно открыто.',
        code: `const close = () => { setOpenId(null); opener.current?.focus(); };`,
      },
    ],
    mistakes: [
      '`{item && <AnimatePresence>…}` — обёртка удаляется вместе с окном, выхода нет (35/03).',
      'Центрировать окно через `transform: translate(-50%, -50%)`: `transform` занят layout-анимацией. Используйте `inset: 0` и `margin: auto`.',
      'Не вернуть фокус: после закрытия человек с клавиатурой оказывается в начале страницы.',
      'Забыть снять слушатель `keydown` в очистке эффекта: слушатели копятся с каждым открытием.',
    ],
  },
  hints: [
    'Сделай кнопку-карточку и окно `motion`-элементами с одним `layoutId`, а окно и затемнение положи в `AnimatePresence`.',
    'Кнопку, с которой открыли, запомни в `useRef`: `e.currentTarget` в обработчике клика.',
    'Для клавиши Escape нужен эффект с `document.addEventListener` и очисткой.',
  ],
});

export const toastBug = exercise({
  id: 'motion-rec-toast-bug',
  title: '🐞 Уведомления не уходят и держат место',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

// Стопка уведомлений, новые сверху. Две жалобы:
// 1. «Пока приходят новые уведомления, старые не исчезают».
// 2. «Режим popLayout включён, а закрытое уведомление держит своё место, пока не погаснет:
//     остальные не сдвигаются сразу».
// Исправьте. Разметку (ul > li > motion.div) и размеры li не меняйте.
function Toast({ text, duration, onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [onClose, duration]);

  return (
    <li style={{ width: 240, height: 40, marginBottom: 8 }}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
        {text} <button onClick={onClose}>×</button>
      </motion.div>
    </li>
  );
}

export default function Toasts({ duration = 4000 }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(1);
  const add = () => {
    const id = nextId.current++;
    setItems((list) => [id, ...list]);
  };
  return (
    <>
      <button onClick={add}>Показать</button>
      <ul style={{ position: 'relative', listStyle: 'none', padding: 0 }}>
        <AnimatePresence mode="popLayout">
          {items.map((id) => (
            <Toast key={id} text={'Уведомление ' + id} duration={duration}
              onClose={() => setItems((list) => list.filter((x) => x !== id))} />
          ))}
        </AnimatePresence>
      </ul>
    </>
  );
}
`,
  solution: `
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

// В React 19 ref приходит обычным пропом. popLayout передаёт его, чтобы вынуть из потока именно li.
function Toast({ text, duration, onClose, ref }) {
  // Свежий onClose лежит в ref: таймер заводится один раз и не зависит от того, что функция каждый раз новая.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    const timer = setTimeout(() => onCloseRef.current(), duration);
    return () => clearTimeout(timer);
  }, [duration]);

  return (
    <li ref={ref} style={{ width: 240, height: 40, marginBottom: 8 }}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
        {text} <button onClick={onClose}>×</button>
      </motion.div>
    </li>
  );
}

export default function Toasts({ duration = 4000 }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(1);
  const add = () => {
    const id = nextId.current++;
    setItems((list) => [id, ...list]);
  };
  return (
    <>
      <button onClick={add}>Показать</button>
      <ul style={{ position: 'relative', listStyle: 'none', padding: 0 }}>
        <AnimatePresence mode="popLayout">
          {items.map((id) => (
            <Toast key={id} text={'Уведомление ' + id} duration={duration}
              onClose={() => setItems((list) => list.filter((x) => x !== id))} />
          ))}
        </AnimatePresence>
      </ul>
    </>
  );
}
`,
  tests:
    CLOCK +
    String.raw`
// Настоящая пауза (таймеры уведомлений идут по часам компьютера, а анимации — по ручным часам Motion).
const sleep = async (ms) => { await act(async () => { await new Promise((r) => setTimeout(r, ms)); }); };
const add = () => fireEvent.click(screen.getByText('Показать'));
const li = (n) => screen.getByText('Уведомление ' + n, { exact: false }).closest('li');
const gone = (n) => screen.queryByText('Уведомление ' + n, { exact: false }) === null;

it('закрытое крестиком сразу вынуто из потока вместе со своим li', async () => {
  await withClock(async (tick) => {
    render(<Toasts duration={100000} />);
    add();
    add();
    await tick(400);
    const old = li(1);
    await act(async () => { fireEvent.click(old.querySelector('button')); });
    await tick(50);
    const id = old.getAttribute('data-motion-pop-id');
    expect(id).toBeTruthy();
    const rules = Array.from(document.querySelectorAll('style'))
      .flatMap((s) => Array.from(s.sheet ? s.sheet.cssRules : []).map((r) => r.cssText));
    expect(rules.some((r) => r.includes(id) && r.includes('absolute'))).toBe(true);
    await tick(600);
    expect(gone(1)).toBe(true);
    expect(gone(2)).toBe(false);
  });
});

it('первое уведомление уходит вовремя, даже когда пришло новое', async () => {
  await withClock(async (tick) => {
    render(<Toasts duration={300} />);
    add();
    await sleep(200);
    add();
    await sleep(200); // от первого прошло 400 мс, от второго — 200
    await tick(400);
    expect(gone(1)).toBe(true);
    expect(gone(2)).toBe(false);
  });
});

it('второе тоже уходит в свой срок', async () => {
  await withClock(async (tick) => {
    render(<Toasts duration={150} />);
    add();
    add();
    await sleep(250);
    await tick(400);
    expect(gone(1)).toBe(true);
    expect(gone(2)).toBe(true);
  });
});

it('раньше срока уведомление не исчезает', async () => {
  await withClock(async (tick) => {
    render(<Toasts duration={600} />);
    add();
    await sleep(100);
    await tick(400);
    expect(gone(1)).toBe(false);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему таймер начинается заново',
        text: '`onClose` — стрелочная функция, она новая при каждом рендере `Toasts`. Она стоит в зависимостях эффекта, поэтому после добавления уведомления все старые снимают таймер и заводят новый на полный срок.',
      },
      {
        title: 'Таймер один раз, функция свежая',
        text: 'Кладём последнюю `onClose` в `ref` и убираем её из зависимостей. Эффект с таймером зависит только от срока.',
        code: `const onCloseRef = useRef(onClose);
useEffect(() => { onCloseRef.current = onClose; });
useEffect(() => {
  const timer = setTimeout(() => onCloseRef.current(), duration);
  return () => clearTimeout(timer);
}, [duration]);`,
      },
      {
        title: 'Почему li остаётся в потоке',
        text: '`popLayout` ставит `position: absolute` тому элементу, до которого дошёл его `ref`. `Toast` ref не принимал, и Motion взял запасной вариант: самый внешний `motion`-элемент внутри — это `div`. Вынут из потока он, а `li` с высотой и отступом остался на месте.',
      },
      {
        title: 'Отдать ref наружному узлу',
        text: 'В React 19 `ref` — обычный проп, достаточно повесить его на `li`. В React 18 для этого был нужен `forwardRef`. Другой путь — сделать наружный узел `motion.li`.',
        code: `function Toast({ text, duration, onClose, ref }) {
  return <li ref={ref}>…</li>;
}`,
      },
    ],
    mistakes: [
      'Убрать `onClose` из зависимостей и ничего больше: таймер вызовет функцию из первого рендера. Здесь это сработает случайно (в ней функция-обновление), а с чтением состояния получится устаревшее замыкание (07/03).',
      'Обернуть `onClose` в `useCallback` внутри `map`: хуки в цикле запрещены. Нужна одна стабильная функция, принимающая `id`.',
      'Убрать `mode="popLayout"`: жалоба «держит место» останется.',
    ],
  },
  hints: [
    'Первая жалоба: посмотри на зависимости эффекта и на то, откуда берётся `onClose`.',
    'Вторая жалоба: какой элемент `popLayout` делает абсолютным? Он может добраться только до того, куда ты передал `ref`.',
  ],
});

export const toastQueue = exercise({
  id: 'motion-rec-toast-queue',
  title: '🔧 Своя очередь уведомлений: лимит, срок, пауза',
  level: 'S',
  starter: `
// createToastQueue({ limit, duration }) → объект очереди без таймеров: время «идёт», когда вызывают tick.
//   push(text)   → номер уведомления: 1, 2, 3…
//   tick(ms)     → прошло ms миллисекунд: у видимых убывает остаток; кончился (<= 0) — уведомление убрано
//   dismiss(id)  → убрать (видимое или ждущее); true, если такое было
//   pause() / resume() → пока пауза, tick ничего не меняет (мышь над стопкой)
//   visible()    → [{ id, text, left }] — сверху самое позднее по появлению; это копии
//   waiting()    → сколько ждут своей очереди
// Видимых не больше limit. Остальные ждут по порядку прихода; освободилось место — старейшее ждущее
// появляется с полным сроком (в этом же tick время у него не убывает). Ждущим срок не тратится.
function createToastQueue({ limit, duration }) {
  return {
    push(text) {},
    tick(ms) {},
    dismiss(id) {},
    pause() {},
    resume() {},
    visible() { return []; },
    waiting() { return 0; },
  };
}
`,
  solution: `
function createToastQueue({ limit, duration }) {
  let nextId = 1;
  let paused = false;
  let shown = [];   // видимые, самое позднее по появлению — первым
  const queue = []; // ждущие, старейшее — первым

  const fill = () => {
    while (shown.length < limit && queue.length > 0) {
      shown.unshift({ ...queue.shift(), left: duration });
    }
  };

  return {
    push(text) {
      const id = nextId++;
      queue.push({ id, text });
      fill();
      return id;
    },
    tick(ms) {
      if (paused) return;
      for (const toast of shown) toast.left -= ms;
      shown = shown.filter((toast) => toast.left > 0);
      fill(); // после вычитания: новые получают полный срок
    },
    dismiss(id) {
      const total = shown.length + queue.length;
      shown = shown.filter((toast) => toast.id !== id);
      const i = queue.findIndex((toast) => toast.id === id);
      if (i !== -1) queue.splice(i, 1);
      const removed = shown.length + queue.length < total;
      fill();
      return removed;
    },
    pause() { paused = true; },
    resume() { paused = false; },
    visible: () => shown.map(({ id, text, left }) => ({ id, text, left })),
    waiting: () => queue.length,
  };
}
`,
  tests: `
it('новые — сверху, срок полный, номера по порядку', () => {
  const q = createToastQueue({ limit: 3, duration: 1000 });
  expect(q.push('а')).toBe(1);
  expect(q.push('б')).toBe(2);
  expect(q.visible()).toEqual([{ id: 2, text: 'б', left: 1000 }, { id: 1, text: 'а', left: 1000 }]);
  expect(q.waiting()).toBe(0);
});

it('сверх лимита уведомление ждёт', () => {
  const q = createToastQueue({ limit: 2, duration: 1000 });
  q.push('а'); q.push('б'); q.push('в');
  expect(q.visible().map((t) => t.text)).toEqual(['б', 'а']);
  expect(q.waiting()).toBe(1);
});

it('tick убирает истёкшее; ровно ноль — тоже истёкло', () => {
  const q = createToastQueue({ limit: 2, duration: 1000 });
  q.push('а');
  q.tick(400);
  expect(q.visible()[0].left).toBe(600);
  q.tick(599);
  expect(q.visible()[0].left).toBe(1);
  q.tick(1);
  expect(q.visible()).toEqual([]);
});

it('ждущее не тратит срок и появляется с полным', () => {
  const q = createToastQueue({ limit: 1, duration: 1000 });
  q.push('а'); q.push('б');
  q.tick(900);
  expect(q.visible()).toEqual([{ id: 1, text: 'а', left: 100 }]);
  q.tick(300);
  expect(q.visible()).toEqual([{ id: 2, text: 'б', left: 1000 }]);
  expect(q.waiting()).toBe(0);
});

it('двое истекли разом — ждущие появляются по очереди прихода', () => {
  const q = createToastQueue({ limit: 2, duration: 1000 });
  q.push('а'); q.push('б'); q.push('в'); q.push('г'); q.push('д');
  q.tick(1000);
  expect(q.visible().map((t) => t.text)).toEqual(['г', 'в']);
  expect(q.waiting()).toBe(1);
});

it('у каждого свой остаток', () => {
  const q = createToastQueue({ limit: 2, duration: 1000 });
  q.push('а');
  q.tick(700);
  q.push('б');
  q.tick(300);
  expect(q.visible()).toEqual([{ id: 2, text: 'б', left: 700 }]);
});

it('пауза замораживает остаток, resume продолжает с него', () => {
  const q = createToastQueue({ limit: 1, duration: 1000 });
  q.push('а');
  q.tick(250);
  q.pause();
  q.tick(5000);
  expect(q.visible()).toEqual([{ id: 1, text: 'а', left: 750 }]);
  q.resume();
  q.tick(250);
  expect(q.visible()[0].left).toBe(500);
});

it('во время паузы новое показывается, если есть место', () => {
  const q = createToastQueue({ limit: 2, duration: 1000 });
  q.pause();
  q.push('а');
  expect(q.visible()).toHaveLength(1);
});

it('dismiss видимого пускает следующее', () => {
  const q = createToastQueue({ limit: 1, duration: 1000 });
  q.push('а'); q.push('б');
  expect(q.dismiss(1)).toBe(true);
  expect(q.visible()).toEqual([{ id: 2, text: 'б', left: 1000 }]);
  expect(q.waiting()).toBe(0);
});

it('dismiss ждущего убирает его насовсем', () => {
  const q = createToastQueue({ limit: 1, duration: 1000 });
  q.push('а'); q.push('б'); q.push('в');
  expect(q.dismiss(2)).toBe(true);
  expect(q.waiting()).toBe(1);
  q.dismiss(1);
  expect(q.visible().map((t) => t.text)).toEqual(['в']);
});

it('dismiss несуществующего — false и ничего не меняет', () => {
  const q = createToastQueue({ limit: 1, duration: 1000 });
  q.push('а');
  expect(q.dismiss(7)).toBe(false);
  expect(q.visible()).toHaveLength(1);
});

it('visible отдаёт копии: правка снаружи не меняет очередь', () => {
  const q = createToastQueue({ limit: 1, duration: 1000 });
  q.push('а');
  const list = q.visible();
  list[0].left = 5;
  list.length = 0;
  expect(q.visible()).toEqual([{ id: 1, text: 'а', left: 1000 }]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два списка',
        text: 'Видимые и ждущие ведут себя по-разному: у видимых убывает остаток, ждущие просто стоят. Два массива проще, чем один с флажками.',
        code: `let shown = [];
const queue = [];`,
      },
      {
        title: 'Одна функция добора',
        text: 'Место освобождается в трёх случаях: пришло новое при свободном месте, истёк срок, закрыли вручную. Во всех трёх вызываем одну `fill`. Срок назначается именно здесь.',
        code: `while (shown.length < limit && queue.length > 0) {
  shown.unshift({ ...queue.shift(), left: duration });
}`,
      },
      {
        title: 'Порядок внутри tick',
        text: 'Сначала вычесть время у всех, потом отфильтровать истёкшие, потом добрать. Места освобождаются только после фильтра, а добранные не участвуют в вычитании этого же вызова. Если добирать прямо внутри цикла вычитания, новое уведомление потеряет часть этого же `tick`.',
        code: `for (const toast of shown) toast.left -= ms;
shown = shown.filter((toast) => toast.left > 0);
fill();`,
      },
      {
        title: 'Почему без setTimeout',
        text: 'Время приходит параметром: тест не ждёт, пауза — это одна проверка в начале `tick`. В компоненте `tick` вызывают из одного таймера или кадра на всю стопку.',
      },
    ],
    mistakes: [
      'Таймер на каждое уведомление без запоминания остатка: после паузы все получают полный срок заново.',
      'Отдавать наружу сами объекты: вид случайно меняет остаток.',
      'Добирать из конца очереди (`pop`): последним пришедшим везёт, старые ждут вечно.',
      'Выводить `left < 0` вместо `<= 0`: уведомление с нулевым остатком висит ещё один шаг.',
    ],
  },
  hints: [
    'Заведите отдельно массив видимых и массив ждущих.',
    'Напишите функцию, которая переносит ждущие на свободные места, и вызывайте её после каждого изменения.',
    'В `tick`: проверить паузу, вычесть, отфильтровать, добрать.',
  ],
});

export const swipeSheet = exercise({
  id: 'motion-rec-swipe-sheet',
  title: 'Шторка: смахни вниз, чтобы закрыть',
  level: 'M',
  env: 'react',
  starter: `
import { motion, AnimatePresence } from 'motion/react';

// Sheet({ open, onClose, height }) — шторка снизу высотой height px. open держит родитель.
// Шторка — motion.div с role="dialog" и data-testid="sheet"; выезжает снизу (y: '100%' → 0) и так же уезжает.
// Тянуть можно только вниз, за пальцем она идёт точно. Вверх не двигается.
// При отпускании:
//   палец летит вниз быстрее 500 px/с           → onClose()
//   палец летит вверх быстрее 500 px/с          → остаться
//   иначе: утянули дальше трети высоты          → onClose(), ближе — остаться
// Оставшись, шторка возвращается на место.
export default function Sheet({ open, onClose, height = 300 }) {
  if (!open) return null;
  return (
    <div role="dialog" data-testid="sheet" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, height }}>
      <button onClick={onClose}>Закрыть</button>
    </div>
  );
}
`,
  solution: `
import { motion, AnimatePresence } from 'motion/react';

const FLICK = 500; // px/с: быстрее — это «смахнул»

export default function Sheet({ open, onClose, height = 300 }) {
  const handleDragEnd = (event, info) => {
    const speed = info.velocity.y;
    if (speed < -FLICK) return;              // бросили обратно вверх
    if (speed > FLICK || info.offset.y > height / 3) onClose();
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div key="sheet" role="dialog" data-testid="sheet"
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 1 }}
          onDragEnd={handleDragEnd}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          style={{ position: 'fixed', left: 0, right: 0, bottom: 0, height, background: 'white', color: 'black' }}>
          <button onClick={onClose}>Закрыть</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
`,
  tests:
    GESTURE +
    String.raw`
import * as TReact from 'react';
let closes = 0;
const Host = ({ height = 300, start = true }) => {
  const [open, setOpen] = TReact.useState(start);
  return <Sheet open={open} height={height} onClose={() => { closes++; setOpen(false); }} />;
};
const setup = async (props) => {
  closes = 0;
  render(<Host {...props} />);
  await wait(600);
  return screen.getByTestId('sheet');
};
const isOpen = () => screen.queryByTestId('sheet') !== null;

it('закрытой шторки в DOM нет; открытая — диалог', async () => withGestures(async () => {
  render(<Host start={false} />);
  expect(screen.queryByTestId('sheet')).toBe(null);
  cleanup();
  const sheet = await setup();
  expect(sheet.getAttribute('role')).toBe('dialog');
}));

it('идёт за пальцем вниз точно', async () => withGestures(async () => {
  const sheet = await setup();
  await swipe(sheet, [20, 40, 70], { release: false });
  expect(translateY(sheet)).toBeCloseTo(70, 1);
}));

it('вверх не двигается и не закрывается', async () => withGestures(async () => {
  const sheet = await setup();
  await swipe(sheet, [-40, -80], { release: false });
  expect(translateY(sheet)).toBeCloseTo(0, 1);
  await pointer(sheet, 'pointerup', -80);
  await wait(2000);
  expect(closes).toBe(0);
}));

it('медленно на 90 из 300 — возвращается', async () => withGestures(async () => {
  const sheet = await setup();
  await swipe(sheet, [30, 60, 90], { step: 120 });
  await wait(2000);
  expect(closes).toBe(0);
  expect(translateY(screen.getByTestId('sheet'))).toBeCloseTo(0, 0);
}));

it('медленно на 150 из 300 — закрывается', async () => withGestures(async () => {
  const sheet = await setup();
  await swipe(sheet, [50, 100, 150], { step: 120 });
  await wait(2000);
  expect(closes).toBe(1);
  expect(isOpen()).toBe(false);
}));

it('порог считается от высоты: 150 из 600 — мало', async () => withGestures(async () => {
  const sheet = await setup({ height: 600 });
  await swipe(sheet, [50, 100, 150], { step: 120 });
  await wait(2000);
  expect(closes).toBe(0);
}));

it('короткое быстрое смахивание закрывает', async () => withGestures(async () => {
  const sheet = await setup();
  await swipe(sheet, [20, 40, 60]); // 60 px за 60 мс — 1000 px/с
  await wait(2000);
  expect(closes).toBe(1);
}));

it('утянули далеко и бросили вверх — остаётся', async () => withGestures(async () => {
  const sheet = await setup();
  await swipe(sheet, [60, 120, 180, 240, 280, 260, 230, 200, 170, 140]);
  await wait(2000);
  expect(closes).toBe(0);
  expect(isOpen()).toBe(true);
}));

it('кнопка «Закрыть»: шторка доигрывает выход и удаляется', async () => withGestures(async () => {
  await setup();
  await act(async () => { fireEvent.click(screen.getByText('Закрыть')); });
  await wait(100);
  expect(isOpen()).toBe(true);
  await wait(1000);
  expect(isOpen()).toBe(false);
}));
`,
  walkthrough: {
    steps: [
      {
        title: 'Выезд и уход',
        text: '`AnimatePresence` снаружи условия, `initial` и `exit` — «за нижним краем». `y: "100%"` — доля собственной высоты элемента.',
        code: `initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}`,
      },
      {
        title: 'Только вниз',
        text: 'Обе границы в нуле, а резинка разная: вверх `0` (стенка), вниз `1` (идёт за пальцем без сопротивления). После отпускания Motion сам вернёт элемент к границе.',
        code: `drag="y"
dragConstraints={{ top: 0, bottom: 0 }}
dragElastic={{ top: 0, bottom: 1 }}`,
      },
      {
        title: 'Решение при отпускании',
        text: '`info.offset.y` — путь пальца от начала жеста, `info.velocity.y` — скорость в конце. Сначала отсеиваем бросок вверх, потом закрываем по скорости **или** по расстоянию.',
        code: `if (info.velocity.y < -500) return;
if (info.velocity.y > 500 || info.offset.y > height / 3) onClose();`,
      },
    ],
    mistakes: [
      'Решать только по расстоянию: быстрое короткое смахивание не закрывает, шторка кажется «липкой».',
      'Решать только по скорости: медленно утянутая почти до конца шторка прыгает назад.',
      'Сравнивать скорость по модулю: бросок вверх закрывает шторку.',
      'Проверять расстояние раньше направления: утянули далеко, передумали и бросили вверх, а шторка всё равно закрылась.',
    ],
  },
  hints: [
    'Границы `top: 0, bottom: 0` и разный `dragElastic` для верха и низа дают «только вниз».',
    'Всё решение — в `onDragEnd(event, info)`: нужны `info.offset.y` и `info.velocity.y`.',
    'Порядок проверок: сначала «летит вверх», потом «летит вниз или утянули далеко».',
  ],
});

export const pageBug = exercise({
  id: 'motion-rec-page-bug',
  title: '🐞 Уходящая страница показывает новую',
  level: 'S',
  env: 'react',
  kind: 'bug',
  starter: `
import { motion, AnimatePresence } from 'motion/react';
import { Routes, Route, Link, Outlet, useLocation, useOutlet, useParams } from 'react-router';

// Страницы должны сменяться по очереди: старая гаснет, потом проявляется новая. Две жалобы:
// 1. «Гаснет уже новая страница: содержимое подменяется в момент клика».
// 2. «Внутри товара переключаю вкладку “Отзывы” — и вся страница мигает». Вкладка должна меняться сразу,
//    без затухания страницы.
// Исправьте Layout. Маршруты и страницы не меняйте.
function Layout() {
  const { pathname } = useLocation();
  return (
    <>
      <nav>
        <Link to="/p/1">Первый</Link> <Link to="/p/2">Второй</Link> <Link to="/about">О магазине</Link>
      </nav>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={pathname} data-testid="page"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: 'linear' }}>
          <Outlet />
        </motion.main>
      </AnimatePresence>
    </>
  );
}

function Product() {
  const { id } = useParams();
  return (
    <section>
      <h2>Товар {id}</h2>
      <Link to={'/p/' + id}>Описание</Link> <Link to={'/p/' + id + '/reviews'}>Отзывы</Link>
      <Outlet />
    </section>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/p/:id" element={<Product />}>
          <Route index element={<p>Описание товара</p>} />
          <Route path="reviews" element={<p>Список отзывов</p>} />
        </Route>
        <Route path="/about" element={<h2>О нас</h2>} />
      </Route>
    </Routes>
  );
}
`,
  solution: `
import { motion, AnimatePresence } from 'motion/react';
import { Routes, Route, Link, Outlet, useLocation, useOutlet, useParams } from 'react-router';

function Layout() {
  const { pathname } = useLocation();
  // Готовый элемент текущей страницы. Уходящий motion.main хранит прошлый элемент — со старой страницей.
  const outlet = useOutlet();
  // Ключ «страницы»: /p/1/reviews → /p/1. Вкладки внутри товара ключ не меняют.
  const pageKey = pathname.split('/').slice(0, 3).join('/');
  return (
    <>
      <nav>
        <Link to="/p/1">Первый</Link> <Link to="/p/2">Второй</Link> <Link to="/about">О магазине</Link>
      </nav>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={pageKey} data-testid="page"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: 'linear' }}>
          {outlet}
        </motion.main>
      </AnimatePresence>
    </>
  );
}

function Product() {
  const { id } = useParams();
  return (
    <section>
      <h2>Товар {id}</h2>
      <Link to={'/p/' + id}>Описание</Link> <Link to={'/p/' + id + '/reviews'}>Отзывы</Link>
      <Outlet />
    </section>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/p/:id" element={<Product />}>
          <Route index element={<p>Описание товара</p>} />
          <Route path="reviews" element={<p>Список отзывов</p>} />
        </Route>
        <Route path="/about" element={<h2>О нас</h2>} />
      </Route>
    </Routes>
  );
}
`,
  tests:
    CLOCK +
    String.raw`
import { MemoryRouter as TRouter } from 'react-router';
const start = async (tick, path = '/p/1') => {
  render(<TRouter initialEntries={[path]}><App /></TRouter>);
  await tick(100);
};
const go = async (name) => { await act(async () => { fireEvent.click(screen.getByText(name)); }); };
const pages = () => screen.getAllByTestId('page');
const text = () => pages().map((p) => p.querySelector('h2').textContent);

it('пока старая страница гаснет, на ней старое содержимое', async () => {
  await withClock(async (tick) => {
    await start(tick);
    await go('Второй');
    await tick(150);
    expect(pages()).toHaveLength(1);
    expect(text()).toEqual(['Товар 1']);
    expect(Number(pages()[0].style.opacity)).toBeCloseTo(0.5, 1);
  });
});

it('затем проявляется новая', async () => {
  await withClock(async (tick) => {
    await start(tick);
    await go('Второй');
    await tick(900);
    expect(text()).toEqual(['Товар 2']);
    expect(Number(pages()[0].style.opacity)).toBeCloseTo(1, 2);
  });
});

it('переход на другой вид страницы — так же', async () => {
  await withClock(async (tick) => {
    await start(tick);
    await go('О магазине');
    await tick(150);
    expect(text()).toEqual(['Товар 1']);
    await tick(800);
    expect(text()).toEqual(['О нас']);
  });
});

it('вкладка внутри товара меняется сразу, страница не мигает', async () => {
  await withClock(async (tick) => {
    await start(tick);
    const page = pages()[0];
    await go('Отзывы');
    expect(screen.getByText('Список отзывов')).toBeTruthy();
    await tick(150);
    expect(pages()[0]).toBe(page);
    expect(Number(page.style.opacity || 1)).toBeCloseTo(1, 2);
    await go('Описание');
    expect(screen.getByText('Описание товара')).toBeTruthy();
  });
});

it('уходя с вкладки отзывов, старая страница сохраняет и вкладку', async () => {
  await withClock(async (tick) => {
    await start(tick, '/p/1/reviews');
    await go('Второй');
    await tick(150);
    expect(text()).toEqual(['Товар 1']);
    expect(screen.getByText('Список отзывов')).toBeTruthy();
    await tick(800);
    expect(text()).toEqual(['Товар 2']);
    expect(screen.getByText('Описание товара')).toBeTruthy();
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранит AnimatePresence',
        text: 'Уходящему ребёнку достаётся его **прошлый элемент** с прошлыми пропами. Внутри лежит `<Outlet />` — а это не страница, а инструкция «покажи то, что сейчас выбрано роутером». Роутер уже переключился, поэтому старая обёртка рисует новую страницу.',
      },
      {
        title: 'Передать саму страницу',
        text: '`useOutlet()` возвращает готовый элемент, в котором записано, какой маршрут показывать и с какими параметрами. Старый `motion.main` сохраняет старый элемент.',
        code: `const outlet = useOutlet();
<motion.main key={pageKey}>{outlet}</motion.main>`,
      },
      {
        title: 'Ключ — это «что считать другой страницей»',
        text: 'Новый ключ — выход и вход. Ключ по всему адресу меняется и от вкладки. Берём только часть адреса, которая означает страницу.',
        code: `const pageKey = pathname.split('/').slice(0, 3).join('/'); // '/p/1/reviews' → '/p/1'`,
      },
      {
        title: 'Почему не «заморозить в useState»',
        text: 'Популярный приём `const [frozen] = useState(outlet)` лечит первую жалобу, но внутри одной страницы навсегда показывает первый элемент: вкладка перестанет переключаться. Здесь достаточно самого `useOutlet()`.',
      },
    ],
    mistakes: [
      'Оставить `<Outlet />` и поменять `mode`: проблема не в очерёдности, а в том, что именно хранит уходящий элемент.',
      '`const [frozen] = useState(useOutlet())`: переключение вкладок внутри товара ломается.',
      'Убрать `key` или сделать его постоянным: выхода и входа не будет вовсе.',
    ],
  },
  hints: [
    'Что лежит в уходящем `motion.main`: страница или указание «покажи текущую»? Посмотри на импортированный, но не использованный `useOutlet`.',
    'Для второй жалобы подумайте, какой `key` должен быть у `/p/1` и `/p/1/reviews`.',
  ],
});

export const tabsDemo = playground({
  id: 'motion-rec-tabs-demo',
  env: 'react',
  title: 'Разбор 1: подсветка и полоска',
  code: `
import { useState } from 'react';
import { motion } from 'motion/react';

// Проведите мышью по вкладкам, пощёлкайте. Пройдите клавишей Tab.
// Галочка «уход — у кнопки» повторяет ошибку: в зазорах подсветка исчезает и перестаёт ездить.
const TABS = ['Обзор', 'Заказы', 'Настройки', 'Помощь'];

export default function App() {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(null);
  const [wrong, setWrong] = useState(false);
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <label style={{ display: 'block', marginBottom: 16 }}>
        <input type="checkbox" checked={wrong} onChange={(e) => setWrong(e.target.checked)} /> уход — у кнопки (ошибка)
      </label>
      <div onMouseLeave={() => setHover(null)} style={{ display: 'flex', gap: 14 }}>
        {TABS.map((t, i) => (
          <button key={t} onClick={() => setActive(i)}
            onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
            onMouseLeave={wrong ? () => setHover(null) : undefined}
            style={{ position: 'relative', padding: '10px 12px', border: 0, background: 'none', font: 'inherit', cursor: 'pointer' }}>
            {hover === i && (
              <motion.span layoutId="pill"
                style={{ position: 'absolute', inset: 0, borderRadius: 8, background: 'rgba(124, 92, 255, 0.22)' }} />
            )}
            <span style={{ position: 'relative' }}>{t}</span>
            {active === i && (
              <motion.span layoutId="underline"
                style={{ position: 'absolute', left: 0, right: 0, bottom: -2, height: 3, borderRadius: 2, background: '#7c5cff' }} />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
`,
});

export const modalDemo = playground({
  id: 'motion-rec-modal-demo',
  env: 'react',
  title: 'Разбор 2: карточка → окно',
  code: `
import { useState, useEffect } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

// Откройте карточку, закройте крестиком, затемнением и клавишей Escape. Откройте и сразу закройте.
// «Медленно» растягивает движение: видно, как карточка и окно перетекают друг в друга.
// «Без AnimatePresence» — затемнение и окно пропадают сразу, а карточка всё равно прилетает на место.
const ITEMS = [
  { id: 'a', title: 'Горы', color: '#5b5bd6' },
  { id: 'b', title: 'Море', color: '#0f766e' },
  { id: 'c', title: 'Лес', color: '#9a3412' },
];

export default function App() {
  const [openId, setOpenId] = useState(null);
  const [slow, setSlow] = useState(false);
  const [bare, setBare] = useState(false);
  const item = ITEMS.find((i) => i.id === openId);

  useEffect(() => {
    if (!item) return;
    const onKey = (e) => { if (e.key === 'Escape') setOpenId(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [item]);

  const layer = item && [
    <motion.div key="backdrop" onClick={() => setOpenId(null)}
      initial={{ opacity: 0 }} animate={{ opacity: 1, pointerEvents: 'auto' }} exit={{ opacity: 0, pointerEvents: 'none' }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)' }} />,
    <motion.div key="modal" layoutId={item.id} role="dialog" aria-modal="true" aria-label={item.title}
      style={{ position: 'fixed', inset: 0, margin: 'auto', width: 'min(320px, 90%)', height: 220,
        borderRadius: 20, background: item.color, color: 'white', padding: 20 }}>
      <motion.h3 layout="position" style={{ margin: 0 }}>{item.title}</motion.h3>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}>Подробности проявляются отдельно.</motion.p>
      <button autoFocus onClick={() => setOpenId(null)}>Закрыть</button>
    </motion.div>,
  ];

  return (
    <MotionConfig transition={{ duration: slow ? 1.5 : 0.35 }}>
      <div style={{ fontFamily: 'system-ui', padding: 16, minHeight: 300 }}>
        <label><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> медленно </label>
        <label><input type="checkbox" checked={bare} onChange={(e) => setBare(e.target.checked)} /> без AnimatePresence</label>
        <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
          {ITEMS.map((i) => (
            <motion.button key={i.id} layoutId={i.id} onClick={() => setOpenId(i.id)}
              style={{ width: 90, height: 70, borderRadius: 14, border: 0, background: i.color, color: 'white', cursor: 'pointer' }}>
              {i.title}
            </motion.button>
          ))}
        </div>
        {bare ? layer : <AnimatePresence>{layer}</AnimatePresence>}
      </div>
    </MotionConfig>
  );
}
`,
});

export const toastDemo = playground({
  id: 'motion-rec-toast-demo',
  env: 'react',
  title: 'Разбор 3: стопка уведомлений с паузой',
  code: `
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

// Нажмите «Показать» несколько раз. Видимых не больше трёх, остальные ждут.
// Наведите мышь на стопку — отсчёт стоит. Закройте среднее — соседи смыкаются сразу.
const LIMIT = 3;
const LIFE = 3000;
const STEP = 100;

export default function App() {
  const [items, setItems] = useState([]); // { id, left }, старые — первыми
  const [paused, setPaused] = useState(false);
  const nextId = useRef(1);

  // Один таймер на всю стопку: время тратят только первые LIMIT (они на экране).
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setItems((list) => list
        .map((t, i) => (i < LIMIT ? { ...t, left: t.left - STEP } : t))
        .filter((t) => t.left > 0));
    }, STEP);
    return () => clearInterval(timer);
  }, [paused]);

  const shown = items.slice(0, LIMIT).reverse();
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16, minHeight: 260 }}>
      <button onClick={() => { const id = nextId.current++; setItems((l) => [...l, { id, left: LIFE }]); }}>
        Показать
      </button>
      <span style={{ marginLeft: 12 }}>ждут: {Math.max(0, items.length - LIMIT)}{paused ? ' · пауза' : ''}</span>
      <ul role="status" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        style={{ position: 'relative', listStyle: 'none', padding: 0, width: 260 }}>
        <AnimatePresence mode="popLayout">
          {shown.map((t) => (
            <motion.li key={t.id} layout
              initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }}
              style={{ width: 260, boxSizing: 'border-box', marginBottom: 8, padding: '10px 12px', borderRadius: 10,
                background: '#2a2a3d', color: 'white', display: 'flex', justifyContent: 'space-between' }}>
              <span>Уведомление {t.id} · {(t.left / 1000).toFixed(1)} с</span>
              <button aria-label="Закрыть" onClick={() => setItems((l) => l.filter((x) => x.id !== t.id))}>×</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
`,
});

export const sheetDemo = playground({
  id: 'motion-rec-sheet-demo',
  env: 'react',
  title: 'Разбор 4: шторка',
  code: `
import { useState } from 'react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';

// Откройте шторку и тяните за серую полоску сверху: чуть-чуть, далеко, коротко и резко.
// Под списком видно, что получил onDragEnd. Список внутри прокручивается: тянет только полоска.
const HEIGHT = 280;

export default function App() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState('—');
  const controls = useDragControls();
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16, height: 400 }}>
      <button onClick={() => setOpen(true)}>Открыть шторку</button>
      <p>Последнее отпускание: {last}</p>
      <AnimatePresence>
        {open && (
          <motion.div key="sheet" role="dialog" aria-label="Фильтры"
            drag="y" dragControls={controls} dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }}
            onDragEnd={(e, info) => {
              const v = info.velocity.y;
              const close = v >= -500 && (v > 500 || info.offset.y > HEIGHT / 3);
              setLast('путь ' + Math.round(info.offset.y) + ' px, скорость ' + Math.round(v) + ' px/с → ' + (close ? 'закрыть' : 'остаться'));
              if (close) setOpen(false);
            }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', visualDuration: 0.35, bounce: 0.1 }}
            style={{ position: 'fixed', left: 0, right: 0, bottom: 0, height: HEIGHT, display: 'flex', flexDirection: 'column',
              borderRadius: '16px 16px 0 0', background: '#2a2a3d', color: 'white' }}>
            <div onPointerDown={(e) => controls.start(e)}
              style={{ padding: 14, cursor: 'grab', touchAction: 'none' }}>
              <div style={{ width: 48, height: 5, borderRadius: 3, margin: '0 auto', background: '#999' }} />
            </div>
            <ul style={{ flex: 1, overflow: 'auto', margin: 0 }}>
              {Array.from({ length: 20 }, (_, i) => <li key={i}>Пункт {i + 1}</li>)}
            </ul>
            <button onClick={() => setOpen(false)} style={{ margin: 8 }}>Закрыть</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
`,
});

export const pagesDemo = playground({
  id: 'motion-rec-pages-demo',
  env: 'react',
  title: 'Разбор 5: Outlet против useOutlet',
  code: `
import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MemoryRouter, Routes, Route, Link, Outlet, useLocation, useOutlet, useParams } from 'react-router';

// Переходите между страницами в обоих режимах. С <Outlet /> новое содержимое появляется в момент клика,
// гаснет и проявляется заново. С useOutlet() гаснет старое.
function Page() {
  const { name } = useParams();
  const color = name === 'one' ? '#5b5bd6' : name === 'two' ? '#0f766e' : '#9a3412';
  return <h2 style={{ background: color, color: 'white', padding: 40, borderRadius: 12 }}>Страница {name}</h2>;
}

function Layout() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const [fixed, setFixed] = useState(false);
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16, minHeight: 240 }}>
      <label><input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} /> useOutlet()</label>
      <nav style={{ display: 'flex', gap: 12, margin: '12px 0' }}>
        <Link to="/one">one</Link><Link to="/two">two</Link><Link to="/three">three</Link>
      </nav>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={pathname}
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.5 }}>
          {fixed ? outlet : <Outlet />}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MemoryRouter initialEntries={['/one']}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/:name" element={<Page />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}
`,
});
