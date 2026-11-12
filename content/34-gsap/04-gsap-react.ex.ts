import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало тестов: GSAP пишет значения сразу, без отложенной записи (см. модуль 34, «Как проверять»).
const SETUP = String.raw`
gsap.defaults({ lazy: false });
const ReactT = require('react');
const tweensOf = (el) => gsap.getTweensOf(el);
const prop = (el, name) => gsap.getProperty(el, name);
`;

export const layoutQuiz = quiz({
  id: 'gsap-react-layout-quiz',
  level: 'M',
  question: 'Почему `useGSAP` запускает анимацию в `useLayoutEffect`, а не в `useEffect`? Анимация — `gsap.from(box, { autoAlpha: 0, y: 40 })`.',
  code: `useEffect(() => {
  gsap.from(box.current, { autoAlpha: 0, y: 40 });
}, []);`,
  options: [
    {
      text: 'useLayoutEffect выполняется до того, как браузер нарисует кадр; useEffect — обычно после. С useEffect пользователь успеет увидеть один кадр уже готовой карточки, и только потом она пропадёт и начнёт выезжать',
      correct: true,
      explain: 'React сначала вставляет элементы в DOM, затем вызывает layout-эффекты, затем браузер рисует, затем (как правило) вызываются обычные эффекты. `from` первым делом записывает начальные значения (`opacity: 0`, сдвиг на 40 px). Если записать их после отрисовки, на экране мелькнёт кадр «готового» состояния.',
    },
    {
      text: 'useEffect не умеет возвращать функцию очистки, а useLayoutEffect умеет',
      explain: 'Оба эффекта возвращают функцию очистки одинаково. Разница только в моменте вызова: до отрисовки кадра или после.',
    },
    {
      text: 'В useEffect элемент ещё не вставлен в DOM, и `box.current` равен null',
      explain: 'К моменту любого эффекта React уже вставил элементы и заполнил рефы. Проблема не в null, а в кадре, который браузер успевает нарисовать до эффекта.',
    },
    {
      text: 'useLayoutEffect быстрее: анимация в нём идёт на видеокарте',
      explain: 'Хук не влияет на то, кто рисует анимацию. Он влияет только на момент, когда записываются начальные значения.',
    },
  ],
});

export const killQuiz = quiz({
  id: 'gsap-react-kill-quiz',
  level: 'M',
  question: 'Приложение обёрнуто в `<StrictMode>`. Где окажется карточка, когда анимация закончится?',
  code: `useEffect(() => {
  const tween = gsap.from(card.current, { x: -120, duration: 0.4 });
  return () => tween.kill();
}, []);`,
  options: [
    {
      text: 'Застрянет на x = −120: kill останавливает твин, но не возвращает стиль, и второй from берёт −120 как конечное значение',
      correct: true,
      explain: 'В режиме разработки StrictMode проводит эффект по кругу «запуск → очистка → запуск». Первый `from` сразу записал x = −120. `kill()` останавливает твин, но стиль оставляет. Второй `from` читает текущее значение как конечное (−120) и едет от −120 к −120. Нужен `revert()`: он возвращает стиль, каким он был до твина.',
    },
    {
      text: 'На своём месте (x = 0): очистка удалила первый твин, второй отыграл нормально',
      explain: 'Так было бы с `revert()`. `kill()` не трогает уже записанные стили, а `from` записывает начальное значение сразу при создании.',
    },
    {
      text: 'На x = −240: второй from прибавляет сдвиг к первому',
      explain: 'Значения в `from` не складываются, они абсолютные. Второй `from` едет от −120 к текущему значению, а оно тоже −120.',
    },
    {
      text: 'Где угодно: зависит от скорости компьютера',
      explain: 'Порядок «запуск → очистка → запуск» StrictMode проходит синхронно, до первого кадра. Результат всегда один и тот же.',
    },
  ],
});

export const depsQuiz = quiz({
  id: 'gsap-react-deps-quiz',
  level: 'M',
  question: 'Полоса прогресса при каждом новом `value` сначала прыгает к нулю и только потом едет к новому значению. Какая настройка это даёт?',
  code: `useGSAP(() => {
  gsap.to('.bar', { scaleX: value, duration: 0.5 });
}, { scope: root, dependencies: [value], revertOnUpdate: ??? });`,
  options: [
    {
      text: '`revertOnUpdate: true`: перед каждым перезапуском контекст откатывается, и полоса возвращается к исходному стилю',
      correct: true,
      explain: 'С `revertOnUpdate: true` смена зависимости вызывает `revert()` всего контекста: стиль полосы возвращается к исходному (`scaleX(0)`), и новый `to` едет от нуля. Без этой настройки старые твины остаются в контексте, а новый `to` читает текущее значение и едет от него.',
    },
    {
      text: '`revertOnUpdate: false`: старый твин не откатывается и мешает новому',
      explain: 'Без отката новый `to` читает текущее значение полосы, поэтому едет плавно от него. Прыжок к нулю даёт как раз откат.',
    },
    {
      text: 'Ни одна: прыжок даёт `gsap.to`, его надо заменить на `gsap.fromTo`',
      explain: 'Почти наоборот: `fromTo` с началом `scaleX: 0` прыгал бы к нулю при любом `revertOnUpdate`. `to` читает текущее значение — именно это нужно для плавного перехода.',
    },
  ],
});

