// @vitest-environment happy-dom
// Сверка модели R3fEventsViz с настоящим R3F 9 (renderR3F, без WebGL): сцена урока 41/03 — стекло, панель-группа с
// кнопкой и рамкой, стена; случайные настройки обработчиков и случайные цепочки событий указателя. Сравниваются
// порядок вызовов (onClick, onPointerOver/Out, onPointerMissed, Canvas.onPointerMissed), e.object и e.distance.

import { afterEach, expect, it } from 'vitest';
import * as React from 'react';
import { cleanupR3F, renderR3F } from '../../../engine/r3f-test';
import { callText, click, CANVAS, down, EMPTY, handlersOf, intersections, leave, move, OBJECTS, type Call, type Config, type EventsState, type Id } from './r3fevents';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanupR3F);

type Ev = { object: { name: string }; eventObject: { name: string }; distance: number; stopPropagation: () => void };

function sceneElement(cfg: Config, log: string[]) {
  const h = React.createElement;
  const props = (id: Id) => {
    const hs = handlersOf(cfg, id);
    const p: Record<string, unknown> = { name: id };
    if (hs.onClick)
      p.onClick = (e: Ev) => {
        const stop = hs.onClick === 'stop';
        log.push(callText({ kind: 'click', who: id, object: e.object.name as Id, stopped: stop }) + ` ${e.distance.toFixed(4)}`);
        if (stop) e.stopPropagation();
      };
    if (hs.onPointerOver) p.onPointerOver = (e: Ev) => log.push(callText({ kind: 'over', who: id, object: e.object.name as Id }) + ` ${e.distance.toFixed(4)}`);
    if (hs.onPointerOut) p.onPointerOut = (e: Ev) => log.push(callText({ kind: 'out', who: id, object: e.object.name as Id }) + ` ${e.distance.toFixed(4)}`);
    if (hs.onPointerMissed) p.onPointerMissed = () => log.push(callText({ kind: 'missed', who: id }));
    return p;
  };
  const mesh = (id: Id) => {
    const b = OBJECTS.find((o) => o.id === id)!.box!;
    return h(
      'mesh',
      { ...props(id), key: id, position: [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] },
      h('boxGeometry', { args: [4, b.y1 - b.y0, b.z1 - b.z0] }),
      h('meshBasicMaterial'),
    );
  };
  return h(React.Fragment, null, mesh('glass'), h('group', { ...props('panel'), key: 'panel' }, mesh('button'), mesh('frame')), mesh('wall'));
}

const fmt = (c: Call) => (c.kind === 'missed' || c.kind === 'canvasMissed' ? callText(c) : `${callText(c)} ${c.distance!.toFixed(4)}`);

// Детерминированный генератор случайных чисел
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

type Action = { t: 'move'; y: number } | { t: 'click'; y0: number; y1: number } | { t: 'leave' };

async function runCase(cfg: Config, actions: Action[]) {
  const log: string[] = [];
  const r = await renderR3F(sceneElement(cfg, log), { width: CANVAS.width, height: CANVAS.height });
  if (cfg.canvasMissed) await r.update((s) => s.set({ onPointerMissed: () => log.push('Canvas.onPointerMissed') }));
  await r.advance(); // мировые матрицы считаются в кадре (как в WebGLRenderer.render)
  let s: EventsState = EMPTY;
  const expected: string[] = [];
  const x = CANVAS.width / 2;
  for (const a of actions) {
    if (a.t === 'move') {
      await r.pointer('pointermove', x, a.y);
      const m = move(cfg, s, a.y);
      s = m.state;
      expected.push(...m.calls.map(fmt));
    } else if (a.t === 'leave') {
      await r.pointer('pointerleave', x, -10);
      const l = leave(cfg, s);
      s = l.state;
      expected.push(...l.calls.map(fmt));
    } else {
      await r.pointer('pointerdown', x, a.y0);
      await r.pointer('pointerup', x, a.y1);
      await r.pointer('click', x, a.y1);
      s = down(cfg, s, a.y0);
      const c = click(cfg, s, a.y1);
      s = c.state;
      expected.push(...c.calls.map(fmt));
    }
  }
  await r.unmount();
  return { log, expected };
}

it('сценарий урока: щелчок по кнопке, переход на рамку, щелчок мимо', async () => {
  const { log, expected } = await runCase(
    { glass: 'pass', button: 'pass', panelClick: true, panelHover: true, wallClick: true, canvasMissed: true },
    [
      { t: 'move', y: 62 },
      { t: 'click', y0: 62, y1: 62 },
      { t: 'move', y: 85 },
      { t: 'move', y: 62 },
      { t: 'click', y0: 145, y1: 145 },
      { t: 'leave' },
    ],
  );
  expect(log).toEqual(expected);
  // главное, что видно в визуализации
  expect(log.slice(2, 7).map((l) => l.split(' ')[0])).toEqual([
    'glass.onClick(glass)',
    'button.onClick(button)',
    'panel.onClick(button)',
    'panel.onClick(frame)',
    'wall.onClick(wall)',
  ]);
  expect(log).toContain('panel.onPointerOut(button) 4.6405'); // ушли с кнопки на рамку — группа «мигает»
  expect(log).toContain('panel.onPointerOver(frame) 5.0261');
  expect(log).toContain('Canvas.onPointerMissed');
});

it('пересечения: кнопка ближе рамки, стена дальше всех', () => {
  const list = intersections({ glass: 'stop', button: 'pass', panelClick: true, panelHover: false, wallClick: true, canvasMissed: false }, 62);
  expect(list.map((i) => `${i.eventObject}/${i.object}`)).toEqual(['glass/glass', 'button/button', 'panel/button', 'panel/frame', 'wall/wall']);
});

it('300 случайных сценариев совпадают с R3F', async () => {
  const rand = rng(41003);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  for (let n = 0; n < 300; n++) {
    const cfg: Config = {
      glass: pick(['off', 'pass', 'stop'] as const),
      button: pick(['pass', 'stop'] as const),
      panelClick: rand() < 0.6,
      panelHover: rand() < 0.6,
      wallClick: rand() < 0.7,
      canvasMissed: rand() < 0.5,
    };
    const actions: Action[] = [];
    for (let k = 0; k < 8; k++) {
      const y = 1 + rand() * 148;
      const u = rand();
      if (u < 0.5) actions.push({ t: 'move', y });
      else if (u < 0.9) actions.push({ t: 'click', y0: y, y1: rand() < 0.6 ? y : Math.min(149, Math.max(1, y + (rand() - 0.5) * 30)) });
      else actions.push({ t: 'leave' });
    }
    const { log, expected } = await runCase(cfg, actions);
    expect(log, JSON.stringify({ cfg, actions })).toEqual(expected);
  }
}, 60_000);
