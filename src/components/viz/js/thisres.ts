/**
 * Модель для ThisResolver: как движок выбирает `this` для записи вызова.
 * Сцена (общая для всех случаев) — SCENE ниже. Каждая запись описывает три шага:
 * что слева от скобок (ссылка «база + имя» или значение), какое правило лестницы сработало,
 * какое значение получила функция до и после нормализации нестрогого режима.
 * Тест `js-viz.test.ts` выполняет каждую запись настоящим JS в обоих режимах и сверяет итог.
 */

export type ThisMode = 'strict' | 'sloppy';

export type Rung = 'arrow' | 'new' | 'bind' | 'call' | 'member' | 'default';

export const RUNGS: { id: Rung; label: string; test: string }[] = [
  { id: 'arrow', label: 'Стрелка?', test: 'у стрелки нет своего this — берётся там, где она написана' },
  { id: 'new', label: 'new?', test: 'new F() — this = новый объект' },
  { id: 'bind', label: 'bind?', test: 'функция — результат bind: this зашит внутри' },
  { id: 'call', label: 'call / apply?', test: 'this = первый аргумент' },
  { id: 'member', label: 'Через точку?', test: 'слева от скобок ссылка на свойство: this = база' },
  { id: 'default', label: 'Иначе', test: 'this = undefined (дальше решает режим)' },
];

/** Значение `this`: ключ, по которому тест сверяет с настоящим запуском. */
export type ThisKey = 'a' | 'b' | 'array' | 'undefined' | 'null' | '5' | 'Number{5}' | 'globalThis' | 'new';

export const THIS_LABEL: Record<ThisKey, string> = {
  a: 'объект a',
  b: 'объект b',
  array: 'массив [a.who]',
  undefined: 'undefined',
  null: 'null',
  '5': '5 (примитив как есть)',
  'Number{5}': 'Number {5} (объект-обёртка)',
  globalThis: 'globalThis (window в браузере)',
  new: 'новый объект (прототип who.prototype)',
};

export const SCENE = `function who() { return this; }
const arrow = () => this;   // стрелка на верхнем уровне
const a = { name: 'a', who, arrow };
const b = { name: 'b', who };
const bound = who.bind(b);`;

export interface ThisCase {
  id: string;
  /** Подготовка перед вызовом (необязательно). */
  pre?: string;
  /** Выражение вызова. */
  expr: string;
  /** Ссылка «база + имя», если слева от скобок ссылка на свойство. */
  ref: { base: string; name: string } | null;
  /** Что именно слева от скобок и почему. */
  left: string;
  rung: Rung;
  /** Почему сработало именно это правило. */
  why: string;
  /** Значение, которое правило передаёт функции (до нормализации). */
  raw: ThisKey | 'lexical';
}

