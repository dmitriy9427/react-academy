import { describe, expect, it } from 'vitest';
import { GLIDER, fromCells, lifeStep, lifeStepInPlace, neighbours } from './pingpong';

const W = 10;
const H = 8;
const alive = (g: number[]) => g.flatMap((v, i) => (v ? [[i % W, Math.floor(i / W)]] : [])).sort();

describe('pingpong: «Жизнь» для визуализации', () => {
  it('соседи через край (тор)', () => {
    const g = fromCells(W, H, [[W - 1, 0], [0, H - 1]]);
    expect(neighbours(g, W, H, 0, 0)).toBe(2);
  });

  it('глайдер за 4 шага сдвигается на клетку вправо и вниз', () => {
    let g = fromCells(W, H, GLIDER);
    for (let i = 0; i < 4; i++) g = lifeStep(g, W, H);
    expect(alive(g)).toEqual(alive(fromCells(W, H, GLIDER.map(([x, y]) => [x + 1, y - 1]))));
  });

  it('мигалка: период 2', () => {
    const g = fromCells(W, H, [[4, 4], [5, 4], [6, 4]]);
    expect(alive(lifeStep(g, W, H))).toEqual(alive(fromCells(W, H, [[5, 3], [5, 4], [5, 5]])));
    expect(lifeStep(lifeStep(g, W, H), W, H)).toEqual(g);
  });

  it('запись «на месте» ломает уже первый шаг глайдера', () => {
    const g = fromCells(W, H, GLIDER);
    expect(lifeStepInPlace(g, W, H)).not.toEqual(lifeStep(g, W, H));
  });
});
