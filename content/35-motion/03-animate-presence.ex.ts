import { exercise, playground, quiz } from '../../src/data/types';

// Часы Motion под управлением теста (35/01) — с одним отличием для AnimatePresence (находка 35/03):
// элемент удаляется из DOM не в самом кадре, где exit доиграл, а после обещания (Promise) анимации.
// Поэтому tick асинхронный: await act(async () => processFrame(...)) — React успевает применить удаление.
const CLOCK = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withClock = async (fn) => {
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  MOTION_REF.processFrame(NOW);
  const tick = async (ms) => {
    // кадры по 50 мс, как в браузере: Motion замечает конец выхода на ближайшем кадре
    for (let left = ms; left > 0; left -= 50) {
      NOW += Math.min(50, left);
      await act(async () => { MOTION_REF.processFrame(NOW); });
    }
  };
  try { await fn(tick); } finally { MOTION_REF.MotionGlobalConfig.useManualTiming = false; }
};
// Число из transform: read('translateX(40px)', 'translateX') -> 40; нет функции -> 0 (для scale — 1).
const read = (transform, fn) => {
  const m = new RegExp(fn + '\\(([-\\d.e]+)').exec(transform || '');
  return m ? Number(m[1]) : fn.startsWith('scale') ? 1 : 0;
};
`;

export const toastList = exercise({
  id: 'motion-toast-list',
  title: 'Уведомления, которые уходят красиво',
  level: 'J',
  env: 'react',
  starter: `
import { motion, AnimatePresence } from 'motion/react';

// ToastList({ toasts, onClose }) — toasts: [{ id, text }].
// Каждое уведомление — motion.li с data-testid="toast": текст и кнопка «×» (onClose(id)).
// 1. Новое уведомление въезжает: из opacity 0 и x = 40 в opacity 1 и x = 0.
// 2. Закрытое уходит обратно: в opacity 0 и x = 40, и до конца выхода остаётся в DOM.
// 3. Переход и туда и обратно — tween 0.3 с.
// 4. Уведомления, которые были уже при первом рендере, появляются сразу, без анимации.
export default function ToastList({ toasts, onClose }) {
  return (
    <ul>
      {toasts.map((t) => (
        <li key={t.id} data-testid="toast">
          {t.text} <button onClick={() => onClose(t.id)}>×</button>
        </li>
      ))}
    </ul>
  );
}
`,
  solution: `
import { motion, AnimatePresence } from 'motion/react';

export default function ToastList({ toasts, onClose }) {
  return (
    <ul>
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.li
            key={t.id}
            data-testid="toast"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.3 }}
          >
            {t.text} <button onClick={() => onClose(t.id)}>×</button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
`,
  tests:
    CLOCK +
    `
const A = { id: 1, text: 'Заказ оплачен' };
const B = { id: 2, text: 'Курьер выехал' };
const C = { id: 3, text: 'Промокод применён' };
const texts = () => screen.queryAllByTestId('toast').map((el) => el.textContent.replace(' ×', ''));

it('уведомления первого рендера видны сразу', async () => {
  await withClock(async () => {
    render(<ToastList toasts={[A, B]} onClose={() => {}} />);
    const els = screen.getAllByTestId('toast');
    expect(els).toHaveLength(2);
    for (const el of els) {
      expect(Number(el.style.opacity || 1)).toBe(1);
      expect(read(el.style.transform, 'translateX')).toBe(0);
    }
  });
});

it('новое уведомление въезжает справа', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<ToastList toasts={[A]} onClose={() => {}} />);
    rerender(<ToastList toasts={[A, B]} onClose={() => {}} />);
    const el = screen.getAllByTestId('toast')[1];
    expect(Number(el.style.opacity)).toBe(0);
    expect(read(el.style.transform, 'translateX')).toBe(40);
    await tick(350);
    expect(Number(el.style.opacity)).toBe(1);
    expect(read(el.style.transform, 'translateX')).toBe(0);
  });
});

it('закрытое остаётся в DOM, пока уходит, и уходит именно оно', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<ToastList toasts={[A, B, C]} onClose={() => {}} />);
    rerender(<ToastList toasts={[A, C]} onClose={() => {}} />);
    await tick(150);
    expect(texts()).toEqual([A.text, B.text, C.text]);
    const leaving = screen.getAllByTestId('toast')[1];
    expect(Number(leaving.style.opacity)).toBeGreaterThan(0);
    expect(Number(leaving.style.opacity)).toBeLessThan(1);
    expect(read(leaving.style.transform, 'translateX')).toBeGreaterThan(0);
  });
});

