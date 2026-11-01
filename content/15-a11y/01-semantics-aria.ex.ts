import { exercise, quiz } from '../../src/data/types';

export const accessibleName = exercise({
  id: 'a11y-accessible-name',
  title: '🔧 Свой мини-accname: вычисли доступное имя',
  level: 'S',
  starter: `
// Узел документа: { tag: 'button', attrs: { 'aria-label': '…' }, children: ['текст', { tag: 'span', … }] }
// accessibleName(node, root) — имя узла node внутри документа root (root нужен для поиска по id и <label for>).
//
// Правила по порядку. Каждое значение нормализуй (пробелы подряд → один пробел, trim);
// первое НЕПУСТОЕ значение побеждает, пустое — идём к следующему правилу:
//   1. aria-labelledby="a b" — тексты элементов с этими id через пробел (нет такого id → '').
//      Элемент по ссылке берётся, даже если сам он hidden или aria-hidden="true".
//   2. aria-label.
//   3. input / select / textarea — текст <label for="свой id">, иначе ближайшего предка-<label>.
//      img — атрибут alt.
//   4. содержимое (тексты детей) — ТОЛЬКО если роль берёт имя из содержимого:
//      <button>, <a href>, <h1>…<h6> или явный role из списка NAME_FROM_CONTENT.
//      Явный role побеждает тег: <div role="button"> — кнопка, <a> без href — нет.
//   5. title.
//   Ничего не нашлось → ''.
//
// Текст поддерева (для правил 1, 3, 4):
//   строка → как есть; элемент с aria-hidden="true" или hidden → '';
//   элемент с непустым aria-label → этот aria-label; img → alt (или '');
//   input / select / textarea → ''; иначе — тексты детей, склеенные БЕЗ разделителя.
//   aria-labelledby внутри поддерева не раскрывается.
const NAME_FROM_CONTENT = ['button', 'link', 'heading', 'checkbox', 'radio', 'tab', 'option', 'menuitem', 'cell', 'switch', 'tooltip'];

function accessibleName(node, root) {
  return '';
}
`,
  solution: `
const NAME_FROM_CONTENT = ['button', 'link', 'heading', 'checkbox', 'radio', 'tab', 'option', 'menuitem', 'cell', 'switch', 'tooltip'];
const FIELDS = ['input', 'select', 'textarea'];

const clean = (s) => s.replace(/\\s+/g, ' ').trim();
const elems = (n) => (n.children ?? []).filter((c) => typeof c !== 'string');

function roleOf(n) {
  const role = n.attrs?.role?.trim();
  if (role) return role.split(/\\s+/)[0];
  if (n.tag === 'button') return 'button';
  if (n.tag === 'a' && n.attrs?.href !== undefined) return 'link';
  if (/^h[1-6]$/.test(n.tag)) return 'heading';
  return 'generic';
}

function find(n, pred) {
  if (pred(n)) return n;
  for (const c of elems(n)) {
    const found = find(c, pred);
    if (found) return found;
  }
  return null;
}

// Предки target от корня вниз.
function ancestors(root, target) {
  const path = [];
  const dfs = (n) => {
    if (n === target) return true;
    path.push(n);
    if (elems(n).some(dfs)) return true;
    path.pop();
    return false;
  };
  return dfs(root) ? path : [];
}

function textOf(n, referenced = false) {
  if (typeof n === 'string') return n;
  const a = n.attrs ?? {};
  if (!referenced && (a['aria-hidden'] === 'true' || a.hidden !== undefined)) return '';
  if (a['aria-label']?.trim()) return a['aria-label'];
  if (n.tag === 'img') return a.alt ?? '';
  if (FIELDS.includes(n.tag)) return '';
  return (n.children ?? []).map((c) => textOf(c)).join('');
}

function accessibleName(node, root) {
  const a = node.attrs ?? {};

  if (a['aria-labelledby'] !== undefined) {
    const ids = a['aria-labelledby'].split(/\\s+/).filter(Boolean);
    const text = clean(ids.map((id) => {
      const target = find(root, (x) => x.attrs?.id === id);
      return target ? textOf(target, true) : '';
    }).join(' '));
    if (text) return text;
  }

  const label = clean(a['aria-label'] ?? '');
  if (label) return label;

  if (FIELDS.includes(node.tag)) {
    const byFor = a.id ? find(root, (x) => x.tag === 'label' && x.attrs?.for === a.id) : null;
    const wrapper = ancestors(root, node).reverse().find((x) => x.tag === 'label');
    const el = byFor ?? wrapper;
    const text = el ? clean(textOf(el)) : '';
    if (text) return text;
  }
  if (node.tag === 'img') {
    const alt = clean(a.alt ?? '');
    if (alt) return alt;
  }

  if (NAME_FROM_CONTENT.includes(roleOf(node))) {
    const text = clean((node.children ?? []).map((c) => textOf(c)).join(''));
    if (text) return text;
  }

  return clean(a.title ?? '');
}
`,
  tests: `
const h = (tag, attrs = {}, ...children) => ({ tag, attrs, children });
const doc = (...children) => h('body', {}, ...children);

it('кнопка берёт имя из содержимого', () => {
  const btn = h('button', {}, 'Купить');
  expect(accessibleName(btn, doc(btn))).toBe('Купить');
});
it('aria-label побеждает содержимое, aria-labelledby — aria-label', () => {
  const a = h('button', { 'aria-label': 'Закрыть окно' }, '✕');
  expect(accessibleName(a, doc(a))).toBe('Закрыть окно');
  const t = h('span', { id: 't' }, 'Удалить');
  const b = h('button', { 'aria-labelledby': 't', 'aria-label': 'Закрыть', title: 'Подсказка' }, '✕');
  expect(accessibleName(b, doc(t, b))).toBe('Удалить');
});
it('aria-labelledby: несколько id через пробел, ссылка на себя', () => {
  const file = h('span', { id: 'f' }, 'отчёт.pdf');
  const btn = h('button', { id: 'del', 'aria-labelledby': 'del f' }, 'Удалить');
  expect(accessibleName(btn, doc(btn, file))).toBe('Удалить отчёт.pdf');
});
it('aria-labelledby работает со скрытым элементом, но пропускает скрытых потомков', () => {
  const hint = h('span', { id: 'hint', hidden: '' }, 'Поиск по каталогу', h('span', { 'aria-hidden': 'true' }, ' 🔍'));
  const input = h('input', { 'aria-labelledby': 'hint' });
  expect(accessibleName(input, doc(hint, input))).toBe('Поиск по каталогу');
});
it('пустые значения пропускаются: идём к следующему правилу', () => {
  const missing = h('button', { 'aria-labelledby': 'nope', 'aria-label': '   ' }, 'Сохранить');
  expect(accessibleName(missing, doc(missing))).toBe('Сохранить');
});
it('поле: <label for> и обёртка <label>; placeholder — не имя', () => {
  const email = h('input', { id: 'email', type: 'email' });
  expect(accessibleName(email, doc(h('label', { for: 'email' }, 'Email'), email))).toBe('Email');
  const box = h('input', { type: 'checkbox' });
  expect(accessibleName(box, doc(h('label', {}, box, ' Подписаться на рассылку')))).toBe('Подписаться на рассылку');
  const bare = h('input', { placeholder: 'Ваше имя' });
  expect(accessibleName(bare, doc(bare))).toBe('');
  const titled = h('input', { title: 'Город' });
  expect(accessibleName(titled, doc(titled))).toBe('Город');
});
it('картинка: alt, пустой alt, title', () => {
  const img = h('img', { src: 'q3.png', alt: 'Продажи выросли на 20%' });
  expect(accessibleName(img, doc(img))).toBe('Продажи выросли на 20%');
  const deco = h('img', { src: 'line.svg', alt: '' });
  expect(accessibleName(deco, doc(deco))).toBe('');
  const t = h('img', { src: 'logo.png', title: 'Логотип' });
  expect(accessibleName(t, doc(t))).toBe('Логотип');
});
it('содержимое — только для ролей name-from-content', () => {
  const div = h('div', {}, 'Просто текст');
  expect(accessibleName(div, doc(div))).toBe('');
  const fake = h('div', { role: 'button', tabindex: '0' }, 'Купить');
  expect(accessibleName(fake, doc(fake))).toBe('Купить');
  const anchor = h('a', {}, 'Без href');
  expect(accessibleName(anchor, doc(anchor))).toBe('');
  const link = h('a', { href: '/' }, 'Главная');
  expect(accessibleName(link, doc(link))).toBe('Главная');
  const heading = h('h2', {}, 'Корзина');
  expect(accessibleName(heading, doc(heading))).toBe('Корзина');
});
it('содержимое собирается рекурсивно: aria-hidden, hidden, alt, вложенный aria-label', () => {
  const close = h('button', {}, h('svg', { 'aria-hidden': 'true' }, h('path', {})), h('span', { class: 'sr-only' }, 'Закрыть'));
  expect(accessibleName(close, doc(close))).toBe('Закрыть');
  const home = h('a', { href: '/' }, h('img', { alt: 'Логотип' }), ' Главная');
  expect(accessibleName(home, doc(home))).toBe('Логотип Главная');
  const cart = h('button', {}, h('span', { 'aria-label': 'Корзина' }, '🛒'), ' (3)');
  expect(accessibleName(cart, doc(cart))).toBe('Корзина (3)');
  const del = h('button', {}, 'Удалить', h('span', { hidden: '' }, ' навсегда'));
  expect(accessibleName(del, doc(del))).toBe('Удалить');
});
it('пробелы нормализуются', () => {
  const btn = h('button', {}, '  Сохранить \\n   ', h('b', {}, 'изменения'), '  ');
  expect(accessibleName(btn, doc(btn))).toBe('Сохранить изменения');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Скринридер, голосовое управление и `getByRole(..., { name })` в тестах получают имя элемента одним и тем же алгоритмом — **accname**. Собрав его упрощённую версию, перестаёшь гадать, почему кнопка «без имени» или почему тест не находит элемент.',
      },
      {
        title: 'Каркас: первое непустое правило',
        text: 'Правила проверяются по приоритету, пустое значение — не победа, а сигнал идти дальше. Поэтому каждое правило: посчитать → нормализовать → если непусто, вернуть.',
        code: `const label = clean(a['aria-label'] ?? '');
if (label) return label;`,
      },
      {
        title: 'Текст поддерева',
        text: 'Одна рекурсивная функция обслуживает labelledby, label и содержимое. Скрытые поддеревья дают пустую строку, вложенный `aria-label` и `alt` подменяют содержимое, поля ввода молчат. Флаг `referenced` разрешает брать элемент по ссылке, даже если он скрыт: так делают визуально скрытые подписи.',
        code: `function textOf(n, referenced = false) {
  if (typeof n === 'string') return n;
  if (!referenced && (a['aria-hidden'] === 'true' || a.hidden !== undefined)) return '';
  if (a['aria-label']?.trim()) return a['aria-label'];
  if (n.tag === 'img') return a.alt ?? '';
  if (FIELDS.includes(n.tag)) return '';
  return (n.children ?? []).map((c) => textOf(c)).join('');
}`,
      },
      {
        title: 'aria-labelledby',
        text: 'Список id через пробел, тексты склеиваются пробелом. Несуществующий id — пустая строка, а не ошибка. Ссылка на себя законна: так собирают «Удалить отчёт.pdf» из текста кнопки и соседней ячейки.',
        code: `const ids = a['aria-labelledby'].split(/\\s+/).filter(Boolean);
const text = clean(ids.map((id) => {
  const target = find(root, (x) => x.attrs?.id === id);
  return target ? textOf(target, true) : '';
}).join(' '));`,
      },
      {
        title: 'Нативная подпись',
        text: 'Для полей — `<label for>`, иначе ближайший предок-`<label>`. Предков ищем обходом от корня: в DOM был бы `closest`, в модели храним путь. Текст label считается без самого поля — поэтому у чекбокса в обёртке имя «Подписаться», а не «Подписаться» плюс значение.',
        code: `const byFor = a.id ? find(root, (x) => x.tag === 'label' && x.attrs?.for === a.id) : null;
const wrapper = ancestors(root, node).reverse().find((x) => x.tag === 'label');`,
      },
      {
        title: 'Содержимое — не для всех',
        text: 'Имя из содержимого берут только кнопки, ссылки, заголовки, пункты меню и т. п. У `<div>` или `<a>` без href роль generic — их текст не становится именем. Явный `role` важнее тега.',
        code: `if (NAME_FROM_CONTENT.includes(roleOf(node))) { … }
return clean(a.title ?? '');`,
      },
    ],
    mistakes: [
      'Возвращать пустой `aria-label` как найденное имя — правило «первое непустое» нарушено, у кнопки пропадёт текст.',
      'Брать содержимое для любого элемента: тогда `<div>Просто текст</div>` получит имя, хотя для дерева доступности это generic.',
      'Выкидывать скрытый элемент, на который ссылается `aria-labelledby`: это стандартный приём для подписей, видимых только скринридеру.',
      'Склеивать детей через пробел: пробелы уже есть в текстовых узлах, лишние разорвут слова вроде «<b>Ж</b>ирный».',
    ],
  },
  hints: [
    'Сначала напиши clean и textOf, потом accessibleName как цепочку if (…) return.',
    'Для обёртки <label> нужен путь от корня до узла: рекурсия с массивом path, push перед спуском и pop после.',
    'Роль: явный role (первое слово) → button / a[href] / h1–h6 → иначе generic.',
  ],
});

export const lintA11y = exercise({
  id: 'a11y-lint',
  title: '🔧 Свой мини-axe: линтер доступности',
  level: 'S',
  starter: `
// Узел: { tag, attrs, children } — как в прошлой задаче. Строки в children — текст.
// lintA11y(root) → массив { rule, node } — проблемы в порядке обхода в глубину (сначала узел, потом дети);
// у одного узла правила идут в порядке этого списка:
//   'img-alt'           <img> без атрибута alt (alt="" — нормально: декоративная картинка)
//   'click-no-key'      есть onclick, но элемент не нативно-интерактивный
//                       (button, input, select, textarea, summary, a с href) и у него нет всех трёх:
//                       role, tabindex и onkeydown
//   'aria-hidden-focus' aria-hidden="true", а сам элемент или потомок фокусируемый
//                       (фокусируемый: tabindex >= 0, либо нативно-интерактивный без tabindex,
//                        не disabled и не input type="hidden")
//   'tabindex-positive' tabindex больше 0
//   'label'             input / select / textarea без имени: нет непустого aria-label, aria-labelledby,
//                       <label for="его id"> где угодно в документе и нет предка-<label>.
//                       Не проверяются input типа hidden, submit, button, reset.
//   'heading-order'     уровень заголовка h1–h6 больше предыдущего заголовка в документе больше чем на 1
//                       (h2 → h4). Первый заголовок может быть любым, вверх можно прыгать как угодно.
function lintA11y(root) {
  return [];
}
`,
  solution: `
const elems = (n) => (n.children ?? []).filter((c) => typeof c !== 'string');
const NATIVE = ['button', 'input', 'select', 'textarea', 'summary'];
const isNative = (n) => NATIVE.includes(n.tag) || (n.tag === 'a' && n.attrs?.href !== undefined);

function isFocusable(n) {
  const a = n.attrs ?? {};
  if (a.disabled !== undefined) return false;
  if (a.tabindex !== undefined) return Number(a.tabindex) >= 0;
  return isNative(n) && !(n.tag === 'input' && a.type === 'hidden');
}

const some = (n, pred) => pred(n) || elems(n).some((c) => some(c, pred));

function lintA11y(root) {
  const out = [];
  const labelled = new Set();
  const collect = (n) => {
    if (n.tag === 'label' && n.attrs?.for) labelled.add(n.attrs.for);
    elems(n).forEach(collect);
  };
  collect(root);

  let prevLevel = 0;
  const visit = (n, insideLabel) => {
    const a = n.attrs ?? {};
    const report = (rule) => out.push({ rule, node: n });

    if (n.tag === 'img' && a.alt === undefined) report('img-alt');
    if (a.onclick !== undefined && !isNative(n) && !(a.role && a.tabindex !== undefined && a.onkeydown !== undefined)) {
      report('click-no-key');
    }
    if (a['aria-hidden'] === 'true' && some(n, isFocusable)) report('aria-hidden-focus');
    if (Number(a.tabindex) > 0) report('tabindex-positive');
    if (['input', 'select', 'textarea'].includes(n.tag) && !['hidden', 'submit', 'button', 'reset'].includes(a.type)) {
      const named = a['aria-label']?.trim() || a['aria-labelledby']?.trim() || (a.id && labelled.has(a.id)) || insideLabel;
      if (!named) report('label');
    }
    const heading = /^h([1-6])$/.exec(n.tag);
    if (heading) {
      const level = Number(heading[1]);
      if (prevLevel && level > prevLevel + 1) report('heading-order');
      prevLevel = level;
    }

    elems(n).forEach((c) => visit(c, insideLabel || n.tag === 'label'));
  };
  visit(root, false);
  return out;
}
`,
  tests: `
const h = (tag, attrs = {}, ...children) => ({ tag, attrs, children });
const rules = (root) => lintA11y(root).map((i) => i.rule);

it('чистый документ — без замечаний', () => {
  const root = h('main', {},
    h('h1', {}, 'Каталог'),
    h('img', { src: 'a.png', alt: 'Наушники' }),
    h('img', { src: 'line.svg', alt: '' }),
    h('label', { for: 'q' }, 'Поиск'), h('input', { id: 'q' }),
    h('button', { onclick: 'buy' }, 'Купить'),
  );
  expect(lintA11y(root)).toEqual([]);
});
it('img-alt: только когда атрибута нет совсем', () => {
  const img = h('img', { src: 'a.png' });
  const res = lintA11y(h('div', {}, img, h('img', { src: 'b.png', alt: '' })));
  expect(res).toHaveLength(1);
  expect(res[0].rule).toBe('img-alt');
  expect(res[0].node).toBe(img);
});
it('click-no-key: div с onclick нужны role, tabindex и onkeydown', () => {
  expect(rules(h('div', { onclick: 'go' }, 'Далее'))).toEqual(['click-no-key']);
  expect(rules(h('div', { onclick: 'go', role: 'button', tabindex: '0' }, 'Далее'))).toEqual(['click-no-key']);
  expect(rules(h('div', { onclick: 'go', role: 'button', tabindex: '0', onkeydown: 'key' }, 'Далее'))).toEqual([]);
  expect(rules(h('a', { href: '/', onclick: 'go' }, 'Главная'))).toEqual([]);
  expect(rules(h('a', { onclick: 'go' }, 'Без href'))).toEqual(['click-no-key']);
});
it('aria-hidden-focus: скрытый контейнер с фокусируемым внутри', () => {
  const wrap = h('div', { 'aria-hidden': 'true' }, h('p', {}, h('button', {}, 'OK')));
  const res = lintA11y(h('body', {}, wrap));
  expect(res.map((i) => i.rule)).toEqual(['aria-hidden-focus']);
  expect(res[0].node).toBe(wrap);
  expect(rules(h('div', { 'aria-hidden': 'true' }, h('button', { tabindex: '-1' }, 'OK')))).toEqual([]);
  expect(rules(h('div', { 'aria-hidden': 'true' }, h('button', { disabled: '' }, 'OK')))).toEqual([]);
  expect(rules(h('svg', { 'aria-hidden': 'true' }, h('path', {})))).toEqual([]);
  expect(rules(h('span', { 'aria-hidden': 'true', tabindex: '0' }, '★'))).toEqual(['aria-hidden-focus']);
});
it('tabindex-positive: только больше нуля', () => {
  expect(rules(h('div', {}, h('button', { tabindex: '3' }, 'A'), h('button', { tabindex: '0' }, 'B'), h('button', { tabindex: '-1' }, 'C')))).toEqual(['tabindex-positive']);
});
it('label: placeholder не спасает, обёртка и aria-label — да', () => {
  expect(rules(h('form', {}, h('input', { placeholder: 'Email' })))).toEqual(['label']);
  expect(rules(h('form', {}, h('input', { id: 'e' }), h('label', { for: 'e' }, 'Email')))).toEqual([]);
  expect(rules(h('label', {}, 'Имя ', h('span', {}, h('input', {}))))).toEqual([]);
  expect(rules(h('form', {}, h('input', { 'aria-label': 'Поиск' }), h('textarea', { 'aria-labelledby': 'x' })))).toEqual([]);
  expect(rules(h('form', {}, h('input', { 'aria-label': '  ' }), h('select', {})))).toEqual(['label', 'label']);
  expect(rules(h('form', {}, h('input', { type: 'hidden' }), h('input', { type: 'submit' })))).toEqual([]);
});
it('heading-order: вниз — по одному уровню, вверх — как угодно', () => {
  expect(rules(h('main', {}, h('h1', {}, 'a'), h('h2', {}, 'b'), h('h3', {}, 'c'), h('h2', {}, 'd'), h('h3', {}, 'e')))).toEqual([]);
  expect(rules(h('main', {}, h('h2', {}, 'первый может быть любым'), h('h3', {}, 'b')))).toEqual([]);
  const h3 = h('h3', {}, 'b');
  const res = lintA11y(h('main', {}, h('h1', {}, 'a'), h('section', {}, h3)));
  expect(res.map((i) => i.rule)).toEqual(['heading-order']);
  expect(res[0].node).toBe(h3);
  expect(rules(h('main', {}, h('h2', {}, 'a'), h('h4', {}, 'b'), h('h5', {}, 'c')))).toEqual(['heading-order']);
});
it('порядок: обход в глубину, у узла — по списку правил', () => {
  const root = h('div', {},
    h('img', { src: 'x.png', onclick: 'zoom', tabindex: '2' }),
    h('section', { 'aria-hidden': 'true' }, h('a', { href: '/' }, 'ссылка'), h('input', {})),
  );
  expect(rules(root)).toEqual(['img-alt', 'click-no-key', 'tabindex-positive', 'aria-hidden-focus', 'label']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'axe-core, eslint-plugin-jsx-a11y и Lighthouse — это наборы таких же правил над DOM или JSX. Написав шесть правил сам, видишь, что автоматика ловит (структурные ошибки) и чего не может (осмысленность alt, удобство клавиатуры) — по оценкам, это лишь 30–40% проблем.',
      },
      {
        title: 'Один обход, отчёт по узлу',
        text: 'Обход в глубину с отчётом `{ rule, node }`. Ссылка на узел, а не его тег — так инструменты подсвечивают конкретный элемент. Правила проверяются в фиксированном порядке, поэтому вывод детерминирован.',
        code: `const visit = (n, insideLabel) => {
  const report = (rule) => out.push({ rule, node: n });
  …
  elems(n).forEach((c) => visit(c, insideLabel || n.tag === 'label'));
};`,
      },
      {
        title: 'Правила, которым нужен весь документ',
        text: '`<label for>` может стоять после поля, поэтому id подписанных полей собираем отдельным проходом заранее. Предка-label передаём флагом вниз по рекурсии — дешевле, чем искать предков для каждого поля.',
        code: `const collect = (n) => {
  if (n.tag === 'label' && n.attrs?.for) labelled.add(n.attrs.for);
  elems(n).forEach(collect);
};`,
      },
      {
        title: 'Фокусируемость',
        text: 'Явный tabindex решает всё: `-1` — фокус только из кода, `>= 0` — в порядке Tab. Без tabindex фокусируются нативные элементы, если не disabled. `aria-hidden` проверяет всё поддерево: скрыть от скринридера кнопку, до которой доходит Tab, — «призрачный фокус».',
        code: `if (a.tabindex !== undefined) return Number(a.tabindex) >= 0;
return isNative(n) && !(n.tag === 'input' && a.type === 'hidden');`,
      },
      {
        title: 'Заголовки — состояние между узлами',
        text: 'Порядок заголовков — свойство документа, а не узла: храним уровень предыдущего заголовка в замыкании. Пропуск уровня вниз ломает навигацию по структуре, подъём на любой уровень — нормальное завершение раздела.',
        code: `if (prevLevel && level > prevLevel + 1) report('heading-order');
prevLevel = level;`,
      },
    ],
    mistakes: [
      'Считать `alt=""` ошибкой: это правильная разметка декоративной картинки, она убирает её из дерева.',
      'Проверять `aria-hidden` только на самом элементе, а не на потомках — главный кейс как раз контейнер с кнопками внутри.',
      'Искать `<label for>` только среди предыдущих узлов: подпись может стоять и после поля.',
      'Считать, что пустой отчёт линтера означает доступную страницу: правила не проверяют смысл текста и удобство управления.',
    ],
  },
  hints: [
    'Сначала отдельным обходом собери Set id из <label for>.',
    'В рекурсию передавай флаг «внутри label» и держи prevLevel во внешней переменной.',
    'Для aria-hidden-focus нужен рекурсивный some(n, isFocusable), включающий сам узел.',
  ],
});

