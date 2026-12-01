/**
 * Модель для SentryIssueViz (урок 28/01): разбор стека, расшифровка по source map, группировка событий в проблемы.
 * Алгоритмы повторяют эталоны задач урока (`parseStack`, `decodeVlq`, `createSourceMap`, `fingerprint`
 * в `content/28-observability/01-sentry-sourcemaps.ex.ts`), но отдают промежуточные шаги для показа.
 *
 * Бандл и карта ниже собраны скриптом через `source-map-js` (как в проверке задач урока) из трёх исходников
 * магазина так, чтобы позиции совпали со стеком урока: `app-3f9a1c.js:1:232`, `:307`, `:324`. `cart.js` —
 * тот же, что в лабе.
 */

export const SHOP_SOURCES: Record<string, string> = {
  'src/analytics.js': `const queue = [];

export function track(name, data = {}) {
  queue.push({ name, data, at: Date.now(), href: location.href });
  if (queue.length >= 10) flush();
}

function flush() {
  navigator.sendBeacon('/api/v2/events', JSON.stringify(queue.splice(0)));
}`,
  'src/cart.js': `export function cartTotal(items) {
  let total = 0;
  for (const item of items) {
    total += item.price * item.qty;
  }
  return total;
}`,
  'src/main.js': `import { track } from './analytics.js';
import { cartTotal } from './cart.js';

track('open_checkout', { ab: 'cart-2' });
function checkout(items) {
  return cartTotal(items);
}

console.log(checkout(JSON.parse(localStorage.cart)));`,
};

export const BUNDLE_FILE = 'app-3f9a1c.js';
export const BUNDLE_URL = `https://shop.example/assets/${BUNDLE_FILE}`;

/** минифицированный бандл: одна строка, 362 символа */
export const BUNDLE_CODE =
  '(()=>{var i=[];function s(t,o={}){i.push({name:t,data:o,at:Date.now(),href:location.href}),i.length>=10&&a()}function a(){navigator.sendBeacon("/api/v2/events",JSON.stringify(i.splice(0)))}function c(t){let o=0;for(let n of t)o+=n.price*n.qty;return o}s("open_checkout",{ab:"cart-2"});function l(t){return c(t)}console.log(l(JSON.parse(localStorage.cart)));})();';

export type RawMap = { version: 3; file: string; sources: string[]; names: string[]; mappings: string };

export const SHOP_MAP: RawMap = {
  version: 3,
  file: BUNDLE_FILE,
  sources: ['src/analytics.js', 'src/cart.js', 'src/main.js'],
  names: ['queue', 'track', 'name', 'data', 'flush', 'cartTotal', 'items', 'total', 'item', 'checkout'],
  mappings:
    'A,MAAA,IAAMA,CAAQ,IAEd,SAAgBC,CAAMC,EAAMC,OAC1BH,CAAM,wBAAuB,gBAAkB,gBAC3CA,CAAM,aAAcI,CAAK,GAG/B,SAASA,CAAK,GACZ,sCAAuC,eAAeJ,CAAM,aCRvD,SAASK,CAAUC,EACxB,MAAIC,CAAQ,GACZ,QAAWC,CAAK,IAAGF,CAAK,CACtBC,CAAM,EAAGC,CAAI,CAAC,MAAQA,CAAK,KAE7B,OAAOD,ECFTN,CAAK,gCACL,SAASQ,CAASH,EAChB,SAAOD,CAAUC,EACnB,EAEA,YAAYG,CAAQ,iC',
};

/** стек из урока: Chrome, продакшен */
export const PROD_STACK = `TypeError: Cannot read properties of undefined (reading 'price')
    at c (${BUNDLE_URL}:1:232)
    at l (${BUNDLE_URL}:1:307)
    at ${BUNDLE_URL}:1:324`;

/* ---------------- parseStack ---------------- */

export type Frame = { fn: string | null; file: string; line: number; col: number };