it('после выхода элемент удалён из DOM', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<ToastList toasts={[A, B]} onClose={() => {}} />);
    rerender(<ToastList toasts={[B]} onClose={() => {}} />);
    await tick(400);
    expect(texts()).toEqual([B.text]);
  });
});

it('кнопка «×» вызывает onClose с id', async () => {
  await withClock(async () => {
    const closed = [];
    render(<ToastList toasts={[A, B]} onClose={(id) => closed.push(id)} />);
    fireEvent.click(screen.getAllByText('×')[1]);
    expect(closed).toEqual([2]);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему без обёртки не выйдет', text: 'Когда уведомления нет в `toasts`, React его просто не рендерит и сразу убирает из DOM — анимировать нечего. `AnimatePresence` запоминает прошлых детей и по `key` видит, кто пропал: такого ребёнка он продолжает рендерить, пока тот не доиграет `exit`.' },
      { title: 'Обёртка снаружи списка', text: '`AnimatePresence` стоит вокруг `map`, а не внутри элемента: он должен оставаться в дереве, когда уведомление исчезает.', code: `<AnimatePresence initial={false}>\n  {toasts.map((t) => <motion.li key={t.id} … />)}\n</AnimatePresence>` },
      { title: 'Три состояния', text: '`initial` — откуда входит новый, `animate` — где стоит, `exit` — куда уходит. `exit` работает только у прямого или вложенного `motion`-потомка `AnimatePresence`.', code: `initial={{ opacity: 0, x: 40 }}\nanimate={{ opacity: 1, x: 0 }}\nexit={{ opacity: 0, x: 40 }}` },
      { title: 'initial={false}', text: 'На `AnimatePresence` он отключает анимацию появления только для детей **первого** рендера. Уведомления, добавленные позже, входят как обычно.' },
    ],
    mistakes: [
      '`key={index}`: при закрытии первого уведомления уйдёт последнее, а тексты остальных перескочат (задача `keyBug`).',
      '`initial={false}` на `motion.li` вместо `AnimatePresence`: тогда и новые уведомления появятся без анимации.',
      'Поставить `AnimatePresence` внутрь `motion.li`: он размонтируется вместе с элементом и ничего не удержит (задача `conditionInside`).',
    ],
  },
  hints: [
    'Оберните `map` в `AnimatePresence`, `li` замените на `motion.li`.',
    'Нужны три пропса: `initial`, `animate`, `exit`, плюс `transition={{ duration: 0.3 }}`.',
    'Появление без анимации для первых — `initial={false}` у самого `AnimatePresence`.',
  ],
});

