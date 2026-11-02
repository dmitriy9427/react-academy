import { describe, expect, it } from 'vitest';
import { cameraBasis, depthStep, fromView, ndcZAt, screenToRay, toClip, toNdc, toView, type Camera2 } from './spaces';

const cam: Camera2 = { pos: [0, 4], target: [0, 0], fovDeg: 90, near: 1, far: 10, ortho: false, halfWidth: 3 };
const b = cameraBasis(cam.pos, cam.target)!;

describe('spaces', () => {
  it('базис камеры, смотрящей вдоль −z: право = +x', () => {
    expect(b.forward).toEqual([0, -1]);
    expect(b.right[0]).toBe(1);
    expect(b.right[1]).toBeCloseTo(0);
    expect(cameraBasis([1, 1], [1, 1])).toBeNull();
  });

  it('world → view → world', () => {
    const turned = cameraBasis([2, 1], [5, 5])!;
    const v = toView(turned, [2, 1], [5, 5]);
    expect(v[0]).toBeCloseTo(0);
    expect(v[1]).toBeCloseTo(-5);
    const back = fromView(turned, [2, 1], toView(turned, [2, 1], [-1, 3]));
    expect(back[0]).toBeCloseTo(-1);
    expect(back[1]).toBeCloseTo(3);
  });

  it('перспектива: near → −1, far → +1, край fov → x = ±1', () => {
    expect(ndcZAt(cam, 1)).toBeCloseTo(-1);
    expect(ndcZAt(cam, 10)).toBeCloseTo(1);
    const edge = toNdc(toClip(cam, [5, -5]))!;
    expect(edge[0]).toBeCloseTo(1);
    expect(toNdc(toClip(cam, [0, 2]))).toBeNull();
  });

  it('половина диапазона глубины уходит на отрезок от near до 2fn/(f+n)', () => {
    expect(ndcZAt(cam, (2 * 10 * 1) / 11)).toBeCloseTo(0);
    expect(ndcZAt({ ...cam, ortho: true }, 5.5)).toBeCloseTo(0);
  });

  it('шаг глубины растёт как d²', () => {
    expect(depthStep(cam, 8) / depthStep(cam, 2)).toBeCloseTo(16);
  });

  it('луч из центра экрана идёт вдоль взгляда, из края — по границе fov', () => {
    const center = screenToRay(cam, b, 400, 800);
    expect(center.dir[0]).toBeCloseTo(0);
    expect(center.dir[1]).toBeCloseTo(-1);
    expect(center.origin[1]).toBeCloseTo(3);
    const edge = screenToRay(cam, b, 800, 800);
    expect(edge.dir[0]).toBeCloseTo(Math.SQRT1_2);
  });
});
