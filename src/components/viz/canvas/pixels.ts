// Модель для PixelLineViz (36/01): какую долю каждого пикселя накрывает линия и как считается число обходов.
// Покрытие сверено с настоящим холстом Chrome (getImageData после stroke) — pixels.test.ts и scripts/recorder-vs-chrome.mts.

export const GRID_W = 16;
export const GRID_H = 10;

/**
 * Доля площади каждого пикселя сетки w×h, накрытая линией A→B толщины lw с плоскими концами (lineCap 'butt').
 * Линия — это прямоугольник: точки, чья проекция на AB лежит внутри отрезка, а расстояние до AB не больше lw / 2.
 * Считаем выборкой n×n точек внутри пикселя — так же, по сути, работает сглаживание.
 */
export function lineCoverage(ax: number, ay: number, bx: number, by: number, lw: number, w = GRID_W, h = GRID_H, n = 16) {
  const out = new Float64Array(w * h);
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (!len || lw <= 0) return out;
  const ux = dx / len;
  const uy = dy / len;
  const half = lw / 2;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let hit = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const x = px + (sx + 0.5) / n - ax;
          const y = py + (sy + 0.5) / n - ay;
          const along = x * ux + y * uy;
          const across = Math.abs(-x * uy + y * ux);
          if (along >= 0 && along <= len && across <= half) hit++;
        }
      }
      out[py * w + px] = hit / (n * n);
    }
  }
  return out;
}

/** Сколько пикселей закрашено частично (не 0 % и не 100 %) — признак размытого края. */
export const partialCount = (cov: ArrayLike<number>) => Array.from(cov).filter((c) => c > 0.001 && c < 0.999).length;

export type Pt = [number, number];

/** Пересечения горизонтального луча из точки вправо с рёбрами контуров: где и с каким знаком. */
export function rayCrossings(contours: Pt[][], px: number, py: number) {
  const hits: { x: number; y: number; sign: 1 | -1 }[] = [];
  for (const pts of contours) {
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      // Ребро пересекает строку py (нижний конец включён, верхний — нет: вершину на луче считаем один раз)
      const down = ay <= py && by > py; // идёт вниз по экрану
      const up = by <= py && ay > py; // идёт вверх
      if (!down && !up) continue;
      const x = ax + ((py - ay) / (by - ay)) * (bx - ax);
      if (x <= px) continue;
      // Тот же знак, что у isPointInPath: ребро вниз по экрану, точка левее — +1 (обход по часовой стрелке на экране)
      hits.push({ x, y: py, sign: down ? 1 : -1 });
    }
  }
  return hits.sort((a, b) => a.x - b.x);
}

export const winding = (contours: Pt[][], px: number, py: number) => rayCrossings(contours, px, py).reduce((s, h) => s + h.sign, 0);

/** Фигуры для режима «правило заливки» в координатах сетки 16×10. */
function star(cx: number, cy: number, r: number): Pt[] {
  // Вершины через одну (шаг 2 из 5) — контур сам себя пересекает, середина обходится дважды
  return Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });
}
const square = (x0: number, y0: number, x1: number, y1: number, clockwise: boolean): Pt[] => {
  const cw: Pt[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return clockwise ? cw : [...cw].reverse();
};

export const SHAPES = [
  {
    id: 'star',
    title: 'Звезда одним контуром',
    contours: [star(8, 5.3, 4.6)],
    code: 'for (5 вершин через одну) ctx.lineTo(…);\nctx.closePath();',
  },
  {
    id: 'same',
    title: 'Квадрат в квадрате, обход в одну сторону',
    contours: [square(3, 1, 13, 9, true), square(6, 3.5, 10, 6.5, true)],
    code: 'ctx.rect(3, 1, 10, 8);      // по часовой\nctx.rect(6, 3.5, 4, 3);     // по часовой',
  },
  {
    id: 'opposite',
    title: 'Квадрат в квадрате, внутренний — навстречу',
    contours: [square(3, 1, 13, 9, true), square(6, 3.5, 10, 6.5, false)],
    code: 'ctx.rect(3, 1, 10, 8);              // по часовой\nctx.moveTo(6, 3.5); ctx.lineTo(6, 6.5);\nctx.lineTo(10, 6.5); ctx.lineTo(10, 3.5);\nctx.closePath();                    // против часовой',
  },
] as const;

/** SVG-путь `d` из контуров. */
export const toD = (contours: readonly (readonly Pt[])[]) => contours.map((c) => 'M' + c.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z').join(' ');
