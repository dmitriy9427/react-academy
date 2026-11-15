// Модель 2D SDF (урок 42/07): формулы фигур точь-в-точь как в шейдерах урока, «настоящее» расстояние до контура
// перебором отрезков (чтобы показать ближайшую точку и проверить формулы) и расчёт по шагам для точки под курсором.

export type V = [number, number];

export type ShapeId = 'circle' | 'box' | 'roundBox' | 'segment' | 'polygon' | 'star';

export interface SdfParams {
  /** Радиус круга, многоугольника, внешний радиус звезды. */
  r: number;
  /** Половинки сторон прямоугольника. */
  b: V;
  /** Радиус скругления углов. */
  round: number;
  /** Концы отрезка. */
  a: V;
  e: V;
  /** Толщина (радиус) капсулы вокруг отрезка. */
  thick: number;
  /** Число сторон многоугольника / лучей звезды. */
  n: number;
  /** Внутренний радиус звезды. */
  inner: number;
}

export const DEFAULT_PARAMS: SdfParams = {
  r: 0.6,
  b: [0.75, 0.45],
  round: 0.2,
  a: [-0.7, -0.3],
  e: [0.6, 0.35],
  thick: 0.12,
  n: 5,
  inner: 0.3,
};

const len = (x: number, y: number) => Math.hypot(x, y);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
/** mod из GLSL: x − y·floor(x / y), результат всегда от 0 до y (в отличие от % в JS). */
export const glslMod = (x: number, y: number) => x - y * Math.floor(x / y);

export function sdCircle(p: V, r: number) {
  return len(p[0], p[1]) - r;
}

