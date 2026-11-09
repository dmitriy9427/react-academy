/**
 * Модель ScrollTrigger: чистые функции от чисел. Сверена с настоящим ScrollTrigger 3.15
 * (`scrolltrigger.test.ts`: настоящий ScrollTrigger в happy-dom с подставной раскладкой).
 *
 * Все величины вертикальные и в пикселях прокрутки (scrollTop), а не координаты на странице.
 */

export interface Layout {
  /** Верх триггера в координатах содержимого скроллера (расстояние от начала страницы). */
  triggerTop: number;
  triggerHeight: number;
  /** Высота видимой области скроллера. */
  viewport: number;
}

const KEYWORDS: Record<string, number> = { top: 0, left: 0, center: 0.5, bottom: 1, right: 1 };

/** «bottom-=40», «80%», «center», «50», «+=100%» → пиксели (доли считаются от size). */
export function offsetToPx(value: string | number, size: number): number {
  if (typeof value === 'number') return value;
  const eq = value.indexOf('=');
  let relative = 0;
  let base = value;
  if (eq >= 0) {
    relative = Number(value.charAt(eq - 1) + 1) * parseFloat(value.slice(eq + 1));
    if (value.indexOf('%') > eq) relative *= size / 100;
    base = value.slice(0, eq - 1);
  }
  const own = base in KEYWORDS ? KEYWORDS[base] * size : base.includes('%') ? (parseFloat(base) * size) / 100 : parseFloat(base) || 0;
  return relative + own;
}

/** То же без округления: «+=» ScrollTrigger прибавляет к ещё не округлённому start. */
const rawPosition = (value: string | number, layout: Layout): number => {
  if (typeof value === 'number' || (value.trim() !== '' && !isNaN(Number(value)))) return Number(value);
  const [local = '0', global = '0'] = value.trim().split(/\s+/);
  return layout.triggerTop + offsetToPx(local, layout.triggerHeight) - offsetToPx(global, layout.viewport);
};

/** Строка «сторона-триггера сторона-скроллера» → значение прокрутки, при котором две стороны совпадают. Результат округляется до пикселя, как у ScrollTrigger. */
export function parsePosition(value: string | number, layout: Layout): number {
  const raw = rawPosition(value, layout);
  return typeof value === 'number' ? raw : Math.round(raw);
}

export interface Range {
  start: number;
  end: number;
}

/**
 * start и end вместе. Без end — «bottom top». «+=N» отсчитывается от start (проценты — от высоты экрана).
 * Если конец выходит раньше начала, он равен началу.
 */
export function resolveRange(startValue: string | number, endValue: string | number | undefined, layout: Layout): Range {
  const start = parsePosition(startValue, layout);
  let end: number;
  const e = endValue === undefined || endValue === '' ? 'bottom top' : endValue;
  if (typeof e === 'string' && e.startsWith('+=') && !e.includes(' ')) end = Math.round(rawPosition(startValue, layout) + offsetToPx(e.slice(2), layout.viewport));
  else end = parsePosition(e, layout);
  return { start, end: Math.max(start, end) };
}

/** Доля пути от start до end, зажатая в 0..1. */
export function progressAt(scroll: number, { start, end }: Range): number {
  const p = (scroll - start) / (end - start);
  return p < 0 ? 0 : p > 1 ? 1 : p || 0;
}

export type Phase = 'before' | 'active' | 'after';

export const phaseOf = (progress: number): Phase => (progress <= 0 ? 'before' : progress >= 1 ? 'after' : 'active');

export type Callback = 'onEnter' | 'onLeave' | 'onEnterBack' | 'onLeaveBack';
export const CALLBACKS: Callback[] = ['onEnter', 'onLeave', 'onEnterBack', 'onLeaveBack'];

export interface Step {
  progress: number;
  direction: 1 | -1;
  isActive: boolean;
  /** Сработавшие колбэки по порядку. */
  callbacks: Callback[];
  /** Действие toggleActions для анимации (если оно есть). */
  action?: string;
}

