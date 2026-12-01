/**
 * Модель для AstViz: настоящий разбор (acorn — тот же парсер, что внутри espree/ESLint, деревья ESTree с `range`),
 * обход в глубину, мини-селекторы ESLint, правки «диапазон + текст» с повторными проходами, две миграции codemod
 * из 24/03 и перевод стрелок в function с генератором кода (22/05).
 */
import { parse as acornParse, tokenizer } from 'acorn';

export type AstNode = { type: string; range: [number, number]; [k: string]: unknown };
export type Comment = { type: 'Line' | 'Block'; value: string; range: [number, number] };

export class ParseError extends Error {
  constructor(
    message: string,
    public pos: number,
    public line: number,
    public column: number,
  ) {
    super(message);
  }
}

const OPTS = { ecmaVersion: 'latest', sourceType: 'module', ranges: true, locations: true } as const;

/** Разбор как в уроке: espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', range: true }) */
export function parse(code: string): { ast: AstNode; comments: Comment[] } {
  const comments: Comment[] = [];
  try {
    const ast = acornParse(code, {
      ...OPTS,
      onComment: (block: boolean, value: string, start: number, end: number) => comments.push({ type: block ? 'Block' : 'Line', value, range: [start, end] }),
    }) as unknown as AstNode;
    return { ast, comments };
  } catch (e) {
    const err = e as SyntaxError & { pos?: number; loc?: { line: number; column: number } };
    // acorn дописывает в конец «(строка:колонка)» — убираем, позицию покажем сами
    const msg = err.message.replace(/\s*\(\d+:\d+\)$/, '');
    throw new ParseError(msg, err.pos ?? 0, err.loc?.line ?? 1, err.loc?.column ?? 0);
  }
}

export type Token = { value: string; type: string; range: [number, number] };

/** Токены с типами, как их называет espree: Identifier, Keyword, Punctuator, Numeric, String, Boolean, Null, Template */
export function tokens(code: string): Token[] {
  const out: Token[] = [];
  for (const t of tokenizer(code, OPTS)) {
    const tt = t.type as { label: string; keyword?: string };
    let type = 'Punctuator';
    if (tt.keyword === 'true' || tt.keyword === 'false') type = 'Boolean';
    else if (tt.keyword === 'null') type = 'Null';
    else if (tt.keyword) type = 'Keyword';
    else if (tt.label === 'name') type = 'Identifier';
    else if (tt.label === 'num') type = 'Numeric';
    else if (tt.label === 'string') type = 'String';
    else if (tt.label === 'regexp') type = 'RegularExpression';
    else if (tt.label === 'template' || tt.label === '`' || tt.label === '${') type = 'Template';
    out.push({ value: code.slice(t.start, t.end), type, range: [t.start, t.end] });
  }
  return out;
}

const SKIP = new Set(['type', 'start', 'end', 'range', 'loc', 'parent']);
export const isNode = (v: unknown): v is AstNode => !!v && typeof v === 'object' && typeof (v as AstNode).type === 'string';

/** Дети узла в порядке полей (как наш walk в 24/02): [поле, ребёнок] */
export function children(node: AstNode): [string, AstNode][] {
  const out: [string, AstNode][] = [];
  for (const key of Object.keys(node)) {
    if (SKIP.has(key)) continue;
    const v = node[key];
    if (Array.isArray(v)) {
      for (const c of v) if (isNode(c)) out.push([key, c]);
    } else if (isNode(v)) out.push([key, v]);
  }
  return out;
}

/** Простые поля узла (не дети): name, value, raw, operator, kind, computed… */
export function plainFields(node: AstNode): [string, string][] {
  const out: [string, string][] = [];
  for (const key of Object.keys(node)) {
    if (SKIP.has(key)) continue;
    const v = node[key];
    if (isNode(v) || (Array.isArray(v) && v.some(isNode))) continue;
    if (key === 'value' && node.type === 'Literal') out.push([key, typeof v === 'string' ? `'${v}'` : String(v)]);
    else if (key === 'regex' || key === 'bigint') continue;
    else if (Array.isArray(v)) out.push([key, '[]']);
    else out.push([key, typeof v === 'string' ? `'${v}'` : String(v)]);
  }
  return out;
}

