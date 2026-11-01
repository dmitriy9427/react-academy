import { exercise, quiz } from '../../src/data/types';

export const useRovingTabindex = exercise({
  id: 'a11y-roving-tabindex',
  title: '🔧 Свой useRovingTabindex: стрелки внутри тулбара',
  level: 'S',
  env: 'react',
  starter: `
import { useRef, useState } from 'react';

// useRovingTabindex(count, isDisabled) — клавиатура составного виджета (тулбар, радиогруппа, меню).
//   count — число элементов, isDisabled(i) — элемент i недоступен (необязательный параметр).
// Возвращает { getItemProps(i) } — пропсы для i-го элемента: { ref, tabIndex, onKeyDown, onFocus }.
//
// Правила:
//   - ровно у одного элемента tabIndex=0 (активный), у остальных -1: Tab заходит в виджет один раз;
//   - сначала активен первый доступный элемент;
//   - ArrowRight/ArrowDown — следующий доступный, ArrowLeft/ArrowUp — предыдущий, по кругу;
//     Home/End — первый/последний доступный. Фокус переезжает на новый активный элемент,
//     у обработанных клавиш вызови preventDefault (иначе стрелки прокрутят страницу);
//   - недоступные элементы стрелки пропускают;
//   - фокус на элементе (кликом) делает его активным — Tab наружу и обратно вернёт сюда же.
export function useRovingTabindex(count, isDisabled = () => false) {
  return {
    getItemProps: (i) => ({ tabIndex: 0 }),
  };
}
`,
  solution: `
import { useRef, useState } from 'react';

export function useRovingTabindex(count, isDisabled = () => false) {
  const refs = useRef([]);
  // первый доступный — от позиции -1 вперёд
  const [active, setActive] = useState(() => find(-1, 1));

  function find(from, step) {
    for (let k = 1; k <= count; k++) {
      const i = (((from + step * k) % count) + count) % count;
      if (!isDisabled(i)) return i;
    }
    return from;
  }

  function moveTo(i) {
    setActive(i);
    refs.current[i]?.focus();
  }

  function onKeyDown(e, i) {
    const next = {
      ArrowRight: () => find(i, 1),
      ArrowDown: () => find(i, 1),
      ArrowLeft: () => find(i, -1),
      ArrowUp: () => find(i, -1),
      Home: () => find(-1, 1),
      End: () => find(count, -1),
    }[e.key];
    if (!next) return;
    e.preventDefault();
    moveTo(next());
  }

  return {
    getItemProps: (i) => ({
      ref: (el) => {
        refs.current[i] = el;
      },
      tabIndex: i === active ? 0 : -1,
      onKeyDown: (e) => onKeyDown(e, i),
      onFocus: () => setActive(i),
    }),
  };
}
`,
  tests: `
const ITEMS = [{ label: 'Жирный' }, { label: 'Курсив' }, { label: 'Подчёркнутый', disabled: true }, { label: 'Ссылка' }];

function Toolbar({ items = ITEMS }) {
  const { getItemProps } = useRovingTabindex(items.length, (i) => !!items[i].disabled);
  return (
    <>
      <button>До</button>
      <div role="toolbar" aria-label="Формат">
        {items.map((it, i) => (
          <button key={it.label} aria-disabled={it.disabled || undefined} {...getItemProps(i)}>
            {it.label}
          </button>
        ))}
      </div>
      <button>После</button>
    </>
  );
}
const btn = (name) => screen.getByRole('button', { name });
const zeros = () => screen.getAllByRole('button').filter((b) => b.getAttribute('tabindex') === '0');

it('Tab заходит в тулбар один раз', async () => {
  const user = userEvent.setup();
  render(<Toolbar />);
  expect(zeros().map((b) => b.textContent)).toEqual(['Жирный']);
  await user.tab();
  await user.tab();
  expect(btn('Жирный')).toHaveFocus();
  await user.tab();
  expect(btn('После')).toHaveFocus();
});
it('стрелки двигают фокус по кругу и пропускают недоступные', async () => {
  const user = userEvent.setup();
  render(<Toolbar />);
  btn('Жирный').focus();
  await user.keyboard('{ArrowRight}');
  expect(btn('Курсив')).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(btn('Ссылка')).toHaveFocus();
  await user.keyboard('{ArrowDown}');
  expect(btn('Жирный')).toHaveFocus();
  await user.keyboard('{ArrowLeft}');
  expect(btn('Ссылка')).toHaveFocus();
  await user.keyboard('{ArrowUp}{ArrowUp}');
  expect(btn('Жирный')).toHaveFocus();
  expect(zeros().map((b) => b.textContent)).toEqual(['Жирный']);
});
it('Home и End', async () => {
  const user = userEvent.setup();
  render(<Toolbar items={[{ label: 'А', disabled: true }, { label: 'Б' }, { label: 'В' }, { label: 'Г', disabled: true }]} />);
  expect(zeros().map((b) => b.textContent)).toEqual(['Б']);
  btn('Б').focus();
  await user.keyboard('{End}');
  expect(btn('В')).toHaveFocus();
  await user.keyboard('{Home}');
  expect(btn('Б')).toHaveFocus();
});
it('стрелки не прокручивают страницу', () => {
  render(<Toolbar />);
  btn('Жирный').focus();
  const e = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
  act(() => {
    btn('Жирный').dispatchEvent(e);
  });
  expect(e.defaultPrevented).toBe(true);
});
it('позиция запоминается: Tab наружу и обратно', async () => {
  const user = userEvent.setup();
  render(<Toolbar />);
  btn('Жирный').focus();
  await user.keyboard('{ArrowRight}');
  await user.tab();
  expect(btn('После')).toHaveFocus();
  await user.tab({ shift: true });
  expect(btn('Курсив')).toHaveFocus();
  expect(zeros().map((b) => b.textContent)).toEqual(['Курсив']);
});
it('клик делает элемент активным', async () => {
  const user = userEvent.setup();
  render(<Toolbar />);
  await user.click(btn('Ссылка'));
  expect(zeros().map((b) => b.textContent)).toEqual(['Ссылка']);
  await user.keyboard('{ArrowRight}');
  expect(btn('Жирный')).toHaveFocus();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'В тулбаре из 10 кнопок пользователь клавиатуры не должен жать Tab 10 раз, чтобы пройти мимо. APG-паттерн: виджет — **одна остановка Tab**, внутри — стрелки. Roving tabindex реализует это без ARIA: `tabIndex=0` «путешествует» за активным элементом, остальные `-1` — фокусируемы программно, но не через Tab.',
      },
      {
        title: 'Поиск следующего доступного',
        text: 'Один цикл на все клавиши: шаг `+1` или `-1`, не больше `count` попыток (все недоступны — остаёмся на месте). Двойной `%` нужен, потому что в JS `-1 % 4 === -1`. Home — это «следующий после -1», End — «предыдущий перед count».',
        code: `function find(from, step) {
  for (let k = 1; k <= count; k++) {
    const i = (((from + step * k) % count) + count) % count;
    if (!isDisabled(i)) return i;
  }
  return from;
}`,
      },
      {
        title: 'Фокус сразу, tabIndex — после рендера',
        text: 'В обработчике клавиши вызываем `focus()` синхронно: элемент с `tabIndex=-1` фокусируется программно без проблем. `setActive` обновит tabIndex на следующем рендере. Ссылки на DOM-узлы храним в массиве в `useRef` — callback ref по индексу.',
        code: `function moveTo(i) {
  setActive(i);
  refs.current[i]?.focus();
}`,
      },
      {
        title: 'Клавиши и preventDefault',
        text: 'Таблица «клавиша → куда» читается лучше, чем switch. `preventDefault` — только для обработанных клавиш: иначе сломаем Tab и ввод. Без него ArrowDown прокрутит страницу вместе с перемещением фокуса.',
        code: `const next = { ArrowRight: () => find(i, 1), …, End: () => find(count, -1) }[e.key];
if (!next) return;
e.preventDefault();
moveTo(next());`,
      },
      {
        title: 'Память позиции',
        text: '`onFocus` синхронизирует активный элемент с любым способом попасть на него: клик, программный focus(), Shift+Tab. Поэтому, уйдя Tab-ом и вернувшись, пользователь оказывается там, где был, — именно этого ждёт APG.',
        code: `onFocus: () => setActive(i),`,
      },
    ],
    mistakes: [
      'Оставить всем элементам `tabIndex=0`: стрелки работают, но Tab по-прежнему проходит каждую кнопку.',
      'Поставить `disabled` вместо `aria-disabled`: такой элемент нельзя сфокусировать, и в некоторых паттернах (меню, тулбар) пользователь даже не узнает, что пункт существует. Решение «пропускать или фокусировать недоступные» — осознанное.',
      'Вызывать `preventDefault` для всех клавиш — ломается Tab и любой ввод внутри виджета.',
      'Менять только tabIndex и ждать, что фокус переедет сам: tabIndex не двигает фокус, нужен `focus()`.',
    ],
  },
  hints: [
    'Храни индекс активного элемента в state, DOM-узлы — в массиве внутри useRef.',
    'Индекс по кругу: ((i % n) + n) % n — для отрицательных i.',
    'onFocus на каждом элементе решает и клик, и возврат по Shift+Tab.',
  ],
});

export const useFocusTrap = exercise({
  id: 'a11y-focus-trap',
  title: '🔧 Свой useFocusTrap: фокус внутри модального окна',
  level: 'S',
  env: 'react',
  starter: `
import { useEffect, useRef, useState } from 'react';

// useFocusTrap(open, onClose) — удержание фокуса в модальном окне. Возвращает ref для контейнера окна.
// Пока open === true:
//   - при открытии запомни, где был фокус (document.activeElement), и сфокусируй первый
//     фокусируемый элемент внутри контейнера (TABBABLE ниже); если таких нет — сам контейнер
//     (у него будет tabIndex={-1});
//   - Tab на последнем элементе → первый, Shift+Tab на первом → последний (preventDefault);
//   - Escape → onClose(). onClose может быть новой функцией на каждом рендере — эффект
//     не должен из-за этого перезапускаться (иначе фокус будет прыгать на первый элемент);
// Когда окно закрылось (open стал false или компонент размонтирован) — верни фокус туда, где он был.
const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useFocusTrap(open, onClose) {
  const ref = useRef(null);
  return ref;
}
`,
  solution: `
import { useEffect, useRef, useState } from 'react';

const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useFocusTrap(open, onClose) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const root = ref.current;
    const previous = document.activeElement;
    const tabbables = () => [...root.querySelectorAll(TABBABLE)];

    (tabbables()[0] ?? root).focus();

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = tabbables();
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    root.addEventListener('keydown', onKeyDown);
    return () => {
      root.removeEventListener('keydown', onKeyDown);
      previous?.focus?.();
    };
  }, [open]);

  return ref;
}
`,
  tests: `
