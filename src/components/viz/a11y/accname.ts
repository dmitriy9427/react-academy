// Упрощённая модель дерева доступности для визуализаций: роль, имя (с трассировкой шагов accname), состояния.
// Это учебное приближение к спецификациям HTML-AAM и accname 1.2, а не полная реализация.

export interface ANode {
  tag: string;
  attrs?: Record<string, string>;
  children?: (ANode | string)[];
}

export type StepStatus = 'used' | 'empty' | 'skip' | 'na';

export interface NameStep {
  rule: string;
  status: StepStatus;
  detail: string;
}

const NAME_FROM_CONTENT = new Set([
  'button',
  'link',
  'heading',
  'checkbox',
  'radio',
  'tab',
  'option',
  'menuitem',
  'cell',
  'columnheader',
  'rowheader',
  'tooltip',
  'switch',
]);

export const ROLE_RU: Record<string, string> = {
  button: 'кнопка',
  link: 'ссылка',
  img: 'изображение',
  textbox: 'поле ввода',
  spinbutton: 'счётчик',
  heading: 'заголовок',
  dialog: 'диалог',
  checkbox: 'флажок',
  paragraph: 'абзац',
  navigation: 'навигация',
  main: 'основное содержимое',
  list: 'список',
  listitem: 'элемент списка',
  toolbar: 'панель инструментов',
  generic: 'нет роли',
  none: 'не в дереве',
};

const kids = (n: ANode) => n.children ?? [];
const attr = (n: ANode, name: string) => n.attrs?.[name];

/** Неявная роль по тегу (HTML-AAM), явный role побеждает. */
export function roleOf(n: ANode): string {
  const explicit = attr(n, 'role');
  if (explicit) return explicit.split(/\s+/)[0];
  const t = n.tag;
  if (t === 'button') return 'button';
  if (t === 'a') return attr(n, 'href') !== undefined ? 'link' : 'generic';
  if (t === 'img') return attr(n, 'alt') === '' ? 'none' : 'img';
  if (t === 'svg') return 'img';
  if (/^h[1-6]$/.test(t)) return 'heading';
  if (t === 'input') {
    const type = attr(n, 'type') ?? 'text';
    if (type === 'checkbox') return 'checkbox';
    if (type === 'number') return 'spinbutton';
    return 'textbox';
  }
  if (t === 'dialog') return 'dialog';
  if (t === 'p') return 'paragraph';
  if (t === 'nav') return 'navigation';
  if (t === 'main') return 'main';
  if (t === 'ul' || t === 'ol') return 'list';
  if (t === 'li') return 'listitem';
  return 'generic';
}

function walk(root: ANode, fn: (n: ANode, parent: ANode | null) => boolean | void, parent: ANode | null = null): boolean {
  if (fn(root, parent)) return true;
  for (const c of kids(root)) if (typeof c !== 'string' && walk(c, fn, root)) return true;
  return false;
}

export function findById(root: ANode, id: string): ANode | null {
  let found: ANode | null = null;
  walk(root, (n) => {
    if (attr(n, 'id') === id) {
      found = n;
      return true;
    }
  });
  return found;
}

function parentOf(root: ANode, target: ANode): ANode | null {
  let found: ANode | null = null;
  walk(root, (n, p) => {
    if (n === target) {
      found = p;
      return true;
    }
  });
  return found;
}

