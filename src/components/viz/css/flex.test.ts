import { describe, expect, it } from 'vitest';
import { distributeFlex, frTracks } from './flex';

// Ожидаемые числа сняты в Chromium 156 (getBoundingClientRect), см. статус 03/02 в docs/modules/03-css.md.
const it3 = (basis: number[], grow: number[], shrink: number[], min: number[] = [0, 0, 0]) =>
  basis.map((b, i) => ({ basis: b, grow: grow[i], shrink: shrink[i], min: min[i] }));

describe('distributeFlex', () => {
  it('рост по grow', () => {
    const r = distributeFlex(600, it3([100, 200, 100], [1, 2, 1], [1, 1, 1]));
    expect(r.mode).toBe('grow');
    expect(r.free).toBe(200);
    expect(r.sizes).toEqual([150, 300, 150]);
  });
  it('сжатие по shrink × basis', () => {
    const r = distributeFlex(300, it3([200, 200, 200], [0, 0, 0], [1, 1, 2]));
    expect(r.mode).toBe('shrink');
    expect(r.sizes).toEqual([125, 125, 50]);
    expect(r.rounds).toHaveLength(1);
  });
  it('min-width замораживает элемент и запускает второй раунд', () => {
    const r = distributeFlex(300, it3([200, 200, 200], [0, 0, 0], [1, 1, 2], [0, 0, 100]));
    expect(r.sizes).toEqual([100, 100, 100]);
    expect(r.rounds).toHaveLength(2);
    expect(r.rounds[0].violated).toEqual([2]);
    expect(r.rounds[1].free).toBe(-200);
  });
  it('сумма grow < 1 раздаёт только часть места', () => {
    expect(distributeFlex(600, it3([100, 100, 100], [0.25, 0.25, 0], [1, 1, 1])).sizes).toEqual([175, 175, 100]);
  });
  it('gap вычитается из свободного места', () => {
    expect(distributeFlex(600, it3([0, 0, 0], [1, 1, 1], [1, 1, 1]), 30).sizes).toEqual([180, 180, 180]);
  });
  it('max-width', () => {
    const r = distributeFlex(600, [
      { basis: 0, grow: 1, shrink: 1, max: 100 },
      { basis: 0, grow: 1, shrink: 1 },
    ]);
    expect(r.sizes).toEqual([100, 500]);
  });
});

describe('frTracks', () => {
  it('1fr 2fr 100px', () => {
    expect(frTracks(700, ['1fr', '2fr', '100px'])).toEqual([200, 400, 100]);
  });
  it('gap', () => {
    expect(frTracks(620, ['1fr', '1fr', '1fr'], 10)).toEqual([200, 200, 200]);
  });
  it('сумма fr < 1', () => {
    expect(frTracks(400, ['0.25fr', '0.25fr'])).toEqual([100, 100]);
  });
  it('minmax: трек упирается в минимум, остальное делится заново', () => {
    expect(frTracks(300, ['minmax(200px, 1fr)', '1fr', '1fr'])).toEqual([200, 50, 50]);
  });
  it('места нет', () => {
    expect(frTracks(100, ['1fr', '100px', '1fr'], 10)).toEqual([0, 100, 0]);
  });
});