export function sdBox(p: V, b: V) {
  const qx = Math.abs(p[0]) - b[0];
  const qy = Math.abs(p[1]) - b[1];
  return len(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
}

export function sdRoundBox(p: V, b: V, r: number) {
  return sdBox(p, [b[0] - r, b[1] - r]) - r;
}

/** Расстояние до отрезка ab и параметр h ближайшей точки a + (b − a)·h. */
export function segmentInfo(p: V, a: V, b: V) {
  const pa: V = [p[0] - a[0], p[1] - a[1]];
  const ba: V = [b[0] - a[0], b[1] - a[1]];
  const bb = ba[0] * ba[0] + ba[1] * ba[1];
  const raw = bb > 0 ? (pa[0] * ba[0] + pa[1] * ba[1]) / bb : 0;
  const h = clamp(raw, 0, 1);
  const near: V = [a[0] + ba[0] * h, a[1] + ba[1] * h];
  return { pa, ba, raw, h, near, d: len(pa[0] - ba[0] * h, pa[1] - ba[1] * h) };
}

export function sdSegment(p: V, a: V, b: V, thick = 0) {
  return segmentInfo(p, a, b).d - thick;
}

/**
 * Правильный n-угольник с радиусом описанной окружности r, вершина вверху. Как в шейдере:
 * угол от оси y → сложить в сектор одной стороны → расстояние до вертикального отрезка x = ap, |y| ≤ h.
 */
export function polygonInfo(p: V, r: number, n: number) {
  const an = (2 * Math.PI) / n;
  const a = Math.atan2(p[0], p[1]); // угол от оси y по часовой
  const bAng = glslMod(a, an) - an / 2; // угол от нормали своей стороны, −an/2..an/2
  const rho = len(p[0], p[1]);
  const q: V = [rho * Math.cos(bAng), rho * Math.abs(Math.sin(bAng))];
  const ap = r * Math.cos(an / 2);
  const h = r * Math.sin(an / 2);
  const ex = q[0] - ap;
  const ey = Math.max(q[1] - h, 0);
  const d = len(ex, ey) * Math.sign(ex);
  return { an, a, bAng, rho, q, ap, h, ex, ey, d, approx: ex };
}

export function sdPolygon(p: V, r: number, n: number) {
  return polygonInfo(p, r, n).d;
}

/**
 * Звезда: n лучей, кончики на радиусе r (верхний — на оси y), впадины на радиусе ri. Сложить в половину сектора
 * (от кончика до впадины) → расстояние до отрезка «кончик — впадина», знак — с какой стороны отрезка точка.
 */
export function starInfo(p: V, r: number, ri: number, n: number) {
  const an = Math.PI / n; // половина сектора одного луча
  const a = Math.atan2(p[0], p[1]);
  const bAng = Math.abs(glslMod(a + an, 2 * an) - an); // 0 — на луче, an — на впадине
  const rho = len(p[0], p[1]);
  const q: V = [rho * Math.sin(bAng), rho * Math.cos(bAng)];
  const tip: V = [0, r];
  const valley: V = [ri * Math.sin(an), ri * Math.cos(an)];
  const s = segmentInfo(q, tip, valley);
  const cross = s.ba[0] * s.pa[1] - s.ba[1] * s.pa[0];
  const d = s.d * Math.sign(cross);
  return { an, a, bAng, rho, q, tip, valley, h: s.h, cross, d };
}

export function sdStar(p: V, r: number, ri: number, n: number) {
  return starInfo(p, r, ri, n).d;
}

/** Есть ли у фигуры «дешёвая» приближённая формула (для сравнения в визуализации). */
export const HAS_APPROX: Record<ShapeId, string | null> = {
  circle: 'dot(p, p) − r²',
  box: 'max(q.x, q.y)',
  roundBox: null,
  segment: null,
  polygon: 'q.x − ap (только расстояние до прямой)',
  star: null,
};

/** Значение формулы фигуры в точке p (approx — дешёвый вариант, если есть). */
export function sdf(id: ShapeId, s: SdfParams, p: V, approx = false): number {
  switch (id) {
    case 'circle':
      return approx ? p[0] * p[0] + p[1] * p[1] - s.r * s.r : sdCircle(p, s.r);
    case 'box':
      if (approx) return Math.max(Math.abs(p[0]) - s.b[0], Math.abs(p[1]) - s.b[1]);
      return sdBox(p, s.b);
    case 'roundBox':
      return sdRoundBox(p, s.b, s.round);
    case 'segment':
      return sdSegment(p, s.a, s.e, s.thick);
    case 'polygon': {
      const info = polygonInfo(p, s.r, s.n);
      return approx ? info.approx : info.d;
    }
    case 'star':
      return sdStar(p, s.r, s.inner, s.n);
  }
}

function arc(c: V, r: number, from: number, to: number, k = 48): V[] {
  const out: V[] = [];
  for (let i = 0; i <= k; i++) {
    const t = from + ((to - from) * i) / k;
    out.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]);
  }
  return out;
}

/** Контур фигуры ломаной: closed — замкнутая (иначе — открытая, как отрезок без толщины). */
export function boundary(id: ShapeId, s: SdfParams): { pts: V[]; closed: boolean } {
  const H = Math.PI / 2;
  switch (id) {
    case 'circle':
      return { pts: arc([0, 0], s.r, 0, 2 * Math.PI, 512).slice(0, -1), closed: true };
    case 'box': {
      const [x, y] = s.b;
      return { pts: [[x, y], [-x, y], [-x, -y], [x, -y]], closed: true };
    }
    case 'roundBox': {
      const r = Math.min(s.round, s.b[0], s.b[1]);
      const x = s.b[0] - r;
      const y = s.b[1] - r;
      return {
        pts: [...arc([x, y], r, 0, H), ...arc([-x, y], r, H, 2 * H), ...arc([-x, -y], r, 2 * H, 3 * H), ...arc([x, -y], r, 3 * H, 4 * H)],
        closed: true,
      };
    }
    case 'segment': {
      if (s.thick <= 0) return { pts: [s.a, s.e], closed: false };
      const ang = Math.atan2(s.e[1] - s.a[1], s.e[0] - s.a[0]);
      return { pts: [...arc(s.e, s.thick, ang - H, ang + H, 96), ...arc(s.a, s.thick, ang + H, ang + 3 * H, 96)], closed: true };
    }
    case 'polygon': {
      const pts: V[] = [];
      for (let k = 0; k < s.n; k++) {
        const t = (k * 2 * Math.PI) / s.n;
        pts.push([s.r * Math.sin(t), s.r * Math.cos(t)]);
      }
      return { pts, closed: true };
    }
    case 'star': {
      const pts: V[] = [];
      for (let k = 0; k < 2 * s.n; k++) {
        const t = (k * Math.PI) / s.n;
        const rr = k % 2 === 0 ? s.r : s.inner;
        pts.push([rr * Math.sin(t), rr * Math.cos(t)]);
      }
      return { pts, closed: true };
    }
  }
}

