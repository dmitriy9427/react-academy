import { exercise, quiz } from '../../src/data/types';

export const tabs = exercise({
  id: 'compound-tabs',
  title: 'Compound Tabs на контексте',
  env: 'react',
  level: 'S',
  starter: `
import { createContext, useContext, useId, useState } from 'react';

// <Tabs defaultValue="a"> или <Tabs value={v} onValueChange={setV}>
//   <Tabs.List>                         role="tablist"
//     <Tabs.Tab value="a">A</Tabs.Tab>  role="tab", aria-selected, aria-controls → id панели
//   </Tabs.List>
//   <Tabs.Panel value="a">…</Tabs.Panel> role="tabpanel", aria-labelledby → id вкладки, hidden, если не активна
// </Tabs>
// Части находят друг друга через контекст — обёртки между ними не мешают.
// Tabs.Tab или Tabs.Panel вне <Tabs> → Error с понятным текстом, где есть слово "Tabs".
const TabsContext = createContext(null);

function Tabs({ children }) {
  return <div>{children}</div>;
}
function List({ children }) {
  return <div>{children}</div>;
}
function Tab({ value, children }) {
  return <button>{children}</button>;
}
function Panel({ value, children }) {
  return <div>{children}</div>;
}

Tabs.List = List;
Tabs.Tab = Tab;
Tabs.Panel = Panel;
`,
  solution: `
import { createContext, useContext, useId, useState } from 'react';

const TabsContext = createContext(null);

function useTabs(part) {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(\`<Tabs.\${part}> должен быть внутри <Tabs>\`);
  return ctx;
}

function Tabs({ value, defaultValue, onValueChange, children }) {
  const [inner, setInner] = useState(defaultValue);
  const isControlled = value !== undefined;
  const active = isControlled ? value : inner;
  const baseId = useId();

  const select = (next) => {
    if (!isControlled) setInner(next);
    onValueChange?.(next);
  };

  return <TabsContext value={{ active, select, baseId }}>{children}</TabsContext>;
}

function List({ children }) {
  return <div role="tablist">{children}</div>;
}

function Tab({ value, children }) {
  const { active, select, baseId } = useTabs('Tab');
  return (
    <button
      type="button"
      role="tab"
      id={\`\${baseId}-tab-\${value}\`}
      aria-selected={active === value}
      aria-controls={\`\${baseId}-panel-\${value}\`}
      onClick={() => select(value)}
    >
      {children}
    </button>
  );
}

function Panel({ value, children }) {
  const { active, baseId } = useTabs('Panel');
  return (
    <div
      role="tabpanel"
      id={\`\${baseId}-panel-\${value}\`}
      aria-labelledby={\`\${baseId}-tab-\${value}\`}
      hidden={active !== value}
    >
      {children}
    </div>
  );
}

Tabs.List = List;
Tabs.Tab = Tab;
Tabs.Panel = Panel;
`,
  tests: `
function Demo(props) {
  return (
    <Tabs {...props}>
      <Tabs.List>
        <Tabs.Tab value="a">Профиль</Tabs.Tab>
        <span className="tooltip">
          <Tabs.Tab value="b">Настройки</Tabs.Tab>
        </span>
      </Tabs.List>
      <Tabs.Panel value="a">Панель профиля</Tabs.Panel>
      <Tabs.Panel value="b">Панель настроек</Tabs.Panel>
    </Tabs>
  );
}

it('роли и начальная вкладка', () => {
  render(<Demo defaultValue="a" />);
  expect(screen.getByRole('tablist')).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Профиль' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tab', { name: 'Настройки' })).toHaveAttribute('aria-selected', 'false');
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Панель профиля');
});
it('клик переключает вкладку, даже если Tab обёрнут', async () => {
  render(<Demo defaultValue="a" />);
  await userEvent.setup().click(screen.getByRole('tab', { name: 'Настройки' }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Панель настроек');
  expect(screen.getByRole('tab', { name: 'Настройки' })).toHaveAttribute('aria-selected', 'true');
});
it('вкладка и панель связаны id', () => {
  render(<Demo defaultValue="a" />);
  const tab = screen.getByRole('tab', { name: 'Профиль' });
  const panel = screen.getByRole('tabpanel');
  expect(tab.getAttribute('aria-controls')).toBe(panel.id);
  expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
  expect(panel.id).not.toBe('');
});
it('контролируемый режим', async () => {
  const onValueChange = vi.fn();
  render(<Demo value="a" onValueChange={onValueChange} />);
  await userEvent.setup().click(screen.getByRole('tab', { name: 'Настройки' }));
  expect(onValueChange).toHaveBeenCalledWith('b');
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Панель профиля');
});
it('Tab вне Tabs — понятная ошибка', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Tabs.Tab value="x">X</Tabs.Tab>)).toThrow(/Tabs/);
  spy.mockRestore();
});
`,
  walkthrough: {
    steps: [
      { title: "Общий контекст", text: "Части (Tab, Panel) должны знать активную вкладку и уметь её менять. Tabs хранит значение и кладёт в контекст всё нужное: активное значение, функцию выбора и базовый id.", code: `return <TabsContext value={{ active, select, baseId }}>{children}</TabsContext>;` },
      { title: "Оба режима", text: "Как в прошлом уроке: есть `value` — значение у родителя, иначе — своё, из `defaultValue`. `select` меняет свой state только без родителя и всегда сообщает `onValueChange`.", code: `const active = isControlled ? value : inner;
const select = (next) => {
  if (!isControlled) setInner(next);
  onValueChange?.(next);
};` },
      { title: "Хук с понятной ошибкой", text: "Значение контекста по умолчанию — `null`. Если Tab оказался вне Tabs, `useContext` вернёт null. Вместо загадочного «cannot read property of null» бросаем ошибку, где сказано, что делать.", code: `function useTabs(part) {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(\`<Tabs.\${part}> должен быть внутри <Tabs>\`);
  return ctx;
}` },
      { title: "ARIA-связи", text: "Скринридер должен понимать: это вкладка, она выбрана, и она управляет такой-то панелью. Id строим из `useId()` и value — так вкладка и панель находят друг друга.", code: `id={\`\${baseId}-tab-\${value}\`}
aria-selected={active === value}
aria-controls={\`\${baseId}-panel-\${value}\`}` },
      { title: "Неактивные панели", text: "Атрибут `hidden` прячет панель и визуально, и для скринридера. Поэтому `getByRole('tabpanel')` в тестах находит только видимую.", code: `<div role="tabpanel" hidden={active !== value}>` },
    ],
    mistakes: [
      "Счётчик для id вместо `useId` — id расходятся между сервером и клиентом.",
      "`display: none` через style вместо `hidden` — работает, но теряется смысл: hidden — семантический атрибут.",
      "`Children.map` + `cloneElement` — ломается от обёртки `<span>` вокруг вкладки.",
    ],
  },
  hints: [
    'Tabs хранит активное значение (как useControllableState) и кладёт в контекст `{ active, select, baseId }`.',
    'Tab и Panel читают контекст. Кастомный хук `useTabs()` бросает ошибку, если контекста нет (значение по умолчанию — null).',
    'id: `useId()` один раз в Tabs, а id вкладки и панели строятся из него и value — так они связаны друг с другом.',
  ],
});

