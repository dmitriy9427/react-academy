import { exercise, quiz } from '../../src/data/types';

export const renderToString = exercise({
  id: 'ssr-render-to-string',
  title: 'Свой renderToString: дерево элементов → HTML',
  level: 'S',
  starter: `
// Элемент — то, что вернул бы createElement: { type, props }, где props.children —
// один ребёнок или массив. type — строка ('div') или функция-компонент.
//
// renderToString(node) → строка HTML. Правила (как у React):
// 1. null, undefined, true, false → '' ; строка/число → экранированный текст.
// 2. Экранирование текста и значений атрибутов: & < > " '  →  &amp; &lt; &gt; &quot; &#x27;
// 3. Массив детей — подряд. Между двумя СОСЕДНИМИ текстовыми узлами вставь <!-- -->
//    (иначе браузер склеит их в один узел и гидратация не найдёт границу).
// 4. Функция-компонент → renderToString(type(props)).
// 5. Атрибуты в порядке props. Пропусти children, key, ref, обработчики on[A-Z]…,
//    функции, null/undefined. className → class, htmlFor → for.
//    true → name="" (но data-*/aria-* → "true"); false → не выводить (data-*/aria-* → "false").
// 6. style-объект → "font-size:12px;opacity:0.5": camelCase → kebab-case, числа (кроме 0)
//    получают px, кроме безразмерных: opacity, zIndex, flexGrow, flexShrink, lineHeight,
//    fontWeight, order. null/''/undefined пропускаются, '--custom' — как есть.
// 7. dangerouslySetInnerHTML: { __html } — вставить как есть, без экранирования.
// 8. Пустые элементы (img, br, hr, input, meta, link, area, base, col, embed, source, track, wbr)
//    → <img src="a.png"/> без закрывающего тега и без детей.
function renderToString(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(renderToString).join('');
  const { children, ...rest } = node.props || {};
  const attrs = Object.entries(rest).map(([k, v]) => ' ' + k + '="' + v + '"').join('');
  return '<' + node.type + attrs + '>' + renderToString(children) + '</' + node.type + '>';
}
`,
  solution: `
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const UNITLESS = new Set(['opacity', 'zIndex', 'flexGrow', 'flexShrink', 'lineHeight', 'fontWeight', 'order']);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' };
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

function styleToString(style) {
  return Object.entries(style)
    .filter(([, v]) => v != null && v !== '' && typeof v !== 'boolean')
    .map(([k, v]) => {
      const name = k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
      const value = typeof v === 'number' && v !== 0 && !UNITLESS.has(k) ? v + 'px' : String(v);
      return name + ':' + value;
    })
    .join(';');
}

function renderAttrs(props) {
  let out = '';
  for (const [key, value] of Object.entries(props)) {
    if (key === 'children' || key === 'key' || key === 'ref' || key === 'dangerouslySetInnerHTML') continue;
    if (/^on[A-Z]/.test(key) || typeof value === 'function' || value == null) continue;
    const name = key === 'className' ? 'class' : key === 'htmlFor' ? 'for' : key;
    const dataOrAria = name.startsWith('data-') || name.startsWith('aria-');
    if (typeof value === 'boolean') {
      if (dataOrAria) out += ' ' + name + '="' + value + '"';
      else if (value) out += ' ' + name + '=""';
      continue;
    }
    if (key === 'style' && typeof value === 'object') {
      out += ' style="' + escape(styleToString(value)) + '"';
      continue;
    }
    out += ' ' + name + '="' + escape(value) + '"';
  }
  return out;
}

function renderChildren(children) {
  const list = Array.isArray(children) ? children.flat(Infinity) : [children];
  let html = '';
  let prevText = false;
  for (const child of list) {
    const isText = typeof child === 'string' || typeof child === 'number';
    if (isText && prevText) html += '<!-- -->';
    html += renderToString(child);
    if (child == null || typeof child === 'boolean') continue;
    prevText = isText;
  }
  return html;
}

function renderToString(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return escape(node);
  if (Array.isArray(node)) return renderChildren(node);
  const props = node.props || {};
  if (typeof node.type === 'function') return renderToString(node.type(props));
  const tag = node.type;
  const open = '<' + tag + renderAttrs(props);
  if (VOID.has(tag)) return open + '/>';
  const inner = props.dangerouslySetInnerHTML ? props.dangerouslySetInnerHTML.__html : renderChildren(props.children);
  return open + '>' + inner + '</' + tag + '>';
}
`,
  tests: `
const el = (type, props, ...children) => ({
  type,
  props: { ...props, ...(children.length ? { children: children.length === 1 ? children[0] : children } : {}) },
});

it('экранирует текст', () => {
  expect(renderToString(el('p', null, '<script>alert("x")</script> & it\\'s'))).toBe(
    '<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; it&#x27;s</p>',
  );
});
it('атрибуты: className, htmlFor, экранирование, обработчики пропускаются', () => {
  const html = renderToString(
    el('label', { className: 'field', htmlFor: 'q', title: 'a "b" <c>', onClick: () => {}, hidden: null }, 'Поиск'),
  );
  expect(html).toBe('<label class="field" for="q" title="a &quot;b&quot; &lt;c&gt;">Поиск</label>');
});
it('пустые элементы и булевы атрибуты', () => {
  expect(renderToString(el('img', { src: 'a.png', alt: '' }))).toBe('<img src="a.png" alt=""/>');
  expect(renderToString(el('input', { type: 'checkbox', disabled: true, checked: false }))).toBe(
    '<input type="checkbox" disabled=""/>',
  );
  expect(renderToString(el('div', { 'aria-hidden': true, 'data-open': false }, el('br')))).toBe(
    '<div aria-hidden="true" data-open="false"><br/></div>',
  );
});
it('style-объект → строка', () => {
  const style = { fontSize: 12, opacity: 0.5, marginTop: 0, backgroundColor: 'red', '--gap': '4px', zIndex: 2, color: null };
  expect(renderToString(el('div', { style }))).toBe(
    '<div style="font-size:12px;opacity:0.5;margin-top:0;background-color:red;--gap:4px;z-index:2"></div>',
  );
});
it('компоненты, массивы, null и false среди детей', () => {
  const Item = ({ text }) => el('li', null, text);
  const List = ({ items }) => el('ul', null, items.map((t) => el(Item, { text: t })), false, null);
  expect(renderToString(el(List, { items: ['а', 'б'] }))).toBe('<ul><li>а</li><li>б</li></ul>');
});
it('между соседними текстами — <!-- -->', () => {
  const name = 'Аня';
  expect(renderToString(el('p', null, 'Привет, ', name, '!'))).toBe('<p>Привет, <!-- -->Аня<!-- -->!</p>');
  expect(renderToString(el('span', null, 'Итого: ', 3))).toBe('<span>Итого: <!-- -->3</span>');
  expect(renderToString(el('p', null, 'a', el('b', null, 'b'), 'c'))).toBe('<p>a<b>b</b>c</p>');
});
it('dangerouslySetInnerHTML — без экранирования', () => {
  expect(renderToString(el('div', { dangerouslySetInnerHTML: { __html: '<em>ok</em>' } }))).toBe('<div><em>ok</em></div>');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сначала — листья',
        text: 'Рекурсия разбирает четыре вида узлов: «ничего» (`null`, `false`, `true`), текст, массив и элемент. Текст **всегда** экранируем: иначе строка из базы `<script>` станет кодом на странице (XSS).',
        code: `if (node == null || typeof node === 'boolean') return '';
if (typeof node === 'string' || typeof node === 'number') return escape(node);`,
      },
      {
        title: 'Компонент — это просто вызов функции',
        text: 'На сервере нет состояния и эффектов: компонент вызывается один раз, и мы рендерим то, что он вернул. Поэтому `useEffect` на сервере не выполняется никогда.',
        code: `if (typeof node.type === 'function') return renderToString(node.type(props));`,
      },
      {
        title: 'Атрибуты: имена из DOM, а не из JSX',
        text: '`className` → `class`, `htmlFor` → `for`. Обработчики и функции в HTML не попадают — они появятся только после гидратации. Значения тоже экранируем, иначе `"` закроет атрибут.',
        code: `const name = key === 'className' ? 'class' : key === 'htmlFor' ? 'for' : key;
out += ' ' + name + '="' + escape(value) + '"';`,
      },
      {
        title: 'style: kebab-case и px',
        text: 'Каждое свойство превращаем в `name:value`. Числа получают `px`, кроме безразмерных (`opacity`, `zIndex`…) и нуля.',
        code: `const name = k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const value = typeof v === 'number' && v !== 0 && !UNITLESS.has(k) ? v + 'px' : String(v);`,
      },
      {
        title: 'Граница между текстами',
        text: '`<p>Привет, {name}</p>` — это два текстовых узла. В HTML они склеятся в один, и при гидратации React не поймёт, где кончается первый. Поэтому между соседними текстами ставится комментарий `<!-- -->`.',
        code: `if (isText && prevText) html += '<!-- -->';`,
      },
    ],
    mistakes: [
      'Не экранировать текст или значения атрибутов — прямая дорога к XSS.',
      'Выводить `onClick="..."` или `[object Object]` для style.',
      'Писать `<img></img>` — у пустых элементов нет закрывающего тега.',
      'Ставить `<!-- -->` и между текстом и элементом — граница нужна только между двумя текстами.',
    ],
  },
  hints: [
    "Одна функция `escape` для текста и атрибутов: `s.replace(/[&<>\"']/g, c => ESC[c])`.",
    'Детей обходи циклом, запоминая, был ли предыдущий выведенный ребёнок текстом; `null`/`false` этот флаг не меняют.',
    'Для style: `Object.entries(style).filter(...)`, затем `.map(([k, v]) => name + ":" + value).join(";")`.',
  ],
});