/** Текст поддерева так, как его собирает accname: aria-hidden пропускается, у картинок берётся alt. */
export function textOf(n: ANode | string): string {
  if (typeof n === 'string') return n;
  if (attr(n, 'aria-hidden') === 'true') return '';
  const label = attr(n, 'aria-label');
  if (label?.trim()) return label;
  if (n.tag === 'img') return attr(n, 'alt') ?? '';
  if (n.tag === 'input' || n.tag === 'svg') return '';
  return kids(n).map(textOf).join('');
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Имя элемента с пошаговой трассировкой — как в accname: первое непустое правило побеждает. */
export function computeName(n: ANode, root: ANode): { name: string; steps: NameStep[] } {
  const steps: NameStep[] = [];
  let name: string | null = null;
  const role = roleOf(n);

  const push = (rule: string, value: string | null, detailIfMissing: string, detailIfUsed?: (v: string) => string) => {
    if (name !== null) {
      steps.push({ rule, status: 'skip', detail: 'не проверяется: имя уже найдено' });
      return;
    }
    if (value === null) {
      steps.push({ rule, status: 'na', detail: detailIfMissing });
      return;
    }
    if (!clean(value)) {
      steps.push({ rule, status: 'empty', detail: 'есть, но пусто — идём дальше' });
      return;
    }
    name = clean(value);
    steps.push({ rule, status: 'used', detail: detailIfUsed ? detailIfUsed(name) : `«${name}»` });
  };

  // 1. aria-labelledby
  const lb = attr(n, 'aria-labelledby');
  push(
    'aria-labelledby',
    lb === undefined
      ? null
      : lb
          .split(/\s+/)
          .map((id) => {
            const t = findById(root, id);
            return t ? textOf(t) : '';
          })
          .join(' '),
    'атрибута нет',
    (v) => `текст элементов #${lb!.split(/\s+/).join(', #')} → «${v}»`,
  );

  // 2. aria-label
  const al = attr(n, 'aria-label');
  push('aria-label', al === undefined ? null : al, 'атрибута нет');

  // 3. нативная подпись: <label>, alt
  if (n.tag === 'input' || n.tag === 'select' || n.tag === 'textarea') {
    const id = attr(n, 'id');
    let label: ANode | null = null;
    if (id) {
      walk(root, (x) => {
        if (x.tag === 'label' && attr(x, 'for') === id) {
          label = x;
          return true;
        }
      });
    }
    let p = parentOf(root, n);
    while (!label && p) {
      if (p.tag === 'label') label = p;
      p = parentOf(root, p);
    }
    push('<label>', label ? textOf(label) : null, id ? `нет <label for="${id}"> и обёртки <label>` : 'нет id для for и нет обёртки <label>', (v) => `«${v}» из <label>`);
  } else if (n.tag === 'img') {
    const alt = attr(n, 'alt');
    push('alt', alt === undefined ? null : alt, 'атрибута alt нет — скринридер может прочитать имя файла', (v) => `«${v}» из alt`);
  } else {
    push('<label> / alt', null, `не применяется к <${n.tag}>`);
  }

  // 4. содержимое
  if (NAME_FROM_CONTENT.has(role)) {
    push('содержимое', kids(n).map(textOf).join(''), '', (v) => `текст потомков → «${v}»`);
  } else {
    push('содержимое', null, `роль ${role} не берёт имя из содержимого`);
  }

  // 5. title
  const title = attr(n, 'title');
  push('title', title === undefined ? null : title, 'атрибута нет', (v) => `«${v}» (крайний случай: подсказка не видна с клавиатуры и на телефоне)`);

  return { name: name ?? '', steps };
}

/** Состояния и свойства, которые попадают в дерево. */
export function statesOf(n: ANode, root: ANode): string[] {
  const out: string[] = [];
  const role = roleOf(n);
  const ti = attr(n, 'tabindex');
  const nativeFocusable = ['button', 'input', 'select', 'textarea'].includes(n.tag) || (n.tag === 'a' && attr(n, 'href') !== undefined);
  if (attr(n, 'disabled') !== undefined) out.push('disabled');
  else if (ti === '-1') out.push('фокус только из кода');
  else if (nativeFocusable || (ti !== undefined && Number(ti) >= 0)) out.push('focusable');
  else if (attr(n, 'onclick') !== undefined) out.push('не фокусируется!');
  if (attr(n, 'required') !== undefined || attr(n, 'aria-required') === 'true') out.push('required');
  if (attr(n, 'aria-invalid') === 'true') out.push('invalid');
  for (const a of ['aria-expanded', 'aria-pressed', 'aria-checked', 'aria-modal', 'aria-selected']) {
    const v = attr(n, a);
    if (v !== undefined) out.push(`${a.slice(5)}=${v}`);
  }
  if (role === 'heading') out.push(`level=${attr(n, 'aria-level') ?? n.tag.slice(1)}`);
  const db = attr(n, 'aria-describedby');
  if (db) {
    const d = db
      .split(/\s+/)
      .map((id) => {
        const t = findById(root, id);
        return t ? clean(textOf(t)) : '';
      })
      .join(' ');
    if (d) out.push(`описание: «${d}»`);
  }
  return out;
}

export interface TreeNode {
  node: ANode;
  role: string;
  name: string;
  ignored: boolean;
  text?: string;
  children: TreeNode[];
}

/** Строит дерево доступности: aria-hidden и alt="" выпадают, generic без имени помечается как незначимый. */
export function buildTree(n: ANode, root: ANode): TreeNode | null {
  if (attr(n, 'aria-hidden') === 'true' || attr(n, 'hidden') !== undefined) return null;
  const role = roleOf(n);
  if (role === 'none' || role === 'presentation') return null;
  const { name } = computeName(n, root);
  const children: TreeNode[] = [];
  for (const c of kids(n)) {
    if (typeof c === 'string') {
      if (clean(c)) children.push({ node: n, role: 'StaticText', name: clean(c), ignored: false, text: clean(c), children: [] });
    } else {
      const t = buildTree(c, root);
      if (t) children.push(t);
    }
  }
  return { node: n, role, name, ignored: role === 'generic', children };
}

/** Сериализация модели обратно в HTML-подобный код для показа. */
export function toCode(n: ANode | string, depth = 0): string[] {
  const pad = '  '.repeat(depth);
  if (typeof n === 'string') return [pad + n];
  const attrs = Object.entries(n.attrs ?? {})
    .map(([k, v]) => (v === '' && !['alt', 'aria-label'].includes(k) ? ` ${k}` : k === 'onclick' ? ` onClick={${v}}` : ` ${k}="${v}"`))
    .join('');
  const ch = kids(n);
  if (n.tag === 'img' || n.tag === 'input') return [`${pad}<${n.tag}${attrs} />`];
  if (ch.length === 0) return [`${pad}<${n.tag}${attrs}></${n.tag}>`];
  if (ch.length === 1 && typeof ch[0] === 'string') return [`${pad}<${n.tag}${attrs}>${ch[0]}</${n.tag}>`];
  return [`${pad}<${n.tag}${attrs}>`, ...ch.flatMap((c) => toCode(c, depth + 1)), `${pad}</${n.tag}>`];
}