export const heroScope = exercise({
  id: 'gsap-react-hero-scope',
  title: 'Заголовок на useGSAP: только свои строки, откат при уходе',
  level: 'J',
  env: 'react',
  starter: `
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

// Hero — три строки .line выезжают снизу по очереди сразу после появления компонента.
// Анимация: gsap.from — от y = 30 и autoAlpha = 0, 0.6 с, ease 'none', stagger 0.1.
// Требования:
// 1) на странице может быть несколько Hero: каждый анимирует только свои строки;
// 2) когда Hero убирают со страницы, у его строк не остаётся анимаций, стили откатаны.
// Сейчас анимация в useEffect: селектор '.line' ищет строки по всему документу, очистки нет.
// Перепишите на useGSAP со scope.
export default function Hero({ title = 'Привет' }) {
  const root = useRef(null);

  useEffect(() => {
    gsap.from('.line', { y: 30, autoAlpha: 0, duration: 0.6, ease: 'none', stagger: 0.1 });
  }, []);

  return (
    <header ref={root}>
      <p className="line">{title}</p>
      <p className="line">это</p>
      <p className="line">GSAP</p>
    </header>
  );
}
`,
  solution: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function Hero({ title = 'Привет' }) {
  const root = useRef(null);

  useGSAP(() => {
    gsap.from('.line', { y: 30, autoAlpha: 0, duration: 0.6, ease: 'none', stagger: 0.1 });
  }, { scope: root });

  return (
    <header ref={root}>
      <p className="line">{title}</p>
      <p className="line">это</p>
      <p className="line">GSAP</p>
    </header>
  );
}
`,
  tests: SETUP + `
const linesOf = (root) => Array.from(root.querySelectorAll('.line'));

it('сразу после появления строки скрыты и сдвинуты вниз', () => {
  const { container } = render(<Hero />);
  for (const line of linesOf(container)) {
    expect(prop(line, 'y')).toBe(30);
    expect(line.style.visibility).toBe('hidden');
  }
});

it('анимация — одна на все три строки, со сдвигом стартов 0.1 с', () => {
  const { container } = render(<Hero />);
  const lines = linesOf(container);
  const tween = tweensOf(lines[0])[0];
  expect(tween).toBeTruthy();
  expect(tween.duration()).toBeCloseTo(0.8, 6);
  tween.seek(0.3);
  expect(prop(lines[0], 'y')).toBeCloseTo(15, 3);
  expect(prop(lines[1], 'y')).toBeCloseTo(20, 3);
  expect(prop(lines[2], 'y')).toBeCloseTo(25, 3);
});

it('два Hero на странице: у каждой строки ровно одна анимация', () => {
  const { container } = render(<><Hero title="Первый" /><Hero title="Второй" /></>);
  const lines = linesOf(container);
  expect(lines.length).toBe(6);
  for (const line of lines) expect(tweensOf(line).length).toBe(1);
});

it('убрали один Hero: его строки откатаны, у второго всё на месте', () => {
  function Page({ show }) {
    return <>{show && <section data-testid="a"><Hero title="Первый" /></section>}<section data-testid="b"><Hero title="Второй" /></section></>;
  }
  const view = render(<Page show />);
  const gone = linesOf(screen.getByTestId('a'));
  const kept = linesOf(screen.getByTestId('b'));
  view.rerender(<Page show={false} />);
  for (const line of gone) {
    expect(tweensOf(line).length).toBe(0);
    expect(line.style.visibility).toBe('');
    expect(line.style.transform).toBe('');
  }
  for (const line of kept) expect(tweensOf(line).length).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что не так с useEffect', text: 'Строка `\'.line\'` — это селектор: без scope GSAP ищет его через `document.querySelectorAll`, то есть по всей странице. Второй Hero анимирует и строки первого. А очистки нет: после ухода компонента твин остаётся жить.' },
      { title: 'Меняем хук', text: '`useGSAP` принимает ту же функцию, что и эффект, но создаёт вокруг неё `gsap.context`: всё, что GSAP создаст внутри, записывается и откатывается при размонтировании.', code: `useGSAP(() => {
  gsap.from('.line', { ... });
}, { scope: root });` },
      { title: 'Зачем scope', text: '`scope: root` говорит контексту: строки-селекторы искать только внутри `root.current`. Ссылка читается в момент запуска, поэтому реф уже заполнен.' },
      { title: 'Что делает откат', text: 'При размонтировании `useGSAP` вызывает `context.revert()`: твин останавливается и удаляется, стили `visibility` и `transform`, которые он записал, возвращаются к исходным — у этих строк их не было, поэтому они становятся пустыми.' },
    ],
    mistakes: [
      'Передать в `useGSAP` массив `[]` вместо объекта с `scope`: анимация будет откатываться, но селектор по-прежнему ищет строки по всей странице.',
      'Оставить `useEffect` и добавить `return () => tween.kill()`: утечки не будет, но и стили не вернутся, и scope не появится.',
      'Писать `scope: root.current`: при первом вызове хука реф ещё пуст (`null`), а GSAP умеет сам доставать `current` из рефа — передавайте сам реф.',
    ],
  },
  hints: [
    'Замените `useEffect(() => ..., [])` на `useGSAP(() => ..., { scope: root })`.',
    'Сам вызов `gsap.from` менять не нужно: селектор `.line` с `scope` ищет только внутри `root`.',
    'Импорт `useEffect` после правки можно убрать.',
  ],
});

