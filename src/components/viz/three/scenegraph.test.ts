import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { addTo, attachTo, refreshAncestors, snapshot, worldPos, worldToLocal, type Sg } from './scenegraph';

const SG: Sg = {
  solar: { id: 'solar', parent: null, pos: [0, 0], rot: 0.3, scale: 1 },
  sun: { id: 'sun', parent: 'solar', pos: [0, 0], rot: 0, scale: 2 },
  orbit: { id: 'orbit', parent: 'solar', pos: [3, 0], rot: 1.1, scale: 1 },
  moon: { id: 'moon', parent: 'orbit', pos: [1, 0], rot: 0, scale: 0.5 },
};

/** Тот же граф на настоящем three: (x, y) модели = (x, −z) three, rot = rotation.y. */
function toThree(sg: Sg) {
  const objs: Record<string, THREE.Object3D> = {};
  for (const n of Object.values(sg)) {
    const o = new THREE.Object3D();
    o.position.set(n.pos[0], 0, -n.pos[1]);
    o.rotation.y = n.rot;
    o.scale.setScalar(n.scale);
    objs[n.id] = o;
  }
  const root = new THREE.Object3D();
  for (const n of Object.values(sg)) (n.parent ? objs[n.parent] : root).add(objs[n.id]);
  root.updateMatrixWorld();
  return { root, objs };
}
const flat = (v: THREE.Vector3) => [v.x, -v.z];

describe('scenegraph', () => {
  it('мировые позиции совпадают с three', () => {
    const { objs } = toThree(SG);
    for (const id of Object.keys(SG)) {
      const [x, y] = flat(objs[id].getWorldPosition(new THREE.Vector3()));
      expect(worldPos(SG, id)[0]).toBeCloseTo(x, 6);
      expect(worldPos(SG, id)[1]).toBeCloseTo(y, 6);
    }
  });

  it('ребёнок масштабированного узла улетает: Луна под sun — вдвое дальше', () => {
    const under = addTo(SG, 'orbit', 'sun');
    const d = Math.hypot(...worldPos(under, 'orbit'));
    expect(d).toBeCloseTo(6, 6);
  });

  it('attach сохраняет мир и совпадает с three.attach; add — нет', () => {
    const { objs } = toThree(SG);
    const before = worldPos(SG, 'moon');
    const attached = attachTo(SG, 'moon', 'sun');
    expect(worldPos(attached, 'moon')[0]).toBeCloseTo(before[0], 6);
    expect(worldPos(attached, 'moon')[1]).toBeCloseTo(before[1], 6);
    objs.sun.attach(objs.moon);
    expect(attached.moon.pos[0]).toBeCloseTo(objs.moon.position.x, 6);
    expect(attached.moon.pos[1]).toBeCloseTo(-objs.moon.position.z, 6);
    expect(attached.moon.rot).toBeCloseTo(objs.moon.rotation.y, 6);
    expect(attached.moon.scale).toBeCloseTo(objs.moon.scale.x, 6);
    const added = addTo(SG, 'moon', 'sun');
    expect(Math.hypot(...worldPos(added, 'moon'))).toBeCloseTo(2, 6);
  });

  it('worldToLocal: мировая точка → local родителя и обратно', () => {
    const local = worldToLocal(SG, 'solar', [1, 2]);
    const moved: Sg = { ...SG, orbit: { ...SG.orbit, pos: local } };
    expect(worldPos(moved, 'orbit')[0]).toBeCloseTo(1, 6);
    expect(worldPos(moved, 'orbit')[1]).toBeCloseTo(2, 6);
  });

  it('getWorldPosition обновляет предков, но не потомков', () => {
    const cache = snapshot(SG);
    const moved: Sg = { ...SG, orbit: { ...SG.orbit, pos: [4, 0] } };
    const next = refreshAncestors(moved, cache, 'orbit');
    expect(next.orbit[2]).not.toBeCloseTo(cache.orbit[2], 3);
    expect(next.moon).toEqual(cache.moon);
    // и в three так же
    const { objs } = toThree(SG);
    objs.orbit.position.x = 4;
    const moonBefore = objs.moon.matrixWorld.elements[12];
    objs.orbit.getWorldPosition(new THREE.Vector3());
    expect(objs.moon.matrixWorld.elements[12]).toBe(moonBefore);
  });
});
