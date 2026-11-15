import { describe, expect, it } from 'vitest';
import { elements, layout, owner, SAMPLES, viewOf } from './gltfinspect';

describe('gltfinspect: адреса и числа', () => {
  const tri = SAMPLES.triangle;

  it('треугольник: 42 байта, вершина 1 — с байта 12, индекс 2 — с байта 40 (числа из урока)', () => {
    expect(tri.bytes.length).toBe(42);
    const pos = layout(tri, 0);
    expect(pos.stride).toBe(12);
    expect(pos.slots.find((s) => s.element === 1 && s.component === 0)!.start).toBe(12);
    expect(elements(pos, 3)).toEqual([[0, 0, 0], [1, 0, 0], [0, 1, 0]]);
    const idx = layout(tri, 1);
    expect(idx.slots[2].start).toBe(40);
    expect(elements(idx, 3)).toEqual([[0], [1], [2]]);
  });

  it('float 1.0 лежит little-endian: 00 00 80 3F', () => {
    expect(Array.from(tri.bytes.slice(12, 16))).toEqual([0x00, 0x00, 0x80, 0x3f]);
  });

  it('плотно и с byteStride читаются одинаковые числа, но из разных байтов', () => {
    for (const p of ['tight', 'stride'] as const) {
      expect(elements(layout(SAMPLES[p], 0), 2)).toEqual([[10, 20], [30, 40]]);
      expect(elements(layout(SAMPLES[p], 1), 2)).toEqual([[0.5, 0.25], [1, 0.75]]);
    }
    // uv вершины 1: плотно — 16 + 1·8 = 24; перемежённо — 0 + 8 + 1·16 = 24 тоже, а uv вершины 0 — 16 против 8
    expect(layout(SAMPLES.tight, 1).slots[0].start).toBe(16);
    expect(layout(SAMPLES.stride, 1).slots[0].start).toBe(8);
    expect(layout(SAMPLES.stride, 0).slots[2].start).toBe(16); // позиция вершины 1 после uv вершины 0
  });

  it('владелец байта и bufferView', () => {
    expect(owner(tri, 41)).toMatchObject({ accessor: 1, slot: { element: 2 } });
    expect(owner(SAMPLES.stride, 9)).toMatchObject({ accessor: 1, slot: { element: 0, component: 0 } });
    expect(viewOf(tri, 35)).toBe(0);
    expect(viewOf(tri, 36)).toBe(1);
  });
});
