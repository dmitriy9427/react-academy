import { exercise, quiz } from '../../src/data/types';

export const slot = exercise({
  id: 'slot-as-child',
  title: 'Slot и asChild как в Radix',
  env: 'react',
  level: 'S+',
  starter: `
import { Children, cloneElement, isValidElement } from 'react';

// <Slot {...slotProps}>{единственный элемент}</Slot> рендерит ребёнка, слив в него свои props:
// - className — склеить через пробел: "slot child"
// - style — объединить, при конфликте побеждает ребёнок
// - обработчики on* — вызвать оба: сначала ребёнка, потом Slot
// - ref — оба ref получают DOM-узел (в React 19 ref — обычный prop)
// - остальные props — побеждает ребёнок
// Button({ asChild }) — при asChild рендерит Slot вместо <button>.
function Slot({ children, ...slotProps }) {
  return cloneElement(children, slotProps);
}

function Button({ asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp {...props} />;
}
`,
  solution: `
import { Children, cloneElement, isValidElement } from 'react';

function setRef(ref, node) {
  if (typeof ref === 'function') ref(node);
  else if (ref) ref.current = node;
}

function mergeProps(slotProps, childProps) {
  const merged = { ...slotProps, ...childProps };
  for (const key of Object.keys(childProps)) {
    const s = slotProps[key];
    const c = childProps[key];
    if (s === undefined) continue;
    if (/^on[A-Z]/.test(key) && typeof s === 'function' && typeof c === 'function') {
      merged[key] = (...args) => {
        c(...args);
        s(...args);
      };
    } else if (key === 'className') {
      merged[key] = [s, c].filter(Boolean).join(' ');
    } else if (key === 'style') {
      merged[key] = { ...s, ...c };
    } else if (key === 'ref') {
      merged[key] = (node) => {
        setRef(s, node);
        setRef(c, node);
      };
    }
  }
  return merged;
}

function Slot({ children, ...slotProps }) {
  const child = Children.only(children);
  if (!isValidElement(child)) return null;
  return cloneElement(child, mergeProps(slotProps, child.props));
}

function Button({ asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp {...props} />;
}
`,
  tests: `
it('без asChild — обычная кнопка', () => {
  render(<Button className="btn">Ок</Button>);
  expect(screen.getByRole('button', { name: 'Ок' })).toHaveClass('btn');
});
it('asChild рендерит ребёнка вместо button', () => {
  render(
    <Button asChild className="btn">
      <a href="/docs">Документация</a>
    </Button>,
  );
  expect(screen.queryByRole('button')).toBeNull();
  const link = screen.getByRole('link', { name: 'Документация' });
  expect(link).toHaveAttribute('href', '/docs');
});
it('className склеиваются, style объединяется', () => {
  render(
    <Button asChild className="btn" style={{ color: 'red', padding: '4px' }}>
      <a href="/" className="link" style={{ color: 'blue' }}>
        Ссылка
      </a>
    </Button>,
  );
  const link = screen.getByRole('link');
  expect(link.className).toBe('btn link');
  expect(link.style.color).toBe('blue');
  expect(link.style.padding).toBe('4px');
});
it('обработчики: оба, сначала ребёнка', async () => {
  const calls = [];
  render(
    <Button asChild onClick={() => calls.push('slot')}>
      <a href="#x" onClick={(e) => { e.preventDefault(); calls.push('child'); }}>
        Ссылка
      </a>
    </Button>,
  );
  await userEvent.setup().click(screen.getByRole('link'));
  expect(calls).toEqual(['child', 'slot']);
});
it('обычные props: побеждает ребёнок', () => {
  render(
    <Button asChild title="из Slot" data-variant="primary">
      <a href="/" title="из ребёнка">Ссылка</a>
    </Button>,
  );
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('title', 'из ребёнка');
  expect(link).toHaveAttribute('data-variant', 'primary');
});
it('оба ref получают узел', () => {
  const slotRef = { current: null };
  const childRef = vi.fn();
  render(
    <Button asChild ref={slotRef}>
      <a href="/" ref={childRef}>Ссылка</a>
    </Button>,
  );
  const link = screen.getByRole('link');
  expect(slotRef.current).toBe(link);
  expect(childRef).toHaveBeenCalledWith(link);
});
`,
  walkthrough: {
    steps: [
      { title: "Берём единственного ребёнка", text: "Slot не создаёт свой тег: он берёт ребёнка и клонирует его с нашими props. `Children.only` бросит понятную ошибку, если ребёнок не один.", code: `const child = Children.only(children);
return cloneElement(child, mergeProps(slotProps, child.props));` },
      { title: "База слияния: ребёнок побеждает", text: "Начинаем с обычного объединения, где props ребёнка идут вторыми. Для `href`, `title` и подобных этого достаточно.", code: `const merged = { ...slotProps, ...childProps };` },
      { title: "Особые props", text: "Проходим по props ребёнка: если такой же prop есть у Slot, решаем по правилам. Классы склеиваем, стили объединяем.", code: `if (key === 'className') merged[key] = [s, c].filter(Boolean).join(' ');
else if (key === 'style') merged[key] = { ...s, ...c };` },
      { title: "Обработчики: оба", text: "Ключ вида `onClick`, `onKeyDown` — обработчик. Если функция есть у обоих, создаём одну, которая вызывает сначала ребёнка, потом Slot.", code: `if (/^on[A-Z]/.test(key) && typeof s === 'function' && typeof c === 'function') {
  merged[key] = (...args) => { c(...args); s(...args); };
}` },
      { title: "Два ref на один узел", text: "В React 19 ref — обычный prop. Создаём функцию-ref, которая отдаёт DOM-узел обоим: функцию вызывает, объекту присваивает `.current`.", code: `merged.ref = (node) => {
  setRef(s, node);
  setRef(c, node);
};` },
    ],
    mistakes: [
      "`cloneElement(child, slotProps)` — props Slot затирают props ребёнка, и его className и onClick теряются.",
      "Склеивать обработчики, когда у одного из сторон его нет — получится вызов undefined.",
      "Забыть ref ребёнка — его собственный ref перестанет получать узел.",
    ],
  },
  hints: [
    'Props ребёнка — `child.props`. Начни с `{ ...slotProps, ...childProps }` (ребёнок побеждает), потом пройди по особым ключам.',
    'Обработчик — ключ вида `/^on[A-Z]/`, когда функции есть у обоих: оберни в одну, вызывающую `c(...args)`, потом `s(...args)`.',
    'ref в React 19 лежит в `child.props.ref`. Склей два ref в функцию-ref: для функции вызови её, для объекта присвой `.current`.',
  ],
});