export const THIS_CASES: ThisCase[] = [
  {
    id: 'member',
    expr: 'a.who()',
    ref: { base: 'a', name: 'who' },
    left: 'Выражение a.who — ссылка: база a, имя who. Скобки вызова получают ссылку целиком.',
    rung: 'member',
    why: 'Не стрелка, не new, не bind, не call — а ссылка на свойство: this = база.',
    raw: 'a',
  },
  {
    id: 'group',
    expr: '(a.who)()',
    ref: { base: 'a', name: 'who' },
    left: 'Скобки-группировка возвращают то, что внутри, не трогая: это всё ещё ссылка (a, who).',
    rung: 'member',
    why: 'Ссылка на свойство дошла до вызова — this = база.',
    raw: 'a',
  },
  {
    id: 'bracket',
    expr: "a['who']()",
    ref: { base: 'a', name: "'who'" },
    left: 'Квадратные скобки — тоже доступ к свойству: ссылка (a, \'who\').',
    rung: 'member',
    why: 'Ссылка на свойство — this = база.',
    raw: 'a',
  },
  {
    id: 'optional',
    expr: 'a.who?.()',
    ref: { base: 'a', name: 'who' },
    left: 'Необязательный вызов ?.() проверяет, что функция есть, и сохраняет ссылку (a, who).',
    rung: 'member',
    why: 'Ссылка на свойство — this = база.',
    raw: 'a',
  },
  {
    id: 'copy',
    pre: 'const f = a.who;',
    expr: 'f()',
    ref: null,
    left: 'f — ссылка на переменную, а не на свойство: объекта-базы нет. В f лежит только функция (её скопировали из a.who).',
    rung: 'default',
    why: 'Ни одно правило выше не подошло: вызов «просто так».',
    raw: 'undefined',
  },
  {
    id: 'comma',
    expr: '(0, a.who)()',
    ref: null,
    left: 'Оператор «запятая» вычисляет оба выражения и отдаёт значение последнего (GetValue): ссылка разобрана, осталась голая функция.',
    rung: 'default',
    why: 'Слева от скобок значение, а не ссылка на свойство.',
    raw: 'undefined',
  },
  {
    id: 'assign',
    expr: '(a.w2 = a.who)()',
    ref: null,
    left: 'Присваивание возвращает значение — функцию, а не ссылку.',
    rung: 'default',
    why: 'Слева от скобок значение — базы нет.',
    raw: 'undefined',
  },
  {
    id: 'or',
    expr: '(a.who || b.who)()',
    ref: null,
    left: 'Оператор || отдаёт значение одного из операндов — функцию без базы.',
    rung: 'default',
    why: 'Слева от скобок значение — базы нет.',
    raw: 'undefined',
  },
  {
    id: 'array',
    expr: '[a.who][0]()',
    ref: { base: '[a.who]', name: '0' },
    left: 'Функцию положили в массив и достали по индексу: ссылка (массив, 0). База — массив, а не a.',
    rung: 'member',
    why: 'Ссылка на свойство — this = непосредственная база, то есть массив.',
    raw: 'array',
  },
  {
    id: 'call',
    expr: 'who.call(b)',
    ref: null,
    left: 'who.call — метод функции; он сам вызывает who и передаёт первый аргумент как this.',
    rung: 'call',
    why: 'Явная привязка: this = первый аргумент call.',
    raw: 'b',
  },
  {
    id: 'call-null',
    expr: 'who.call(null)',
    ref: null,
    left: 'call передаёт null как this.',
    rung: 'call',
    why: 'Явная привязка: this = null. Что будет дальше, решает режим функции.',
    raw: 'null',
  },
  {
    id: 'call-5',
    expr: 'who.call(5)',
    ref: null,
    left: 'call передаёт примитив 5 как this.',
    rung: 'call',
    why: 'Явная привязка: this = 5. Нестрогая функция обернёт его в объект.',
    raw: '5',
  },
  {
    id: 'bound',
    expr: 'bound()',
    ref: null,
    left: 'bound — переменная, базы нет. Но в ней лежит обёртка из who.bind(b).',
    rung: 'bind',
    why: 'Обёртка bind сама вызывает who с зашитым this = b; как вызвали обёртку — неважно.',
    raw: 'b',
  },
  {
    id: 'bound-call',
    expr: 'bound.call(a)',
    ref: null,
    left: 'call передаёт a — но как this обёртки, а не who.',
    rung: 'bind',
    why: 'bind проверяется раньше call: обёртка свой this не использует и зовёт who с b.',
    raw: 'b',
  },
  {
    id: 'new',
    expr: 'new who()',
    ref: null,
    left: 'new создаёт пустой объект с прототипом who.prototype и вызывает who.',
    rung: 'new',
    why: 'new — сильнейшее правило: this = новый объект.',
    raw: 'new',
  },
  {
    id: 'new-bound',
    expr: 'new bound()',
    ref: null,
    left: 'new у bound-функции: объект создаётся по прототипу исходной who.',
    rung: 'new',
    why: 'new сильнее bind: зашитый b игнорируется (а предзаданные аргументы остались бы).',
    raw: 'new',
  },
  {
    id: 'arrow',
    expr: 'a.arrow()',
    ref: { base: 'a', name: 'arrow' },
    left: 'Ссылка (a, arrow) есть, и вызов передал бы this = a…',
    rung: 'arrow',
    why: '…но у стрелки нет своего this: он ищется как переменная там, где она написана, — на верхнем уровне файла.',
    raw: 'lexical',
  },
  {
    id: 'arrow-call',
    expr: 'arrow.call(b)',
    ref: null,
    left: 'call передаёт b как this.',
    rung: 'arrow',
    why: 'Стрелка проверяется первой: переданный this игнорируется, берётся this верхнего уровня.',
    raw: 'lexical',
  },
];

export interface Resolved {
  /** Индекс сработавшей ступени в RUNGS. */
  rungIndex: number;
  /** Что передало правило. */
  raw: ThisKey;
  /** Что увидит функция. */
  final: ThisKey;
  /** Пояснение к последнему шагу. */
  note: string;
}

export function resolveThis(c: ThisCase, mode: ThisMode): Resolved {
  const rungIndex = RUNGS.findIndex((r) => r.id === c.rung);
  if (c.raw === 'lexical') {
    const top: ThisKey = mode === 'strict' ? 'undefined' : 'globalThis';
    return {
      rungIndex,
      raw: top,
      final: top,
      note:
        mode === 'strict'
          ? 'На верхнем уровне ES-модуля this = undefined — его и берёт стрелка.'
          : 'На верхнем уровне обычного скрипта this = globalThis — его и берёт стрелка.',
    };
  }
  const raw = c.raw;
  if (mode === 'strict') {
    return { rungIndex, raw, final: raw, note: 'Строгая функция получает this как есть, без исправлений.' };
  }
  if (raw === 'undefined' || raw === 'null') {
    return { rungIndex, raw, final: 'globalThis', note: `Нестрогая функция заменяет ${raw} на глобальный объект.` };
  }
  if (raw === '5') {
    return { rungIndex, raw, final: 'Number{5}', note: 'Нестрогая функция оборачивает примитив в объект: Object(5).' };
  }
  return { rungIndex, raw, final: raw, note: 'Объект нестрогая функция оставляет как есть.' };
}

/** Код целиком для показа и для теста. */
export function caseCode(c: ThisCase): string {
  return SCENE + '\n\n' + (c.pre ? c.pre + '\n' : '') + c.expr + ';';
}
