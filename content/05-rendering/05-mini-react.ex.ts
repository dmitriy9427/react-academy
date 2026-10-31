import { exercise } from '../../src/data/types';

const CREATE_ELEMENT = `
function createTextElement(text) {
  return { type: 'TEXT_ELEMENT', props: { nodeValue: String(text), children: [] } };
}

function createElement(type, props, ...children) {
  return {
    type,
    props: {
      ...props,
      children: children
        .flat()
        .filter((child) => child !== null && child !== undefined && typeof child !== 'boolean')
        .map((child) => (typeof child === 'object' ? child : createTextElement(child))),
    },
  };
}
`;

const SET_PROP = `
const isEvent = (name) => name.startsWith('on');
const eventName = (name) => name.slice(2).toLowerCase();

function setProp(dom, name, value) {
  if (name === 'children') return;
  if (isEvent(name)) dom.addEventListener(eventName(name), value);
  else if (name === 'style') Object.assign(dom.style, value);
  else if (name in dom) dom[name] = value;
  else dom.setAttribute(name, value);
}

function createDom(vnode) {
  const dom = vnode.type === 'TEXT_ELEMENT' ? document.createTextNode('') : document.createElement(vnode.type);
  for (const [name, value] of Object.entries(vnode.props)) setProp(dom, name, value);
  vnode.props.children.forEach((child) => dom.appendChild(createDom(child)));
  return dom;
}
`;

export const createElementEx = exercise({
  id: 'create-element',
  title: 'Шаг 1: createElement',
  env: 'react',
  level: 'S+',
  starter: `
// createElement(type, props, ...children) — то, во что компилируется JSX.
// Верни { type, props: { ...props, children: [...] } }.
// - примитивные дети (строки, числа) превращай в { type: 'TEXT_ELEMENT', props: { nodeValue: String(x), children: [] } }
// - вложенные массивы детей разворачивай (как при {list.map(...)})
// - null, undefined, true, false — выбрасывай (их React не рисует)
function createElement(type, props, ...children) {
  return { type, props };
}
`,
  solution: CREATE_ELEMENT,
  tests: `
const text = (v) => ({ type: 'TEXT_ELEMENT', props: { nodeValue: v, children: [] } });

it('элемент без детей', () => {
  expect(createElement('div', { id: 'a' })).toEqual({ type: 'div', props: { id: 'a', children: [] } });
});
it('props может быть null', () => {
  expect(createElement('br', null)).toEqual({ type: 'br', props: { children: [] } });
});
it('текстовые и числовые дети', () => {
  expect(createElement('p', null, 'Счёт: ', 5)).toEqual({ type: 'p', props: { children: [text('Счёт: '), text('5')] } });
});
it('вложенные элементы и массивы', () => {
  const el = createElement('ul', null, [createElement('li', null, 'a'), createElement('li', null, 'b')]);
  expect(el.props.children.map((c) => c.type)).toEqual(['li', 'li']);
});
it('условные значения выбрасываются, а 0 — нет', () => {
  const el = createElement('div', null, false, null, undefined, true, 0, 'ok');
  expect(el.props.children).toEqual([text('0'), text('ok')]);
});
`,
  hints: ['`children.flat()` разворачивает массивы.', 'Отфильтруй `null`, `undefined` и булевы, а примитивы оберни в TEXT_ELEMENT.'],
});

export const renderEx = exercise({
  id: 'mini-render',
  title: 'Шаг 2: render в настоящий DOM',
  env: 'react',
  level: 'S+',
  starter: `${CREATE_ELEMENT}
// render(vnode, container) создаёт DOM по дереву и добавляет в container.
// - TEXT_ELEMENT → document.createTextNode(nodeValue)
// - пропсы on* (onClick) → addEventListener('click', ...)
// - style — объект → Object.assign(dom.style, style)
// - остальные: если свойство есть у DOM-узла (className, value, id) — dom[name] = value, иначе setAttribute
function render(vnode, container) {
  // твой код
}
`,
  solution: `${CREATE_ELEMENT}${SET_PROP}
function render(vnode, container) {
  container.appendChild(createDom(vnode));
}
`,
  tests: `
it('рендерит дерево', () => {
  const root = document.createElement('div');
  render(createElement('section', { className: 'card' }, createElement('h2', null, 'Привет'), 'текст'), root);
  expect(root.innerHTML).toBe('<section class="card"><h2>Привет</h2>текст</section>');
});
it('атрибуты и стили', () => {
  const root = document.createElement('div');
  render(createElement('div', { 'data-id': '7', style: { color: 'red' } }), root);
  const div = root.firstChild;
  expect(div.getAttribute('data-id')).toBe('7');
  expect(div.style.color).toBe('red');
});
it('обработчики событий', () => {
  const root = document.createElement('div');
  const onClick = vi.fn();
  render(createElement('button', { onClick }, 'Жми'), root);
  root.querySelector('button').click();
  expect(onClick).toHaveBeenCalledTimes(1);
});
`,
  hints: [
    'Рекурсия: создай узел, выставь пропсы, затем для каждого ребёнка создай его DOM и `appendChild`.',
    'Пропуск `children` при выставлении пропсов обязателен — это не атрибут.',
  ],
});

