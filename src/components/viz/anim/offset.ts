// Модель offset у useScroll / scroll() (Motion 14.10.1):
// framer-motion/dist/es/render/dom/scroll/offsets/{edge,offset,index}.mjs — resolveEdge, resolveOffset, offsetsToProgress.
// Сверена с настоящим scroll() в offset.test.ts.

export interface Layout {
  targetTop: number; // верх цели от начала содержимого, px
  targetHeight: number;
  viewport: number; // высота окна прокрутки
}

export type Entry = string | number;

const NAMED: Record<string, number> = { start: 0, center: 0.5, end: 1 };

/** Одна точка записи → пиксели от верха отрезка длиной size (vh/vw в схеме не нужны). */
export function edge(value: Entry, size: number): number {
  let v: Entry = value;
  if (typeof v === 'string' && v in NAMED) v = NAMED[v];
  if (typeof v === 'string') {
    const n = parseFloat(v);
    if (v.endsWith('px')) return n;
    v = v.endsWith('%') ? n / 100 : n;
  }
  return size * v;
}

/** Запись → пара [точка цели, точка окна], как её понимает Motion. */
export function pair(entry: Entry): [Entry, Entry] {
  if (typeof entry === 'number') return [entry, entry];
  const s = entry.trim();
  if (s.includes(' ')) {
    const [a, b] = s.split(' ');
    return [a, b];
  }
  return [s, s in NAMED ? s : '0'];
}

export interface Meeting {
  target: number; // точка на цели, px от её верха
  window: number; // точка на окне, px от его верха
  scroll: number; // прокрутка, на которой они совпадают
}

export function meet(entry: Entry, layout: Layout): Meeting {
  const [a, b] = pair(entry);
  const target = edge(a, layout.targetHeight);
  const window = edge(b, layout.viewport);
  return { target, window, scroll: layout.targetTop + target - window };
}

/** Прогресс по значениям прокрутки точек — offsetsToProgress + clamp, как у Motion. */
export function progressOf(points: number[], v: number): number {
  const n = points.length - 1;
  if (n < 1) return 0;
  const reverse = points[0] > points[n];
  const at = (i: number) => points[reverse ? n - i : i];
  if (points[0] === points[1] && v < at(0)) return reverse ? 1 : 0;
  let i = 0;
  while (i < n - 1 && v >= at(i + 1)) i++;
  const range = at(i + 1) - at(i);
  const p = (i + (range ? (v - at(i)) / range : 1)) / n;
  return Math.min(1, Math.max(0, reverse ? 1 - p : p));
}

export function progressAt(offsets: Entry[], layout: Layout, scroll: number): number {
  return progressOf(offsets.map((e) => meet(e, layout).scroll), scroll);
}

/** Записи, которые схема даёт выбрать для каждой точки. */
export const ENTRIES = ['start end', 'start 80%', 'start center', 'end end', 'center center', 'start start', 'end center', 'end start'];

export const PRESETS: { name: string; offsets: string[] }[] = [
  { name: 'въезд → выезд', offsets: ['start end', 'end start'] },
  { name: 'по умолчанию', offsets: ['start start', 'end end'] },
  { name: 'до середины', offsets: ['start end', 'center center'] },
  { name: 'три точки', offsets: ['start end', 'start center', 'end start'] },
  { name: 'наоборот', offsets: ['end start', 'start end'] },
];