export const toastBug = exercise({
  id: 'gsap-react-toast-bug',
  title: 'Уведомление застревает за краем экрана',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

// Toast выезжает слева: gsap.from — от x = -120 к своему месту, 0.4 с, ease 'power2.out'.
// Жалобы:
// 1) в режиме разработки (приложение в <StrictMode>) уведомление остаётся за краем экрана;
// 2) после закрытия уведомления его анимация продолжает жить.
// Найдите причину и исправьте. Тесты проверяют поведение, а не способ.
export default function Toast({ text }) {
  const ref = useRef(null);

  useEffect(() => {
    gsap.from(ref.current, { x: -120, duration: 0.4, ease: 'power2.out' });
  }, []);

  return <div ref={ref} role="status">{text}</div>;
}
`,
  solution: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function Toast({ text }) {
  const ref = useRef(null);

  useGSAP(() => {
    gsap.from(ref.current, { x: -120, duration: 0.4, ease: 'power2.out' });
  });

  return <div ref={ref} role="status">{text}</div>;
}
`,
  tests: SETUP + `
const finish = (el) => tweensOf(el).forEach((t) => t.progress(1));

it('без StrictMode: стартует с x = -120 и приезжает в 0', () => {
  render(<Toast text="Сохранено" />);
  const el = screen.getByRole('status');
  expect(prop(el, 'x')).toBe(-120);
  finish(el);
  expect(prop(el, 'x')).toBe(0);
});

it('в StrictMode: у элемента одна живая анимация', () => {
  render(<ReactT.StrictMode><Toast text="Сохранено" /></ReactT.StrictMode>);
  expect(tweensOf(screen.getByRole('status')).length).toBe(1);
});

it('в StrictMode: стартует с -120 и в конце стоит на месте', () => {
  render(<ReactT.StrictMode><Toast text="Сохранено" /></ReactT.StrictMode>);
  const el = screen.getByRole('status');
  expect(prop(el, 'x')).toBe(-120);
  finish(el);
  expect(prop(el, 'x')).toBe(0);
});

it('после закрытия анимаций не остаётся', () => {
  const view = render(<Toast text="Сохранено" />);
  const el = screen.getByRole('status');
  tweensOf(el).forEach((t) => t.progress(0.5));
  view.unmount();
  expect(tweensOf(el).length).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает StrictMode', text: 'В режиме разработки React проверяет, что эффекты умеют убирать за собой: монтирует компонент, сразу вызывает очистку и запускает эффект второй раз. Здесь очистки нет, поэтому эффект просто выполняется дважды.' },
      { title: 'Почему застревает', text: '`from` при создании сразу записывает начальное значение: x = −120. Второй `from` читает **текущее** значение как конечное — а оно уже −120. Второй твин едет от −120 к −120, то есть стоит.', code: `// 1-й запуск: x: 0 → записали −120, едем к 0
// 2-й запуск: x уже −120 → едем от −120 к −120` },
      { title: 'Нужен откат, а не остановка', text: 'Очистка должна вернуть стиль, каким он был до твина. Это делает `revert()`, а не `kill()`. `useGSAP` вызывает `revert()` у всего контекста сам — и при StrictMode, и при размонтировании.', code: `useGSAP(() => {
  gsap.from(ref.current, { x: -120, duration: 0.4, ease: 'power2.out' });
});` },
      { title: 'Заодно ушла утечка', text: 'При размонтировании контекст откатывается: твин удаляется из глобального таймлайна GSAP и больше не держит ссылку на отсоединённый элемент.' },
    ],
    mistakes: [
      'Вернуть из `useEffect` `() => tween.kill()`: утечка уйдёт, но в StrictMode первый твин уже записал x = −120, `kill` его не вернёт, и второй `from` всё равно застрянет.',
      'Отключить StrictMode: симптом в разработке пропадёт, но эффект без очистки останется — например, при быстром повторном монтировании.',
      'Заменить `from` на `fromTo` с концом `x: 0`: застревать перестанет, но утечка при закрытии останется.',
    ],
  },
  hints: [
    'Что `gsap.from` делает в момент создания, ещё до первого кадра?',
    'StrictMode в разработке запускает эффект, очистку и снова эффект. Что увидит второй `from`?',
    'Очистка должна вернуть стили к исходным: `tween.revert()` или `useGSAP`.',
  ],
});

