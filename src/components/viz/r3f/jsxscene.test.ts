// @vitest-environment happy-dom
// Сверка модели JsxSceneViz с настоящим R3F 9 (без WebGL, помощник renderR3F): после каждого коммита совпадают
// позиции, масштаб, цвет, args геометрии, какие объекты новые, а какие те же, и какие получили dispose().

import { afterEach, describe, expect, it } from 'vitest';
import * as React from 'react';
import type * as THREE from 'three';
import { cleanupR3F, renderR3F } from '../../../engine/r3f-test';
import { commit, describe as describeScene, INITIAL, mount, mutate, type Controls, type World } from './jsxscene';

afterEach(cleanupR3F);

function element(c: Controls) {
  return React.createElement(
    React.Fragment,
    null,
    describeScene(c).map((el) =>
      React.createElement(
        el.type,
        { key: el.key, ...el.props },
        el.children.map((ch) => React.createElement(ch.type, { key: ch.key, args: ch.args, ...ch.props })),
      ),
    ),
  );
}

/** Объекты three по id модели: меш, его геометрия, материал. */
function realObjects(scene: THREE.Scene, world: World) {
  const map = new Map<number, unknown>();
  for (const node of world.tree) {
    const mesh = scene.getObjectByName(node.inst.el.key) as THREE.Mesh;
    map.set(node.inst.obj, mesh);
    map.set(node.children[0].obj, mesh.geometry);
    map.set(node.children[1].obj, mesh.material);
  }
  return map;
}

function check(scene: THREE.Scene, world: World, seen: Map<number, unknown>, disposed: Set<unknown>) {
  const real = realObjects(scene, world);
  for (const [id, obj] of real) {
    const model = world.objects.find((o) => o.id === id)!;
    // тот же id — тот же объект; новый id — объект, которого раньше не было
    if (seen.has(id)) expect(obj, `объект ${model.label} #${id} должен остаться тем же`).toBe(seen.get(id));
    else expect([...seen.values()], `${model.label} #${id} должен быть новым`).not.toContain(obj);
    seen.set(id, obj);
    if (model.cls === 'Mesh') {
      const mesh = obj as THREE.Mesh;
      expect(mesh.position.toArray()).toEqual(model.position);
      expect(mesh.scale.toArray()).toEqual([model.scale, model.scale, model.scale]);
    } else if (model.cls.endsWith('Geometry')) {
      const p = (obj as THREE.BoxGeometry).parameters as Record<string, number>;
      expect(model.cls === 'BoxGeometry' ? [p.width, p.height, p.depth] : [p.radius, p.widthSegments, p.heightSegments]).toEqual(model.args);
    } else {
      const want = { tomato: 'ff6347', royalblue: '4169e1', gold: 'ffd700' }[model.color!];
      expect((obj as THREE.MeshStandardMaterial).color.getHexString()).toBe(want);
    }
  }
  for (const o of world.objects) {
    if (o.cls === 'Mesh' || !seen.has(o.id)) continue;
    expect(disposed.has(seen.get(o.id)), `${o.label} #${o.id}: dispose`).toBe(o.disposed);
  }
}

function track(scene: THREE.Scene, disposed: Set<unknown>) {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    for (const res of [m.geometry, m.material] as THREE.EventDispatcher<{ dispose: object }>[]) {
      if (res && !(res as { __tracked?: boolean }).__tracked) {
        (res as { __tracked?: boolean }).__tracked = true;
        res.addEventListener('dispose', () => disposed.add(res));
      }
    }
  });
}

describe('JsxSceneViz: модель = настоящий R3F', () => {
  it('сценарий урока: монтирование, повторный рендер, цвет, args, второй меш, удаление', async () => {
    const steps: (Partial<Controls> | 'mutate')[] = [
      {},
      { color: 'royalblue' },
      { width: 2 },
      'mutate',
      { color: 'tomato' },
      { y: 2 },
      { scale: 2 },
      { scale: 1 },
      { ball: true },
      { keep: true },
      { width: 1 },
      { box: false },
    ];
    let c = INITIAL;
    let { world } = mount(c);
    const r = await renderR3F(element(c));
    const seen = new Map<number, unknown>();
    const disposed = new Set<unknown>();
    track(r.scene, disposed);
    check(r.scene, world, seen, disposed);
    for (const s of steps) {
      if (s === 'mutate') {
        world = mutate(world).world;
        (r.get('box') as THREE.Mesh).position.x = 2;
      } else {
        c = { ...c, ...s };
        world = commit(world, c).world;
        await r.rerender(element(c));
      }
      track(r.scene, disposed);
      check(r.scene, world, seen, disposed);
    }
  });

  it('случайные переходы (300 коммитов)', async () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
    let c = INITIAL;
    let { world } = mount(c);
    const r = await renderR3F(element(c));
    const seen = new Map<number, unknown>();
    const disposed = new Set<unknown>();
    track(r.scene, disposed);
    for (let i = 0; i < 300; i++) {
      if (rnd() < 0.15) {
        world = mutate(world).world;
        const box = r.get('box') as THREE.Mesh | undefined;
        if (box) box.position.x = 2;
      } else {
        const key = pick(['box', 'y', 'scale', 'color', 'width', 'keep', 'ball'] as const);
        const values: Record<typeof key, readonly unknown[]> = {
          box: [true, false],
          y: [0, 1, 2],
          scale: [1, 2],
          color: ['tomato', 'royalblue'],
          width: [1, 2],
          keep: [true, false],
          ball: [true, false],
        };
        c = { ...c, [key]: pick(values[key]) } as Controls;
        world = commit(world, c).world;
        await r.rerender(element(c));
      }
      track(r.scene, disposed);
      check(r.scene, world, seen, disposed);
    }
  });

  it('повторный рендер с теми же значениями — ни одной операции, кроме пропусков', () => {
    const { world } = mount(INITIAL);
    const { ops } = commit(world, INITIAL);
    expect(ops.every((o) => o.kind === 'skip')).toBe(true);
  });

  it('мутация из useFrame переживает рендер без изменения position и пропадает при изменении', () => {
    let { world } = mount(INITIAL);
    world = mutate(world).world;
    const same = commit(world, { ...INITIAL, color: 'royalblue' });
    expect(same.ops.some((o) => o.kind === 'lost')).toBe(false);
    expect(same.world.objects.find((o) => o.label === 'box')!.position).toEqual([2, 1, 0]);
    const moved = commit(same.world, { ...INITIAL, color: 'royalblue', y: 2 });
    expect(moved.ops.some((o) => o.kind === 'lost')).toBe(true);
    expect(moved.world.mutatedX).toBe(null);
  });
});
