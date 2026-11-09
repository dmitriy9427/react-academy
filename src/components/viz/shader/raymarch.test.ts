import { describe, expect, it } from 'vitest';
import { march, sdShape, type Shape } from './raymarch';

describe('sdShape', () => {
  it('круг и пол: расстояние со знаком', () => {
    expect(sdShape({ kind: 'circle', c: [0, 0], r: 1 }, [3, 4])).toBe(4);
    expect(sdShape({ kind: 'circle', c: [0, 0], r: 1 }, [0, 0.5])).toBe(-0.5);
    expect(sdShape({ kind: 'floor', y: 1 }, [5, 0.25])).toBe(-0.75);
  });
  it('прямоугольник: у стороны, у угла и внутри', () => {
    const box: Shape = { kind: 'box', c: [0, 0], b: [2, 1] };
    expect(sdShape(box, [3, 0])).toBe(1); // напротив стороны — до стороны
    expect(sdShape(box, [5, 5])).toBe(5); // напротив угла (2,1): до угла, √(3² + 4²)
    expect(sdShape(box, [1.5, 0])).toBe(-0.5); // внутри: до ближайшей стороны, со знаком минус
  });
});

describe('march', () => {
  const ball: Shape[] = [{ kind: 'circle', c: [10, 0], r: 2 }];
  const o = { eps: 1e-3, maxSteps: 64, maxDist: 50, mode: 'sphere' as const };

  it('прямо в круг — попадание за один шаг, t = 8', () => {
    const r = march(ball, [0, 0], [1, 0], o);
    expect(r.end).toBe('hit');
    expect(r.t).toBeCloseTo(8, 6);
    expect(r.steps.length).toBe(2); // шаг на 8, затем d = 0 — остановились
  });

  it('мимо — уходит дальше maxDist', () => {
    expect(march(ball, [0, 0], [0, 1], o).end).toBe('far');
  });

  it('вскользь — шагов много, а лимит шагов кончается раньше', () => {
    const a = Math.atan2(2.001, 10); // почти касательная
    const rd: [number, number] = [Math.cos(a), Math.sin(a)];
    expect(march(ball, [0, 0], rd, o).steps.length).toBeGreaterThan(20);
    expect(march(ball, [0, 0], rd, { ...o, maxSteps: 10 }).end).toBe('steps');
  });

  it('фиксированный шаг перепрыгивает тонкую стенку, sphere tracing — нет', () => {
    const wall: Shape[] = [{ kind: 'box', c: [5, 0], b: [0.05, 3] }];
    expect(march(wall, [0, 0.2], [1, 0], { ...o, mode: 'fixed', fixedStep: 0.4, maxDist: 8 }).end).toBe('far');
    expect(march(wall, [0, 0.2], [1, 0], o).t).toBeCloseTo(4.95, 3);
  });

  it('завышенное расстояние: луч оказывается внутри или вообще проскакивает фигуру', () => {
    const r = march(ball, [0, 0], [1, 0], { ...o, mode: 'over', over: 1.3 });
    expect(r.end).toBe('inside'); // 8 · 1.3 = 10.4 — внутри круга (от 8 до 12), d = 0.4 − 2
    expect(r.steps[1].d).toBeCloseTo(-1.6, 6);
    expect(march(ball, [0, 0], [1, 0], { ...o, mode: 'over', over: 1.8 }).end).toBe('far'); // 14.4 — уже за кругом
  });
});
