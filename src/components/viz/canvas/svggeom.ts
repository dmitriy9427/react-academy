// Модель геометрии SVG для SvgViewBoxViz и задач 36/07: viewBox + preserveAspectRatio, разбор `d`,
// перевод в абсолютные команды, центр дуги по конечным точкам (спецификация SVG 2, приложение B.2.4 / SVG 1.1 F.6.5).

export type Align =
  | 'none'
  | 'xMinYMin' | 'xMidYMin' | 'xMaxYMin'
  | 'xMinYMid' | 'xMidYMid' | 'xMaxYMid'
  | 'xMinYMax' | 'xMidYMax' | 'xMaxYMax';

export interface ViewBox { x: number; y: number; w: number; h: number }
/** Перевод «пользовательские → экранные»: screen = (x · sx + tx, y · sy + ty). */
export interface Fit { sx: number; sy: number; tx: number; ty: number }

/** Матрица viewBox → область просмотра width × height по правилам preserveAspectRatio. */
export function fitViewBox(vb: ViewBox, width: number, height: number, align: Align = 'xMidYMid', slice = false): Fit {
  let sx = width / vb.w;
  let sy = height / vb.h;
  if (align !== 'none') {
    const s = slice ? Math.max(sx, sy) : Math.min(sx, sy);
    sx = s;
    sy = s;
  }
  let tx = -vb.x * sx;
  let ty = -vb.y * sy;
  const freeX = width - vb.w * sx;
  const freeY = height - vb.h * sy;
  if (align.includes('xMid')) tx += freeX / 2;
  if (align.includes('xMax')) tx += freeX;
  if (align.includes('YMid')) ty += freeY / 2;
  if (align.includes('YMax')) ty += freeY;
  return { sx, sy, tx: tx + 0, ty: ty + 0 };
}

export const toScreen = (f: Fit, x: number, y: number): [number, number] => [x * f.sx + f.tx, y * f.sy + f.ty];
export const toUser = (f: Fit, x: number, y: number): [number, number] => [(x - f.tx) / f.sx, (y - f.ty) / f.sy];

export interface Cmd { cmd: string; args: number[] }

const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Разбор строки `d` в список команд; повторы аргументов раскрываются (после M — это L). */
export function parsePath(d: string): Cmd[] {
  const out: Cmd[] = [];
  let i = 0;
  const skip = () => {
    while (i < d.length && /[\s,]/.test(d[i])) i++;
  };
  const num = (): number => {
    skip();
    const m = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(d.slice(i));
    if (!m) throw new Error(`ожидалось число в позиции ${i}`);
    i += m[0].length;
    return Number(m[0]);
  };
  const flag = (): number => {
    skip();
    const c = d[i];
    if (c !== '0' && c !== '1') throw new Error(`ожидался флаг 0 или 1 в позиции ${i}`);
    i++;
    return Number(c);
  };
  skip();
  while (i < d.length) {
    const c = d[i];
    if (!/[MLHVCSQTAZmlhvcsqtaz]/.test(c)) throw new Error(`неизвестная команда «${c}» в позиции ${i}`);
    i++;
    const n = ARITY[c.toUpperCase()];
    if (n === 0) {
      out.push({ cmd: c, args: [] });
      skip();
      continue;
    }
    let cmd = c;
    do {
      const args: number[] = [];
      for (let k = 0; k < n; k++) args.push(cmd.toUpperCase() === 'A' && (k === 3 || k === 4) ? flag() : num());
      out.push({ cmd, args });
      if (cmd === 'M') cmd = 'L';
      if (cmd === 'm') cmd = 'l';
      skip();
    } while (i < d.length && /[\d+.-]/.test(d[i]));
  }
  return out;
}

/** Все команды — в абсолютные (заглавные). Z возвращает перо в начало подпути. */
export function toAbsolute(cmds: Cmd[]): Cmd[] {
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  return cmds.map(({ cmd, args }) => {
    const C = cmd.toUpperCase();
    const rel = cmd !== C;
    const a = [...args];
    if (rel) {
      if (C === 'H') a[0] += x;
      else if (C === 'V') a[0] += y;
      else if (C === 'A') {
        a[5] += x;
        a[6] += y;
      } else for (let k = 0; k < a.length; k += 2) {
        a[k] += x;
        a[k + 1] += y;
      }
    }
    if (C === 'Z') {
      x = sx;
      y = sy;
    } else if (C === 'H') x = a[0];
    else if (C === 'V') y = a[0];
    else {
      x = a[a.length - 2];
      y = a[a.length - 1];
    }
    if (C === 'M') {
      sx = x;
      sy = y;
    }
    return { cmd: C, args: a };
  });
}

export interface ArcCenter { cx: number; cy: number; rx: number; ry: number; theta1: number; dtheta: number }

const angle = (ux: number, uy: number, vx: number, vy: number) => {
  const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  return a;
};

/** Дуга `A` от (x1, y1): центр, исправленные радиусы, начальный угол и размах (радианы). null — дуги нет (прямая). */
export function arcCenter(
  x1: number, y1: number, rx: number, ry: number, rotDeg: number, large: number, sweep: number, x2: number, y2: number,
): ArcCenter | null {
  if ((x1 === x2 && y1 === y2) || rx === 0 || ry === 0) return null;
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let coef = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) coef = -coef;
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;
  const theta1 = angle(1, 0, ux, uy);
  let dtheta = angle(ux, uy, vx, vy);
  if (!sweep && dtheta > 0) dtheta -= 2 * Math.PI;
  if (sweep && dtheta < 0) dtheta += 2 * Math.PI;
  return { cx, cy, rx, ry, theta1, dtheta };
}

/** Точка дуги при параметре t ∈ [0, 1] (для проверки и рисования ломаной). */
export function arcPoint(a: ArcCenter, rotDeg: number, t: number): [number, number] {
  const phi = (rotDeg * Math.PI) / 180;
  const th = a.theta1 + a.dtheta * t;
  const ex = a.rx * Math.cos(th);
  const ey = a.ry * Math.sin(th);
  return [a.cx + Math.cos(phi) * ex - Math.sin(phi) * ey, a.cy + Math.sin(phi) * ex + Math.cos(phi) * ey];
}