export type Item = { id: number; node: AstNode; field: string | null; depth: number; parent: number | null; isNew?: boolean };

/** Дерево в список «сверху вниз» — как печатает скрипт урока */
export function flatten(ast: AstNode): Item[] {
  const out: Item[] = [];
  const go = (node: AstNode, field: string | null, depth: number, parent: number | null) => {
    const id = out.length;
    out.push({ id, node, field, depth, parent, isNew: !!node.__new });
    for (const [f, c] of children(node)) go(c, f, depth + 1, id);
  };
  go(ast, null, 0, null);
  return out;
}

/** Короткое имя узла, как в выводе скрипта урока: «Identifier console», «Literal 1», «BinaryExpression *» */
export function label(node: AstNode): string {
  const n = node as Record<string, unknown>;
  switch (node.type) {
    case 'Identifier':
      return `Identifier ${n.name}`;
    case 'Literal':
      return `Literal ${n.raw ?? String(n.value)}`;
    case 'BinaryExpression':
    case 'LogicalExpression':
    case 'AssignmentExpression':
    case 'UnaryExpression':
    case 'UpdateExpression':
      return `${node.type} ${n.operator}`;
    case 'VariableDeclaration':
      return `VariableDeclaration ${n.kind}`;
    case 'MemberExpression':
      return `MemberExpression${n.computed ? ' [ ]' : ''}${n.optional ? ' ?.' : ''}`;
    case 'CallExpression':
      return `CallExpression${n.optional ? ' ?.' : ''}`;
    case 'Property':
      return `Property${n.shorthand ? ' (сокращённая)' : ''}${n.computed ? ' [ ]' : ''}`;
    default:
      return node.type;
  }
}

/** Самый глубокий узел, который накрывает символ pos (щелчок по коду) */
export function deepestAt(items: Item[], pos: number): number | null {
  let best: Item | null = null;
  for (const it of items) {
    const [a, b] = it.node.range ?? [0, 0];
    if (a <= pos && pos < b && (!best || it.depth >= best.depth)) best = it;
  }
  return best ? best.id : null;
}

/* ---------------- обход в глубину: вход и выход ---------------- */

export type WalkEvent = { kind: 'enter' | 'exit'; id: number };

export function walkEvents(items: Item[]): WalkEvent[] {
  const out: WalkEvent[] = [];
  const kids = (id: number) => items.filter((it) => it.parent === id);
  const go = (id: number) => {
    out.push({ kind: 'enter', id });
    for (const k of kids(id)) go(k.id);
    out.push({ kind: 'exit', id });
  };
  go(0);
  return out;
}

/* ---------------- селекторы ESLint (подмножество esquery) ---------------- */

type Attr = { path: string[]; op?: '=' | '!='; value?: string | RegExp };
type Compound = { type: string; attrs: Attr[]; field?: string };
type Selector = { parts: Compound[]; combs: ('>' | ' ')[] };

/**
 * Поддерживается то, что встречается в уроке: `Тип`, `*`, `[поле]`, `[поле=значение]`, `[поле="строка"]`,
 * `[поле=/регулярка/]`, путь через точку `[source.value=…]`, поле у родителя `.callee`, комбинаторы `>` и пробел.
 */
