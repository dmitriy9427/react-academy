// Модель layout-анимации Motion (проекция). Сверена с настоящим Motion 14.10.1 в layout.test.ts.
// Исходник: motion-dom/projection — geometry/delta-calc.mjs (calcAxisDelta), styles/transform.mjs
// (buildProjectionTransform), styles/scale-border-radius.mjs, styles/scale-box-shadow.mjs.

/** Прямоугольник на странице: левый верхний угол и размеры, px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Что делает элемент поверх своей настоящей раскладки: сдвиг центра и масштаб (transform-origin 50% 50%). */
export interface Projection {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
}

/** layout={true} | layout="position" | layout="size". */
export type LayoutMode = 'true' | 'position' | 'size';

const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/**
 * Где элемент должен быть ВИДЕН на прогрессе p (0 — старое место, 1 — новое).
 * true: и угол, и размер плывут; position: плывёт левый верхний угол, размер сразу новый;
 * size: угол сразу новый, плывёт размер.
 */
export function visualBox(before: Box, after: Box, p: number, mode: LayoutMode = 'true'): Box {
  const pos = mode !== 'size';
  const size = mode !== 'position';
  return {
    x: pos ? mix(before.x, after.x, p) : after.x,
    y: pos ? mix(before.y, after.y, p) : after.y,
    w: size ? mix(before.w, after.w, p) : after.w,
    h: size ? mix(before.h, after.h, p) : after.h,
  };
}

/**
 * Transform, который превращает настоящую раскладку layout в видимый прямоугольник visual.
 * Как calcAxisDelta: масштаб — отношение размеров, сдвиг — разность центров; мелочь округляется до 1 и 0.
 */
export function projection(layout: Box, visual: Box): Projection {
  const axis = (min: number, len: number, vMin: number, vLen: number) => {
    let s = vLen / len;
    let t = vMin + vLen / 2 - (min + len / 2);
    if (Math.abs(s - 1) <= 0.0001 || Number.isNaN(s)) s = 1;
    if (Math.abs(t) <= 0.01 || Number.isNaN(t)) t = 0;
    return [t, s];
  };
  const [tx, sx] = axis(layout.x, layout.w, visual.x, visual.w);
  const [ty, sy] = axis(layout.y, layout.h, visual.y, visual.h);
  return { tx, ty, sx, sy };
}

/**
 * Ребёнок с layout внутри родителя, у которого своя проекция. Ребёнок хочет быть виден в childVisual,
 * а родительский transform уже сдвинул и растянул его. Сдвиг делится на масштаб родителя (treeScale),
 * масштаб ребёнка компенсирует родительский.
 */
export function childProjection(parentLayout: Box, parent: Projection, childLayout: Box, childVisual: Box): Projection {
  // куда родитель унёс центр ребёнка (масштаб от центра родителя, потом сдвиг)
  const pcx = parentLayout.x + parentLayout.w / 2;
  const pcy = parentLayout.y + parentLayout.h / 2;
  const ccx = childLayout.x + childLayout.w / 2;
  const ccy = childLayout.y + childLayout.h / 2;
  const seenX = pcx + (ccx - pcx) * parent.sx + parent.tx;
  const seenY = pcy + (ccy - pcy) * parent.sy + parent.ty;
  const fix = (v: number) => (Math.abs(v) <= 0.01 ? 0 : v);
  const fixS = (v: number) => (Math.abs(v - 1) <= 0.0001 ? 1 : v);
  return {
    tx: fix((childVisual.x + childVisual.w / 2 - seenX) / parent.sx),
    ty: fix((childVisual.y + childVisual.h / 2 - seenY) / parent.sy),
    sx: fixS(childVisual.w / (childLayout.w * parent.sx)),
    sy: fixS(childVisual.h / (childLayout.h * parent.sy)),
  };
}

/** Строка transform так, как её пишет Motion (без поворотов). */
export function transformCss({ tx, ty, sx, sy }: Projection): string {
  let s = tx || ty ? `translate3d(${tx}px, ${ty}px, 0px) ` : '';
  if (sx !== 1 || sy !== 1) s += `scale(${sx}, ${sy})`;
  return s.trim() || 'none';
}

/**
 * Коррекция скругления: радиус в px Motion переводит в проценты ВИДИМОГО прямоугольника.
 * Проценты считаются от настоящей раскладки, потом transform растягивает их ровно до visual — на экране r px.
 */
export function radiusCss(r: number, visual: Box): string {
  const pct = (len: number) => (len === 0 ? 0 : (r / len) * 100);
  return `${pct(visual.w)}% ${pct(visual.h)}%`;
}

/** Что видит глаз БЕЗ коррекции: радиус r px растянут масштабом по каждой оси. */
export function seenRadius(r: number, p: Projection): { rx: number; ry: number } {
  return { rx: r * p.sx, ry: r * p.sy };
}

/** Коррекция тени: смещения делятся на масштаб своей оси, размытие и разброс — на средний масштаб. */
export function shadowCorrection(
  shadow: { x: number; y: number; blur: number; spread: number },
  p: Projection,
): { x: number; y: number; blur: number; spread: number } {
  const avg = (p.sx + p.sy) / 2;
  return { x: shadow.x / p.sx, y: shadow.y / p.sy, blur: shadow.blur / avg, spread: shadow.spread / avg };
}

/** Кривая по умолчанию для layout-анимаций Motion: tween 0.45 с, ease [0.4, 0, 0.1, 1]. */
export const LAYOUT_DEFAULT = { duration: 0.45, ease: [0.4, 0, 0.1, 1] as const };

/** cubic-bezier(x1, y1, x2, y2) — значение кривой на доле времени t (метод Ньютона + деление пополам). */
export function cubicBezierAt(x1: number, y1: number, x2: number, y2: number, t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const bx = (u: number) => 3 * u * (1 - u) ** 2 * x1 + 3 * u * u * (1 - u) * x2 + u ** 3;
  const by = (u: number) => 3 * u * (1 - u) ** 2 * y1 + 3 * u * u * (1 - u) * y2 + u ** 3;
  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 40; i++) {
    u = (lo + hi) / 2;
    if (bx(u) < t) lo = u;
    else hi = u;
  }
  return by(u);
}