export const keyBug = exercise({
  id: 'motion-key-bug',
  title: 'Уходит не та задача',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { motion, AnimatePresence } from 'motion/react';

// Список дел: нажатие «Готово» убирает задачу из todos (это делает родитель через onDone).
// Жалоба: «Нажимаю „Готово“ у первой задачи — плавно исчезает последняя, а тексты остальных
// мгновенно перескакивают вверх». Найдите и исправьте причину.
export default function TodoList({ todos, onDone }) {
  return (
    <ul>
      <AnimatePresence initial={false}>
        {todos.map((todo, i) => (
          <motion.li
            key={i}
            data-testid="todo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            {todo.title} <button onClick={() => onDone(todo.id)}>Готово</button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
`,
  solution: `
import { motion, AnimatePresence } from 'motion/react';

export default function TodoList({ todos, onDone }) {
  return (
    <ul>
      <AnimatePresence initial={false}>
        {todos.map((todo) => (
          <motion.li
            key={todo.id}
            data-testid="todo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            {todo.title} <button onClick={() => onDone(todo.id)}>Готово</button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
`,
  tests:
    CLOCK +
    `
const todos = [
  { id: 'a', title: 'Купить молоко' },
  { id: 'b', title: 'Позвонить маме' },
  { id: 'c', title: 'Сдать отчёт' },
];
const rows = () =>
  screen.queryAllByTestId('todo').map((el) => ({
    title: el.textContent.replace(' Готово', ''),
    opacity: Number(el.style.opacity || 1),
  }));

it('после «Готово» у первой задачи уходит именно она', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<TodoList todos={todos} onDone={() => {}} />);
    rerender(<TodoList todos={todos.slice(1)} onDone={() => {}} />);
    await tick(200);
    const r = rows();
    expect(r.map((x) => x.title)).toEqual(['Купить молоко', 'Позвонить маме', 'Сдать отчёт']);
    expect(r[0].opacity).toBeLessThan(1);
    expect(r[1].opacity).toBe(1);
    expect(r[2].opacity).toBe(1);
  });
});

it('оставшиеся задачи не перескакивают и не мигают', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<TodoList todos={todos} onDone={() => {}} />);
    rerender(<TodoList todos={[todos[0], todos[2]]} onDone={() => {}} />);
    await tick(100);
    const r = rows();
    expect(r.map((x) => x.title)).toEqual(['Купить молоко', 'Позвонить маме', 'Сдать отчёт']);
    expect(r[1].opacity).toBeLessThan(1);
    await tick(400);
    expect(rows()).toEqual([
      { title: 'Купить молоко', opacity: 1 },
      { title: 'Сдать отчёт', opacity: 1 },
    ]);
  });
});

it('кнопка передаёт id задачи', async () => {
  await withClock(async () => {
    const done = [];
    render(<TodoList todos={todos} onDone={(id) => done.push(id)} />);
    fireEvent.click(screen.getAllByText('Готово')[2]);
    expect(done).toEqual(['c']);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видит AnimatePresence', text: 'Он сравнивает детей **по `key`**: ключ был и пропал — этот ребёнок уходит. С `key={i}` до удаления ключи `0, 1, 2`, после — `0, 1`. Пропал ключ `2`, то есть последний элемент.' },
      { title: 'Откуда «перескок»', text: 'Элементы с ключами `0` и `1` остались, но React отдал им новые данные: в `0` теперь «Позвонить маме», в `1` — «Сдать отчёт». Текст меняется мгновенно, а элемент `2` («Сдать отчёт» со старыми пропсами) плавно гаснет. На экране на 0.4 с — две строки «Сдать отчёт».' },
      { title: 'Исправление', text: 'Ключ — устойчивый идентификатор данных, а не место в массиве (04/03). Тогда пропадает ключ `a`, и уходит именно «Купить молоко».', code: `key={todo.id}` },
    ],
    mistakes: [
      '`key={Math.random()}`: каждый рендер все ключи новые — все элементы уходят и входят заново.',
      '`key={todo.title}`: сломается на двух задачах с одинаковым названием.',
      'Лечить анимацией (`layout`, задержками): причина не в анимации, а в том, что React считает удалённым другой элемент.',
    ],
  },
  hints: [
    'Как `AnimatePresence` понимает, какой ребёнок пропал?',
    'Распишите ключи до и после удаления первой задачи.',
  ],
});

export const conditionInside = exercise({
  id: 'motion-condition-inside',
  title: 'Модалка закрывается без анимации',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { motion, AnimatePresence } from 'motion/react';

// Modal({ open, onClose, onClosed, children }): фон (data-testid="backdrop") и окно role="dialog".
// Открытие: фон из opacity 0 в 1, окно из opacity 0 и scale 0.95 в 1 и 1. Закрытие — обратно.
// Всё — tween 0.2 с. onClosed() — когда окно полностью исчезло (родитель вернёт фокус на кнопку).
// Жалоба: «Открывается красиво, а закрывается мгновенно, и onClosed не вызывается никогда».
export default function Modal({ open, onClose, onClosed, children }) {
  return (
    open && (
      <AnimatePresence onExitComplete={onClosed}>
        <motion.div
          key="backdrop"
          data-testid="backdrop"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            role="dialog"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </motion.div>
      </AnimatePresence>
    )
  );
}
`,
  solution: `
import { motion, AnimatePresence } from 'motion/react';

export default function Modal({ open, onClose, onClosed, children }) {
  return (
    <AnimatePresence onExitComplete={onClosed}>
      {open && (
        <motion.div
          key="backdrop"
          data-testid="backdrop"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            role="dialog"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
`,
  tests:
    CLOCK +
    `
it('открытие по-прежнему анимируется', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Modal open={false} onClose={() => {}}>Удалить товар?</Modal>);
    rerender(<Modal open onClose={() => {}}>Удалить товар?</Modal>);
    expect(Number(screen.getByTestId('backdrop').style.opacity)).toBe(0);
    await tick(250);
    expect(Number(screen.getByTestId('backdrop').style.opacity)).toBe(1);
    expect(read(screen.getByRole('dialog').style.transform, 'scale')).toBe(1);
  });
});

it('при закрытии фон и окно остаются в DOM и гаснут', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Modal open onClose={() => {}}>Удалить товар?</Modal>);
    await tick(250);
    rerender(<Modal open={false} onClose={() => {}}>Удалить товар?</Modal>);
    await tick(100);
    const dialog = screen.getByRole('dialog');
    expect(Number(screen.getByTestId('backdrop').style.opacity)).toBeLessThan(1);
    expect(Number(dialog.style.opacity)).toBeLessThan(1);
    expect(read(dialog.style.transform, 'scale')).toBeLessThan(1);
  });
});

it('после выхода всё удалено, onClosed вызван один раз', async () => {
  await withClock(async (tick) => {
    let closed = 0;
    const { rerender } = render(<Modal open onClose={() => {}} onClosed={() => closed++}>Удалить?</Modal>);
    await tick(250);
    rerender(<Modal open={false} onClose={() => {}} onClosed={() => closed++}>Удалить?</Modal>);
    await tick(100);
    expect(closed).toBe(0);
    await tick(200);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByTestId('backdrop')).toBeNull();
    expect(closed).toBe(1);
  });
});

it('щелчок по фону закрывает, по окну — нет', async () => {
  await withClock(async () => {
    let calls = 0;
    render(<Modal open onClose={() => calls++}>Удалить?</Modal>);
    fireEvent.click(screen.getByRole('dialog'));
    expect(calls).toBe(0);
    fireEvent.click(screen.getByTestId('backdrop'));
    expect(calls).toBe(1);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Кто удаляется', text: 'При `open = false` выражение `open && (…)` даёт `false`, и React удаляет **весь** `AnimatePresence` вместе с детьми. Тот, кто должен был удержать элемент, исчез сам — удерживать некому, `onExitComplete` тоже не сработает.' },
      { title: 'Правило', text: '`AnimatePresence` всегда в дереве, условие — **внутри** него. Тогда он видит, что ребёнок с ключом `backdrop` пропал, и проигрывает `exit`.', code: `<AnimatePresence onExitComplete={onClosed}>\n  {open && <motion.div key="backdrop" …>…</motion.div>}\n</AnimatePresence>` },
      { title: 'Вложенный exit', text: '`exit` у окна внутри фона тоже играет: все `motion`-потомки уходящего ребёнка получают сигнал «выходим», и элемент удаляется, когда доиграет самый длинный из них (проверено запуском в Motion 14).' },
    ],
    mistakes: [
      'Оставить условие снаружи и добавить `exit` ещё куда-нибудь — не поможет, обёртка всё равно размонтируется.',
      'Ранний `return null` до `AnimatePresence` (`if (!open) return null`) — та же ошибка в другой записи.',
      'Вызывать `onClosed` в обработчике закрытия: в этот момент окно ещё на экране и забирает фокус.',
    ],
  },
  hints: [
    'Что React удаляет из дерева при `open = false`?',
    '`AnimatePresence` должен оставаться в дереве всегда.',
  ],
});

export const slideshow = exercise({
  id: 'motion-slideshow',
  title: 'Слайдер с направлением',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

// Slideshow({ slides }) — slides: массив строк. Один слайд за раз (data-testid="slide"),
// кнопки с aria-label «Назад» и «Вперёд», по кругу.
// 1. Сначала старый слайд уходит, только потом входит новый (mode="wait").
// 2. «Вперёд»: старый уезжает влево (x → −100), новый въезжает справа (x: 100 → 0).
//    «Назад» — зеркально: старый уезжает вправо (x → 100), новый въезжает слева (x: −100 → 0).
// 3. Прозрачность вместе с x: 0 → 1 на входе, 1 → 0 на выходе.
// 4. Переход — tween 0.3 с, ease: 'linear'. Первый слайд — сразу, без анимации.
// Подсказка из урока: уходящий слайд уже не рендерится заново — направление ему передаёт AnimatePresence.
export default function Slideshow({ slides }) {
  const [index, setIndex] = useState(0);
  return (
    <div>
      <div data-testid="slide">{slides[index]}</div>
      <button aria-label="Назад" onClick={() => setIndex((index - 1 + slides.length) % slides.length)}>‹</button>
      <button aria-label="Вперёд" onClick={() => setIndex((index + 1) % slides.length)}>›</button>
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

const variants = {
  enter: (dir) => ({ x: dir * 100, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir) => ({ x: dir * -100, opacity: 0 }),
};

export default function Slideshow({ slides }) {
  const [[index, dir], setPage] = useState([0, 1]);
  const go = (d) => setPage([(index + d + slides.length) % slides.length, d]);
  return (
    <div>
      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div
          key={index}
          data-testid="slide"
          custom={dir}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.3, ease: 'linear' }}
        >
          {slides[index]}
        </motion.div>
      </AnimatePresence>
      <button aria-label="Назад" onClick={() => go(-1)}>‹</button>
      <button aria-label="Вперёд" onClick={() => go(1)}>›</button>
    </div>
  );
}
`,
  tests:
    CLOCK +
    `
const slides = ['Скидки', 'Новинки', 'Доставка'];
const slide = () => screen.getAllByTestId('slide');
const x = (el) => read(el.style.transform, 'translateX');

it('первый слайд виден сразу', async () => {
  await withClock(async () => {
    render(<Slideshow slides={slides} />);
    expect(slide()).toHaveLength(1);
    expect(slide()[0].textContent).toBe('Скидки');
    expect(x(slide()[0])).toBe(0);
    expect(Number(slide()[0].style.opacity || 1)).toBe(1);
  });
});

it('«Вперёд»: старый уезжает влево, нового в DOM ещё нет', async () => {
  await withClock(async (tick) => {
    render(<Slideshow slides={slides} />);
    fireEvent.click(screen.getByLabelText('Вперёд'));
    await tick(150);
    expect(slide().map((el) => el.textContent)).toEqual(['Скидки']);
    expect(x(slide()[0])).toBeCloseTo(-50, 0);
  });
});

it('«Вперёд»: после выхода новый въезжает справа', async () => {
  await withClock(async (tick) => {
    render(<Slideshow slides={slides} />);
    fireEvent.click(screen.getByLabelText('Вперёд'));
    await tick(300);
    expect(slide().map((el) => el.textContent)).toEqual(['Новинки']);
    await tick(150);
    const v = x(slide()[0]);
    expect(v).toBeGreaterThan(20);
    expect(v).toBeLessThan(80);
    await tick(300);
    expect(x(slide()[0])).toBe(0);
    expect(Number(slide()[0].style.opacity)).toBe(1);
  });
});

it('«Назад» по кругу: старый уезжает вправо, последний слайд въезжает слева', async () => {
  await withClock(async (tick) => {
    render(<Slideshow slides={slides} />);
    fireEvent.click(screen.getByLabelText('Назад'));
    await tick(150);
    expect(x(slide()[0])).toBeCloseTo(50, 0);
    await tick(300);
    expect(slide()[0].textContent).toBe('Доставка');
    expect(x(slide()[0])).toBeLessThan(0);
  });
});

it('смена направления: «Вперёд», потом «Назад» — уходящий слайд узнаёт новое направление', async () => {
  await withClock(async (tick) => {
    render(<Slideshow slides={slides} />);
    fireEvent.click(screen.getByLabelText('Вперёд'));
    await tick(800);
    expect(slide()[0].textContent).toBe('Новинки');
    fireEvent.click(screen.getByLabelText('Назад'));
    await tick(150);
    expect(slide()[0].textContent).toBe('Новинки');
    expect(x(slide()[0])).toBeCloseTo(50, 0); // вправо, а не влево
    await tick(300);
    expect(slide()[0].textContent).toBe('Скидки');
    expect(x(slide()[0])).toBeLessThan(0); // въезжает слева
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Один ребёнок с ключом-индексом', text: 'Слайд — один `motion.div` с `key={index}`. Новый индекс — новый ключ: для `AnimatePresence` старый ребёнок пропал, новый появился. Здесь ключ-индекс правильный — он и есть идентичность слайда.' },
      { title: 'mode="wait"', text: 'Пока старый ребёнок уходит, `AnimatePresence` рендерит только его. Новый попадает в DOM, когда старый удалён, — слайды не наезжают друг на друга и не нужна абсолютная раскладка.' },
      { title: 'Направление — в состоянии', text: 'Храним пару `[index, dir]` и меняем её одним `setState`: направление относится к переходу, а не к слайду.', code: `const go = (d) => setPage([(index + d + slides.length) % slides.length, d]);` },
      { title: 'Динамические варианты', text: 'Вариант может быть функцией: Motion вызывает её с `custom`. Вход: `x = dir·100`, выход: `x = −dir·100`.', code: `enter: (dir) => ({ x: dir * 100, opacity: 0 }),\nexit: (dir) => ({ x: dir * -100, opacity: 0 }),` },
      { title: 'custom на AnimatePresence', text: 'Уходящий слайд уже не в `children` — React его больше не рендерит, его пропсы застыли со старым `custom`. `AnimatePresence` передаёт **свой** `custom` всем уходящим детям: без этого после «Вперёд» → «Назад» слайд уехал бы не в ту сторону.', code: `<AnimatePresence mode="wait" initial={false} custom={dir}>` },
    ],
    mistakes: [
      '`custom` только у `motion.div`: уходящий слайд берёт старое направление (тест «смена направления»).',
      'Два `useState` — `index` и `dir` — и `setDir` после `setIndex` в разных обработчиках: легко получить кадр со старым направлением.',
      '`mode="sync"` без абсолютного позиционирования: на 0.3 с в DOM два слайда друг под другом, высота блока прыгает.',
    ],
  },
  hints: [
    '`AnimatePresence mode="wait"` вокруг одного `motion.div` с `key={index}`.',
    'Варианты-функции: `enter: (dir) => ({ x: dir * 100 })` и `custom={dir}`.',
    'Направление должно дойти и до уходящего слайда — у кого ещё есть пропс `custom`?',
  ],
});

export const createPresence = exercise({
  id: 'motion-create-presence',
  title: '🔧 Свой мини-AnimatePresence',
  level: 'S',
  env: 'react',
  starter: `
import { Children, createContext, isValidElement, useContext, useEffect, useState } from 'react';

// Presence({ children, mode = 'sync', onExitComplete }) и usePresence() -> [isPresent, safeToRemove].
// Анимаций нет: ребёнок сам решает, когда он «доиграл», и вызывает safeToRemove().
// 1. Ребёнок, пропавший из children (по key), продолжает рендериться на своём старом месте,
//    его usePresence() возвращает [false, safeToRemove].
// 2. Уходящие удаляются ВСЕ ВМЕСТЕ — когда safeToRemove вызвали все уходящие; тогда же,
//    один раз, вызывается onExitComplete.
// 3. Ребёнок вернулся в children до удаления (тот же key) — снова isPresent = true, не уходит.
// 4. mode = 'wait': пока кто-то уходит, рендерятся только уходящие; новые появляются после удаления.
// 5. Вне Presence usePresence() возвращает [true, функция-пустышка].
// Новые пропсы оставшихся детей должны доходить до них как обычно.
export function usePresence() {
  return [true, () => {}];
}

export function Presence({ children, mode = 'sync', onExitComplete }) {
  return children;
}
`,
  solution: `
import { Children, createContext, isValidElement, useContext, useEffect, useState } from 'react';

const PresenceContext = createContext(null);

export function usePresence() {
  const ctx = useContext(PresenceContext);
  return ctx ? [ctx.isPresent, ctx.safeToRemove] : [true, () => {}];
}

const elements = (children) => Children.toArray(children).filter(isValidElement);
const keysOf = (list) => list.map((c) => c.key);

// Как в Motion: уходящие встают туда, где стояли относительно оставшихся.
function merge(rendered, present, mode) {
  const keys = keysOf(present);
  const out = [...present];
  const leaving = [];
  let at = 0;
  for (const child of rendered) {
    const i = keys.indexOf(child.key);
    if (i === -1) {
      out.splice(at++, 0, child);
      leaving.push(child);
    } else {
      at = i + leaving.length + 1;
    }
  }
  if (leaving.length === 0) return present;
  return mode === 'wait' ? leaving : out;
}

export function Presence({ children, mode = 'sync', onExitComplete }) {
  const [s, setS] = useState(() => ({ children, rendered: elements(children), done: [], completed: 0 }));

  // Новые children — пересобрать список прямо во время рендера («состояние из прошлого рендера»).
  let state = s;
  if (children !== s.children) {
    const present = elements(children);
    const keys = keysOf(present);
    state = { ...s, children, rendered: merge(s.rendered, present, mode), done: s.done.filter((k) => !keys.includes(k)) };
    setS(state);
  }

  const finish = (key) =>
    setS((cur) => {
      const present = elements(cur.children);
      const keys = keysOf(present);
      if (keys.includes(key) || cur.done.includes(key)) return cur; // вернулся или уже отметился
      const done = [...cur.done, key];
      const leaving = cur.rendered.filter((c) => !keys.includes(c.key));
      if (leaving.every((c) => done.includes(c.key))) {
        return { ...cur, rendered: present, done: [], completed: cur.completed + 1 };
      }
      return { ...cur, done };
    });

  useEffect(() => {
    if (state.completed > 0) onExitComplete?.();
  }, [state.completed]); // eslint-disable-line react-hooks/exhaustive-deps

  const presentKeys = keysOf(elements(state.children));
  return state.rendered.map((child) => (
    <PresenceContext.Provider
      key={child.key}
      value={{ isPresent: presentKeys.includes(child.key), safeToRemove: () => finish(child.key) }}
    >
      {child}
    </PresenceContext.Provider>
  ));
}
`,
  tests: `
const remove = {};
function Item({ id, note = '' }) {
  const [isPresent, safeToRemove] = usePresence();
  remove[id] = safeToRemove;
  return <li data-present={String(isPresent)}>{id + note}</li>;
}
// Что в DOM: «b…» — элемент уходит (isPresent = false).
const dom = () => [...document.querySelectorAll('li')].map((li) => li.textContent + (li.dataset.present === 'true' ? '' : '…'));
const list = (ids, props = {}) => (
  <ul>
    <Presence {...props}>
      {ids.map((id) => <Item key={id} id={id} />)}
    </Presence>
  </ul>
);

it('вне Presence: [true, функция]', () => {
  function Probe() {
    const [p, f] = usePresence();
    return <p>{String(p) + typeof f}</p>;
  }
  render(<Probe />);
  expect(screen.getByText('truefunction')).toBeTruthy();
});

it('пропавший ребёнок остаётся на своём месте с isPresent = false', () => {
  const { rerender } = render(list(['a', 'b', 'c']));
  rerender(list(['a', 'c']));
  expect(dom()).toEqual(['a', 'b…', 'c']);
});

it('safeToRemove удаляет, onExitComplete — один раз', () => {
  let exits = 0;
  const { rerender } = render(list(['a', 'b'], { onExitComplete: () => exits++ }));
  rerender(list(['b'], { onExitComplete: () => exits++ }));
  act(() => remove.a());
  expect(dom()).toEqual(['b']);
  expect(exits).toBe(1);
});

it('уходящие удаляются вместе — когда отметился последний', () => {
  let exits = 0;
  const on = { onExitComplete: () => exits++ };
  const { rerender } = render(list(['a', 'b', 'c'], on));
  rerender(list(['b', 'c'], on));
  rerender(list(['c'], on));
  expect(dom()).toEqual(['a…', 'b…', 'c']);
  act(() => remove.a());
  expect(dom()).toEqual(['a…', 'b…', 'c']);
  expect(exits).toBe(0);
  act(() => remove.b());
  expect(dom()).toEqual(['c']);
  expect(exits).toBe(1);
});

it('новый ребёнок в sync входит сразу, уходящий стоит на своём месте', () => {
  const { rerender } = render(list(['a']));
  rerender(list(['b']));
  expect(dom()).toEqual(['a…', 'b']);
});

it('вернувшийся ребёнок снова на месте, старый safeToRemove ничего не делает', () => {
  let exits = 0;
  const on = { onExitComplete: () => exits++ };
  const { rerender } = render(list(['a', 'b'], on));
  rerender(list(['b'], on));
  const stale = remove.a;
  rerender(list(['a', 'b'], on));
  expect(dom()).toEqual(['a', 'b']);
  act(() => stale());
  expect(dom()).toEqual(['a', 'b']);
  expect(exits).toBe(0); // никто не уходил — завершать нечего
});

it('wait: пока уходит старый, нового нет; потом появляется', () => {
  const { rerender } = render(list(['a'], { mode: 'wait' }));
  rerender(list(['b'], { mode: 'wait' }));
  expect(dom()).toEqual(['a…']);
  rerender(list(['c'], { mode: 'wait' }));
  expect(dom()).toEqual(['a…']);
  act(() => remove.a());
  expect(dom()).toEqual(['c']);
});

it('оставшиеся дети получают новые пропсы', () => {
  const view = (note) => (
    <ul>
      <Presence>
        <Item key="a" id="a" note={note} />
      </Presence>
    </ul>
  );
  const { rerender } = render(view(''));
  rerender(view('!'));
  expect(dom()).toEqual(['a!']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранить', text: 'Два списка: `children` — что сейчас прислал родитель (состояние), и `rendered` — что мы рисуем (DOM). Разница между ними — уходящие. Плюс `done` — кто из уходящих уже вызвал `safeToRemove`.' },
      { title: 'Пересборка во время рендера', text: 'Пришли новые `children` — сразу, в этом же рендере, собираем `rendered` и сохраняем вызовом `setS`. Это разрешённый в React приём «состояние из прошлого рендера»: React тут же перерисует компонент, не показывая промежуточный вариант. Эффект дал бы лишний кадр, где ушедший уже исчез.' },
      { title: 'Слияние', text: 'Идём по старому `rendered`. Если ребёнка нет среди новых — вставляем его в позицию `at` и сдвигаем её; если есть — `at` = его новый индекс + сколько уходящих уже вставили + 1. В `wait` рисуем только уходящих.', code: `if (i === -1) { out.splice(at++, 0, child); leaving.push(child); }\nelse at = i + leaving.length + 1;` },
      { title: 'Контекст на каждого ребёнка', text: 'Оборачиваем каждого ребёнка в `Provider` со своим `isPresent` и `safeToRemove`. `usePresence` просто читает контекст; без контекста — `[true, () => {}]`.' },
      { title: 'Удаление разом', text: '`finish(key)` — через функцию-обновление, чтобы видеть свежее состояние. Ключ уже снова в `children` — игнорируем (устаревший вызов). Когда все уходящие в `done`, `rendered = present`, счётчик `completed` растёт, эффект по нему вызывает `onExitComplete`.' },
    ],
    mistakes: [
      'Сравнивать детей по позиции, а не по `key`: получится ровно баг `keyBug`.',
      'Удалять каждого уходящего сразу после его `safeToRemove`: соседи начнут прыгать по одному — Motion так не делает.',
      'Пересобирать список в `useEffect`: на один кадр ушедший ребёнок пропадёт из DOM и мигнёт.',
      'Хранить уходящих в `useRef` и менять его во время рендера: в строгом режиме рендер вызывается дважды и список сломается.',
    ],
  },
  hints: [
    'Состояние: `{ children, rendered, done }`. Уходящие — те, кто в `rendered`, но не в `children`.',
    'Позиции уходящих — как в исходнике Motion: идите по старому списку и вставляйте пропавших туда, где они стояли.',
    'Каждого ребёнка оберните в свой `Provider` — так `usePresence` узнает, уходит ли именно он.',
    '`onExitComplete` — из эффекта по счётчику завершений, а не из `setState`.',
  ],
});

export const modeQuiz = quiz({
  id: 'motion-presence-mode-quiz',
  level: 'M',
  question: 'Какой `mode` у `AnimatePresence` выбрать для каждого случая? Выберите все верные пары.',
  options: [
    {
      text: 'Слайдер, где слайды стоят в обычном потоке, и новый не должен наезжать на старый — `wait`',
      correct: true,
      explain: 'В `wait` новый ребёнок попадает в DOM только после удаления старого: два слайда одновременно не бывают.',
    },
    {
      text: 'Стопка уведомлений: закрытое должно гаснуть, а остальные — сразу сомкнуться — `popLayout`',
      correct: true,
      explain: 'Уходящий получает `position: absolute` на своём месте и перестаёт занимать место в потоке. Чтобы соседи сомкнулись плавно, им добавляют `layout` (35/04).',
    },
    {
      text: 'Список задач, где удаляют несколько подряд — `wait`',
      explain: 'Со списком `wait` ломается: пока кто-то уходит, Motion рисует **только** уходящих, остальные задачи пропадают и потом входят заново (и в консоли предупреждение).',
    },
    {
      text: 'Перекрёстное затухание двух картинок, лежащих одна на другой (`position: absolute` у обеих) — `sync`',
      correct: true,
      explain: 'Новая входит одновременно с уходом старой, а наложение обеспечивает сама раскладка.',
    },
  ],
});

export const removalQuiz = quiz({
  id: 'motion-presence-removal-quiz',
  level: 'S',
  question: 'У всех элементов списка `exit` длится 1 с. Элемент `a` удалили из состояния в 0 с, `b` — в 0.5 с. Когда `a` исчезнет из DOM?',
  options: [
    {
      text: 'В 1.5 с — вместе с `b`',
      correct: true,
      explain: 'Motion удаляет уходящих разом, когда доиграл последний. С 1 до 1.5 с `a` уже прозрачный, но всё ещё в DOM и занимает место (если не `popLayout`). Проверено запуском (Motion 14) и видно в визуализации — красная полоса.',
    },
    {
      text: 'В 1 с — когда доиграл его `exit`',
      explain: 'Так было бы логично, но `AnimatePresence` ждёт всех уходящих: `onExitComplete` и удаление — одно событие на всю группу.',
    },
    {
      text: 'В 0.5 с: удаление `b` прерывает выход `a`',
      explain: 'Прерывание бывает только у одного элемента (новая цель того же свойства). Выход `a` продолжается.',
    },
  ],
});

export const presenceDemo = playground({
  id: 'motion-presence-demo',
  env: 'react',
  title: 'Стопка уведомлений: sync и popLayout',
  code: `
import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

// Закройте уведомление в середине стопки в обоих режимах.
// sync: закрытое гаснет на своём месте, нижние прыгают вверх, когда оно удалится.
// popLayout: закрытое вынуто из потока — нижние сразу на его месте.
// Галочка layout: соседи едут на новое место плавно (подробно — 35/04).
let next = 4;

export default function App() {
  const [items, setItems] = useState([1, 2, 3]);
  const [mode, setMode] = useState('sync');
  const [layout, setLayout] = useState(false);
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <button onClick={() => setItems([...items, next++])}>+ уведомление</button>
        <button onClick={() => setMode(mode === 'sync' ? 'popLayout' : 'sync')}>mode: {mode}</button>
        <label>
          <input type="checkbox" checked={layout} onChange={(e) => setLayout(e.target.checked)} /> layout
        </label>
      </div>
      <ul style={{ position: 'relative', listStyle: 'none', padding: 0, margin: 0, width: 260 }}>
        <AnimatePresence mode={mode} initial={false}>
          {items.map((id) => (
            <motion.li
              key={id}
              layout={layout}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.6 }}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 12px', marginBottom: 8, borderRadius: 8,
                background: '#eef', border: '1px solid #ccd', color: '#223',
              }}
            >
              Уведомление {id}
              <button onClick={() => setItems(items.filter((x) => x !== id))}>×</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
`,
});