export function parseSelector(src: string): Selector {
  let i = 0;
  const s = src.trim();
  const parts: Compound[] = [];
  const combs: ('>' | ' ')[] = [];
  const err = (m: string): never => {
    throw new Error(`${m} (позиция ${i})`);
  };
  const ident = () => {
    const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i));
    if (!m) err('ожидалось имя');
    i += m![0].length;
    return m![0];
  };
  const compound = (): Compound => {
    const c: Compound = { type: '*', attrs: [] };
    if (s[i] === '*') i++;
    else if (/[A-Za-z]/.test(s[i] ?? '')) c.type = ident();
    while (i < s.length && (s[i] === '[' || s[i] === '.')) {
      if (s[i] === '.') {
        i++;
        c.field = ident();
        continue;
      }
      i++;
      const path = [ident()];
      while (s[i] === '.') {
        i++;
        path.push(ident());
      }
      const a: Attr = { path };
      if (s[i] === '=' || (s[i] === '!' && s[i + 1] === '=')) {
        a.op = s[i] === '=' ? '=' : '!=';
        i += a.op.length;
        if (s[i] === '"' || s[i] === "'") {
          const q = s[i];
          const end = s.indexOf(q, i + 1);
          if (end < 0) err('не закрыта кавычка');
          a.value = s.slice(i + 1, end);
          i = end + 1;
        } else if (s[i] === '/') {
          const end = s.indexOf('/', i + 1);
          if (end < 0) err('не закрыта регулярка');
          let j = end + 1;
          while (/[a-z]/.test(s[j] ?? '')) j++;
          a.value = new RegExp(s.slice(i + 1, end), s.slice(end + 1, j));
          i = j;
        } else {
          const m = /^[^\]\s]+/.exec(s.slice(i));
          if (!m) err('ожидалось значение');
          a.value = m![0];
          i += m![0].length;
        }
      }
      if (s[i] !== ']') err('ожидалась ]');
      i++;
      c.attrs.push(a);
    }
    return c;
  };
  if (!s) err('пустой селектор');
  parts.push(compound());
  while (i < s.length) {
    let ws = false;
    while (s[i] === ' ') {
      i++;
      ws = true;
    }
    if (s[i] === '>') {
      i++;
      while (s[i] === ' ') i++;
      combs.push('>');
    } else if (ws) combs.push(' ');
    else err(`непонятный символ «${s[i]}»`);
    parts.push(compound());
  }
  return { parts, combs };
}

function get(node: AstNode, path: string[]): unknown {
  let v: unknown = node;
  for (const p of path) {
    if (!v || typeof v !== 'object') return undefined;
    v = (v as Record<string, unknown>)[p];
  }
  return v;
}

function matchOne(items: Item[], id: number, c: Compound): boolean {
  const it = items[id];
  if (c.type !== '*' && it.node.type !== c.type) return false;
  if (c.field && it.field !== c.field) return false;
  for (const a of c.attrs) {
    const v = get(it.node, a.path);
    if (!a.op) {
      if (v === undefined || v === null) return false;
      continue;
    }
    const ok = a.value instanceof RegExp ? typeof v === 'string' && a.value.test(v) : v !== undefined && v !== null && typeof v !== 'object' && String(v) === a.value;
    if ((a.op === '=') !== ok) return false;
  }
  return true;
}

/** Номера узлов (в порядке обхода), которые отберёт селектор */
export function matchSelector(items: Item[], selector: string): number[] {
  const sel = parseSelector(selector);
  const matches = (id: number, k: number): boolean => {
    if (!matchOne(items, id, sel.parts[k])) return false;
    if (k === 0) return true;
    const p = items[id].parent;
    if (sel.combs[k - 1] === '>') return p !== null && matches(p, k - 1);
    for (let a = p; a !== null; a = items[a].parent) if (matches(a, k - 1)) return true;
    return false;
  };
  return items.filter((it) => matches(it.id, sel.parts.length - 1)).map((it) => it.id);
}

/* ---------------- правки: preferDot, applyFixes, повторные проходы ---------------- */

export type Fix = { range: [number, number]; text: string; at: number; note: string };

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/** Правило preferDot из 24/02 (эталон задачи): obj['name'] → obj.name. at — начало литерала (позиция сообщения) */
export function preferDotFixes(ast: AstNode): Fix[] {
  const out: Fix[] = [];
  for (const { node } of flatten(ast)) {
    if (node.type !== 'MemberExpression') continue;
    const n = node as AstNode & { object: AstNode; property: AstNode; computed: boolean; optional: boolean };
    const prop = n.property as AstNode & { value?: unknown };
    if (!n.computed || n.optional) continue;
    if (prop.type !== 'Literal' || typeof prop.value !== 'string' || !IDENTIFIER.test(prop.value)) continue;
    out.push({ range: [n.object.range[1], n.range[1]], text: '.' + prop.value, at: prop.range[0], note: `['${prop.value}'] → .${prop.value}` });
  }
  return out;
}