/** Настоящее (геометрическое) расстояние от p до ломаной и ближайшая точка на ней — без всяких формул. */
export function nearestOnBoundary(p: V, poly: { pts: V[]; closed: boolean }): { dist: number; near: V } {
  let best = Infinity;
  let near: V = poly.pts[0];
  const m = poly.closed ? poly.pts.length : poly.pts.length - 1;
  for (let i = 0; i < m; i++) {
    const a = poly.pts[i];
    const b = poly.pts[(i + 1) % poly.pts.length];
    const s = segmentInfo(p, a, b);
    if (s.d < best) {
      best = s.d;
      near = s.near;
    }
  }
  return { dist: best, near };
}

const f = (x: number) => {
  const v = Math.abs(x) < 0.0005 ? 0 : x;
  return v.toFixed(3).replace('-', '−');
};
const fv = (v: V) => `(${f(v[0])}, ${f(v[1])})`;
const deg = (rad: number) => `${((rad * 180) / Math.PI).toFixed(1).replace('-', '−')}°`;

export type BoxRegion = 'corner' | 'side-x' | 'side-y' | 'inside';

export function boxRegion(p: V, b: V): BoxRegion {
  const qx = Math.abs(p[0]) - b[0];
  const qy = Math.abs(p[1]) - b[1];
  if (qx > 0 && qy > 0) return 'corner';
  if (qx > 0) return 'side-x';
  if (qy > 0) return 'side-y';
  return 'inside';
}