export function parseStack(text: string): Frame[] {
  const frames: Frame[] = [];
  for (const raw of text.split('\n')) {
    const m = /^\s*at\s+(?:async\s+)?(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?\s*$/.exec(raw);
    if (!m) continue;
    frames.push({ fn: m[1] === undefined ? null : m[1], file: m[2], line: Number(m[3]), col: Number(m[4]) });
  }
  return frames;
}

/* ---------------- Base64 VLQ и карта ---------------- */

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function decodeVlq(segment: string): number[] {
  const out: number[] = [];
  let value = 0;
  let shift = 0;
  for (const ch of segment) {
    const digit = BASE64.indexOf(ch);
    if (digit < 0) throw new Error('bad char ' + ch);
    value += (digit & 31) * 2 ** shift;
    if (digit & 32) shift += 5;
    else {
      const half = Math.floor(value / 2);
      out.push(value % 2 === 1 ? (half === 0 ? 0 : -half) : half);
      value = 0;
      shift = 0;
    }
  }
  if (shift !== 0) throw new Error('unfinished');
  return out;
}

/** Запись карты со всеми промежуточными числами: буквы, разницы, накопленные значения */
export type Segment = {
  index: number;
  line: number;
  text: string;
  deltas: number[];
  gCol: number;
  mapped: boolean;
  src: number;
  oLine: number;
  oCol: number;
  name: number;
};

export function parseMappings(mappings: string): Segment[][] {
  const lines: Segment[][] = [];
  let src = 0;
  let oLine = 0;
  let oCol = 0;
  let name = 0;
  let index = 0;
  mappings.split(';').forEach((lineText, li) => {
    const segs: Segment[] = [];
    let gCol = 0;
    if (lineText !== '') {
      for (const text of lineText.split(',')) {
        const f = decodeVlq(text);
        gCol += f[0];
        if (f.length === 1) {
          segs.push({ index: index++, line: li + 1, text, deltas: f, gCol, mapped: false, src: -1, oLine: -1, oCol: -1, name: -1 });
          continue;
        }
        src += f[1];
        oLine += f[2];
        oCol += f[3];
        if (f.length > 4) name += f[4];
        segs.push({ index: index++, line: li + 1, text, deltas: f, gCol, mapped: true, src, oLine, oCol, name: f.length > 4 ? name : -1 });
      }
    }
    lines.push(segs);
  });
  return lines;
}

export type Original = { source: string; line: number; column: number; name: string | null };

/** Поиск как в `createSourceMap`: строка с 1, колонка с 0; последняя запись с колонкой ≤ искомой */
export function lookup(map: RawMap, lines: Segment[][], line: number, column: number): { seg: Segment | null; next: Segment | null; result: Original | null } {
  const segs = lines[line - 1];
  if (!segs) return { seg: null, next: null, result: null };
  let best: Segment | null = null;
  let next: Segment | null = null;
  for (const s of segs) {
    if (s.gCol <= column) best = s;
    else {
      next = s;
      break;
    }
  }
  if (!best || !best.mapped) return { seg: best, next, result: null };
  return {
    seg: best,
    next,
    result: { source: map.sources[best.src], line: best.oLine + 1, column: best.oCol, name: best.name >= 0 ? map.names[best.name] : null },
  };
}

export type Symbolicated = {
  frame: Frame;
  /** колонка карты: колонка стека минус 1 */
  mapCol: number;
  seg: Segment | null;
  next: Segment | null;
  original: Original | null;
  /** имя функции: из записи на месте вызова (кадр ниже по стеку) */
  fnName: string | null;
  fnFrom: number | null;
};

export function symbolicate(stack: string, map: RawMap = SHOP_MAP): Symbolicated[] {
  const lines = parseMappings(map.mappings);
  const frames = parseStack(stack);
  return frames.map((frame, i) => {
    const mapCol = frame.col - 1;
    const { seg, next, result } = lookup(map, lines, frame.line, mapCol);
    const caller = frames[i + 1];
    const callSite = caller ? lookup(map, lines, caller.line, caller.col - 1).result : null;
    return { frame, mapCol, seg, next, original: result, fnName: frame.fn === null ? null : (callSite?.name ?? null), fnFrom: caller ? caller.col : null };
  });
}

/* ---------------- группировка ---------------- */

export type EvFrame = { file: string; fn: string | null; line: number; inApp?: boolean };
export type ErrEvent = {
  id: string;
  type: string;
  message: string;
  frames: EvFrame[];
  fingerprint?: string[];
  user: string;
  release: string;
  /** что этим событием показываем */
  note: string;
};

export function normalizeMessage(message: string): string {
  return message
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    .replace(/\b(?:0x)?[0-9a-f]{8,}\b/gi, '<id>')
    .replace(/\d+/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim();
}

export type FpExplain = { key: string; by: 'frames' | 'message'; used: EvFrame[]; dropped: EvFrame[]; normalized?: string; manual?: string[] };

export function fingerprint(e: Pick<ErrEvent, 'type' | 'message' | 'frames' | 'fingerprint'>): FpExplain {
  const frames = e.frames || [];
  const inApp = frames.filter((f) => f.inApp !== false);
  const used = inApp.length > 0 ? inApp : frames;
  const dropped = frames.filter((f) => !used.includes(f));
  let base: string;
  let normalized: string | undefined;
  if (used.length > 0) base = e.type + '|' + JSON.stringify(used.map((f) => [f.file, f.fn === undefined ? null : f.fn]));
  else {
    normalized = normalizeMessage(e.message);
    base = e.type + '|' + normalized;
  }
  const manual = Array.isArray(e.fingerprint) && e.fingerprint.length > 0 ? e.fingerprint : undefined;
  const key = manual ? manual.map((p) => (p === '{{ default }}' ? base : p)).join('|') : base;
  return { key, by: used.length > 0 ? 'frames' : 'message', used, dropped, normalized, manual };
}

const PRICE = "Cannot read properties of undefined (reading 'price')";
const CART: EvFrame[] = [
  { file: 'src/cart.js', fn: 'cartTotal', line: 4 },
  { file: 'src/main.js', fn: 'checkout', line: 6 },
];

export const EVENTS: ErrEvent[] = [
  { id: 'e1', type: 'TypeError', message: PRICE, frames: CART, user: 'u1', release: 'shop@2.4.0', note: 'Первое падение корзины: такой проблемы ещё нет — создаётся новая.' },
  { id: 'e2', type: 'TypeError', message: PRICE, frames: CART, user: 'u2', release: 'shop@2.4.0', note: 'То же у другого пользователя: событие +1, пользователей +1.' },
  { id: 'e3', type: 'TypeError', message: PRICE, frames: CART, user: 'u1', release: 'shop@2.4.0', note: 'Тот же u1 снова открыл корзину: событий +1, а пользователей по-прежнему два.' },
  {
    id: 'e4',
    type: 'TypeError',
    message: PRICE,
    frames: [
      { file: 'src/cart.js', fn: 'cartTotal', line: 5 },
      { file: 'src/main.js', fn: 'checkout', line: 7 },
    ],
    user: 'u3',
    release: 'shop@2.4.1',
    note: 'Версия 2.4.1: выше в файлах добавили строку, номера сдвинулись (5 и 7 вместо 4 и 6). Строки в отпечаток не входят — проблема та же.',
  },
  {
    id: 'e5',
    type: 'TypeError',
    message: PRICE,
    frames: [...CART, { file: 'node_modules/react-dom/client.js', fn: 'commitRoot', line: 9120, inApp: false }],
    user: 'u4',
    release: 'shop@2.4.1',
    note: 'Внизу стека появился чужой кадр из node_modules (вызов пришёл через React). Чужие кадры отбрасываются — проблема та же.',
  },
  { id: 'e6', type: 'Error', message: 'Order 4821 failed', frames: [], user: 'u5', release: 'shop@2.4.1', note: 'Ошибка без кадров (скрипт с чужого домена): отпечаток — по сообщению, номер заказа подчищается в <n>.' },
  { id: 'e7', type: 'Error', message: 'Order 77 failed', frames: [], user: 'u2', release: 'shop@2.4.1', note: 'Другой номер заказа, та же причина: после подчистки сообщение совпало — одна проблема.' },
  {
    id: 'e8',
    type: 'TypeError',
    message: PRICE,
    frames: [
      { file: 'src/table.js', fn: 'formatRow', line: 12 },
      { file: 'src/orders.js', fn: 'renderOrders', line: 30 },
    ],
    user: 'u6',
    release: 'shop@2.4.1',
    note: 'Текст тот же, но упало в другом месте — в таблице заказов. Это другой баг: по стеку — отдельная проблема.',
  },
  {
    id: 'e9',
    type: 'TypeError',
    message: "Cannot read properties of undefined (reading 'discount')",
    frames: [
      { file: 'src/promo.js', fn: 'applyPromo', line: 4 },
      { file: 'src/main.js', fn: 'onPromoSubmit', line: 21 },
    ],
    user: 'u7',
    release: 'shop@2.4.1',
    note: 'Промокод из таблицы хлебных крошек урока: другой стек и другой текст — новая проблема.',
  },
  {
    id: 'e10',
    type: 'TypeError',
    message: PRICE,
    frames: CART,
    fingerprint: ['{{ default }}', 'eu'],
    user: 'u8',
    release: 'shop@2.4.1',
    note: "Ручной отпечаток ['{{ default }}', 'eu']: обычная группировка, но отдельно для Европы — своя проблема.",
  },
];

export type GroupMode = 'text' | 'fingerprint';

export type Issue = { key: string; title: string; culprit: string; events: number; users: Set<string>; ids: string[]; releases: Set<string> };

export const groupKey = (e: ErrEvent, mode: GroupMode) => (mode === 'text' ? `${e.type}: ${e.message}` : fingerprint(e).key);

/** Раскладывает первые `count` событий по проблемам; порядок проблем — по появлению */
export function groupEvents(events: ErrEvent[], mode: GroupMode, count = events.length): Issue[] {
  const issues: Issue[] = [];
  for (const e of events.slice(0, count)) {
    const key = groupKey(e, mode);
    let issue = issues.find((i) => i.key === key);
    if (!issue) {
      const top = fingerprint(e).used[0];
      issue = {
        key,
        title: `${e.type}: ${e.message}`,
        culprit: top ? `${top.fn ?? '?'} (${top.file})` : '—',
        events: 0,
        users: new Set(),
        ids: [],
        releases: new Set(),
      };
      issues.push(issue);
    }
    issue.events += 1;
    issue.users.add(e.user);
    issue.ids.push(e.id);
    issue.releases.add(e.release);
  }
  return issues;
}
