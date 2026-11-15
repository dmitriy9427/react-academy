import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  DEG,
  fit,
  len,
  lerpSpherical,
  lerpVec,
  shortestDelta,
  toCartesian,
  toSpherical,
  type Sph,
} from "./camorbit";

describe("camorbit", () => {
  it("числа → точка совпадают с Vector3.setFromSpherical", () => {
    for (const [r, p, t] of [
      [2, 60, 45],
      [5, 90, 0],
      [5, 90, 90],
      [3, 130, -150],
      [1.5, 10, 200],
    ]) {
      const v = new THREE.Vector3().setFromSpherical(
        new THREE.Spherical(r, p * DEG, t * DEG),
      );
      const m = toCartesian({ r, phi: p * DEG, theta: t * DEG });
      expect(m[0]).toBeCloseTo(v.x, 10);
      expect(m[1]).toBeCloseTo(v.y, 10);
      expect(m[2]).toBeCloseTo(v.z, 10);
    }
  });

  it("пример урока (2, 60°, 45°) → (1.2247, 1, 1.2247)", () => {
    const [x, y, z] = toCartesian({ r: 2, phi: 60 * DEG, theta: 45 * DEG });
    expect(x).toBeCloseTo(1.2247, 4);
    expect(y).toBeCloseTo(1, 10);
    expect(z).toBeCloseTo(1.2247, 4);
  });

  it("точка → числа совпадают со Spherical.setFromVector3", () => {
    for (const v of [
      [3, 4, 0],
      [-1, 2, -3],
      [0.5, -2, 1],
    ] as const) {
      const s = new THREE.Spherical().setFromVector3(new THREE.Vector3(...v));
      const m = toSpherical([...v]);
      expect(m.r).toBeCloseTo(s.radius, 10);
      expect(m.phi).toBeCloseTo(s.phi, 10);
      expect(m.theta).toBeCloseTo(s.theta, 10);
    }
  });

  it("кратчайшая дуга: 170° → −170° это +20°, −170° → 170° это −20°", () => {
    expect(shortestDelta(170 * DEG, -170 * DEG) / DEG).toBeCloseTo(20, 10);
    expect(shortestDelta(-170 * DEG, 170 * DEG) / DEG).toBeCloseTo(-20, 10);
    expect(shortestDelta(10 * DEG, 50 * DEG) / DEG).toBeCloseTo(40, 10);
    expect(shortestDelta(0, 720 * DEG + 30 * DEG) / DEG).toBeCloseTo(30, 10);
  });

  it("перелёт 90° → −90°: lerp проходит через цель, сферические держат радиус", () => {
    const a: Sph = { r: 5, phi: 90 * DEG, theta: 90 * DEG };
    const b: Sph = { r: 5, phi: 90 * DEG, theta: -90 * DEG };
    expect(len(lerpVec(toCartesian(a), toCartesian(b), 0.5))).toBeCloseTo(
      0,
      10,
    );
    expect(len(toCartesian(lerpSpherical(a, b, 0.5, true)))).toBeCloseTo(5, 10);
  });

  it("170° → −170°: в лоб проходит 340° (на середине камера на θ = 0), по кратчайшей — 20° (θ = 180°)", () => {
    const a: Sph = { r: 5, phi: 90 * DEG, theta: 170 * DEG };
    const b: Sph = { r: 5, phi: 90 * DEG, theta: -170 * DEG };
    expect(lerpSpherical(a, b, 0.5, false).theta / DEG).toBeCloseTo(0, 10);
    expect(lerpSpherical(a, b, 0.5, true).theta / DEG).toBeCloseTo(180, 10);
    // концы совпадают с целевой точкой в обоих случаях
    const end = toCartesian(b);
    for (const sh of [true, false]) {
      const p = toCartesian(lerpSpherical(a, b, 1, sh));
      p.forEach((c, i) => expect(c).toBeCloseTo(end[i], 10));
    }
    // хорда короткая: на середине lerp камера на 4.924 от цели
    expect(len(lerpVec(toCartesian(a), toCartesian(b), 0.5))).toBeCloseTo(
      5 * Math.cos(10 * DEG),
      10,
    );
  });

  it("вписывание: числа таблицы урока (fov 60°: aspect 2 → 2.0, 1 → 2.0, 0.5 → 3.61)", () => {
    expect(fit(60, 2).d).toBeCloseTo(2, 10);
    expect(fit(60, 2).vertical).toBe(true);
    expect(fit(60, 2).alphaH / DEG).toBeCloseTo(49.1, 1);
    expect(fit(60, 1).d).toBeCloseTo(2, 10);
    expect(fit(60, 0.5).d).toBeCloseTo(3.61, 2);
    expect(fit(60, 0.5).vertical).toBe(false);
    expect(fit(60, 0.5).alphaH / DEG).toBeCloseTo(16.1, 1);
  });

  it("вписывание: расстояния до плоскостей frustum совпадают с THREE.Frustum, сфера касается решающей пары", () => {
    for (const [fov, aspect] of [
      [60, 2],
      [60, 0.5],
      [35, 1.3],
      [90, 0.7],
    ]) {
      const f = fit(fov, aspect);
      const cam = new THREE.PerspectiveCamera(fov, aspect, 0.01, 100);
      cam.position.set(0, 0, f.d);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      const fr = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(
          cam.projectionMatrix,
          cam.matrixWorldInverse,
        ),
      );
      const o = new THREE.Vector3();
      // порядок плоскостей Frustum: 0–1 лево/право, 2–3 низ/верх
      const side = fr.planes.slice(0, 4).map((p) => p.distanceToPoint(o));
      expect(side[0]).toBeCloseTo(f.planeH, 6);
      expect(side[1]).toBeCloseTo(f.planeH, 6);
      expect(side[2]).toBeCloseTo(f.planeV, 6);
      expect(side[3]).toBeCloseTo(f.planeV, 6);
      expect(Math.min(...side)).toBeCloseTo(1, 6);
    }
  });
});