/**
 * Один шаг ScrollTrigger: прошлый progress и новая прокрутка → что произошло.
 * Если progress не изменился, шага нет (undefined). Правила — из `update()` настоящего ScrollTrigger.
 */
export function step(prevProgress: number, scroll: number, range: Range, toggleActions = 'play none none none'): Step | undefined {
  const progress = progressAt(scroll, range);
  if (progress === prevProgress) return undefined;
  const isActive = progress > 0 && progress < 1;
  const wasActive = prevProgress > 0 && prevProgress < 1;
  const toggled = isActive !== wasActive;
  const stateChanged = toggled || !!progress !== !!prevProgress;
  const result: Step = { progress, direction: progress > prevProgress ? 1 : -1, isActive, callbacks: [] };
  if (!stateChanged) return result;

  // 0 — вход, 1 — выход, 2 — вход назад, 3 — выход назад
  let state = progress && !prevProgress ? 0 : progress === 1 ? 1 : prevProgress === 1 ? 2 : 3;
  const actions = toggleActions.split(' ');
  // Проскочили границу целиком: приоритет у «входа», но если для «выхода» действие задано, берётся оно
  result.action = (!toggled && actions[state + 1] !== 'none' && actions[state + 1]) || actions[state];
  result.callbacks.push(CALLBACKS[state]);
  if (!toggled) {
    // Из «до начала» сразу «после конца» (или наоборот): сработают оба колбэка, вход, затем выход
    state = progress === 1 ? 1 : 3;
    result.callbacks.push(CALLBACKS[state]);
  }
  return result;
}

/** Точки привязки как у `snap: число` или `snap: [массив]`; direction — направление последней прокрутки (0 — нет). */
export function snapProgress(value: number, snap: number | number[], direction = 0, threshold = 1e-3): number {
  if (Array.isArray(snap)) {
    const points = snap.slice().sort((a, b) => a - b);
    if (!direction) return points.reduce((best, p) => (Math.abs(p - value) < Math.abs(best - value) ? p : best), points[0]);
    if (direction > 0) {
      const v = value - threshold;
      return points.find((p) => p >= v) ?? points[points.length - 1];
    }
    const v = value + threshold;
    for (let i = points.length - 1; i >= 0; i--) if (points[i] <= v) return points[i];
    return points[0];
  }
  const nearest = (v: number) => Math.round(v / snap) * snap;
  const snapped = nearest(value);
  // Ближайшая точка лежит в нужную сторону (или почти совпадает) — берём её, иначе ищем ближайшую от value ± шаг
  if (!direction || Math.abs(snapped - value) < threshold || snapped - value < 0 === direction < 0) return snapped;
  return nearest(direction < 0 ? value - snap : value + snap);
}

export interface Pin {
  /** Насколько элемент сдвинут относительно своего обычного места. */
  offset: number;
  /** Высота обёртки pin-spacer: сам элемент плюс длина закрепления. */
  spacerHeight: number;
  phase: Phase;
}

/** Закрепление: пока прокрутка между start и end, элемент стоит на экране на месте. */
export function pinAt(scroll: number, { start, end }: Range, pinHeight: number): Pin {
  const length = end - start;
  const offset = Math.min(Math.max(scroll - start, 0), length);
  return { offset, spacerHeight: pinHeight + length, phase: phaseOf(progressAt(scroll, { start, end })) };
}

/** Две половины строки «сторона-триггера сторона-скроллера» в пикселях (для рисования линий); числа и «max» не делятся. */
export function sides(value: string | number, layout: Layout): { local: number; global: number } | null {
  if (typeof value === 'number' || value.trim() === '' || !isNaN(Number(value)) || (value.startsWith('+=') && !value.includes(' '))) return null;
  const [local = '0', global = '0'] = value.trim().split(/\s+/);
  return { local: offsetToPx(local, layout.triggerHeight), global: offsetToPx(global, layout.viewport) };
}
