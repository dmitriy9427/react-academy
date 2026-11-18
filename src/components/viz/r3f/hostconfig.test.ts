// @vitest-environment happy-dom
// Сверка модели HostConfigViz с настоящим R3F 9: одна и та же сцена (Suspense → group → меши по ключам) рендерится
// настоящим react-reconciler с host config-зеркалом (hostconfig.ts) и настоящим R3F (renderR3F). После каждого
// действия сравнивается дерево объектов: какие объекты (номер — порядок создания конструктором), где, видимы ли,
// какие geometry/material подключены и какие объекты освобождены (dispose).

import { afterEach, expect, it } from 'vitest';
import * as React from 'react';
import * as THREE from 'three';
import Reconciler from 'react-reconciler';
import * as constants from 'react-reconciler/constants';
import { extend } from '@react-three/fiber';
import { cleanupR3F, renderR3F, type R3FHandle } from '../../../engine/r3f-test';
import { ACTIONS, canDo, createEngine, INITIAL, reduce, sceneElement, snapModel, snapText, type Action, type SceneCtx, type SnapNode, type SceneState } from './hostconfig';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanupR3F);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Настоящий R3F: классы со счётчиком созданий и dispose ───────────────────

let counter = 0;
const ids = new WeakMap<object, number>();
let disposed: number[] = [];
const tag = (o: object) => ids.set(o, ++counter);
class Group extends THREE.Group {
  constructor() {
    super();
    tag(this);
  }
}
class Mesh extends THREE.Mesh {
  constructor() {
    super();
    tag(this);
  }
}
class BoxGeometry extends THREE.BoxGeometry {
  constructor(w?: number, hh?: number, d?: number) {
    super(w, hh, d);
    tag(this);
  }
  dispose() {
    disposed.push(ids.get(this)!);
    super.dispose();
  }
}
class MeshStandardMaterial extends THREE.MeshStandardMaterial {
  constructor() {
    super();
    tag(this);
  }
  dispose() {
    disposed.push(ids.get(this)!);
    super.dispose();
  }
}
const HEX: Record<string, string> = { ff6347: 'tomato', '4169e1': 'royalblue' };

function snapR3F(r: R3FHandle): string {
  const conv = (o: THREE.Object3D): SnapNode => {
    const m = o as THREE.Mesh;
    const g = m.isMesh && ids.has(m.geometry) ? m.geometry : null;
    const mat = m.isMesh && ids.has(m.material as object) ? (m.material as THREE.MeshStandardMaterial) : null;
    return {
      id: ids.get(o)!,
      cls: m.isMesh ? 'Mesh' : 'Group',
      name: o.name,
      visible: o.visible,
      geometry: g ? { id: ids.get(g)!, width: (g as THREE.BoxGeometry).parameters.width } : null,
      material: mat ? { id: ids.get(mat)!, color: HEX[mat.color.getHexString()] ?? mat.color.getHexString() } : null,
      children: o.children.map(conv),
    };
  };
  return snapText(r.scene.children.map(conv), disposed);
}

// ─── Прогон одного сценария в обоих ──────────────────────────────────────────

function makeCtx(note: (t: string) => void) {
  let pending: { p: Promise<void>; resolve: () => void } | null = null;
  const ctx: SceneCtx = {
    note,
    promise: () => {
      if (!pending) {
        let resolve!: () => void;
        const p = new Promise<void>((r) => (resolve = r));
        pending = { p, resolve };
      }
      return pending.p;
    },
  };
  const release = () => {
    pending?.resolve();
    pending = null;
  };
  return { ctx, release };
}

async function runCase(actions: Action[]) {
  counter = 0;
  disposed = [];
  const engine = createEngine(Reconciler as never, constants as never);
  const m = makeCtx((t) => engine.note(t));
  const real = makeCtx(() => {});

  // Сначала пустой рендер: renderR3F делает extend(THREE), затем подменяем классы своими
  const r = await renderR3F(null);
  extend({ Group, Mesh, BoxGeometry, MeshStandardMaterial } as never);

  let s: SceneState = INITIAL;
  const results: Array<{ step: string; model: string; real: string }> = [];
  const step = async (title: string, release: boolean) => {
    if (release) {
      m.release();
      real.release();
    }
    await React.act(async () => {
      engine.render(sceneElement(s, m.ctx), title);
      await wait(5);
    });
    await r.rerender(sceneElement(s, real.ctx));
    await React.act(async () => {
      await wait(5);
    });
    results.push({ step: title, model: snapModel(engine), real: snapR3F(r) });
  };
  await step('монтирование', false);
  for (const a of actions) {
    s = reduce(s, a);
    await step(ACTIONS[a], a === 'resolve');
  }
  return results;
}

function rng(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

const ALL = Object.keys(ACTIONS) as Action[];

it('сценарий урока: монтирование, цвет, args, перестановка, Suspense, удаление', async () => {
  const res = await runCase(['color', 'width', 'lastToFirst', 'insertMiddle', 'suspend', 'resolve', 'keep', 'group']);
  for (const x of res) expect(x.model, x.step).toBe(x.real);
  // Начало: объекты создаются при подключении к сцене сверху вниз
  expect(res[0].model).toBe(
    [
      'Group #1 "shelf"',
      '  Mesh #2 "a" geometry=#3(1) material=#4(tomato)',
      '  Mesh #5 "b" geometry=#6(1) material=#7(tomato)',
      '  Mesh #8 "c" geometry=#9(1) material=#10(tomato)',
      'dispose: —',
    ].join('\n'),
  );
  // args: новая геометрия #11 вместо #3, старая освобождена
  expect(res[2].model).toContain('Mesh #2 "a" geometry=#11(2) material=#4(royalblue)');
  expect(res[2].model).toContain('dispose: 3');
});

it('300 случайных цепочек действий: дерево объектов модели = настоящий R3F', async () => {
  const rand = rng(41_06);
  let checked = 0;
  for (let c = 0; c < 300; c++) {
    let s = INITIAL;
    const acts: Action[] = [];
    const len = 1 + Math.floor(rand() * 6);
    while (acts.length < len) {
      const a = ALL[Math.floor(rand() * ALL.length)];
      if (!canDo(s, a)) continue;
      acts.push(a);
      s = reduce(s, a);
    }
    const res = await runCase(acts);
    for (const x of res) {
      expect(x.model, `${acts.map((a) => ACTIONS[a]).join(' → ')} @ ${x.step}`).toBe(x.real);
      checked++;
    }
    await cleanupR3F();
  }
  expect(checked).toBeGreaterThan(900);
}, 120_000);
