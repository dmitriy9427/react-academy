import { describe, expect, it } from 'vitest';
import { brute, cellRange, eachNode, FIELD, grid, LAYOUTS, makeScene, pairCount, quadtree, sap, stepScene, type Box } from './broadphase';

const ROOT = { x: 0, y: 0, w: FIELD.w, h: FIELD.h };

describe('broadphase', () => {
  it('число пар n(n−1)/2 и перебор проверяет каждую пару один раз', () => {
    expect([10, 100, 1000].map(pairCount)).toEqual([45, 4950, 499500]);
    const boxes = makeScene(50, 'uniform');
    expect(brute(boxes).checks).toBe(1225);
  });

  it('все способы находят ровно те же пары, что перебор (все раскладки, несколько seed, в движении)', () => {
    for (const { id } of LAYOUTS)
      for (const seed of [1, 7, 42]) {
        const bodies = makeScene(300, id, seed);
        for (let f = 0; f < 3; f++) {
          const want = brute(bodies).pairs;
          expect(sap(bodies).pairs, `sap ${id} ${seed}`).toEqual(want);
          for (const cell of [8, 24, 64]) expect(grid(bodies, cell).pairs, `grid ${cell} ${id} ${seed}`).toEqual(want);
          for (const cap of [1, 4, 16]) for (const st of ['parent', 'leaves'] as const) expect(quadtree(bodies, ROOT, cap, 6, st).pairs, `quad ${cap} ${st} ${id} ${seed}`).toEqual(want);
          stepScene(bodies, 0.5);
        }
      }
  });

  it('касание — не пересечение, в том числе на границе ячеек и узлов', () => {
    const boxes: Box[] = [
      { x: 0, y: 0, w: 32, h: 32 },
      { x: 32, y: 0, w: 32, h: 32 },
      { x: 30, y: 30, w: 4, h: 4 },
    ];
    const want = [
      [0, 2],
      [1, 2],
    ];
    expect(brute(boxes).pairs).toEqual(want);
    expect(sap(boxes).pairs).toEqual(want);
    expect(grid(boxes, 32).pairs).toEqual(want);
    expect(quadtree(boxes, { x: 0, y: 0, w: 64, h: 64 }, 1, 4).pairs).toEqual(want);
  });

  it('ячейки: объект на границе попадает в несколько, пара в двух ячейках считается один раз', () => {
    expect(cellRange({ x: 90, y: 40, w: 20, h: 20 }, 50)).toEqual({ x0: 1, y0: 0, x1: 2, y1: 1 });
    // Две пересекающиеся коробки, обе на стыке ячеек 0 и 1 по x: пара встретится в двух ячейках.
    const g = grid(
      [
        { x: 45, y: 10, w: 10, h: 10 },
        { x: 48, y: 12, w: 10, h: 10 },
      ],
      50,
    );
    expect(g.raw).toBe(2);
    expect(g.checks).toBe(1);
    expect(g.pairs).toEqual([[0, 1]]);
  });

  it('sweep and prune: проверяет только пары с перекрытием по x', () => {
    const boxes: Box[] = [
      { x: 0, y: 0, w: 10, h: 10 },
      { x: 5, y: 50, w: 10, h: 10 },
      { x: 20, y: 0, w: 10, h: 10 },
      { x: 25, y: 5, w: 10, h: 10 },
    ];
    const r = sap(boxes);
    expect(r.order).toEqual([0, 1, 2, 3]);
    expect(r.checks).toBe(2); // (0,1) и (2,3)
    expect(r.pairs).toEqual([[2, 3]]);
  });

  it('quadtree: делится после capacity, объект на границе остаётся в родителе, глубина ограничена', () => {
    const boxes: Box[] = [
      { x: 10, y: 10, w: 5, h: 5 },
      { x: 100, y: 10, w: 5, h: 5 },
      { x: 10, y: 100, w: 5, h: 5 },
      { x: 60, y: 60, w: 10, h: 10 }, // накрывает центр 64,64
    ];
    const q = quadtree(boxes, { x: 0, y: 0, w: 128, h: 128 }, 2, 4);
    expect(q.root.kids).not.toBeNull();
    expect(q.root.items).toEqual([3]);
    expect(q.nodes).toBe(5);
    // Все точки в одном месте: делить бесполезно, глубина упирается в maxDepth.
    const same = Array.from({ length: 10 }, () => ({ x: 1, y: 1, w: 2, h: 2 }));
    let deepest = 0;
    eachNode(quadtree(same, { x: 0, y: 0, w: 128, h: 128 }, 2, 3).root, (n) => (deepest = Math.max(deepest, n.depth)));
    expect(deepest).toBe(3);
  });

  it('на 200 объектах равномерно все три способа проверяют в десятки раз меньше пар, чем перебор', () => {
    const boxes = makeScene(200, 'uniform');
    const all = brute(boxes).checks;
    expect(all).toBe(19900);
    expect(sap(boxes).checks * 10).toBeLessThan(all);
    expect(grid(boxes, 24).checks * 10).toBeLessThan(all);
    expect(quadtree(boxes, ROOT, 4, 6).checks * 10).toBeLessThan(all);
  });
});
