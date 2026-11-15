import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  boundingCircle,
  frameStats,
  inFrustum,
  KINDS,
  makeCity,
  type Cam2D,
  type Strategy,
} from './drawcalls';

const city = makeCity();
const wide: Cam2D = { x: 0, z: 30, yaw: 0, halfFov: 1.2, near: 0.1, far: 100 };
const narrow: Cam2D = { x: 0, z: 9, yaw: 0.3, halfFov: 0.35, near: 0.1, far: 9 };

describe('геометрии как в three r187', () => {
  it('треугольники и радиусы сфер совпадают с настоящими геометриями', () => {
    const geos = [
      new THREE.BoxGeometry(0.6, 0.6, 0.6),
      new THREE.CylinderGeometry(0.3, 0.3, 0.8, 16),
      new THREE.SphereGeometry(0.3, 16, 12),
    ];
    geos.forEach((g, k) => {
      expect(g.index!.count / 3).toBe(KINDS[k].tris);
      g.computeBoundingSphere();
      expect(g.boundingSphere!.radius).toBeCloseTo(KINDS[k].r, 6);
    });
  });
});

describe('inFrustum — срез THREE.Frustum на высоте y = 0', () => {
  it('совпадает с Frustum.intersectsSphere для случайных камер и сфер', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let inside = 0;
    for (let t = 0; t < 400; t++) {
      const cam: Cam2D = {
        x: rnd() * 10 - 5,
        z: rnd() * 10 - 5,
        yaw: rnd() * Math.PI * 2,
        halfFov: 0.2 + rnd() * 1.1,
        near: 0.1 + rnd(),
        far: 2 + rnd() * 8,
      };
      const vfov = 50;
      const pc = new THREE.PerspectiveCamera(vfov, Math.tan(cam.halfFov) / Math.tan((vfov / 2) * THREE.MathUtils.DEG2RAD), cam.near, cam.far);
      pc.position.set(cam.x, 0, cam.z);
      pc.rotation.y = cam.yaw;
      pc.updateMatrixWorld();
      const fr = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(pc.projectionMatrix, pc.matrixWorldInverse),
      );
      for (let s = 0; s < 20; s++) {
        const c = { x: rnd() * 16 - 8, z: rnd() * 16 - 8, r: 0.1 + rnd() * 0.6 };
        const want = fr.intersectsSphere(new THREE.Sphere(new THREE.Vector3(c.x, 0, c.z), c.r));
        expect(inFrustum(cam, c)).toBe(want);
        if (want) inside++;
      }
    }
    expect(inside).toBeGreaterThan(300); // тест проверяет обе ветки
  });

  it('boundingCircle охватывает каждую постройку целиком', () => {
    const c = boundingCircle(city);
    for (const h of city) expect(Math.hypot(h.x - c.x, h.z - c.z) + KINDS[h.kind].r).toBeLessThanOrEqual(c.r + 1e-9);
  });
});

describe('frameStats', () => {
  const all = (s: Strategy, shadows = false) => frameStats(city, wide, { strategy: s, culling: false, shadows });

  it('без отсечения: 144 вызова у отдельных мешей, 4 у слитых, 3 у инстансов, 1 у BatchedMesh', () => {
    expect(all('separate').calls).toBe(144);
    expect(all('shared').calls).toBe(144);
    expect(all('merged').calls).toBe(4);
    expect(all('instanced').calls).toBe(3);
    expect(all('batched').calls).toBe(1);
  });

  it('треугольников одинаково при любой стратегии, если ничего не отсечено', () => {
    const t = all('separate').triangles;
    expect(t).toBe(city.reduce((s, h) => s + KINDS[h.kind].tris, 0));
    for (const s of ['shared', 'merged', 'instanced', 'batched'] as Strategy[]) expect(all(s).triangles).toBe(t);
  });

  it('тень удваивает вызовы и треугольники (камера тени охватывает весь город)', () => {
    for (const s of ['separate', 'merged', 'instanced', 'batched'] as Strategy[]) {
      expect(all(s, true).calls).toBe(all(s).calls * 2);
      expect(all(s, true).triangles).toBe(all(s).triangles * 2);
    }
  });

  it('отсечение: отдельные и BatchedMesh рисуют только видимое, инстансы и слитые — всё или ничего', () => {
    const sep = frameStats(city, narrow, { strategy: 'separate', culling: true, shadows: false });
    expect(sep.calls).toBeGreaterThan(3);
    expect(sep.calls).toBeLessThan(60);
    const bat = frameStats(city, narrow, { strategy: 'batched', culling: true, shadows: false });
    expect(bat.calls).toBe(1);
    expect(bat.triangles).toBe(sep.triangles);
    expect([...bat.visible].sort()).toEqual([...sep.visible].sort());
    const inst = frameStats(city, narrow, { strategy: 'instanced', culling: true, shadows: false });
    expect(inst.triangles).toBe(all('instanced').triangles);
  });

  it('BatchedMesh без WEBGL_multi_draw — вызов на объект', () => {
    const s = frameStats(city, narrow, { strategy: 'batched', culling: true, shadows: false, multiDraw: false });
    const sep = frameStats(city, narrow, { strategy: 'separate', culling: true, shadows: false });
    expect(s.calls).toBe(sep.calls);
  });

  it('общие материалы не уменьшают вызовы, но после сортировки по материалу смен — не больше 3', () => {
    const sep = all('separate');
    const sh = all('shared');
    expect(sep.materialSwitches).toBe(143);
    expect(sh.materialSwitches).toBe(3);
    expect(sh.materials).toBe(4);
    expect(sep.materials).toBe(144);
  });

  it('за кадром вызовов нет', () => {
    const away: Cam2D = { ...wide, yaw: Math.PI };
    expect(frameStats(city, away, { strategy: 'separate', culling: true, shadows: false }).calls).toBe(0);
    expect(frameStats(city, away, { strategy: 'batched', culling: true, shadows: false }).calls).toBe(0);
  });
});