export const shakeBug = exercise({
  id: 'gsap-react-shake-bug',
  title: 'Кнопка трясёт чужие иконки',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

// Card — карточка с иконкой .icon и кнопкой «Встряхнуть».
// При появлении карточка проявляется (autoAlpha от 0, 0.3 с).
// По кнопке иконка качается: gsap.to — x до 8, 0.05 с, yoyo: true, repeat: 3.
// Жалобы:
// 1) когда на странице две карточки, кнопка одной трясёт иконки обеих;
// 2) если убрать карточку посреди тряски, её анимация продолжает жить.
export default function Card({ title }) {
  const root = useRef(null);

  useGSAP(() => {
    gsap.from(root.current, { autoAlpha: 0, duration: 0.3 });
  }, { scope: root });

  const shake = () => {
    gsap.to('.icon', { x: 8, duration: 0.05, yoyo: true, repeat: 3 });
  };

  return (
    <article ref={root}>
      <span className="icon" data-testid={'icon-' + title}>🔔</span>
      <button onClick={shake}>Встряхнуть {title}</button>
    </article>
  );
}
`,
  solution: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function Card({ title }) {
  const root = useRef(null);

  const { contextSafe } = useGSAP(() => {
    gsap.from(root.current, { autoAlpha: 0, duration: 0.3 });
  }, { scope: root });

  const shake = contextSafe(() => {
    gsap.to('.icon', { x: 8, duration: 0.05, yoyo: true, repeat: 3 });
  });

  return (
    <article ref={root}>
      <span className="icon" data-testid={'icon-' + title}>🔔</span>
      <button onClick={shake}>Встряхнуть {title}</button>
    </article>
  );
}
`,
  tests: SETUP + `
it('кнопка качает свою иконку', () => {
  render(<Card title="A" />);
  const icon = screen.getByTestId('icon-A');
  fireEvent.click(screen.getByText('Встряхнуть A'));
  const tween = tweensOf(icon)[0];
  expect(tween).toBeTruthy();
  tween.seek(0.05);
  expect(prop(icon, 'x')).toBeCloseTo(8, 3);
  tween.seek(0.1);
  expect(prop(icon, 'x')).toBeCloseTo(0, 3);
  tween.seek(0.15);
  expect(prop(icon, 'x')).toBeCloseTo(8, 3);
  tween.seek(0.2);
  expect(prop(icon, 'x')).toBeCloseTo(0, 3);
});

it('две карточки: кнопка первой не трогает иконку второй', () => {
  render(<><Card title="A" /><Card title="B" /></>);
  fireEvent.click(screen.getByText('Встряхнуть A'));
  expect(tweensOf(screen.getByTestId('icon-A')).length).toBe(1);
  expect(tweensOf(screen.getByTestId('icon-B')).length).toBe(0);
});

it('карточку убрали посреди тряски: анимации нет, сдвиг откатан', () => {
  const view = render(<Card title="A" />);
  const icon = screen.getByTestId('icon-A');
  fireEvent.click(screen.getByText('Встряхнуть A'));
  tweensOf(icon)[0].seek(0.03);
  expect(prop(icon, 'x')).toBeGreaterThan(0);
  view.unmount();
  expect(tweensOf(icon).length).toBe(0);
  expect(prop(icon, 'x')).toBe(0);
});

it('появление карточки по-прежнему работает', () => {
  render(<Card title="A" />);
  const card = screen.getByTestId('icon-A').parentElement;
  expect(card.style.visibility).toBe('hidden');
  tweensOf(card)[0].progress(1);
  expect(card.style.visibility).not.toBe('hidden');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что попадает в контекст', text: 'Контекст записывает только то, что создано **во время** выполнения функции `useGSAP`. Функция `shake` выполняется позже — по клику, когда контекст уже закончил работу. Её твин в контекст не попадает.' },
      { title: 'Два симптома — одна причина', text: 'Вне контекста нет scope: `\'.icon\'` ищется по всему документу, и качаются иконки обеих карточек. И нет отката: при размонтировании контекст не знает про этот твин.' },
      { title: 'contextSafe', text: '`useGSAP` возвращает функцию `contextSafe`. Она оборачивает обработчик так, что при каждом вызове он выполняется «внутри» контекста: селекторы ищутся в `root`, созданные твины записываются и потом откатываются.', code: `const { contextSafe } = useGSAP(() => { ... }, { scope: root });

const shake = contextSafe(() => {
  gsap.to('.icon', { x: 8, duration: 0.05, yoyo: true, repeat: 3 });
});` },
      { title: 'Проверка на числах', text: 'yoyo с repeat 3 — это 4 прохода по 0.05 с: туда (0 → 8), обратно, туда, обратно. В 0.05 с иконка в 8, в 0.1 с в 0, в 0.15 с снова в 8, в 0.2 с в 0. Всего 4 · 0.05 = 0.2 с.' },
    ],
    mistakes: [
      'Создать твин внутри `useGSAP` и в обработчике только звать `play()`: так тоже правильно, но здесь нужно новое движение на каждый клик — подходит `contextSafe`.',
      'Обернуть в `contextSafe` не обработчик, а только объект с настройками: обёртка работает с функцией, которая выполнится позже.',
      'Вызвать `contextSafe(...)` внутри обработчика при каждом клике: выйдет новая обёртка, но вызвать её никто не вызовет — оборачивают при рендере, а вызывают по клику.',
    ],
  },
  hints: [
    'Когда выполняется функция `shake` и когда выполнялась функция из `useGSAP`?',
    'Что возвращает `useGSAP`? Посмотрите на объект `{ context, contextSafe }`.',
    'Оберните обработчик: `const shake = contextSafe(() => { ... })`.',
  ],
});

