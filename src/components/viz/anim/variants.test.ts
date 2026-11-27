// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { motion } from 'motion/react';
import { MotionGlobalConfig, processFrame } from 'motion';
import { delayOf, itemsAt, MODES as MODE_LIST, type ChildMode, type MenuEvent } from './variants';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => {
  cleanup();
  MotionGlobalConfig.useManualTiming = false;
});

const MODES = {
  variants: {},
  animateLabel: { animate: 'open' },
  initialLabel: { initial: 'closed' },
  animateObject: { animate: { rotate: 5 } },
  inheritFalse: { inherit: false },
} as const;
type Mode = ChildMode;

const list = {
  closed: {},
  open: { transition: { delayChildren: 0.2, staggerChildren: 0.1 } },
};
const item = {
  closed: { opacity: 0, x: -40, transition: { duration: 0.4, ease: 'linear' } },
  open: { opacity: 1, x: 0, transition: { duration: 0.4, ease: 'linear' } },
};

function Menu({ open, mode }: { open: boolean; mode: Mode }) {
  return h(
    motion.ul,
    { variants: list, initial: 'closed', animate: open ? 'open' : 'closed' },
    ['A', 'B', 'C'].map((k) =>
      h(motion.li, { key: k, 'data-k': k, variants: item, ...(k === 'B' ? MODES[mode] : {}) } as object),
    ),
  );
}

// 0.12499999 у Motion и 0.125 у модели — одно число: округляем с допуском
const r2 = (v: number) => (Math.round(v * 100 + 1e-6) / 100).toFixed(2);

/** Снимок пункта в DOM: прозрачность, x и поворот; «—» — значений вариантов нет вовсе. */
function realItem(el: HTMLElement) {
  const { opacity, transform } = el.style;
  if (opacity === '' && transform === '') return `${el.dataset.k} —`;
  const x = Number(transform.match(/translateX\((-?[\d.]+)px\)/)?.[1] ?? 0);
  const rot = Number(transform.match(/rotate\((-?[\d.]+)deg\)/)?.[1] ?? 0);
  return `${el.dataset.k} o=${r2(Number(opacity))} x=${r2(x)} r=${rot}`;
}

const modelLine = (mode: Mode, events: MenuEvent[], t: number) =>
  `${t}: ${itemsAt(mode, events, t)
    .map((i) => (i.p === null ? `${i.key} —` : `${i.key} o=${r2(i.opacity)} x=${r2(i.x)} r=${i.rotate}`))
    .join(' | ')}`;

let NOW = 0;
async function realRun(mode: Mode, events: MenuEvent[], samples: number[]) {
  MotionGlobalConfig.useManualTiming = true;
  const base = NOW;
  processFrame(base);
  const view = render(h(Menu, { open: false, mode }));
  const grid = Array.from({ length: Math.round(Math.max(...samples) / 0.05) + 1 }, (_, i) => i * 0.05);
  const points = [...new Set([...grid, ...samples, ...events.map((e) => e.t)].map((t) => Math.round(t * 1000) / 1000))].sort((a, b) => a - b);
  const out: string[] = [];
  let ei = 0;
  for (const t of points) {
    NOW = base + t * 1000;
    await act(async () => processFrame(NOW));
    while (ei < events.length && events[ei].t <= t) {
      view.rerender(h(Menu, { open: events[ei].open, mode }));
      ei++;
    }
    if (samples.includes(t)) out.push(`${t}: ${[...document.querySelectorAll('li')].map((el) => realItem(el as HTMLElement)).join(' | ')}`);
  }
  view.unmount();
  NOW += 10_000;
  return out;
}

const SCENARIOS: { name: string; events: MenuEvent[]; samples: number[] }[] = [
  {
    name: 'открыть, закрыть, открыть посреди закрытия',
    events: [{ t: 0.5, open: true }, { t: 2, open: false }, { t: 2.2, open: true }],
    samples: [0.5, 0.75, 0.85, 0.95, 1.05, 1.15, 1.3, 2, 2.1, 2.2, 2.3, 2.45, 2.55, 2.65, 2.8, 3.2],
  },
  {
    name: 'открыть и сразу передумать: ждущие не стартуют',
    events: [{ t: 0.5, open: true }, { t: 0.85, open: false }],
    samples: [0.8, 0.85, 0.9, 1, 1.1, 1.25, 1.5],
  },
];

describe('itemsAt совпадает с настоящим деревом вариантов', () => {
  for (const mode of MODE_LIST) {
    for (const s of SCENARIOS) {
      it(`${mode}: ${s.name}`, async () => {
        const real = await realRun(mode, s.events, s.samples);
        expect(s.samples.map((t) => modelLine(mode, s.events, t))).toEqual(real);
      });
    }
  }
});

describe('расписание из урока', () => {
  it('delayChildren 0.2, шаг 0.1: A, B, C — 0.2 / 0.3 / 0.4 с', () => {
    expect((['A', 'B', 'C'] as const).map((k) => delayOf(k, 'variants', true))).toEqual([0.2, 0.30000000000000004, 0.4]);
  });
  it('B самостоятельный: номера у него нет, C стартует на 0.3 с', () => {
    for (const m of ['animateLabel', 'initialLabel', 'inheritFalse'] as const) {
      expect([delayOf('A', m, true), delayOf('B', m, true), delayOf('C', m, true)]).toEqual([0.2, null, 0.30000000000000004]);
    }
  });
  it('объект в animate — не метка: B в очереди', () => {
    expect(delayOf('B', 'animateObject', true)).toBeCloseTo(0.3);
  });
});