/** Расчёт формулы по шагам для точки p: строки «запись = число» и пояснение. */
export function explain(id: ShapeId, s: SdfParams, p: V, approx = false): { code: string; note?: string }[] {
  const lines: { code: string; note?: string }[] = [];
  const L = len(p[0], p[1]);
  switch (id) {
    case 'circle': {
      if (approx) {
        const dd = p[0] * p[0] + p[1] * p[1];
        lines.push({ code: `dot(p, p) = ${f(p[0])}² + ${f(p[1])}² = ${f(dd)}`, note: 'квадрат расстояния до центра' });
        lines.push({ code: `dot(p, p) − r² = ${f(dd)} − ${f(s.r * s.r)} = ${f(dd - s.r * s.r)}`, note: 'знак верный, но это не расстояние' });
      } else {
        lines.push({ code: `length(p) = √(${f(p[0])}² + ${f(p[1])}²) = ${f(L)}`, note: 'расстояние до центра' });
        lines.push({ code: `length(p) − r = ${f(L)} − ${f(s.r)} = ${f(L - s.r)}` });
      }
      break;
    }
    case 'box':
    case 'roundBox': {
      const rr = id === 'roundBox' ? s.round : 0;
      const b: V = [s.b[0] - rr, s.b[1] - rr];
      const qx = Math.abs(p[0]) - b[0];
      const qy = Math.abs(p[1]) - b[1];
      if (id === 'roundBox') lines.push({ code: `b − r = ${fv(b)}`, note: 'прямоугольник поменьше, его потом «раздуем» на r' });
      lines.push({ code: `q = abs(p) − b = ${fv([Math.abs(p[0]), Math.abs(p[1])])} − ${fv(b)} = ${fv([qx, qy])}` });
      const reg = boxRegion(p, b);
      const regNote =
        reg === 'corner'
          ? 'обе компоненты > 0: зона угла — ближе всего угол'
          : reg === 'inside'
            ? 'обе компоненты ≤ 0: точка внутри'
            : `только ${reg === 'side-x' ? 'q.x' : 'q.y'} > 0: зона стороны — ближе всего сторона`;
      if (approx) {
        lines.push({ code: `max(q.x, q.y) = ${f(Math.max(qx, qy))}`, note: regNote + (reg === 'corner' ? '; но max видит только одну сторону — занижает' : '') });
        break;
      }
      const out = len(Math.max(qx, 0), Math.max(qy, 0));
      const ins = Math.min(Math.max(qx, qy), 0);
      lines.push({ code: `length(max(q, 0.0)) = length(${fv([Math.max(qx, 0), Math.max(qy, 0)])}) = ${f(out)}`, note: regNote });
      lines.push({ code: `min(max(q.x, q.y), 0.0) = min(${f(Math.max(qx, qy))}, 0) = ${f(ins)}`, note: 'глубина внутри (0 снаружи)' });
      lines.push({ code: `${f(out)} + ${f(ins)}${rr ? ` − ${f(rr)}` : ''} = ${f(out + ins - rr)}` });
      break;
    }
    case 'segment': {
      const g = segmentInfo(p, s.a, s.e);
      lines.push({ code: `pa = p − a = ${fv(g.pa)},  ba = b − a = ${fv(g.ba)}` });
      const where = g.raw < 0 ? 'за концом a — зажали в 0' : g.raw > 1 ? 'за концом b — зажали в 1' : 'проекция на самом отрезке';
      lines.push({ code: `h = clamp(dot(pa, ba) / dot(ba, ba), 0, 1) = clamp(${f(g.raw)}) = ${f(g.h)}`, note: where });
      lines.push({ code: `ближайшая точка a + ba·h = ${fv(g.near)}` });
      lines.push({ code: `length(pa − ba·h)${s.thick ? ` − ${f(s.thick)}` : ''} = ${f(g.d)}${s.thick ? ` − ${f(s.thick)} = ${f(g.d - s.thick)}` : ''}` });
      break;
    }
    case 'polygon': {
      const g = polygonInfo(p, s.r, s.n);
      lines.push({ code: `угол a = atan(p.x, p.y) = ${deg(g.a)},  сектор an = 360°/${s.n} = ${deg(g.an)}` });
      lines.push({ code: `b = mod(a, an) − an/2 = ${deg(g.bAng)}`, note: 'угол от середины «своей» стороны' });
      lines.push({ code: `q = length(p)·(cos b, |sin b|) = ${fv(g.q)}`, note: 'та же точка, повёрнутая к стороне' });
      lines.push({ code: `ap = r·cos(an/2) = ${f(g.ap)},  h = r·sin(an/2) = ${f(g.h)}`, note: 'сторона — отрезок x = ap, |y| ≤ h' });
      if (approx) lines.push({ code: `q.x − ap = ${f(g.ex)}`, note: 'расстояние до прямой стороны; у вершин снаружи занижает' });
      else
        lines.push({
          code: `e = (q.x − ap, max(q.y − h, 0)) = ${fv([g.ex, g.ey])} → length(e)·sign(e.x) = ${f(g.d)}`,
          note: g.ey > 0 ? 'q.y > h: точка напротив вершины — расстояние до вершины' : 'напротив стороны — расстояние по нормали',
        });
      break;
    }
    case 'star': {
      const g = starInfo(p, s.r, s.inner, s.n);
      lines.push({ code: `угол a = atan(p.x, p.y) = ${deg(g.a)},  половина сектора an = 180°/${s.n} = ${deg(g.an)}` });
      lines.push({ code: `b = |mod(a + an, 2·an) − an| = ${deg(g.bAng)}`, note: '0° — на луче, an — во впадине' });
      lines.push({ code: `q = length(p)·(sin b, cos b) = ${fv(g.q)}` });
      lines.push({ code: `отрезок: кончик ${fv(g.tip)} → впадина ${fv(g.valley)},  h = ${f(g.h)}` });
      lines.push({ code: `расстояние до отрезка · sign(cross) = ${f(g.d)}`, note: g.cross < 0 ? 'cross < 0: по ту же сторону, что центр — внутри' : 'cross > 0: снаружи' });
      break;
    }
  }
  return lines;
}