export type FixStep = { fix: Fix; lastPosBefore: number; applied: boolean };

/** Один проход, как applyFixes из 24/02 (и функция ESLint): сортировка, пропуск налезающих и касающихся */
export function applyFixes(text: string, fixes: Fix[]): { output: string; steps: FixStep[] } {
  const sorted = [...fixes].sort((a, b) => a.range[0] - b.range[0] || a.range[1] - b.range[1]);
  let output = '';
  let lastPos = -Infinity;
  const steps: FixStep[] = [];
  for (const fix of sorted) {
    const [start, end] = fix.range;
    const before = lastPos;
    if (lastPos >= start || start > end) {
      steps.push({ fix, lastPosBefore: before, applied: false });
      continue;
    }
    output += text.slice(Math.max(0, lastPos), Math.max(0, start)) + fix.text;
    lastPos = end;
    steps.push({ fix, lastPosBefore: before, applied: true });
  }
  output += text.slice(Math.max(0, lastPos));
  return { output, steps };
}

export type Pass = { text: string; fixes: Fix[]; steps: FixStep[]; output: string };

/** Повторные проходы `--fix`: разобрать, собрать правки, применить; пока есть правки, но не больше 10 */
export function fixPasses(code: string, rule: (ast: AstNode, text: string) => Fix[] = preferDotFixes, max = 10): Pass[] {
  const passes: Pass[] = [];
  let text = code;
  for (let k = 0; k < max; k++) {
    const fixes = rule(parse(text).ast, text);
    const { output, steps } = applyFixes(text, fixes);
    passes.push({ text, fixes, steps, output });
    if (!steps.some((s) => s.applied)) break;
    text = output;
  }
  return passes;
}

/* ---------------- codemod 24/03: renameImport и replaceCalls ---------------- */

/** calleeName из 24/02: 'a.b.c', console['log'] → 'console.log', иначе null */
export function calleeName(callee: AstNode): string | null {
  const c = callee as AstNode & { name?: string; object: AstNode; property: AstNode & { name?: string; value?: unknown }; computed?: boolean };
  if (c.type === 'Identifier') return c.name!;
  if (c.type !== 'MemberExpression') return null;
  const object = calleeName(c.object);
  if (object === null) return null;
  if (!c.computed && c.property.type === 'Identifier') return object + '.' + c.property.name;
  if (c.computed && c.property.type === 'Literal' && typeof c.property.value === 'string') return object + '.' + c.property.value;
  return null;
}

/** Роль одного вхождения имени: менять или нет, и почему (таблица «Где стоит Btn» в 24/03) */
export type Role = { range: [number, number]; change: boolean; why: string };