export const findMismatch = exercise({
  id: 'ssr-find-mismatch',
  title: 'Проверка гидратации: найди первое расхождение',
  level: 'S',
  starter: `
// Клиентский рендер (vnode): строка/число — текст; { type: 'li', props: { className, children } } — элемент.
// Компоненты уже развёрнуты, остались только теги. children — один ребёнок или массив
// (массивы бывают вложенными; null/undefined/true/false — пропускаются).
//
// HTML с сервера (dom): { nodeType: 1, tagName: 'LI', attributes: { class: 'x' }, childNodes: [...] }
//                      { nodeType: 3, data: 'текст' }   { nodeType: 8 } — комментарий <!-- -->, игнорируй его.
//
// findMismatch(vnode, dom) → null, если всё совпало, иначе ПЕРВОЕ расхождение (обход в глубину:
// сам узел → его атрибуты → дети по порядку):
//   { path, reason, client, server }, path — индексы детей от корня ([] — корень, [1, 0] — …).
//   reason 'type'    — текст против элемента или разные теги; client/server: 'li' | '#text'
//   reason 'text'    — разный текст; client/server — сами строки
//   reason 'attr'    — + поле name; client/server — строки или null, если атрибута нет
//   reason 'missing' — у клиента есть ребёнок, которого нет на сервере; server: null
//   reason 'extra'   — на сервере лишний ребёнок; client: null
// Атрибуты: пропусти children, key, on[A-Z]…, suppressHydrationWarning. className → class.
//   null/undefined/false → атрибута быть не должно; true → должен быть ''; иначе String(value).
//   Потом проверь атрибуты сервера, которых нет в props (client: null). Порядок: сначала props.
// suppressHydrationWarning: true у элемента — не сравнивать ЕГО атрибуты и тексты ЕГО прямых детей
// (на один уровень, как в React). Теги и вложенные элементы сравниваются как обычно.
function findMismatch(vnode, dom, path = []) {
  if (typeof vnode === 'string') {
    return vnode === dom.data ? null : { path, reason: 'text', client: vnode, server: dom.data };
  }
  return null;
}
`,
  solution: `
const SKIP = new Set(['children', 'key', 'suppressHydrationWarning']);
const isText = (v) => typeof v === 'string' || typeof v === 'number';
const describeClient = (v) => (isText(v) ? '#text' : v.type);
const describeServer = (d) => (d.nodeType === 3 ? '#text' : d.tagName.toLowerCase());

function clientChildren(children) {
  const list = Array.isArray(children) ? children.flat(Infinity) : [children];
  return list.filter((c) => c != null && typeof c !== 'boolean');
}

function compareAttrs(props, attrs, path) {
  const seen = new Set();
  for (const [key, value] of Object.entries(props)) {
    if (SKIP.has(key) || /^on[A-Z]/.test(key)) continue;
    const name = key === 'className' ? 'class' : key;
    seen.add(name);
    const expected = value == null || value === false ? null : value === true ? '' : String(value);
    const actual = name in attrs ? attrs[name] : null;
    if (expected !== actual) return { path, reason: 'attr', name, client: expected, server: actual };
  }
  for (const name of Object.keys(attrs)) {
    if (!seen.has(name)) return { path, reason: 'attr', name, client: null, server: attrs[name] };
  }
  return null;
}

function findMismatch(vnode, dom, path = [], suppressText = false) {
  const kindDiffers = isText(vnode) !== (dom.nodeType === 3);
  if (kindDiffers || (!isText(vnode) && vnode.type !== dom.tagName.toLowerCase())) {
    return { path, reason: 'type', client: describeClient(vnode), server: describeServer(dom) };
  }
  if (isText(vnode)) {
    if (suppressText || String(vnode) === dom.data) return null;
    return { path, reason: 'text', client: String(vnode), server: dom.data };
  }

  const props = vnode.props || {};
  const suppress = props.suppressHydrationWarning === true;
  if (!suppress) {
    const attr = compareAttrs(props, dom.attributes || {}, path);
    if (attr) return attr;
  }

  const kids = clientChildren(props.children);
  const nodes = (dom.childNodes || []).filter((n) => n.nodeType !== 8);
  for (let i = 0; i < Math.max(kids.length, nodes.length); i++) {
    const childPath = [...path, i];
    if (i >= nodes.length) return { path: childPath, reason: 'missing', client: describeClient(kids[i]), server: null };
    if (i >= kids.length) return { path: childPath, reason: 'extra', client: null, server: describeServer(nodes[i]) };
    const found = findMismatch(kids[i], nodes[i], childPath, suppress);
    if (found) return found;
  }
  return null;
}
`,
  tests: `
const el = (type, props, ...children) => ({
  type,
  props: { ...props, ...(children.length ? { children: children.length === 1 ? children[0] : children } : {}) },
});
const t = (data) => ({ nodeType: 3, data });
const c = () => ({ nodeType: 8 });
const d = (tag, attributes, ...childNodes) => ({ nodeType: 1, tagName: tag.toUpperCase(), attributes: attributes || {}, childNodes });

it('совпадающие деревья → null (комментарии-разделители игнорируются)', () => {
  const v = el('p', { className: 'hi' }, 'Привет, ', 'Аня', el('b', null, '!'));
  const dom = d('p', { class: 'hi' }, t('Привет, '), c(), t('Аня'), d('b', null, t('!')));
  expect(findMismatch(v, dom)).toBe(null);
});
it('разный текст (время на сервере и на клиенте)', () => {
  const v = el('footer', null, el('span', null, 'Сейчас 12:01'));
  const dom = d('footer', null, d('span', null, t('Сейчас 12:00')));
  expect(findMismatch(v, dom)).toEqual({ path: [0, 0], reason: 'text', client: 'Сейчас 12:01', server: 'Сейчас 12:00' });
});
it('атрибут: разное значение и лишний атрибут на сервере', () => {
  const v = el('div', { className: 'dark', id: 'app' });
  expect(findMismatch(v, d('div', { class: 'light', id: 'app' }))).toEqual({
    path: [], reason: 'attr', name: 'class', client: 'dark', server: 'light',
  });
  expect(findMismatch(v, d('div', { class: 'dark', id: 'app', 'data-ext': '1' }))).toEqual({
    path: [], reason: 'attr', name: 'data-ext', client: null, server: '1',
  });
});
it('булевы атрибуты и обработчики', () => {
  const v = el('button', { disabled: true, hidden: false, onClick: () => {} }, 'OK');
  expect(findMismatch(v, d('button', { disabled: '' }, t('OK')))).toBe(null);
  expect(findMismatch(v, d('button', {}, t('OK')))).toEqual({
    path: [], reason: 'attr', name: 'disabled', client: '', server: null,
  });
});
it('неверная вложенность: браузер вынес <div> из <p>', () => {
  const v = el('section', null, el('p', null, el('div', null, 'x')));
  // парсер превратил <p><div>x</div></p> в <p></p><div>x</div><p></p>
  const dom = d('section', null, d('p'), d('div', null, t('x')), d('p'));
  expect(findMismatch(v, dom)).toEqual({ path: [0, 0], reason: 'missing', client: 'div', server: null });
});
it('разные теги и текст против элемента', () => {
  expect(findMismatch(el('ul', null, el('li', null, 'a')), d('ul', null, d('p', null, t('a'))))).toEqual({
    path: [0], reason: 'type', client: 'li', server: 'p',
  });
  expect(findMismatch(el('div', null, 'a'), d('div', null, d('span')))).toEqual({
    path: [0], reason: 'type', client: '#text', server: 'span',
  });
});
it('лишний узел на сервере; null и вложенные массивы у клиента', () => {
  const v = el('ul', null, [[el('li', null, 'a')], null, false]);
  expect(findMismatch(v, d('ul', null, d('li', null, t('a')), d('li', null, t('b'))))).toEqual({
    path: [1], reason: 'extra', client: null, server: 'li',
  });
});
it('suppressHydrationWarning действует на один уровень', () => {
  const v = el('time', { suppressHydrationWarning: true, dateTime: 'x' }, '12:01', el('b', null, 'ч'));
  expect(findMismatch(v, d('time', { dateTime: 'y' }, t('12:00'), d('b', null, t('ч'))))).toBe(null);
  expect(findMismatch(v, d('time', {}, t('12:00'), d('b', null, t('мин'))))).toEqual({
    path: [1, 0], reason: 'text', client: 'ч', server: 'мин',
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что делает гидратация',
        text: 'React не создаёт DOM заново, а **идёт курсором** по готовому DOM и сопоставляет его со своим рендером: этот `<li>` — мой первый ребёнок, этот текст — мой. Мы повторяем этот обход и останавливаемся на первом несовпадении.',
      },
      {
        title: 'Сначала вид узла и тег',
        text: 'Текст против элемента или `li` против `p` — дальше сравнивать бессмысленно: React в такой ситуации выбрасывает серверный DOM ближайшей границы Suspense и рендерит её на клиенте.',
        code: `const kindDiffers = isText(vnode) !== (dom.nodeType === 3);
if (kindDiffers || (!isText(vnode) && vnode.type !== dom.tagName.toLowerCase())) return { path, reason: 'type', ... };`,
      },
      {
        title: 'Атрибуты в обе стороны',
        text: 'Проходим props (переводя `className` в `class` и булевы в `\'\'`/`null`), а затем ищем атрибуты, которые есть только на сервере — например, добавленные расширением браузера.',
        code: `const expected = value == null || value === false ? null : value === true ? '' : String(value);`,
      },
      {
        title: 'Дети: нормализовать обе стороны',
        text: 'У клиента — расплющить массивы и выкинуть `null`/булевы. У сервера — выкинуть комментарии `<!-- -->`: это разделители соседних текстов из `renderToString`. Потом идём по индексам до большей длины.',
        code: `const kids = clientChildren(props.children);
const nodes = dom.childNodes.filter((n) => n.nodeType !== 8);`,
      },
      {
        title: 'suppressHydrationWarning — один уровень',
        text: 'Флаг отключает сравнение атрибутов самого элемента и текстов его прямых детей. Поэтому в рекурсию передаём `suppress` только на один шаг вниз: внуки сравниваются как обычно.',
        code: `const found = findMismatch(kids[i], nodes[i], childPath, suppress);`,
      },
    ],
    mistakes: [
      'Сравнивать `className` с атрибутом `className` — в DOM он называется `class`.',
      'Не выкидывать комментарии-разделители — тогда любой `Привет, {name}` даст ложное расхождение.',
      'Распространять `suppressHydrationWarning` на всё поддерево — React так не делает.',
    ],
  },
  hints: [
    'Порядок проверок в узле: вид (текст/элемент) и тег → текст → атрибуты → дети. Возвращай сразу первое найденное.',
    'Для детей: `for (let i = 0; i < Math.max(kids.length, nodes.length); i++)` — если одного не хватает, это `missing` или `extra`.',
    'Флаг подавления передай четвёртым параметром рекурсии и учитывай его только для текстовых детей.',
  ],
});

