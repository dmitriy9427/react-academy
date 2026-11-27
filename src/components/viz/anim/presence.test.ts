// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { AnimatePresence, motion } from 'motion/react';
import { MotionGlobalConfig, processFrame } from 'motion';
import { presenceAt, stateAt, type PresenceEvent, type PresenceMode } from './presence';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => {
  cleanup();
  MotionGlobalConfig.useManualTiming = false;
});

let NOW = 0;
const D = 1;

function List({ keys, mode }: { keys: string[]; mode: PresenceMode }) {
  return h(
    'ul',
    null,
    h(
      AnimatePresence,
      { mode },
      keys.map((k) =>
        h(motion.li, {
          key: k,
          ...({ 'data-k': k } as object),
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 },
          transition: { duration: D, ease: 'linear' },
        }),
      ),
    ),
  );
}

/** Прогон сценария на настоящем Motion: снимок DOM (ключ и прозрачность) в каждой точке. */
async function realRun(events: PresenceEvent[], mode: PresenceMode, samples: number[]) {
  MotionGlobalConfig.useManualTiming = true;
  const base = NOW;
  processFrame(base);
  const tickTo = async (t: number) => {
    NOW = base + t * 1000;
    await act(async () => {
      processFrame(NOW);
    });
  };
  const view = render(h(List, { keys: events[0].keys, mode }));
  // Кадры каждые 50 мс, как в браузере (Motion замечает конец выхода на ближайшем кадре), плюс точки сверки.
  const end = Math.max(...samples);
  const grid = Array.from({ length: Math.round(end / 0.05) + 1 }, (_, i) => Math.round(i * 5) / 100);
  const points = [...new Set([...grid, ...samples, ...events.map((e) => e.t)])].sort((a, b) => a - b);
  const out = new Map<number, string>();
  let ei = 1;
  for (const t of points) {
    await tickTo(t);
    while (ei < events.length && events[ei].t <= t) {
      view.rerender(h(List, { keys: events[ei].keys, mode }));
      ei++;
    }
    const dom = [...document.querySelectorAll('li')].map(
      (el) => `${(el as HTMLElement).dataset.k}:${Number((el as HTMLElement).style.opacity).toFixed(2)}`,
    );
    out.set(t, dom.join(' '));
  }
  view.unmount();
  NOW += 10_000;
  return out;
}

const modelDom = (events: PresenceEvent[], mode: PresenceMode, t: number) =>
  presenceAt(events, { mode, duration: D }, t)
    .filter((i) => i.phase !== 'queued')
    .map((i) => `${i.key}:${i.opacity.toFixed(2)}`)
    .join(' ');

// Сценарии с моментами между событиями и около концов анимаций.
const SCENARIOS: { name: string; events: PresenceEvent[]; samples: number[] }[] = [
  {
    name: 'смена одного ребёнка',
    events: [
      { t: 0, keys: ['A'] },
      { t: 1.2, keys: ['B'] },
    ],
    samples: [0.5, 1.2, 1.7, 2.1, 2.3, 2.7, 3.3],
  },
  {
    name: 'два быстрых переключения A → B → C',
    events: [
      { t: 0, keys: ['A'] },
      { t: 1.2, keys: ['B'] },
      { t: 1.5, keys: ['C'] },
    ],
    samples: [1.4, 1.7, 2.1, 2.3, 2.6, 3.1, 3.6],
  },
  {
    name: 'возврат до конца выхода A → B → A',
    events: [
      { t: 0, keys: ['A'] },
      { t: 1.2, keys: ['B'] },
      { t: 1.6, keys: ['A'] },
    ],
    samples: [1.4, 1.8, 2.3, 2.7, 3.2],
  },
  {
    name: 'список: два удаления в разное время',
    events: [
      { t: 0, keys: ['a', 'b', 'c'] },
      { t: 1.2, keys: ['b', 'c'] },
      { t: 1.7, keys: ['c'] },
    ],
    samples: [1.5, 2.1, 2.3, 2.6, 2.8, 3.2],
  },
  {
    name: 'список: удаление из середины и добавление в конец',
    events: [
      { t: 0, keys: ['a', 'b', 'c'] },
      { t: 1.2, keys: ['a', 'c', 'd'] },
    ],
    samples: [1.6, 2.1, 2.3, 2.6, 3.3],
  },
];

describe('presenceAt совпадает с настоящим AnimatePresence', () => {
  for (const mode of ['sync', 'wait', 'popLayout'] as const) {
    for (const s of SCENARIOS) {
      it(`${mode}: ${s.name}`, async () => {
        const real = await realRun(s.events, mode, s.samples);
        for (const t of s.samples) expect(`${t}: ${modelDom(s.events, mode, t)}`).toBe(`${t}: ${real.get(t)}`);
      });
    }
  }
});

describe('presenceAt: фазы', () => {
  const ev: PresenceEvent[] = [
    { t: 0, keys: ['a', 'b', 'c'] },
    { t: 1.2, keys: ['b', 'c'] },
    { t: 1.7, keys: ['c'] },
  ];
  it('a доиграл выход, но ждёт b — фаза held, всё ещё в DOM', () => {
    const at = presenceAt(ev, { mode: 'sync', duration: D }, 2.4);
    expect(at.map((i) => `${i.key}:${i.phase}`)).toEqual(['a:held', 'b:exit', 'c:present']);
    expect(stateAt(ev, 2.4)).toEqual(['c']);
  });
  it('wait: новый ребёнок в состоянии, но не в DOM, пока уходит старый', () => {
    const at = presenceAt([{ t: 0, keys: ['A'] }, { t: 1.2, keys: ['B'] }], { mode: 'wait', duration: D }, 1.6);
    expect(at.map((i) => `${i.key}:${i.phase}`)).toEqual(['A:exit', 'B:queued']);
  });
  it('popLayout: уходящий вынут из потока и помнит своё место', () => {
    const at = presenceAt(
      [{ t: 0, keys: ['a', 'b', 'c'] }, { t: 1.2, keys: ['a', 'c'] }],
      { mode: 'popLayout', duration: D },
      1.5,
    );
    expect(at.map((i) => `${i.key}:${i.popped ? 'pop' : 'flow'}:${i.slot}`)).toEqual(['a:flow:0', 'b:pop:1', 'c:flow:1']);
  });
  it('initial: false — первые дети сразу видны', () => {
    const at = presenceAt([{ t: 0, keys: ['a'] }], { mode: 'sync', duration: D, initial: false }, 0.1);
    expect(at[0]).toMatchObject({ phase: 'present', opacity: 1 });
  });
});