/** renameImport({ source, from, to }) — по эталону задачи 24/03: правки и роли каждого вхождения `from` */
export function renameImport(ast: AstNode, { source, from, to }: { source: string; from: string; to: string }): { fixes: Fix[]; roles: Role[] } {
  const items = flatten(ast);
  const fixes: Fix[] = [];
  const roles: Role[] = [];
  const nodeOf = (id: number | null) => (id === null ? null : (items[id].node as Record<string, unknown> & AstNode));
  const specs = items.filter((it) => {
    if (it.node.type !== 'ImportSpecifier' || (it.node.imported as { name?: string }).name !== from) return false;
    const decl = nodeOf(it.parent)!;
    return (decl.source as { value?: unknown }).value === source;
  });
  // все вхождения имени — для ролей
  const ids = items.filter((it) => it.node.type === 'Identifier' && (it.node as { name?: string }).name === from);
  if (specs.length === 0) {
    for (const it of ids) roles.push({ range: it.node.range, change: false, why: `в файле нет импорта ${from} из '${source}'` });
    return { fixes, roles };
  }
  const plain = specs.some((s) => (s.node.local as { name: string }).name === from);
  for (const s of specs) {
    const local = (s.node.local as { name: string }).name;
    if (local !== from) {
      const imp = s.node.imported as AstNode;
      fixes.push({ range: imp.range, text: to, at: imp.range[0], note: `алиас: меняем только имя «там», ${local} остаётся` });
      roles.push({ range: imp.range, change: true, why: `импорт с алиасом ${from} as ${local}: меняем имя в пакете` });
    } else {
      fixes.push({ range: s.node.range, text: to, at: s.node.range[0], note: 'импорт' });
      roles.push({ range: s.node.range, change: true, why: `импорт из '${source}' — предмет миграции` });
    }
  }
  const specRanges = new Set(specs.flatMap((s) => [(s.node.imported as AstNode).range.join(), (s.node.local as AstNode).range.join(), s.node.range.join()]));
  for (const it of ids) {
    if (specRanges.has(it.node.range.join())) continue;
    const p = nodeOf(it.parent)!;
    let why = '';
    let change = false;
    if (p.type.startsWith('Import')) why = 'импорт из другого пакета — чужой';
    else if (!plain) why = 'импорт с алиасом: это другая, своя переменная';
    else if (p.type === 'MemberExpression' && p.property === it.node && !p.computed) why = 'свойство после точки: имя принадлежит объекту';
    else if (p.type === 'Property' && !p.computed && p.shorthand) why = 'сокращённая запись { Btn }: заменим всё свойство';
    else if (p.type === 'Property' && !p.computed && p.key === it.node) why = 'ключ объекта';
    else {
      change = true;
      why = p.type === 'MemberExpression' || p.type === 'Property' ? 'в квадратных скобках — переменная' : `использование (${p.type}, поле ${it.field})`;
      fixes.push({ range: it.node.range, text: to, at: it.node.range[0], note: 'использование' });
    }
    roles.push({ range: it.node.range, change, why });
  }
  if (plain) {
    for (const it of items) {
      const n = it.node as Record<string, unknown> & AstNode;
      if (n.type === 'Property' && n.shorthand && (n.value as { name?: string }).name === from && nodeOf(it.parent)!.type === 'ObjectExpression') {
        fixes.push({ range: n.range, text: `${from}: ${to}`, at: n.range[0], note: 'сокращённая запись: ключ остаётся' });
        // у сокращённой записи key и value — одно место в тексте: роль уже записана как «сокращённая»
        const r = roles.find((x) => x.range.join() === n.range.join());
        if (r) r.change = true;
      }
    }
  }
  // одинаковые диапазоны (key и value сокращённой записи) — оставить одну роль
  const seen = new Set<string>();
  const uniq = roles.filter((r) => (seen.has(r.range.join()) ? false : (seen.add(r.range.join()), true)));
  uniq.sort((a, b) => a.range[0] - b.range[0]);
  fixes.sort((a, b) => a.range[0] - b.range[0]);
  return { fixes, roles: uniq };
}