function Dialog({ open, onClose }) {
  const ref = useFocusTrap(open, () => onClose());
  if (!open) return null;
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="dlg-title" tabIndex={-1}>
      <h2 id="dlg-title">Переименовать</h2>
      <input aria-label="Название" />
      <button disabled>Сбросить</button>
      <button>Сохранить</button>
      <button onClick={onClose}>Отмена</button>
    </div>
  );
}
function Page({ onClose = () => {} }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Открыть</button>
      <button>Другая кнопка</button>
      <Dialog open={open} onClose={() => { onClose(); setOpen(false); }} />
    </>
  );
}
const btn = (name) => screen.getByRole('button', { name });

it('при открытии фокус на первом поле', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(btn('Открыть'));
  expect(screen.getByLabelText('Название')).toHaveFocus();
});
it('Tab по кругу, disabled пропускается', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(btn('Открыть'));
  await user.tab();
  expect(btn('Сохранить')).toHaveFocus();
  await user.tab();
  expect(btn('Отмена')).toHaveFocus();
  await user.tab();
  expect(screen.getByLabelText('Название')).toHaveFocus();
  await user.tab({ shift: true });
  expect(btn('Отмена')).toHaveFocus();
});
it('Escape закрывает и возвращает фокус', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<Page onClose={onClose} />);
  await user.click(btn('Открыть'));
  await user.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(btn('Открыть')).toHaveFocus();
});
it('кнопка «Отмена» тоже возвращает фокус', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(btn('Открыть'));
  await user.click(btn('Отмена'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(btn('Открыть')).toHaveFocus();
});
it('ре-рендер с новым onClose не сбрасывает фокус', async () => {
  const user = userEvent.setup();
  function Typing() {
    const [text, setText] = useState('');
    const ref = useFocusTrap(true, () => {});
    return (
      <div ref={ref}>
        <button>Первая</button>
        <input aria-label="Поле" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
    );
  }
  render(<Typing />);
  await user.tab();
  await user.keyboard('абв');
  expect(screen.getByLabelText('Поле')).toHaveFocus();
  expect(screen.getByLabelText('Поле')).toHaveValue('абв');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Модальное окно визуально перекрывает страницу, но DOM под ним живой: без ловушки Tab уводит фокус на кнопки под затемнением, и пользователь клавиатуры «теряется». WCAG 2.4.3 (порядок фокуса) и APG-паттерн Dialog требуют: фокус внутрь при открытии, цикл внутри, Escape закрывает, фокус возвращается на кнопку-открывашку.',
      },
      {
        title: 'Эффект на открытие',
        text: 'Всё делаем в `useEffect` с зависимостью `[open]`: к этому моменту контейнер уже в DOM и `ref.current` заполнен. `document.activeElement` в начале эффекта — ещё та кнопка, что открыла окно: запоминаем её до того, как переносить фокус.',
        code: `useEffect(() => {
  if (!open) return;
  const root = ref.current;
  const previous = document.activeElement;
  (tabbables()[0] ?? root).focus();
  …
}, [open]);`,
      },
      {
        title: 'Цикл Tab',
        text: 'Список фокусируемых берём **в момент нажатия**: содержимое окна могло измениться (появилась ошибка, раскрылся блок). Вмешиваемся только на краях — внутри Tab работает нативно, порядок остаётся браузерным.',
        code: `if (e.shiftKey && document.activeElement === first) {
  e.preventDefault(); last.focus();
} else if (!e.shiftKey && document.activeElement === last) {
  e.preventDefault(); first.focus();
}`,
      },
      {
        title: 'Свежий onClose без перезапуска эффекта',
        text: 'Если положить `onClose` в зависимости, эффект перезапустится на каждом рендере родителя — и фокус прыгнет на первый элемент посреди ввода. Приём «latest ref» из [07/03](/learn/07-hooks-internals/03-stale-closures): ref всегда указывает на актуальную функцию, а эффект от неё не зависит.',
        code: `const onCloseRef = useRef(onClose);
onCloseRef.current = onClose;
// в обработчике: onCloseRef.current();`,
      },
      {
        title: 'Возврат фокуса в cleanup',
        text: 'Cleanup эффекта срабатывает и при `open → false`, и при размонтировании — один путь для Escape, «Отмена» и навигации. Без возврата фокус уходит на `<body>`, и скринридер начинает читать страницу сначала.',
        code: `return () => {
  root.removeEventListener('keydown', onKeyDown);
  previous?.focus?.();
};`,
      },
    ],
    mistakes: [
      'Ловить Tab через `onKeyDown` на document и не проверять, что фокус внутри окна: при двух открытых окнах ловушки дерутся.',
      'Собрать список фокусируемых один раз при открытии: потом появится новое поле, и цикл его пропустит.',
      'Забыть возврат фокуса: после закрытия пользователь оказывается в начале страницы.',
      'Считать ловушку достаточной: мышь и виртуальный курсор скринридера всё ещё видят фон — нужен `aria-modal="true"` и `inert` на остальной странице, а проще всего — нативный `<dialog>` с `showModal()`.',
    ],
  },
  hints: [
    'Всё внутри useEffect(…, [open]): запомни activeElement, перенеси фокус, повесь keydown на контейнер.',
    'Первый и последний считай заново при каждом нажатии Tab.',
    'onClose положи в ref — тогда его не нужно указывать в зависимостях.',
    'Возврат фокуса — в функции очистки эффекта.',
  ],
});