export const patchEx = exercise({
  id: 'mini-patch',
  title: 'Шаг 3: reconciliation — patch',
  env: 'react',
  level: 'S+',
  starter: `${CREATE_ELEMENT}${SET_PROP}
// patch(parent, oldVNode, newVNode, index = 0) обновляет DOM минимальными изменениями.
// parent.childNodes[index] — DOM-узел, соответствующий oldVNode.
// - старого нет → создать и вставить
// - нового нет → удалить узел
// - разные type → заменить узел целиком
// - текст изменился → обновить nodeValue (не пересоздавать!)
// - тот же тип → обновить пропсы (удалить старые обработчики, выставить новые значения)
//   и рекурсивно пропатчить детей по индексу
function patch(parent, oldVNode, newVNode, index = 0) {
  // заглушка: просто пересоздаёт всё
  const dom = parent.childNodes[index];
  const fresh = newVNode ? createDom(newVNode) : null;
  if (dom && fresh) parent.replaceChild(fresh, dom);
  else if (fresh) parent.appendChild(fresh);
  else if (dom) parent.removeChild(dom);
}
`,
  solution: `${CREATE_ELEMENT}${SET_PROP}
function removeProp(dom, name, value) {
  if (name === 'children') return;
  if (isEvent(name)) dom.removeEventListener(eventName(name), value);
  else if (name === 'style') dom.removeAttribute('style');
  else if (name in dom) dom[name] = '';
  else dom.removeAttribute(name);
}

function updateProps(dom, oldProps, newProps) {
  for (const [name, value] of Object.entries(oldProps)) {
    if (!(name in newProps) || (isEvent(name) && value !== newProps[name])) removeProp(dom, name, value);
  }
  for (const [name, value] of Object.entries(newProps)) {
    if (oldProps[name] !== value) setProp(dom, name, value);
  }
}

function patch(parent, oldVNode, newVNode, index = 0) {
  const dom = parent.childNodes[index];

  if (!oldVNode) {
    parent.appendChild(createDom(newVNode));
  } else if (!newVNode) {
    parent.removeChild(dom);
  } else if (oldVNode.type !== newVNode.type) {
    parent.replaceChild(createDom(newVNode), dom);
  } else if (newVNode.type === 'TEXT_ELEMENT') {
    if (oldVNode.props.nodeValue !== newVNode.props.nodeValue) dom.nodeValue = newVNode.props.nodeValue;
  } else {
    updateProps(dom, oldVNode.props, newVNode.props);
    const oldChildren = oldVNode.props.children;
    const newChildren = newVNode.props.children;
    // удаляем с конца, чтобы индексы оставшихся не сдвигались
    for (let i = Math.max(oldChildren.length, newChildren.length) - 1; i >= 0; i--) {
      patch(dom, oldChildren[i], newChildren[i], i);
    }
  }
}
`,
  tests: `
function mount(vnode) {
  const root = document.createElement('div');
  root.appendChild(createDom(vnode));
  return root;
}

it('тот же тип — тот же DOM-узел', () => {
  const a = createElement('p', { className: 'x' }, 'один');
  const root = mount(a);
  const node = root.firstChild;
  patch(root, a, createElement('p', { className: 'y' }, 'два'));
  expect(root.firstChild).toBe(node);
  expect(root.innerHTML).toBe('<p class="y">два</p>');
});
it('текст обновляется, а не пересоздаётся', () => {
  const a = createElement('p', null, 'один');
  const root = mount(a);
  const textNode = root.firstChild.firstChild;
  patch(root, a, createElement('p', null, 'два'));
  expect(root.firstChild.firstChild).toBe(textNode);
  expect(textNode.nodeValue).toBe('два');
});
it('другой тип — замена', () => {
  const a = createElement('p', null, 'x');
  const root = mount(a);
  patch(root, a, createElement('h1', null, 'x'));
  expect(root.innerHTML).toBe('<h1>x</h1>');
});
it('добавление и удаление детей', () => {
  const a = createElement('ul', null, createElement('li', null, '1'), createElement('li', null, '2'), createElement('li', null, '3'));
  const root = mount(a);
  const b = createElement('ul', null, createElement('li', null, '1'));
  patch(root, a, b);
  expect(root.innerHTML).toBe('<ul><li>1</li></ul>');
  patch(root, b, createElement('ul', null, createElement('li', null, '1'), createElement('li', null, 'new')));
  expect(root.innerHTML).toBe('<ul><li>1</li><li>new</li></ul>');
});
it('старый обработчик снимается', () => {
  const first = vi.fn();
  const second = vi.fn();
  const a = createElement('button', { onClick: first }, 'go');
  const root = mount(a);
  patch(root, a, createElement('button', { onClick: second }, 'go'));
  root.querySelector('button').click();
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});
`,
  hints: [
    'Разбери пять случаев по порядку: нет старого, нет нового, разные типы, текст, одинаковые элементы.',
    'Для одинаковых элементов: снять старые обработчики (`removeEventListener` со старой функцией), выставить изменившиеся пропсы, затем рекурсия по детям с индексом.',
    'Детей обходи **с конца**: если удалить узел с начала, индексы остальных сдвинутся.',
  ],
});