export const fixCard = exercise({
  id: 'a11y-fix-card',
  title: '🐞 Карточка товара, невидимая для скринридера',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useState } from 'react';

// Карточка выглядит нормально, но тесты по ролям и именам её не находят — а значит, не находит и скринридер.
// Исправь разметку, не меняя внешний вид и поведение:
//   - заголовок «Наушники» (уровень 2);
//   - картинка с alt, где есть слово «наушники»;
//   - поле с подписью «Количество»; при ошибке — aria-invalid="true" и связь с текстом ошибки;
//   - «Купить» — настоящая кнопка, работающая с клавиатуры, вызывает onBuy(число);
//   - кнопка-иконка с именем «Удалить из корзины», svg скрыт от дерева доступности.
export default function ProductCard({ onBuy = () => {}, onRemove = () => {} }) {
  const [qty, setQty] = useState('1');
  const invalid = !/^[1-9]\\d*$/.test(qty);

  return (
    <div className="card">
      <div className="card-title">Наушники</div>
      <img src="headphones.jpg" />
      <input placeholder="Количество" value={qty} onChange={(e) => setQty(e.target.value)} />
      {invalid && <span className="error">Введите целое число от 1</span>}
      <div className="btn" onClick={() => !invalid && onBuy(Number(qty))}>
        Купить
      </div>
      <button type="button" onClick={onRemove}>
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
`,
  solution: `
import { useId, useState } from 'react';

export default function ProductCard({ onBuy = () => {}, onRemove = () => {} }) {
  const [qty, setQty] = useState('1');
  const invalid = !/^[1-9]\\d*$/.test(qty);
  const id = useId();

  return (
    <div className="card">
      <h2 className="card-title">Наушники</h2>
      <img src="headphones.jpg" alt="Беспроводные наушники, чёрные" />
      <label htmlFor={id + '-qty'}>Количество</label>
      <input
        id={id + '-qty'}
        inputMode="numeric"
        value={qty}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? id + '-err' : undefined}
        onChange={(e) => setQty(e.target.value)}
      />
      {invalid && <span id={id + '-err'} className="error">Введите целое число от 1</span>}
      <button type="button" className="btn" onClick={() => !invalid && onBuy(Number(qty))}>
        Купить
      </button>
      <button type="button" aria-label="Удалить из корзины" onClick={onRemove}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
`,
  tests: `
const describedText = (el) =>
  (el.getAttribute('aria-describedby') || '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')
    .trim();

it('заголовок и картинка видны в дереве доступности', () => {
  render(<ProductCard />);
  expect(screen.getByRole('heading', { level: 2, name: 'Наушники' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /наушники/i })).toBeInTheDocument();
});
it('поле подписано, placeholder не нужен', () => {
  render(<ProductCard />);
  expect(screen.getByLabelText('Количество')).toHaveValue('1');
});
it('ошибка связана с полем', async () => {
  const user = userEvent.setup();
  render(<ProductCard />);
  const field = screen.getByLabelText('Количество');
  expect(field.getAttribute('aria-invalid')).not.toBe('true');
  await user.clear(field);
  await user.type(field, 'abc');
  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(describedText(field)).toBe('Введите целое число от 1');
  await user.clear(field);
  await user.type(field, '2');
  expect(field.getAttribute('aria-invalid')).not.toBe('true');
});
it('«Купить» — кнопка, работает с клавиатуры', async () => {
  const user = userEvent.setup();
  const onBuy = vi.fn();
  render(<ProductCard onBuy={onBuy} />);
  const field = screen.getByLabelText('Количество');
  await user.clear(field);
  await user.type(field, '3');
  await user.tab();
  expect(screen.getByRole('button', { name: 'Купить' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(onBuy).toHaveBeenCalledWith(3);
});
it('кнопка-иконка с именем, svg скрыт', async () => {
  const user = userEvent.setup();
  const onRemove = vi.fn();
  const { container } = render(<ProductCard onRemove={onRemove} />);
  await user.click(screen.getByRole('button', { name: 'Удалить из корзины' }));
  expect(onRemove).toHaveBeenCalledOnce();
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Это типичная карточка из реального проекта: визуально всё на месте, а в дереве доступности — безымянный текст, картинка-имя-файла и div, до которого не дойти Tab. Тесты через `getByRole` ловят ровно эти проблемы — поэтому RTL и советует искать по ролям.',
      },
      {
        title: 'Заголовок и картинка',
        text: 'Стиль заголовка — дело CSS, а уровень — структура документа: `<h2 className="card-title">`. Alt описывает, что на картинке важно для покупателя, а не «картинка товара».',
        code: `<h2 className="card-title">Наушники</h2>
<img src="headphones.jpg" alt="Беспроводные наушники, чёрные" />`,
      },
      {
        title: 'Подпись и ошибка',
        text: '`useId` даёт стабильные id, одинаковые на сервере и клиенте. `<label htmlFor>` — имя поля, `aria-describedby` — описание: скринридер прочитает его после имени и роли. `aria-invalid` ставим только при ошибке (`|| undefined` убирает атрибут).',
        code: `<label htmlFor={id + '-qty'}>Количество</label>
<input id={id + '-qty'} aria-invalid={invalid || undefined}
  aria-describedby={invalid ? id + '-err' : undefined} … />
{invalid && <span id={id + '-err'}>Введите целое число от 1</span>}`,
      },
      {
        title: 'Кнопки',
        text: 'Замена div на `<button type="button">` даёт фокус, Enter и Space, роль и имя из текста — без единой строки JS. У кнопки-иконки нет текста: имя задаём `aria-label`, а svg прячем `aria-hidden`, иначе он может попасть в дерево безымянной картинкой.',
        code: `<button type="button" aria-label="Удалить из корзины" onClick={onRemove}>
  <svg aria-hidden="true">…</svg>
</button>`,
      },
    ],
    mistakes: [
      'Добавить div-у `role="button"` и считать задачу решённой: роль не даёт ни фокуса, ни реакции на Enter/Space.',
      'Оставить placeholder вместо label: он исчезает при вводе, а многие технологии его не читают как имя.',
      'Повесить `aria-describedby` на ошибку, которая ещё не отрендерена, или держать `aria-invalid="false"` строкой там, где можно убрать атрибут.',
      'Написать alt="image" или продублировать имя файла — это хуже, чем короткое описание по смыслу.',
    ],
  },
  hints: [
    'Начни с теста: какие getByRole / getByLabelText он ищет — и что для этого нужно в разметке.',
    'Для связи поля с ошибкой нужны два id — их удобно сделать из одного useId().',
    'svg внутри кнопки: aria-hidden="true", а имя — на самой кнопке.',
  ],
});

export const ariaRulesQuiz = quiz({
  id: 'a11y-aria-rules-quiz',
  level: 'M',
  question: 'Что из этого верно про ARIA?',
  options: [
    {
      text: '`<div role="button">` становится фокусируемым и реагирует на Enter и Space',
      explain: 'Нет: ARIA меняет только то, что попадает в дерево доступности. Фокус (tabindex) и клавиатуру (onKeyDown) придётся писать самому — или взять <button>.',
    },
    {
      text: 'aria-hidden="true" на контейнере с кнопкой: Tab до кнопки дойдёт, а скринридер промолчит',
      correct: true,
      explain: 'Верно: aria-hidden убирает узел из дерева, но не из порядка фокуса. Получается «призрачный» фокус. Для скрытия вместе с фокусом — inert или hidden.',
    },
    {
      text: '`<div aria-label="Профиль">Иван</div>` без роли может быть прочитан как «Иван», а aria-label проигнорирован',
      correct: true,
      explain: 'Верно: для роли generic имя запрещено спецификацией, поведение скринридеров разное. aria-label ставят на элементы с ролью: кнопки, ссылки, landmarks, поля.',
    },
    {
      text: 'ARIA меняет только дерево доступности: не вид, не поведение, не фокус',
      correct: true,
      explain: 'Это главное правило: ARIA — обещание скринридеру. Если обещал role="tab", клавиатурное поведение вкладок на тебе.',
    },
    {
      text: 'placeholder полностью заменяет <label>',
      explain: 'Нет: placeholder исчезает при вводе, обычно низкоконтрастный, и как имя он используется лишь в крайнем случае и не везде.',
    },
  ],
});

export const nameQuiz = quiz({
  id: 'a11y-name-quiz',
  level: 'S',
  question: 'Что скринридер прочитает как имя кнопки?',
  code: `<span id="t" hidden>Удалить</span>
<button aria-labelledby="t" aria-label="Закрыть" title="Подсказка">
  <svg aria-hidden="true">…</svg> ✕
</button>`,
  options: [
    {
      text: '«Удалить»',
      correct: true,
      explain: 'aria-labelledby — самое приоритетное правило, и элемент по ссылке берётся, даже если он hidden. aria-label, содержимое и title уже не проверяются.',
    },
    { text: '«Закрыть»', explain: 'aria-label проиграл: aria-labelledby стоит в алгоритме раньше.' },
    { text: '«✕»', explain: 'Содержимое — четвёртое правило, до него дело не дошло.' },
    { text: 'Пустое имя: span скрыт', explain: 'Скрытость мешает только при обходе содержимого. Прямая ссылка через aria-labelledby на скрытый элемент — законный приём.' },
  ],
});