export const announcer = exercise({
  id: 'a11y-announcer',
  title: '🐞 «Товар добавлен» — а скринридер молчит',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useState } from 'react';

// Кнопка добавляет товар и показывает сообщение. Зрячий пользователь его видит, скринридер — нет.
// Почини, сохранив поведение кнопки:
//   - живой регион role="status" есть в DOM с первого рендера и пуст;
//   - announce(текст): регион сразу очищается, а через 100 мс получает текст —
//     так повторное ОДИНАКОВОЕ сообщение тоже будет произнесено;
//   - через 5000 мс после появления текст убирается (чтобы не читать устаревшее);
//   - каждый новый announce отменяет таймеры предыдущего, при размонтировании таймеров не остаётся.
export default function AddToCart() {
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState('');

  function add() {
    setCount((c) => c + 1);
    setMessage('Товар добавлен в корзину');
  }

  return (
    <div>
      <button onClick={add}>Добавить в корзину</button>
      <span>В корзине: {count}</span>
      {message && <div role="status">{message}</div>}
    </div>
  );
}
`,
  solution: `
import { useEffect, useRef, useState } from 'react';

function useAnnouncer() {
  const [message, setMessage] = useState('');
  const timers = useRef([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => clear, []);

  function announce(text) {
    clear();
    setMessage('');
    timers.current.push(
      setTimeout(() => {
        setMessage(text);
        timers.current.push(setTimeout(() => setMessage(''), 5000));
      }, 100),
    );
  }

  return [message, announce];
}

export default function AddToCart() {
  const [count, setCount] = useState(0);
  const [message, announce] = useAnnouncer();

  function add() {
    setCount((c) => c + 1);
    announce('Товар добавлен в корзину');
  }

  return (
    <div>
      <button onClick={add}>Добавить в корзину</button>
      <span>В корзине: {count}</span>
      <div role="status">{message}</div>
    </div>
  );
}
`,
  tests: `
const MSG = 'Товар добавлен в корзину';
const press = () => fireEvent.click(screen.getByRole('button', { name: 'Добавить в корзину' }));
const tick = (ms) => act(() => vi.advanceTimersByTime(ms));

it('регион есть в DOM с самого начала и пуст', () => {
  render(<AddToCart />);
  expect(screen.getByRole('status')).toHaveTextContent('');
});
it('сообщение появляется через 100 мс в том же регионе', () => {
  vi.useFakeTimers();
  render(<AddToCart />);
  const region = screen.getByRole('status');
  press();
  expect(screen.getByText('В корзине: 1')).toBeInTheDocument();
  tick(100);
  expect(screen.getByRole('status')).toBe(region);
  expect(region).toHaveTextContent(MSG);
});
it('повтор того же сообщения: очистка, потом текст', () => {
  vi.useFakeTimers();
  render(<AddToCart />);
  const region = screen.getByRole('status');
  press();
  tick(100);
  press();
  expect(region.textContent).toBe('');
  tick(100);
  expect(region).toHaveTextContent(MSG);
});
it('через 5 секунд сообщение убирается, новый announce отменяет старый таймер', () => {
  vi.useFakeTimers();
  render(<AddToCart />);
  const region = screen.getByRole('status');
  press();
  tick(100);
  tick(4000);
  press();
  tick(100);
  tick(1500);
  expect(region).toHaveTextContent(MSG);
  tick(3500);
  expect(region.textContent).toBe('');
});
it('после размонтирования таймеров не остаётся', () => {
  vi.useFakeTimers();
  const { unmount } = render(<AddToCart />);
  press();
  tick(100);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Скринридер читает то, на чём фокус. Сообщение, появившееся в другом месте экрана («Товар добавлен», «Сохранено», «Найдено 12 результатов»), он не заметит — если это не **живой регион**. И у живых регионов три классические ловушки, все три есть в заготовке.',
      },
      {
        title: 'Ловушка 1: регион появляется вместе с текстом',
        text: 'Браузер сообщает скринридеру об **изменениях** внутри уже известного региона. Если `role="status"` монтируется сразу с текстом, многие связки (NVDA + Chrome, VoiceOver) молчат: для них это не изменение, а новый узел. Поэтому регион рендерим всегда, пустым, а меняем только его содержимое.',
        code: `<div role="status">{message}</div>`,
      },
      {
        title: 'Ловушка 2: одинаковое сообщение',
        text: '`setMessage(тот же текст)` React пропустит (Object.is), DOM не изменится — второго объявления не будет. Решение: сначала очистить регион, затем через паузу записать текст. Пауза ~100 мс нужна, чтобы очистка и запись не слились в одно изменение.',
        code: `clear();
setMessage('');
timers.current.push(setTimeout(() => setMessage(text), 100));`,
      },
      {
        title: 'Ловушка 3: устаревший текст',
        text: 'Сообщение «Товар добавлен», оставшееся в DOM навсегда, пользователь скринридера наткнётся виртуальным курсором через 10 минут. Убираем через несколько секунд. Все таймеры — в одном массиве в `useRef`: новый `announce` и размонтирование отменяют их разом.',
        code: `useEffect(() => clear, []);`,
      },
      {
        title: 'Хук, а не компонент',
        text: 'Логику вынесли в `useAnnouncer` — в реальном приложении его делают глобальным: один регион в корне (`polite` и отдельный `alert` для ошибок) и `announce` через контекст. Так регион гарантированно существует до первого сообщения.',
      },
    ],
    mistakes: [
      'Рендерить `{message && <div role="status">}` — регион рождается вместе с текстом и часто не объявляется.',
      'Ставить `aria-live="assertive"` / `role="alert"` на всё подряд: assertive прерывает речь, для «Товар добавлен» достаточно polite.',
      'Делать живым регионом большой контейнер (список, всю форму): скринридер начнёт зачитывать каждое изменение внутри.',
      'Не чистить таймеры: setState после размонтирования и «призрачные» сообщения от прошлых действий.',
    ],
  },
  hints: [
    'Регион — без условия, меняется только его текст.',
    'Одинаковый текст React не применит повторно: сначала "", потом текст через setTimeout.',
    'Храни id таймеров в useRef-массиве и очищай их в announce и в cleanup эффекта.',
  ],
});