export const progressBar = exercise({
  id: 'gsap-react-progress-bar',
  title: 'Полоса прогресса: перезапуск по value',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

// ProgressBar({ value }) — полоса .bar, длина задаётся scaleX (value от 0 до 1).
// Исходный стиль полосы — scaleX(0).
// При появлении полоса растёт от 0 до value; при смене value — плавно едет
// от того места, где она сейчас, к новому value. Каждый раз: 0.5 с, ease 'none'.
// Обратно к нулю при смене value полоса прыгать не должна.
// На странице может быть несколько полос. Когда полосу убирают, всё откатывается.
// Сейчас полоса анимируется только при появлении.
export default function ProgressBar({ value }) {
  const root = useRef(null);

  useGSAP(() => {
    gsap.to('.bar', { scaleX: value, duration: 0.5, ease: 'none' });
  }, { scope: root });

  return (
    <div ref={root} className="track">
      <div className="bar" data-testid="bar" style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}
`,
  solution: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function ProgressBar({ value }) {
  const root = useRef(null);

  useGSAP(() => {
    gsap.to('.bar', { scaleX: value, duration: 0.5, ease: 'none' });
  }, { scope: root, dependencies: [value] });

  return (
    <div ref={root} className="track">
      <div className="bar" data-testid="bar" style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}
`,
  tests: SETUP + `
const sx = (el) => prop(el, 'scaleX');
const latest = (el) => { const all = tweensOf(el); return all[all.length - 1]; };

it('при появлении растёт от 0 до value', () => {
  render(<ProgressBar value={0.4} />);
  const bar = screen.getByTestId('bar');
  const t = latest(bar);
  expect(sx(bar)).toBe(0);
  t.seek(0.25);
  expect(sx(bar)).toBeCloseTo(0.2, 4);
  t.progress(1);
  expect(sx(bar)).toBeCloseTo(0.4, 4);
});

it('новый value: едет от прежнего значения к новому', () => {
  const view = render(<ProgressBar value={0.3} />);
  const bar = screen.getByTestId('bar');
  latest(bar).progress(1);
  view.rerender(<ProgressBar value={0.8} />);
  const t = latest(bar);
  t.progress(0);
  expect(sx(bar)).toBeCloseTo(0.3, 4);
  t.seek(0.25);
  expect(sx(bar)).toBeCloseTo(0.55, 4);
  t.progress(1);
  expect(sx(bar)).toBeCloseTo(0.8, 4);
});

it('смена value посреди движения: продолжает с текущего места', () => {
  const view = render(<ProgressBar value={0.6} />);
  const bar = screen.getByTestId('bar');
  latest(bar).seek(0.25);
  expect(sx(bar)).toBeCloseTo(0.3, 4);
  view.rerender(<ProgressBar value={0.1} />);
  const t = latest(bar);
  t.progress(0);
  expect(sx(bar)).toBeCloseTo(0.3, 4);
  t.progress(1);
  expect(sx(bar)).toBeCloseTo(0.1, 4);
});

it('тот же value при перерисовке — новой анимации нет', () => {
  const view = render(<ProgressBar value={0.5} />);
  const bar = screen.getByTestId('bar');
  const before = tweensOf(bar).length;
  view.rerender(<ProgressBar value={0.5} />);
  expect(tweensOf(bar).length).toBe(before);
});

it('две полосы: каждая едет к своему value', () => {
  render(<><ProgressBar value={0.2} /><ProgressBar value={0.9} /></>);
  const [a, b] = screen.getAllByTestId('bar');
  tweensOf(a).forEach((t) => t.progress(1));
  tweensOf(b).forEach((t) => t.progress(1));
  expect(sx(a)).toBeCloseTo(0.2, 4);
  expect(sx(b)).toBeCloseTo(0.9, 4);
});

it('полосу убрали: анимаций нет, стиль исходный', () => {
  const view = render(<ProgressBar value={0.3} />);
  const bar = screen.getByTestId('bar');
  view.rerender(<ProgressBar value={0.7} />);
  view.unmount();
  expect(tweensOf(bar).length).toBe(0);
  expect(bar.style.transform).toBe('scaleX(0)');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не перезапускается', text: 'Без зависимостей `useGSAP` ведёт себя как `useLayoutEffect(..., [])`: функция выполняется один раз, при появлении. Новый `value` приходит, а анимацию никто не создаёт.' },
      { title: 'dependencies в объекте', text: 'Зависимости передаются в том же объекте, что и `scope`. Если передать массив вторым аргументом, объект с `scope` уже некуда положить, и селектор `.bar` начнёт искать по всей странице.', code: `useGSAP(() => { ... }, { scope: root, dependencies: [value] });` },
      { title: 'Почему не прыгает к нулю', text: 'По умолчанию (`revertOnUpdate` не задан) при смене зависимости контекст **не** откатывается: старые твины остаются в нём, а новый `gsap.to` читает текущее значение полосы и едет от него. Откатится всё разом при размонтировании.' },
      { title: 'Числа', text: 'Было 0.3, стало 0.8, длительность 0.5 с, ease `none`. Через 0.25 с (половина) значение 0.3 + (0.8 − 0.3) · 0.5 = 0.55.' },
    ],
    mistakes: [
      'Поставить `revertOnUpdate: true`: перед каждым перезапуском стиль откатится к `scaleX(0)`, и полоса будет прыгать к нулю.',
      'Заменить `to` на `fromTo` с началом 0: прыжок к нулю на каждой смене.',
      'Передать `[value]` вторым аргументом вместо объекта: пропадёт `scope`, две полосы будут анимировать друг друга.',
    ],
  },
  hints: [
    'Функция внутри `useGSAP` выполняется один раз. Как сказать, что её нужно повторять при смене `value`?',
    'Зависимости кладутся в объект настроек: `{ scope: root, dependencies: [value] }`.',
    '`revertOnUpdate` здесь не нужен: с ним полоса откатывается к нулю.',
  ],
});

export const useTweenEx = exercise({
  id: 'gsap-react-use-tween',
  title: '🔧 Свой хук useTween',
  level: 'S',
  env: 'react',
  starter: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

// useTween(ref, vars, deps = []) -> { play, reverse, toggle, seek }
// ref — реф на элемент; vars — настройки gsap.to (например { x: 100, duration: 1 }).
//
// 1) После появления компонента создаётся ОДИН твин gsap.to(ref.current, vars) на паузе.
//    В StrictMode на элементе тоже ровно один живой твин.
// 2) Методы:
//    play()     — играть вперёд;
//    reverse()  — играть назад;
//    toggle()   — если твин в начале (progress 0) или идёт назад — play(), иначе reverse();
//    seek(p)    — поставить на паузу и перейти к доле p (0..1).
// 3) Методы — одни и те же функции на всех рендерах (их можно класть в зависимости и в memo).
// 4) Смена deps: старый твин откатывается (стили — как до него), создаётся новый
//    с актуальными vars, тоже на паузе и в начале. Смена vars без смены deps твин НЕ пересоздаёт.
// 5) Размонтирование: твинов не остаётся, стили откатаны; вызов методов после этого ничего не ломает.
export function useTween(ref, vars, deps = []) {
  return { play() {}, reverse() {}, toggle() {}, seek() {} };
}
`,
  solution: `
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export function useTween(ref, vars, deps = []) {
  const tween = useRef(null);

  useGSAP(() => {
    tween.current = gsap.to(ref.current, { ...vars, paused: true });
    return () => { tween.current = null; };
  }, { dependencies: deps, revertOnUpdate: true });

  const controls = useRef(null);
  if (!controls.current) {
    const withTween = (fn) => (...args) => { if (tween.current) fn(tween.current, ...args); };
    controls.current = {
      play: withTween((t) => t.play()),
      reverse: withTween((t) => t.reverse()),
      toggle: withTween((t) => (t.progress() === 0 || t.reversed() ? t.play() : t.reverse())),
      seek: withTween((t, p) => t.pause().progress(p)),
    };
  }
  return controls.current;
}
`,
  tests: SETUP + `
const box = () => { const el = document.createElement('div'); document.body.append(el); return { current: el }; };
const X = { x: 100, duration: 1, ease: 'none' };

it('после появления — один твин на паузе в начале', () => {
  const ref = box();
  renderHook(() => useTween(ref, X));
  const all = tweensOf(ref.current);
  expect(all.length).toBe(1);
  expect(all[0].paused()).toBe(true);
  expect(all[0].progress()).toBe(0);
  expect(prop(ref.current, 'x')).toBe(0);
});

it('seek(p) ставит на паузу и переходит к доле', () => {
  const ref = box();
  const { result } = renderHook(() => useTween(ref, X));
  result.current.play();
  result.current.seek(0.25);
  expect(prop(ref.current, 'x')).toBeCloseTo(25, 4);
  expect(tweensOf(ref.current)[0].paused()).toBe(true);
});

it('play, reverse и toggle задают направление', () => {
  const ref = box();
  const { result } = renderHook(() => useTween(ref, X));
  const t = tweensOf(ref.current)[0];
  result.current.seek(0.4); // в тестах время не идёт: встаём в середину, чтобы toggle видел «идёт вперёд»
  result.current.play();
  expect(t.paused()).toBe(false);
  expect(t.reversed()).toBe(false);
  result.current.reverse();
  expect(t.reversed()).toBe(true);
  expect(t.paused()).toBe(false);
  result.current.toggle();
  expect(t.reversed()).toBe(false);
  result.current.toggle();
  expect(t.reversed()).toBe(true);
});

it('toggle в начале играет вперёд, в конце — назад', () => {
  const ref = box();
  const { result } = renderHook(() => useTween(ref, X));
  const t = tweensOf(ref.current)[0];
  result.current.toggle();
  expect(t.paused()).toBe(false);
  expect(t.reversed()).toBe(false);
  result.current.seek(1);
  result.current.toggle();
  expect(t.reversed()).toBe(true);
  expect(t.paused()).toBe(false);
});

it('методы — те же функции на каждом рендере', () => {
  const ref = box();
  const { result, rerender } = renderHook(() => useTween(ref, X));
  const first = result.current;
  rerender();
  for (const k of ['play', 'reverse', 'toggle', 'seek']) expect(result.current[k]).toBe(first[k]);
});

it('смена deps: старый откатан, новый с актуальными vars', () => {
  const ref = box();
  const { result, rerender } = renderHook(({ to }) => useTween(ref, { x: to, duration: 1, ease: 'none' }, [to]), { initialProps: { to: 100 } });
  result.current.seek(1);
  expect(prop(ref.current, 'x')).toBe(100);
  rerender({ to: 200 });
  const all = tweensOf(ref.current);
  expect(all.length).toBe(1);
  expect(all[0].paused()).toBe(true);
  expect(prop(ref.current, 'x')).toBe(0);
  result.current.seek(0.5);
  expect(prop(ref.current, 'x')).toBeCloseTo(100, 4);
});

it('смена vars без смены deps твин не пересоздаёт', () => {
  const ref = box();
  const { result, rerender } = renderHook(({ to }) => useTween(ref, { x: to, duration: 1, ease: 'none' }, []), { initialProps: { to: 100 } });
  const t = tweensOf(ref.current)[0];
  rerender({ to: 300 });
  expect(tweensOf(ref.current)).toEqual([t]);
  result.current.seek(1);
  expect(prop(ref.current, 'x')).toBe(100);
});

it('StrictMode: на элементе один живой твин', () => {
  const ref = box();
  renderHook(() => useTween(ref, X), { wrapper: ReactT.StrictMode });
  expect(tweensOf(ref.current).length).toBe(1);
});

it('размонтирование: твинов нет, стиль откатан, методы не падают', () => {
  const ref = box();
  const { result, unmount } = renderHook(() => useTween(ref, X));
  const controls = result.current;
  controls.seek(0.5);
  unmount();
  expect(tweensOf(ref.current).length).toBe(0);
  expect(ref.current.style.transform).toBe('');
  expect(() => { controls.play(); controls.reverse(); controls.toggle(); controls.seek(0.3); }).not.toThrow();
  expect(tweensOf(ref.current).length).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Где хранить твин', text: 'Твин создаётся в эффекте, а методы вызываются из обработчиков. Общее место — реф: `tween.current`. Состояние (`useState`) не подходит: смена твина не должна вызывать перерисовку.' },
      { title: 'Создание и откат', text: '`useGSAP` с `revertOnUpdate: true`: при смене `deps` весь контекст откатывается (стиль — как до твина), и функция выполняется заново с новыми `vars`. Функция-очистка, которую вернула наша функция, вызывается при откате: обнуляем реф.', code: `useGSAP(() => {
  tween.current = gsap.to(ref.current, { ...vars, paused: true });
  return () => { tween.current = null; };
}, { dependencies: deps, revertOnUpdate: true });` },
      { title: 'Стабильные методы', text: 'Объект методов создаём один раз и кладём в реф. Методы не держат сам твин — они каждый раз читают `tween.current`, поэтому после пересоздания работают с новым твином.' },
      { title: 'Безопасность после ухода', text: 'После размонтирования `tween.current === null`, и обёртка `withTween` просто ничего не делает. Это закрывает ошибку «клик пришёл, когда компонента уже нет».' },
      { title: 'toggle на числах', text: 'progress 0, не назад → play. Идёт вперёд (progress 0.4) → reverse. Идёт назад → play. В конце (progress 1, не назад) → reverse.' },
    ],
    mistakes: [
      'Без `revertOnUpdate` при смене `deps` старый твин остаётся в контексте: на элементе станет два твина, и они будут спорить за `x`.',
      'Хранить твин в `useState`: пересоздание твина вызовет лишний рендер, а методы будут видеть устаревшее значение из замыкания.',
      'Создавать методы прямо в теле хука без рефа: каждый рендер даёт новые функции, `memo` и зависимости эффектов срабатывают зря.',
      'Вызывать `gsap.to` в теле хука, а не в эффекте: твин создаётся на каждом рендере, и при первом рендере `ref.current` ещё пуст.',
    ],
  },
  hints: [
    'Твин держите в `useRef`, создавайте внутри `useGSAP` с `paused: true`.',
    'Нужны `{ dependencies: deps, revertOnUpdate: true }`: смена deps должна откатывать старый твин.',
    'Методы создайте один раз (реф или `useState(() => ...)`), внутри читайте `tween.current` и проверяйте на null.',
  ],
});

export const reactDemo = playground({
  id: 'gsap-react-demo',
  env: 'react',
  title: 'Утечка и залипание: useEffect против useGSAP',
  code: `
import { StrictMode, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

// Слева — бесконечное вращение в useEffect без очистки. Справа — то же в useGSAP.
// data: 'leak' / 'clean' — метка, по которой мы считаем живые твины в глобальном таймлайне.
function Leaky() {
  const ref = useRef(null);
  useEffect(() => {
    gsap.to(ref.current, { rotation: 360, duration: 2, repeat: -1, ease: 'none', data: 'leak' });
  }, []);
  return <div ref={ref} style={square('#f4a3a3')}>useEffect</div>;
}

function Clean() {
  const ref = useRef(null);
  useGSAP(() => {
    gsap.to(ref.current, { rotation: 360, duration: 2, repeat: -1, ease: 'none', data: 'clean' });
  });
  return <div ref={ref} style={square('#a3d9a5')}>useGSAP</div>;
}

// Выезд слева через from. Обёрнуты в StrictMode: эффект выполняется дважды.
function FromEffect() {
  const ref = useRef(null);
  useEffect(() => {
    gsap.from(ref.current, { x: -120, duration: 0.6, ease: 'power2.out' });
  }, []);
  return <div ref={ref} style={square('#f4a3a3')}>from в useEffect</div>;
}

function FromGSAP() {
  const ref = useRef(null);
  useGSAP(() => {
    gsap.from(ref.current, { x: -120, duration: 0.6, ease: 'power2.out' });
  });
  return <div ref={ref} style={square('#a3d9a5')}>from в useGSAP</div>;
}

function square(bg) {
  return { width: 110, height: 70, background: bg, borderRadius: 8, display: 'grid', placeItems: 'center', fontSize: 13, color: '#222' };
}

export default function App() {
  const [key, setKey] = useState(0);
  const [count, setCount] = useState({ leak: 0, clean: 0 });
  // Вложенный StrictMode в React 19 не удваивает эффекты при самом первом рендере приложения,
  // только у того, что смонтировано позже. Поэтому нижний ряд появляется вторым рендером.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // Раз в 0.2 с считаем живые твины по меткам
  useEffect(() => {
    const id = setInterval(() => {
      const all = gsap.globalTimeline.getChildren(true, true, false);
      setCount({
        leak: all.filter((t) => t.data === 'leak').length,
        clean: all.filter((t) => t.data === 'clean').length,
      });
    }, 200);
    return () => clearInterval(id);
  }, []);

  const row = { display: 'flex', gap: 24, alignItems: 'center', margin: '12px 0' };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <button onClick={() => setKey(key + 1)}>Смонтировать заново (раз: {key})</button>
      <p>Живых вращений: useEffect — <b>{count.leak}</b>, useGSAP — <b>{count.clean}</b></p>
      <div style={row} key={'spin' + key}>
        <Leaky />
        <Clean />
      </div>
      <p>Под StrictMode (эффект дважды):</p>
      {ready && (
        <StrictMode key={'from' + key}>
          <div style={row}>
            <FromEffect />
            <FromGSAP />
          </div>
        </StrictMode>
      )}
    </div>
  );
}
`,
});