/** replaceCalls({ callee, to, keys }) — по эталону 24/03: oldApi(a, b) → newApi({ a, b }) */
export function replaceCalls(ast: AstNode, text: string, { callee, to, keys }: { callee: string; to: string; keys: string[] }): { fixes: Fix[]; roles: Role[] } {
  const fixes: Fix[] = [];
  const roles: Role[] = [];
  const items = flatten(ast);
  const last = callee.split('.').pop()!;
  for (const it of items) {
    const { node } = it;
    // имя встречается, но это не вызов: const keep = oldApi
    if (node.type === 'Identifier' && (node as { name?: string }).name === last && it.parent !== null) {
      const p = items[it.parent];
      const called = p.node.type === 'CallExpression' && it.field === 'callee';
      const inMember = p.node.type === 'MemberExpression' && it.field === 'property';
      if (!called && !inMember && !p.node.type.startsWith('Import')) roles.push({ range: node.range, change: false, why: 'это не вызов: функцию только упоминают' });
    }
    if (node.type !== 'CallExpression') continue;
    const call = node as AstNode & { callee: AstNode; arguments: (AstNode & { name?: string })[] };
    const name = calleeName(call.callee);
    if (name !== callee) {
      if (name && name.split('.').pop() === last) roles.push({ range: call.range, change: false, why: `другое имя: ${name}, а ищем ${callee}` });
      continue;
    }
    const r = call.range;
    if (call.arguments.length > keys.length) {
      roles.push({ range: r, change: false, why: `аргументов ${call.arguments.length}, ключей ${keys.length}: лишний не назвать` });
      continue;
    }
    if (call.arguments.some((a) => a.type === 'SpreadElement')) {
      roles.push({ range: r, change: false, why: '...spread: сколько аргументов, неизвестно' });
      continue;
    }
    const pairs = call.arguments.map((arg, i) => (arg.type === 'Identifier' && arg.name === keys[i] ? keys[i] : keys[i] + ': ' + text.slice(arg.range[0], arg.range[1])));
    const out = pairs.length === 0 ? to + '({})' : to + '({ ' + pairs.join(', ') + ' })';
    fixes.push({ range: r, text: out, at: r[0], note: 'вызов целиком' });
    roles.push({ range: r, change: true, why: 'вызов: аргументы → объект' });
  }
  roles.sort((a, b) => a.range[0] - b.range[0]);
  return { fixes, roles };
}

/* ---------------- транспайлер 22/05: стрелка → function, генератор ---------------- */

const PREC: Record<string, number> = {
  '??': 1, '||': 2, '&&': 3, '|': 4, '^': 5, '&': 6,
  '==': 7, '!=': 7, '===': 7, '!==': 7,
  '<': 8, '>': 8, '<=': 8, '>=': 8, in: 8, instanceof: 8,
  '<<': 9, '>>': 9, '>>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11, '**': 12,
};

type N = AstNode & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Генератор: дерево → текст. Узлы, которых он не знает, печатает как в исходнике (по range) */
export function generate(node: N, src: string): string {
  const g = (n: N) => generate(n, src);
  const wrap = (n: N, need: boolean) => (need ? `(${g(n)})` : g(n));
  const isBin = (n: N) => n.type === 'BinaryExpression' || n.type === 'LogicalExpression';
  const loose = (n: N) => ['FunctionExpression', 'ArrowFunctionExpression', 'ConditionalExpression', 'AssignmentExpression', 'SequenceExpression'].includes(n.type) || isBin(n);
  switch (node.type) {
    case 'Program':
      return node.body.map(g).join('\n');
    case 'ExpressionStatement':
      return wrap(node.expression, node.expression.type === 'FunctionExpression' || node.expression.type === 'ObjectExpression') + ';';
    case 'VariableDeclaration':
      return `${node.kind} ${node.declarations.map(g).join(', ')};`;
    case 'VariableDeclarator':
      return node.init ? `${g(node.id)} = ${g(node.init)}` : g(node.id);
    case 'Identifier':
      return node.name;
    case 'Literal':
      return node.raw ?? JSON.stringify(node.value);
    case 'ThisExpression':
      return 'this';
    case 'BinaryExpression':
    case 'LogicalExpression': {
      const p = PREC[node.operator] ?? 0;
      const side = (c: N, right: boolean) => wrap(c, isBin(c) ? (right ? PREC[c.operator] <= p : PREC[c.operator] < p) : loose(c));
      return `${side(node.left, false)} ${node.operator} ${side(node.right, true)}`;
    }
    case 'CallExpression':
      return `${wrap(node.callee, loose(node.callee))}${node.optional ? '?.' : ''}(${node.arguments.map(g).join(', ')})`;
    case 'MemberExpression': {
      const obj = wrap(node.object, loose(node.object));
      return node.computed ? `${obj}${node.optional ? '?.' : ''}[${g(node.property)}]` : `${obj}${node.optional ? '?.' : '.'}${g(node.property)}`;
    }
    case 'ArrayExpression':
      return `[${node.elements.map((e: N | null) => (e ? g(e) : '')).join(', ')}]`;
    case 'ObjectExpression':
      return node.properties.length ? `{ ${node.properties.map(g).join(', ')} }` : '{}';
    case 'Property':
      if (node.shorthand) return g(node.key);
      if (node.method) return `${g(node.key)}(${node.value.params.map(g).join(', ')}) ${g(node.value.body)}`;
      return `${node.computed ? `[${g(node.key)}]` : g(node.key)}: ${g(node.value)}`;
    case 'ArrowFunctionExpression': {
      const ps = node.params.length === 1 && node.params[0].type === 'Identifier' ? g(node.params[0]) : `(${node.params.map(g).join(', ')})`;
      return `${node.async ? 'async ' : ''}${ps} => ${node.body.type === 'ObjectExpression' ? `(${g(node.body)})` : g(node.body)}`;
    }
    case 'FunctionExpression':
      return `function ${node.id ? g(node.id) : ''}(${node.params.map(g).join(', ')}) ${g(node.body)}`;
    case 'BlockStatement':
      return node.body.length ? `{ ${node.body.map(g).join(' ')} }` : '{}';
    case 'ReturnStatement':
      return node.argument ? `return ${g(node.argument)};` : 'return;';
    case 'ConditionalExpression':
      return `${wrap(node.test, loose(node.test))} ? ${g(node.consequent)} : ${g(node.alternate)}`;
    default:
      return node.range ? src.slice(node.range[0], node.range[1]) : `/* ${node.type} */`;
  }
}