export const contrastRatio = exercise({
  id: 'a11y-contrast-ratio',
  title: '🔧 Свой проверятель контраста WCAG',
  level: 'M',
  starter: `
// checkContrast(fg, bg, { large }) — контраст текста fg на фоне bg по WCAG 2.x.
// Цвета — '#rrggbb' или короткая форма '#rgb' (регистр любой).
//
// 1. Канал 0..255 → s = c / 255 → линейное значение:
//      s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
// 2. Относительная яркость L = 0.2126·R + 0.7152·G + 0.0722·B (линейные каналы).
// 3. Отношение = (L светлее + 0.05) / (L темнее + 0.05) — от 1 до 21, порядок цветов не важен.
// 4. Пороги: обычный текст — AA ≥ 4.5, AAA ≥ 7; крупный (large: true) — AA ≥ 3, AAA ≥ 4.5.
//    Сравнивай НЕокруглённое значение: 4.499 — это провал AA.
// Вернуть { ratio: округлённое до 2 знаков, aa: boolean, aaa: boolean }.
function checkContrast(fg, bg, { large = false } = {}) {
  return { ratio: 0, aa: false, aaa: false };
}
`,
  solution: `
function parseHex(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function luminance(hex) {
  const [r, g, b] = parseHex(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function checkContrast(fg, bg, { large = false } = {}) {
  const a = luminance(fg);
  const b = luminance(bg);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const [aa, aaa] = large ? [3, 4.5] : [4.5, 7];
  return { ratio: Math.round(ratio * 100) / 100, aa: ratio >= aa, aaa: ratio >= aaa };
}
`,
  tests: `
it('чёрный на белом — 21, одинаковые — 1', () => {
  expect(checkContrast('#000000', '#ffffff')).toEqual({ ratio: 21, aa: true, aaa: true });
  expect(checkContrast('#abcdef', '#abcdef').ratio).toBe(1);
});
it('порядок цветов не важен', () => {
  expect(checkContrast('#ffffff', '#2563eb').ratio).toBe(checkContrast('#2563eb', '#ffffff').ratio);
  expect(checkContrast('#2563eb', '#ffffff').ratio).toBe(5.17);
});
it('короткая форма и регистр', () => {
  expect(checkContrast('#000', '#FFF').ratio).toBe(21);
  expect(checkContrast('#777', '#fff').ratio).toBe(4.48);
});
it('серый на границе AA', () => {
  expect(checkContrast('#777777', '#ffffff')).toEqual({ ratio: 4.48, aa: false, aaa: false });
  expect(checkContrast('#767676', '#ffffff')).toEqual({ ratio: 4.54, aa: true, aaa: false });
  expect(checkContrast('#595959', '#ffffff')).toEqual({ ratio: 7, aa: true, aaa: true });
});
it('крупный текст: пороги 3 и 4.5', () => {
  expect(checkContrast('#ff0000', '#ffffff')).toEqual({ ratio: 4, aa: false, aaa: false });
  expect(checkContrast('#ff0000', '#ffffff', { large: true })).toEqual({ ratio: 4, aa: true, aaa: false });
  expect(checkContrast('#767676', '#ffffff', { large: true }).aaa).toBe(true);
});
it('сравнение без округления', () => {
  // 4.495 округляется до 4.5, но порог не пройден
  expect(checkContrast('#a86464', '#ffffff')).toEqual({ ratio: 4.5, aa: false, aaa: false });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Светло-серый текст «как в дизайне» — самая частая находка аудита: по данным WebAIM Million, низкий контраст есть на ~80% главных страниц. Формула WCAG простая, и, написав её сам, ты перестанешь спорить с дизайнером «на глаз»: 4.48 — это провал, 4.54 — проходит.',
      },
      {
        title: 'Разбор цвета',
        text: 'Короткую форму `#abc` разворачиваем в `#aabbcc` — каждый символ удваивается. `parseInt(…, 16)` нечувствителен к регистру.',
        code: `let h = hex.replace('#', '');
if (h.length === 3) h = [...h].map((c) => c + c).join('');`,
      },
      {
        title: 'Линеаризация sRGB',
        text: 'Значение 128 — это не «половина света»: sRGB хранит яркость с гамма-коррекцией, чтобы тратить биты на тёмные оттенки, которые глаз различает лучше. Для расчёта света возвращаемся в линейное пространство: маленький линейный участок у нуля и степень 2.4 дальше.',
        code: `s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4`,
      },
      {
        title: 'Яркость и отношение',
        text: 'Коэффициенты 0.2126/0.7152/0.0722 — чувствительность глаза: зелёный кажется ярче всего, синий — темнее всего. Поэтому чистый синий на белом даёт 8.6, а красный — только 4. `+0.05` моделирует блики окружения и не даёт делить на ноль у чёрного.',
        code: `const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);`,
      },
      {
        title: 'Пороги без округления',
        text: 'WCAG прямо говорит: не округлять перед сравнением. Округляем только для показа. Крупный текст (от 24px, или от 18.66px жирный) читается легче, поэтому пороги ниже.',
        code: `const [aa, aaa] = large ? [3, 4.5] : [4.5, 7];
return { ratio: Math.round(ratio * 100) / 100, aa: ratio >= aa, aaa: ratio >= aaa };`,
      },
    ],
    mistakes: [
      'Делить яркости без `+0.05` — у чёрного деление на ноль.',
      'Забыть `Math.max/min` — результат меньше 1, если текст светлее фона (тёмная тема).',
      'Сравнивать округлённое значение с порогом — «4.5» на экране, а проверка не пройдена.',
      'Применять формулу к полупрозрачному цвету без смешивания с фоном: `rgba` сначала нужно наложить на фон.',
    ],
  },
  hints: [
    'Сначала разверни #rgb в #rrggbb, потом parseInt по два символа.',
    'Яркость — сумма линейных каналов с весами 0.2126, 0.7152, 0.0722.',
    'Пороги выбирай по large, а округляй только поле ratio.',
  ],
});

