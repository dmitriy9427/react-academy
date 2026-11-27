import { describe, expect, it } from 'vitest';
import { decayAt, elastic, releaseVelocity, throwCurve, type Sample } from './drag';

const LESSON: Sample[] = [0, 20, 40, 60, 80, 100, 120, 140, 160].map((t, i) => ({ t, x: [0, 2, 4, 6, 8, 20, 35, 55, 80][i] }));
const B = { min: 0, max: 400 };
const S = { bounds: B, elastic: 0.35, momentum: true, snap: 0 };

describe('drag: модель перетаскивания Motion', () => {
  it('резинка — таблица урока 35/05 (граница 100, палец 300)', () => {
    const b = { min: -100, max: 100 };
    expect(elastic(300, b, 0)).toBe(100);
    expect(elastic(300, b, 0.35)).toBeCloseTo(170);
    expect(elastic(300, b, 0.5)).toBe(200);
    expect(elastic(300, b, 1)).toBe(300);
    expect(elastic(-300, b, 0.5)).toBe(-200);
    expect(elastic(50, b, 0)).toBe(50);
    expect(elastic(999, null, 0)).toBe(999);
  });

  it('скорость — пример урока: запись t = 40, ≈ 633 px/с', () => {
    const r = releaseVelocity(LESSON);
    expect(r.sample).toBe(2);
    expect(r.reason).toBe('window');
    expect(r.v).toBeCloseTo(76 / 0.12);
  });

  it('пауза перед отпусканием гасит скорость', () => {
    const h = [...LESSON, { t: 220, x: 80 }, { t: 280, x: 80 }, { t: 310, x: 80 }];
    expect(releaseVelocity(h).v).toBe(0);
  });

  it('короткий жест — берётся первая запись; «подержал и метнул» — вторая', () => {
    expect(releaseVelocity([{ t: 0, x: 0 }, { t: 30, x: 10 }, { t: 60, x: 30 }])).toMatchObject({ sample: 0, reason: 'first', v: 500 });
    const hold = [{ t: 0, x: 0 }, { t: 400, x: 5 }, { t: 450, x: 60 }];
    expect(releaseVelocity(hold)).toMatchObject({ sample: 1, reason: 'second' });
    expect(releaseVelocity(hold).v).toBeCloseTo(55 / 0.05);
    expect(releaseVelocity([{ t: 0, x: 0 }]).v).toBe(0);
  });

  it('без границ: цель x + 0.8·v, кривая — экспонента с τ = 750', () => {
    const c = throwCurve(80, 500, { ...S, bounds: null }, 1);
    expect(c.ideal).toBe(480);
    expect(Math.abs(c.end - 480)).toBeLessThanOrEqual(1);
    expect(c.hitAt).toBeNull();
    const at = (t: number) => c.points.find((p) => p.t === t)!.x;
    for (const t of [100, 500, 1500]) expect(at(t)).toBeCloseTo(decayAt(80, 480, t), 6);
    // таблица урока: старт 70, цель 403,3, 100 мс → 111,6
    expect(decayAt(70, 403.3, 100)).toBeCloseTo(111.6, 1);
  });

  it('пример урока с границей 400: касание на ~750 мс, конец ровно на границе', () => {
    const c = throwCurve(80, 76 / 0.12, S);
    expect(c.ideal).toBeCloseTo(586.7, 1);
    expect(c.hitAt).toBeGreaterThan(740);
    expect(c.hitAt).toBeLessThan(770);
    expect(c.end).toBe(400);
    expect(Math.max(...c.points.map((p) => p.x))).toBeGreaterThan(400); // мягкая пружина чуть проскакивает
  });

  it('dragElastic 0 — стенка: после касания сразу на границе', () => {
    const c = throwCurve(80, 76 / 0.12, { ...S, elastic: 0 });
    const after = c.points.filter((p) => p.t > c.hitAt!);
    expect(after.length).toBeLessThanOrEqual(1);
    expect(c.end).toBe(400);
  });

  it('без инерции: стоит на месте; отпустили за границей — возврат на неё', () => {
    expect(throwCurve(200, 900, { ...S, momentum: false }).points).toHaveLength(1);
    const back = throwCurve(450, 900, { ...S, momentum: false });
    expect(back.hitAt).toBe(0);
    expect(back.end).toBe(400);
    // за границей и с инерцией к центру — всё равно сперва пружина к ближней границе
    expect(throwCurve(-60, 800, S).end).toBe(0);
  });

  it('привязка к шагу 150: сначала привязка, потом границы', () => {
    const c = throwCurve(80, 300, { ...S, snap: 150 });
    expect(c.ideal).toBe(320);
    expect(c.target).toBe(300);
    expect(c.end).toBe(300);
    // урок: цель 403 → 450, граница 200 → итог 200
    expect(throwCurve(70, (403 - 70) / 0.8, { ...S, bounds: { min: 0, max: 200 }, snap: 150 }).end).toBe(200);
  });
});
