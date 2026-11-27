// Модель распространения вариантов для VariantsViz: меню → пункты A, B, C, у B — разные пропсы.
// Сверена с настоящим Motion 14.10.1 в variants.test.ts (happy-dom, ручные кадры).
//
// Что подтвердил опыт:
// - родитель раздаёт метку только записанным детям; номер в очереди — среди записанных, по порядку в DOM;
// - пункт со строкой в initial/animate или с inherit={false} не записан: метка к нему не приходит;
// - новая метка посреди анимации: пункт замирает на текущем значении на время СВОЕЙ задержки,
//   потом едет с него к цели за полную длительность (переход линейный, 0.4 с);
// - inherit={false} без своих меток — у элемента нет ни одного значения из вариантов: виден сразу, стоит на месте.

export type ChildMode = 'variants' | 'animateLabel' | 'initialLabel' | 'animateObject' | 'inheritFalse';

export const MODES: ChildMode[] = ['variants', 'animateLabel', 'initialLabel', 'animateObject', 'inheritFalse'];

/** Как проп выглядит в коде у пункта B. */
export const MODE_PROP: Record<ChildMode, string> = {
  variants: '',
  animateLabel: ' animate="open"',
  initialLabel: ' initial="closed"',
  animateObject: ' animate={{ rotate: 5 }}',
  inheritFalse: ' inherit={false}',
};

export const KEYS = ['A', 'B', 'C'] as const;
export type Key = (typeof KEYS)[number];

export const DELAY_CHILDREN = 0.2;
export const STAGGER = 0.1;
export const DURATION = 0.4;

/** Событие: в момент t родитель получил animate="open" (true) или "closed" (false). */
export type MenuEvent = { t: number; open: boolean };

/** Записан ли пункт к родителю (получает его метку). */
export const follows = (key: Key, mode: ChildMode) =>
  key !== 'B' || mode === 'variants' || mode === 'animateObject';

/** Номер в очереди среди записанных детей (null — не записан). */
export function slot(key: Key, mode: ChildMode): number | null {
  if (!follows(key, mode)) return null;
  return KEYS.filter((k) => follows(k, mode)).indexOf(key);
}

/** Задержка пункта для метки: open — delayChildren + номер · шаг, closed — расписания нет, все сразу. */
export function delayOf(key: Key, mode: ChildMode, open: boolean): number | null {
  const n = slot(key, mode);
  if (n === null) return null;
  return open ? DELAY_CHILDREN + n * STAGGER : 0;
}

export type ItemPhase = 'closed' | 'wait' | 'run' | 'open' | 'alone' | 'bare';
export type ItemState = {
  key: Key;
  /** Прогресс 0 (closed: opacity 0, x −40) … 1 (open: opacity 1, x 0); null — значений вариантов нет. */
  p: number | null;
  opacity: number;
  x: number;
  rotate: number;
  phase: ItemPhase;
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Прогресс записанного пункта: события после монтирования (t = 0), меню закрыто на старте. */
function followerAt(delays: (number | null)[], events: MenuEvent[], t: number): { p: number; phase: ItemPhase } {
  let p = 0; // значение на начало текущего отрезка
  let from = 0; // откуда едет текущая анимация
  let target = 0;
  let start = 0; // когда стартует движение
  let moving = false;
  let label = false;
  const valueAt = (time: number) => (moving && time >= start ? from + (target - from) * clamp((time - start) / DURATION) : from);
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.t > t) break;
    if (e.open === label) continue; // та же метка — родитель ничего не делает
    label = e.open;
    p = valueAt(e.t); // старая анимация останавливается на месте
    from = p;
    target = e.open ? 1 : 0;
    start = e.t + (delays[i] ?? 0);
    moving = true;
  }
  const v = valueAt(t);
  if (!moving) return { p: 0, phase: 'closed' };
  if (t < start) return { p: v, phase: 'wait' };
  if (t < start + DURATION) return { p: v, phase: 'run' };
  return { p: v, phase: target === 1 ? 'open' : 'closed' };
}

export function itemsAt(mode: ChildMode, events: MenuEvent[], t: number): ItemState[] {
  return KEYS.map((key) => {
    const rotate = key === 'B' && mode === 'animateObject' && t > 0 ? 5 : 0;
    if (key === 'B' && mode === 'inheritFalse') return { key, p: null, opacity: 1, x: 0, rotate, phase: 'bare' };
    if (key === 'B' && mode === 'initialLabel') return { key, p: 0, opacity: 0, x: -40, rotate, phase: 'alone' };
    if (key === 'B' && mode === 'animateLabel') {
      const p = clamp(t / DURATION); // свой animate="open" — едет сразу при монтировании
      return { key, p, opacity: p, x: 0, rotate, phase: 'alone' };
    }
    const delays = events.map((e) => delayOf(key, mode, e.open));
    const { p, phase } = followerAt(delays, events, t);
    return { key, p, opacity: p, x: -40 * (1 - p), rotate, phase };
  });
}