export const mismatchQuiz = quiz({
  id: 'ssr-mismatch-causes',
  level: 'M',
  question: 'Какие из этих компонентов дадут расхождение при гидратации (если ничего не делать специально)?',
  code: `// A
function Greeting() {
  return <p>Сегодня {new Date().toLocaleDateString()}</p>;
}
// B
function Panel() {
  const wide = typeof window !== 'undefined' && window.innerWidth > 800;
  return wide ? <aside>Меню</aside> : null;
}
// C
function Field() {
  const id = useId();
  return <><label htmlFor={id}>Имя</label><input id={id} /></>;
}
// D
function Counter() {
  const [n, setN] = useState(0);
  useEffect(() => setN(JSON.parse(localStorage.n ?? '0')), []);
  return <b>{n}</b>;
}`,
  options: [
    {
      text: 'A',
      correct: true,
      explain: 'Дата считается дважды — на сервере и на клиенте: другой день около полуночи, другой часовой пояс и локаль сервера (часто en-US и UTC).',
    },
    {
      text: 'B',
      correct: true,
      explain: 'На сервере `window` нет — рендерится `null`, а первый клиентский рендер покажет `<aside>`. Ветка по окружению внутри рендера — классическая причина расхождения.',
    },
    {
      text: 'C',
      explain: '`useId` создан ровно для этого: id строится из положения компонента в дереве и одинаков на сервере и клиенте. С `Math.random()` было бы расхождение.',
    },
    {
      text: 'D',
      explain: 'Первый клиентский рендер совпадает с серверным (0), а `localStorage` читается в эффекте — уже после гидратации. Это и есть приём «двух проходов» (с ценой — мигание значения).',
    },
  ],
});