export const hocQuiz = quiz({
  id: 'hoc-in-render',
  level: 'S',
  question: 'Что не так с этим кодом?',
  code: `function Page({ user }) {
  const SecureForm = withAuth(Form);
  return <SecureForm user={user} />;
}`,
  options: [
    {
      text: 'Каждый рендер Page создаёт новый тип компонента — React размонтирует Form и создаёт заново, state и фокус теряются',
      correct: true,
      explain: 'Сравнение типов при сверке — по ссылке. `withAuth(Form)` возвращает новую функцию каждый раз, и для React это другой компонент. HOC применяют один раз на уровне модуля.',
    },
    { text: 'HOC нельзя вызывать с компонентом-функцией', explain: 'Можно: HOC — просто функция от компонента.' },
    { text: 'Ничего, это обычная мемоизация', explain: 'Мемоизации тут нет: результат не кэшируется.' },
  ],
});

export const reuseQuiz = quiz({
  id: 'reuse-patterns',
  level: 'M',
  question: 'Нужно переиспользовать логику «отслеживать размер элемента» в 10 компонентах. Что выбрать в 2026 году?',
  options: [
    { text: 'Кастомный хук useElementSize(ref)', correct: true, explain: 'Хуки заменили HOC и render props для переиспользования логики: нет лишних уровней в дереве, нет конфликтов имён props, всё явно в коде компонента.' },
    { text: 'HOC withSize(Component)', explain: 'Работает, но добавляет обёртку в дерево, прячет источник props и плохо типизируется. HOC остаются уместны для сквозных задач на уровне маршрутов или библиотек.' },
    { text: 'Render prop <Size>{(size) => …}</Size>', explain: 'Render props теперь нужны, когда компонент отдаёт управление разметкой (например, ячейка таблицы или виртуальный список), а не для логики.' },
  ],
});