export const focusQuiz = quiz({
  id: 'a11y-focus-quiz',
  level: 'M',
  question: 'Какие из этих кнопок НЕ получат фокус по клавише Tab?',
  code: `<button style="display: none">A</button>
<button style="visibility: hidden">B</button>
<button style="opacity: 0">C</button>
<div inert><button>D</button></div>
<button tabindex="-1">E</button>
<div aria-hidden="true"><button>F</button></div>`,
  options: [
    { text: 'A — display: none', correct: true, explain: 'Элемент не отрисован: нет ни фокуса, ни узла в дереве доступности.' },
    { text: 'B — visibility: hidden', correct: true, explain: 'Тоже убирает и из порядка фокуса, и из дерева доступности, хотя место в раскладке занимает.' },
    {
      text: 'C — opacity: 0',
      explain: 'Невидимая, но живая: Tab на неё попадёт, скринридер прочитает. Так прячут «пропустить к содержимому» до фокуса — но нужен видимый фокус.',
    },
    { text: 'D — внутри inert', correct: true, explain: 'inert отключает фокус, клики и дерево доступности для всего поддерева — то, что нужно фону под модальным окном.' },
    { text: 'E — tabindex="-1"', correct: true, explain: 'Не в порядке Tab, но фокусируема программно через focus() — основа roving tabindex и переноса фокуса на заголовок.' },
    {
      text: 'F — внутри aria-hidden',
      explain: 'aria-hidden убирает только из дерева доступности, фокус остаётся: скринридер услышит пустоту там, где стоит фокус.',
    },
  ],
});