/** Есть ли this в теле, не заходя в обычные функции (у них свой this) */
function usesThis(n: N): boolean {
  if (n.type === 'ThisExpression') return true;
  if (n.type === 'FunctionExpression' || n.type === 'FunctionDeclaration') return false;
  return children(n).some(([, c]) => usesThis(c as N));
}

export type ArrowStep = { before: string; after: string; bind: boolean; skipped?: string };

const mark = <T extends object>(n: T): T => Object.assign(n, { __new: true });

/**
 * Перевод стрелок в function обходом дерева «снизу вверх»: сначала дети, потом узел — поэтому самая вложенная
 * стрелка переводится первой (как самая правая в задаче урока). Возвращает новое дерево и шаги.
 */
export function arrowsToFunctions(ast: AstNode, src: string, limit = Infinity): { ast: AstNode; steps: ArrowStep[] } {
  const steps: ArrowStep[] = [];
  const clone = structuredClone(ast) as N;
  const visit = (n: N): N => {
    for (const key of Object.keys(n)) {
      if (SKIP.has(key)) continue;
      const v = n[key];
      if (Array.isArray(v)) n[key] = v.map((c) => (isNode(c) ? visit(c as N) : c));
      else if (isNode(v)) n[key] = visit(v as N);
    }
    if (n.type !== 'ArrowFunctionExpression' || steps.filter((s) => !s.skipped).length >= limit) return n;
    const before = generate(n, src);
    if (n.async) {
      steps.push({ before, after: before, bind: false, skipped: 'async-стрелки не переводим' });
      return n;
    }
    const body = n.expression ? mark({ type: 'BlockStatement', body: [mark({ type: 'ReturnStatement', argument: n.body })] }) : n.body;
    const fn = mark({ type: 'FunctionExpression', id: null, params: n.params, body }) as unknown as N;
    const bind = usesThis(n.body);
    const out = bind
      ? (mark({ type: 'CallExpression', callee: mark({ type: 'MemberExpression', object: fn, property: mark({ type: 'Identifier', name: 'bind' }), computed: false, optional: false }), arguments: [mark({ type: 'ThisExpression' })], optional: false }) as unknown as N)
      : fn;
    steps.push({ before, after: generate(out, src), bind });
    return out;
  };
  return { ast: visit(clone), steps };
}