export const fixQuiz = quiz({
  id: 'ssr-mismatch-fix',
  level: 'S',
  question: 'Тема хранится в localStorage. Как показать правильную тему без расхождения гидратации и без мигания?',
  code: `function ThemeToggle() {
  const theme = typeof window === 'undefined' ? 'light' : localStorage.theme;
  return <button className={theme}>{theme === 'dark' ? '🌙' : '☀️'}</button>;
}`,
  options: [
    {
      text: 'Хранить тему в cookie: сервер читает её и рендерит сразу правильную; клиент получает то же значение',
      correct: true,
      explain: 'Если сервер знает значение, расхождения нет вовсе. Для чисто клиентских значений есть второй приём — маленький блокирующий скрипт в <head>, который ставит класс на <html> до отрисовки (так делают next-themes), плюс suppressHydrationWarning на <html>.',
    },
    {
      text: 'Добавить suppressHydrationWarning на <button>',
      explain: 'Предупреждение пропадёт, но атрибут class React при гидратации не исправит — кнопка останется со стилем сервера. Флаг для неизбежных расхождений текста (время), а не для логики.',
    },
    {
      text: 'Обернуть в useMemo',
      explain: 'useMemo не меняет то, что посчитается на сервере и на клиенте.',
    },
    {
      text: 'Читать localStorage в useEffect и класть в state',
      explain: 'Расхождения не будет, но будет мигание: сначала светлая тема, после эффекта — тёмная. Рабочий, но не лучший вариант.',
    },
  ],
});

export const streamingQuiz = quiz({
  id: 'ssr-selective-hydration',
  level: 'S',
  question: 'Страница стримится: каркас готов, <Comments> внутри <Suspense> ещё грузится. Что верно про гидратацию в React 18+?',
  options: [
    {
      text: 'Каркас гидратируется, не дожидаясь комментариев; если пользователь кликнет в ещё не гидратированную границу, React гидратирует её в первую очередь',
      correct: true,
      explain: 'Это selective hydration: каждая граница Suspense гидратируется отдельно, а клик повышает приоритет нужной границы. Событие React повторит после её гидратации.',
    },
    {
      text: 'Гидратация начнётся только после прихода последнего куска HTML',
      explain: 'Так было в React 17 (renderToString + hydrate). Стриминг с Suspense снял это ограничение.',
    },
    {
      text: 'Комментарии будут отрендерены на клиенте заново с нуля, без использования серверного HTML',
      explain: 'Нет, их HTML придёт отдельным куском потока, встанет на место fallback, и затем гидратируется.',
    },
  ],
});
