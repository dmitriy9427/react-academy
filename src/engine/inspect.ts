// Форматирование значений для консоли песочницы. Максимально близко к util.inspect из Node,
// но всегда в одну строку — так ожидаемый вывод в задачах «предскажи вывод» легко сравнивать.

const MAX_DEPTH = 2;
const MAX_ITEMS = 100;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

export const ASYMMETRIC = Symbol.for('ra.asymmetric');

function quote(str: string): string {
  if (str.includes("'") && !str.includes('"')) return `"${str}"`;
  return `'${str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
}

function formatKey(key: string | symbol): string {
  if (typeof key === 'symbol') return `[${key.toString()}]`;
  return IDENTIFIER.test(key) ? key : quote(key);
}

function formatFunction(fn: Function): string {
  let source = '';
  try {
    source = Function.prototype.toString.call(fn);
  } catch {
    /* нативные прокси и т.п. */
  }
  if (/^class\b/.test(source)) return `[class ${fn.name || '(anonymous)'}]`;
  const kind = fn.constructor?.name && fn.constructor.name !== 'Function' ? fn.constructor.name : 'Function';
  return fn.name ? `[${kind}: ${fn.name}]` : `[${kind} (anonymous)]`;
}

function formatPrimitive(value: unknown, nested: boolean): string | null {
  switch (typeof value) {
    case 'string':
      return nested ? quote(value) : value;
    case 'number':
      return Object.is(value, -0) ? '-0' : String(value);
    case 'bigint':
      return `${value}n`;
    case 'symbol':
      return value.toString();
    case 'undefined':
      return 'undefined';
    case 'boolean':
      return String(value);
    case 'function':
      return formatFunction(value);
  }
  if (value === null) return 'null';
  return null;
}

function constructorName(obj: object): string | null {
  const proto = Object.getPrototypeOf(obj);
  if (proto === null) return null;
  const ctor = proto.constructor;
  return typeof ctor === 'function' && ctor.name ? ctor.name : 'Object';
}

function braces(prefix: string, open: string, items: string[], close: string): string {
  const head = prefix ? `${prefix} ` : '';
  return items.length === 0 ? `${head}${open}${close}` : `${head}${open} ${items.join(', ')} ${close}`;
}

function ownEntries(obj: object, depth: number, seen: Set<object>): string[] {
  const keys: (string | symbol)[] = [
    ...Object.keys(obj),
    ...Object.getOwnPropertySymbols(obj).filter((s) => Object.prototype.propertyIsEnumerable.call(obj, s)),
  ];
  return keys.map((key) => {
    const desc = Object.getOwnPropertyDescriptor(obj, key);
    let shown: string;
    if (desc && (desc.get || desc.set)) {
      shown = desc.get && desc.set ? '[Getter/Setter]' : desc.get ? '[Getter]' : '[Setter]';
    } else {
      shown = format((obj as Record<string | symbol, unknown>)[key], depth + 1, seen);
    }
    return `${formatKey(key)}: ${shown}`;
  });
}

function format(value: unknown, depth: number, seen: Set<object>): string {
  const primitive = formatPrimitive(value, depth > 0);
  if (primitive !== null) return primitive;
  const obj = value as object;

  if ((obj as { [ASYMMETRIC]?: () => string })[ASYMMETRIC]) {
    return (obj as unknown as { [ASYMMETRIC]: () => string })[ASYMMETRIC]();
  }
  if (seen.has(obj)) return '[Circular]';

  if (obj instanceof Date) return Number.isNaN(obj.getTime()) ? 'Invalid Date' : obj.toISOString();
  if (obj instanceof RegExp) return String(obj);
  if (obj instanceof Error) {
    const text = `${obj.name}: ${obj.message}`;
    return depth > 0 ? `[${text}]` : text;
  }
  if (obj instanceof Promise) return 'Promise { … }';
  if (obj instanceof WeakMap) return 'WeakMap { <items unknown> }';
  if (obj instanceof WeakSet) return 'WeakSet { <items unknown> }';

  const isArray = Array.isArray(obj);
  if (depth > MAX_DEPTH) {
    if (isArray) return '[Array]';
    const name = constructorName(obj);
    return `[${name ?? 'Object: null prototype'}]`;
  }

  seen.add(obj);
  try {
    if (isArray) {
      const items: string[] = [];
      let holes = 0;
      const flushHoles = () => {
        if (holes) items.push(`<${holes} empty item${holes > 1 ? 's' : ''}>`);
        holes = 0;
      };
      const limit = Math.min(obj.length, MAX_ITEMS);
      for (let i = 0; i < limit; i++) {
        if (!(i in obj)) {
          holes++;
          continue;
        }
        flushHoles();
        items.push(format(obj[i], depth + 1, seen));
      }
      flushHoles();
      if (obj.length > MAX_ITEMS) items.push(`... ${obj.length - MAX_ITEMS} more items`);
      const extra = Object.keys(obj)
        .filter((k) => !/^\d+$/.test(k))
        .map((k) => `${formatKey(k)}: ${format((obj as unknown as Record<string, unknown>)[k], depth + 1, seen)}`);
      return braces('', '[', [...items, ...extra], ']');
    }

    if (obj instanceof Map) {
      const items = [...obj].map(([k, v]) => `${format(k, depth + 1, seen)} => ${format(v, depth + 1, seen)}`);
      return braces(`Map(${obj.size})`, '{', items, '}');
    }
    if (obj instanceof Set) {
      const items = [...obj].map((v) => format(v, depth + 1, seen));
      return braces(`Set(${obj.size})`, '{', items, '}');
    }
    if (ArrayBuffer.isView(obj) && !(obj instanceof DataView)) {
      const arr = obj as unknown as ArrayLike<number | bigint>;
      const items = Array.from(arr, (v) => format(v, depth + 1, seen));
      return braces(`${constructorName(obj)}(${arr.length})`, '[', items, ']');
    }

    const name = constructorName(obj);
    const prefix = name === null ? '[Object: null prototype]' : name === 'Object' ? '' : name;
    return braces(prefix, '{', ownEntries(obj, depth, seen), '}');
  } finally {
    seen.delete(obj);
  }
}

export function inspect(value: unknown): string {
  return format(value, 0, new Set());
}

/** Как console.log склеивает аргументы: строки как есть, остальное — через inspect. */
export function formatArgs(args: unknown[]): string {
  return args.map((a) => (typeof a === 'string' ? a : inspect(a))).join(' ');
}
