// @vitest-environment happy-dom
// Сверка модели layout.ts с настоящим Motion 14.10.1. Раскладки в happy-dom нет (все размеры 0), поэтому
// getBoundingClientRect подставлен: прямоугольник читается из атрибута data-box="x y w h".
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createElement as h, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { motion } from 'motion/react';
import { MotionGlobalConfig, cubicBezier, processFrame } from 'motion';
import {
  childProjection,
  cubicBezierAt,
  LAYOUT_DEFAULT,
  projection,
  shadowCorrection,
  transformCss,
  visualBox,
  type Box,
  type LayoutMode,
} from './layout';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const proto = HTMLElement.prototype;
const original = proto.getBoundingClientRect;
beforeAll(() => {
  proto.getBoundingClientRect = function (this: HTMLElement) {
    const [x, y, w, hh] = (this.getAttribute('data-box') || '0 0 0 0').split(' ').map(Number);
    return { x, y, left: x, top: y, width: w, height: hh, right: x + w, bottom: y + hh, toJSON() {} } as DOMRect;
  };
});
afterAll(() => {
  proto.getBoundingClientRect = original;
});
afterEach(() => {
  cleanup();
  MotionGlobalConfig.useManualTiming = false;
});

const css = (b: Box) => `${b.x} ${b.y} ${b.w} ${b.h}`;
const A: Box = { x: 0, y: 0, w: 100, h: 50 };
const B: Box = { x: 100, y: 50, w: 200, h: 100 };
const CA: Box = { x: 40, y: 15, w: 20, h: 20 }; // ребёнок в старой раскладке
const CB: Box = { x: 150, y: 90, w: 20, h: 20 }; // и в новой

function Scene({ mode, transition }: { mode: LayoutMode; transition?: object }) {
  const [big, setBig] = useState(false);
  const layout = mode === 'true' ? true : mode;
  return h(
    'div',
    null,
    h('button', { onClick: () => setBig(!big) }, 'go'),
    h(
      motion.div,
      {
        layout,
        transition,
        'data-testid': 'p',
        'data-box': css(big ? B : A),
        style: { boxShadow: '0px 10px 20px rgba(0,0,0,0.5)' },
      } as object,
      h(motion.span, { layout: true, transition, 'data-testid': 'c', 'data-box': css(big ? CB : CA) } as object),
    ),
  );
}

let NOW = 10_000;
/** Нажать и снять transform родителя и ребёнка в моменты times (с от старта анимации). */
async function run(mode: LayoutMode, times: number[], transition?: object) {
  MotionGlobalConfig.useManualTiming = true;
  NOW += 10_000;
  processFrame(NOW);
  const v = render(h(Scene, { mode, transition }));
  await act(async () => processFrame((NOW += 16)));
  fireEvent.click(v.getByText('go'));
  const start = (NOW += 16);
  await act(async () => processFrame(start)); // анимация стартует на первом кадре после нажатия
  const out: { p: string; c: string; shadow: string }[] = [];
  for (const t of times) {
    await act(async () => processFrame(start + t * 1000));
    out.push({
      p: v.getByTestId('p').style.transform,
      c: v.getByTestId('c').style.transform,
      shadow: v.getByTestId('p').style.boxShadow,
    });
  }
  v.unmount();
  return out;
}

/** translate3d(…) scale(…) → числа (сравнивать с допуском, а не строки). */
function parse(t: string) {
  const tr = /translate3d\(([-\d.e]+)px, ([-\d.e]+)px/.exec(t);
  const sc = /scale\(([-\d.e]+), ([-\d.e]+)\)/.exec(t);
  return {
    tx: tr ? +tr[1] : 0,
    ty: tr ? +tr[2] : 0,
    sx: sc ? +sc[1] : 1,
    sy: sc ? +sc[2] : 1,
  };
}

const LINEAR = { duration: 1, ease: 'linear' };
const TIMES = [0, 0.1, 0.25, 0.5, 0.8];

describe('проекция родителя: true / position / size', () => {
  for (const mode of ['true', 'position', 'size'] as const) {
    it(mode, async () => {
      const real = await run(mode, TIMES, LINEAR);
      TIMES.forEach((p, i) => {
        const m = projection(B, visualBox(A, B, p, mode));
        const r = parse(real[i].p);
        expect(r.tx).toBeCloseTo(m.tx, 3);
        expect(r.ty).toBeCloseTo(m.ty, 3);
        expect(r.sx).toBeCloseTo(m.sx, 4);
        expect(r.sy).toBeCloseTo(m.sy, 4);
      });
    });
  }

  it('строка transform совпадает буквально на первом кадре', async () => {
    const [first] = await run('true', [0], LINEAR);
    expect(first.p).toBe(transformCss(projection(B, A)));
    expect(first.p).toBe('translate3d(-150px, -75px, 0px) scale(0.5, 0.5)');
  });

  it('после конца — none', async () => {
    const [end] = await run('true', [1.5], LINEAR);
    expect(end.p).toBe('none');
    expect(transformCss(projection(B, B))).toBe('none');
  });
});

describe('ребёнок с layout компенсирует родителя', () => {
  it('сдвиг делится на масштаб родителя, масштаб — обратный', async () => {
    const real = await run('true', TIMES, LINEAR);
    TIMES.forEach((p, i) => {
      const parent = projection(B, visualBox(A, B, p));
      const m = childProjection(B, parent, CB, visualBox(CA, CB, p));
      const r = parse(real[i].c);
      expect(r.tx).toBeCloseTo(m.tx, 3);
      expect(r.ty).toBeCloseTo(m.ty, 3);
      expect(r.sx).toBeCloseTo(m.sx, 4);
      expect(r.sy).toBeCloseTo(m.sy, 4);
    });
  });
});

describe('коррекция тени', () => {
  it('смещение по осям, размытие — на средний масштаб', async () => {
    const real = await run('position', [0], LINEAR); // масштаба нет — тень не меняется
    expect(real[0].shadow).toMatch(/0px 10px 20px/);
    const real2 = await run('true', [0.5], LINEAR);
    const m = shadowCorrection({ x: 0, y: 10, blur: 20, spread: 0 }, projection(B, visualBox(A, B, 0.5)));
    const [x, y, blur] = real2[0].shadow.match(/[-\d.]+px/g)!.map(parseFloat);
    expect(x).toBeCloseTo(m.x, 3);
    expect(y).toBeCloseTo(m.y, 3);
    expect(blur).toBeCloseTo(m.blur, 3);
  });
});

describe('переход по умолчанию', () => {
  it('cubicBezierAt совпадает с cubicBezier из motion', () => {
    const ref = cubicBezier(0.4, 0, 0.1, 1);
    for (let t = 0; t <= 1; t += 0.05) expect(cubicBezierAt(0.4, 0, 0.1, 1, t)).toBeCloseTo(ref(t), 4);
  });

  it('без transition: 0.45 с, ease [0.4, 0, 0.1, 1]', async () => {
    const times = [0.05, 0.1, 0.2, 0.3, 0.44];
    const real = await run('true', times);
    times.forEach((t, i) => {
      const p = cubicBezierAt(0.4, 0, 0.1, 1, t / LAYOUT_DEFAULT.duration);
      expect(parse(real[i].p).sx).toBeCloseTo(projection(B, visualBox(A, B, p)).sx, 3);
    });
    const [end] = await run('true', [0.46]);
    expect(end.p).toBe('none');
  });
});