export const disclosure = exercise({
  id: 'headless-disclosure',
  title: 'Headless useDisclosure: prop getters и state reducer',
  env: 'react',
  level: 'S',
  starter: `
import { useId, useReducer } from 'react';

// useDisclosure({ defaultOpen = false, stateReducer }) →
//   { isOpen, open, close, toggle, getToggleProps(props), getPanelProps(props) }
//
// getToggleProps(props) → { type: 'button', 'aria-expanded', 'aria-controls', onClick, ...остальные props }
//   onClick сначала вызывает props.onClick(e); если тот вызвал e.preventDefault() — не переключаем
// getPanelProps(props) → { id, hidden: !isOpen, ...props }
//
// Действия: { type: 'toggle' | 'open' | 'close' }.
// stateReducer(state, { ...action, changes }) → новый state, где changes — что сделал бы редьюсер по умолчанию.
// По умолчанию stateReducer = (state, action) => action.changes.
function useDisclosure({ defaultOpen = false, stateReducer } = {}) {
  const [isOpen, setOpen] = useReducer((s) => !s, defaultOpen);
  return {
    isOpen,
    open() {},
    close() {},
    toggle: setOpen,
    getToggleProps: (props) => ({ onClick: setOpen, ...props }),
    getPanelProps: (props) => ({ hidden: !isOpen, ...props }),
  };
}
`,
  solution: `
import { useId, useReducer } from 'react';

function disclosureReducer(state, action) {
  switch (action.type) {
    case 'toggle':
      return { ...state, isOpen: !state.isOpen };
    case 'open':
      return { ...state, isOpen: true };
    case 'close':
      return { ...state, isOpen: false };
    default:
      throw new Error('Неизвестное действие ' + action.type);
  }
}

const takeChanges = (state, action) => action.changes;

function useDisclosure({ defaultOpen = false, stateReducer = takeChanges } = {}) {
  const [{ isOpen }, dispatch] = useReducer(
    (state, action) => stateReducer(state, { ...action, changes: disclosureReducer(state, action) }),
    { isOpen: defaultOpen },
  );
  const panelId = useId();

  const toggle = () => dispatch({ type: 'toggle' });

  return {
    isOpen,
    open: () => dispatch({ type: 'open' }),
    close: () => dispatch({ type: 'close' }),
    toggle,
    getToggleProps: ({ onClick, ...props } = {}) => ({
      type: 'button',
      'aria-expanded': isOpen,
      'aria-controls': panelId,
      onClick: (e) => {
        onClick?.(e);
        if (!e.defaultPrevented) toggle();
      },
      ...props,
    }),
    getPanelProps: (props = {}) => ({ id: panelId, hidden: !isOpen, ...props }),
  };
}
`,
  tests: `
function Faq({ options, onClick, label }) {
  const d = useDisclosure(options);
  return (
    <>
      <button {...d.getToggleProps({ onClick, 'data-label': label })}>Вопрос</button>
      <div {...d.getPanelProps({ className: 'answer' })}>Ответ</div>
      <button onClick={d.close}>Закрыть</button>
      <button onClick={d.open}>Открыть</button>
    </>
  );
}
const toggleBtn = () => screen.getByRole('button', { name: 'Вопрос' });
const panel = () => screen.getByText('Ответ');

it('переключение и aria-expanded', async () => {
  const user = userEvent.setup();
  render(<Faq />);
  expect(toggleBtn()).toHaveAttribute('aria-expanded', 'false');
  expect(panel().hidden).toBe(true);
  await user.click(toggleBtn());
  expect(toggleBtn()).toHaveAttribute('aria-expanded', 'true');
  expect(panel().hidden).toBe(false);
});
it('aria-controls указывает на панель, лишние props проходят', () => {
  render(<Faq label="faq-1" />);
  expect(panel().id).not.toBe('');
  expect(toggleBtn()).toHaveAttribute('aria-controls', panel().id);
  expect(toggleBtn()).toHaveAttribute('data-label', 'faq-1');
  expect(toggleBtn()).toHaveAttribute('type', 'button');
  expect(panel()).toHaveClass('answer');
});
it('onClick пользователя вызывается и может отменить переключение', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  const { unmount } = render(<Faq onClick={onClick} />);
  await user.click(toggleBtn());
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(panel().hidden).toBe(false);
  unmount();
  render(<Faq onClick={(e) => e.preventDefault()} />);
  await user.click(toggleBtn());
  expect(panel().hidden).toBe(true);
});
it('stateReducer меняет поведение без правки хука', async () => {
  const user = userEvent.setup();
  // открыть можно, закрыть кликом по вопросу — нельзя, только кнопкой «Закрыть»
  const stateReducer = vi.fn((state, action) => (action.type === 'toggle' && state.isOpen ? state : action.changes));
  render(<Faq options={{ stateReducer }} />);
  await user.click(toggleBtn());
  await user.click(toggleBtn());
  expect(panel().hidden).toBe(false);
  expect(stateReducer).toHaveBeenCalledWith({ isOpen: true }, { type: 'toggle', changes: { isOpen: false } });
  await user.click(screen.getByRole('button', { name: 'Закрыть' }));
  expect(panel().hidden).toBe(true);
});
it('defaultOpen', () => {
  render(<Faq options={{ defaultOpen: true }} />);
  expect(panel().hidden).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: "Обычный редьюсер", text: "Сначала описываем, что делает каждое действие по умолчанию. Это чистая функция без хитростей.", code: `case 'toggle': return { ...state, isOpen: !state.isOpen };
case 'open':   return { ...state, isOpen: true };
case 'close':  return { ...state, isOpen: false };` },
      { title: "Даём пользователю последнее слово", text: "Наш редьюсер считает `changes` — что сделал бы он сам. Затем отдаём решение `stateReducer` пользователя. По умолчанию тот просто принимает changes.", code: `useReducer(
  (state, action) => stateReducer(state, { ...action, changes: disclosureReducer(state, action) }),
  { isOpen: defaultOpen },
)` },
      { title: "Склеиваем onClick", text: "Если просто разложить `{...props}`, onClick пользователя заменит наш, и кнопка перестанет работать. Поэтому достаём onClick отдельно и создаём свой, который вызывает оба.", code: `getToggleProps: ({ onClick, ...props } = {}) => ({
  onClick: (e) => {
    onClick?.(e);
    if (!e.defaultPrevented) toggle();
  },
  ...props,
})` },
      { title: "Отмена через preventDefault", text: "Пользователь хука может запретить переключение, вызвав `e.preventDefault()` в своём обработчике. Мы проверяем `e.defaultPrevented` — стандартный флаг события, есть и у синтетических событий React." },
      { title: "ARIA из коробки", text: "Getter сам добавляет `aria-expanded` и `aria-controls`, а панель получает тот же id. Пользователь хука не может это забыть.", code: `'aria-expanded': isOpen,
'aria-controls': panelId,
// панель
{ id: panelId, hidden: !isOpen, ...props }` },
    ],
    mistakes: [
      "`{ ...props, onClick }` в другом порядке — затирается то наш, то пользовательский обработчик.",
      "Вызывать stateReducer только для toggle — пользователь должен видеть все действия, иначе open/close нельзя переопределить.",
    ],
  },
  hints: [
    'State — объект `{ isOpen }`, useReducer. Обёртка-редьюсер считает `changes` обычным редьюсером и отдаёт решение `stateReducer`.',
    'В getToggleProps вытащи onClick из props отдельно: `({ onClick, ...props } = {})`, а свой onClick собери из двух.',
    '`e.defaultPrevented` — стандартный флаг DOM-события, у синтетического события React он тоже есть.',
  ],
});

export const headlessQuiz = quiz({
  id: 'headless-vs-compound',
  level: 'M',
  question: 'Дизайнер просит вкладки, где заголовки — карточки с картинками, а панели открываются в модалке. Что выбрать?',
  options: [
    {
      text: 'Headless-хук (useTabs) — логика и ARIA без разметки, разметку пишешь сам',
      correct: true,
      explain: 'Headless отдаёт состояние и prop getters, но не навязывает DOM. Compound-компонент удобнее, когда структура стандартная, но он сам решает, какие теги рендерить.',
    },
    { text: 'Скопировать компонент Tabs и переписать', explain: 'Тогда исправления в библиотеке до копии не дойдут.' },
    { text: 'Добавить в Tabs props renderTab, renderPanel, panelInModal, tabImage…', explain: 'Это «апокалипсис пропсов»: каждый новый случай — ещё один флаг. Именно эту проблему решают inversion of control и headless.' },
  ],
});
