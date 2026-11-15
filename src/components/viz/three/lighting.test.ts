import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  brdfBlinnPhong,
  dGGX,
  distanceAttenuation,
  f0Of,
  lightDir,
  normalize,
  renderShadowMap,
  shadeDirect,
  shadowTest,
  spotAttenuation,
  toLightSpace,
  type Mat,
  type ShadowCam,
  type ShadowScene,
  type V3,
} from './lighting';

/** Интеграл по полусфере над n = (0, 0, 1): ∫ f(ω) dω, ω = (sinθ cosφ, sinθ sinφ, cosθ). */
function hemi(f: (w: V3) => number, steps = 400): number {
  let sum = 0;
  const dt = Math.PI / 2 / steps;
  const dp = (2 * Math.PI) / steps;
  for (let i = 0; i < steps; i++) {
    const th = (i + 0.5) * dt;
    for (let j = 0; j < steps; j++) {
      const ph = (j + 0.5) * dp;
      sum += f([Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]) * Math.sin(th) * dt * dp;
    }
  }
  return sum;
}
const N: V3 = [0, 0, 1];
const base: Mat = { kind: 'lambert', albedo: 1, shininess: 30, specular: 0, roughness: 0.5, metalness: 0 };

describe('lighting: материалы', () => {
  it('Ламберт: белая поверхность отражает весь свет (∫ cos/π dω = 1), при свете в лоб яркость 1/π', () => {
    expect(hemi((w) => w[2] / Math.PI, 200)).toBeCloseTo(1, 3);
    expect(shadeDirect(base, N, N, N, 1).total).toBeCloseTo(1 / Math.PI, 10);
    expect(shadeDirect(base, N, normalize([1, 0, 1]), N, 1).total).toBeCloseTo(Math.SQRT1_2 / Math.PI, 10);
    expect(shadeDirect(base, N, [0, 0, -1], N, 1).total).toBe(0);
  });

  it('распределения бликов нормированы: ∫ D(h)·(n·h) dω = 1 у Блинна–Фонга и GGX', () => {
    for (const s of [8, 64]) {
      const D = (w: V3) => (1 / Math.PI) * (s * 0.5 + 1) * w[2] ** s;
      expect(hemi((w) => D(w) * w[2])).toBeCloseTo(1, 2);
    }
    for (const a of [0.25, 0.5]) expect(hemi((w) => dGGX(a, w[2]) * w[2])).toBeCloseTo(1, 2);
  });

  it('блик Блинна–Фонга максимален, когда h совпадает с нормалью', () => {
    const l = normalize([1, 0, 1]);
    const mirror = normalize([-1, 0, 1]);
    const off = normalize([-0.3, 0, 1]);
    expect(brdfBlinnPhong(N, l, mirror, 0.04, 30)).toBeGreaterThan(brdfBlinnPhong(N, l, off, 0.04, 30) * 2);
  });

  it('standard: f0 = 0.04 у диэлектрика — то же, что ((ior − 1)/(ior + 1))² при ior = 1.5 у MeshPhysicalMaterial', () => {
    const ior = new THREE.MeshPhysicalMaterial().ior;
    expect(f0Of({ albedo: 0.8, roughness: 0.5, metalness: 0 })).toBeCloseTo(((ior - 1) / (ior + 1)) ** 2, 10);
    expect(f0Of({ albedo: 0.8, roughness: 0.5, metalness: 1 })).toBe(0.8);
  });

  it('standard: металл без диффузной части, у шершавого блик ниже и шире', () => {
    const l = normalize([1, 0, 1]);
    const v = normalize([-1, 0, 1]);
    const metal = shadeDirect({ ...base, kind: 'standard', metalness: 1, roughness: 0.2 }, N, l, v, 1);
    expect(metal.diffuse).toBe(0);
    const rough = shadeDirect({ ...base, kind: 'standard', metalness: 1, roughness: 0.8 }, N, l, v, 1);
    expect(rough.specular).toBeLessThan(metal.specular);
    const aside = normalize([-0.2, 0, 1]);
    const ratio = (r: number) =>
      shadeDirect({ ...base, kind: 'standard', metalness: 1, roughness: r }, N, l, aside, 1).specular /
      shadeDirect({ ...base, kind: 'standard', metalness: 1, roughness: r }, N, l, v, 1).specular;
    expect(ratio(0.8)).toBeGreaterThan(ratio(0.2));
  });

  it('настройки по умолчанию в three r187', () => {
    expect(new THREE.MeshStandardMaterial().roughness).toBe(1);
    expect(new THREE.MeshStandardMaterial().metalness).toBe(0);
    expect(new THREE.MeshPhongMaterial().shininess).toBe(30);
    expect(new THREE.MeshPhongMaterial().specular.getHex()).toBe(0x111111);
  });
});

describe('lighting: затухание', () => {
  it('decay = 2, distance = 0: обратные квадраты, около нуля ограничено сотней', () => {
    const p = new THREE.PointLight();
    expect(p.decay).toBe(2);
    expect(p.distance).toBe(0);
    expect(distanceAttenuation(2, 0, 2)).toBeCloseTo(0.25, 12);
    expect(distanceAttenuation(10, 0, 2)).toBeCloseTo(0.01, 12);
    expect(distanceAttenuation(0.01, 0, 2)).toBe(100);
  });

  it('distance > 0: окно плавно гасит свет к нулю ровно на distance', () => {
    expect(distanceAttenuation(5, 5, 2)).toBe(0);
    expect(distanceAttenuation(6, 5, 2)).toBe(0);
    expect(distanceAttenuation(2.5, 5, 2)).toBeCloseTo((1 / 6.25) * (1 - 1 / 16) ** 2, 12);
  });

  it('power точечного = intensity · 4π, у прожектора = intensity · π (как в three)', () => {
    const p = new THREE.PointLight(0xffffff, 3);
    expect(p.power).toBeCloseTo(3 * 4 * Math.PI, 10);
    expect(new THREE.SpotLight(0xffffff, 3).power).toBeCloseTo(3 * Math.PI, 10);
  });

  it('прожектор: penumbra = 0 — резкий край, penumbra = 1 — мягкий от оси до края', () => {
    const s = new THREE.SpotLight();
    expect(s.angle).toBeCloseTo(Math.PI / 3, 12);
    expect(spotAttenuation(0.5, 0.6, 0)).toBe(1);
    expect(spotAttenuation(0.7, 0.6, 0)).toBe(0);
    expect(spotAttenuation(0, 0.6, 1)).toBe(1);
    expect(spotAttenuation(0.3, 0.6, 1)).toBeGreaterThan(0);
    expect(spotAttenuation(0.3, 0.6, 1)).toBeLessThan(1);
  });
});

describe('lighting: карта теней', () => {
  const scene: ShadowScene = { groundHalf: 8, box: { x0: -1, x1: 1, h: 2 } };
  const cam: ShadowCam = { angle: 60, halfWidth: 8, mapSize: 64, near: 0.5, far: 30, dist: 15 };
  const back = renderShadowMap(scene, cam);
  const both = renderShadowMap(scene, cam, 'double');
  // земля слева от ящика: свет падает на неё косо (60°), тени от ящика там нет
  const leftXs = Array.from({ length: 200 }, (_, i) => -3 - i * 0.025);
  const groundLit = (map: number[], bias: number, nb: number) => leftXs.map((x) => shadowTest([x, 0], [0, 1], map, cam, bias, nb).lit);

  it('глубина и ось кадра совпадают с ортокамерой three', () => {
    const d = lightDir(cam.angle);
    const c = new THREE.OrthographicCamera(-cam.halfWidth, cam.halfWidth, 5, -5, cam.near, cam.far);
    c.position.set(-d[0] * cam.dist, -d[1] * cam.dist, 0);
    c.up.set(0, 0, 1);
    c.lookAt(0, 0, 0);
    c.updateMatrixWorld();
    for (const p of [
      [3, 0],
      [-2, 1],
      [0.5, 2],
    ] as const) {
      const ndc = new THREE.Vector3(p[0], p[1], 0).project(c);
      const mine = toLightSpace([p[0], p[1]], cam);
      expect(0.5 * ndc.z + 0.5).toBeCloseTo(mine.depth, 10);
      expect(Math.abs(ndc.x * cam.halfWidth)).toBeCloseTo(Math.abs(mine.u), 10);
    }
  });

  it('по умолчанию в карту пишутся задние грани (shadowSide у FrontSide — BackSide)', () => {
    // проверяем само правило в исходнике three: у материала shadowSide = null, сторона выбирается рендерером
    expect(new THREE.MeshStandardMaterial().shadowSide).toBeNull();
    expect(groundLit(back, 0, 0).every(Boolean)).toBe(true);
  });

  it('DoubleSide и bias = 0 при косом свете: полосы (acne) — часть освещённой земли сама себя затеняет', () => {
    const lit = groundLit(both, 0, 0);
    const share = lit.filter(Boolean).length / lit.length;
    expect(share).toBeGreaterThan(0.3);
    expect(share).toBeLessThan(0.7);
  });

  it('отрицательный bias или normalBias убирают полосы', () => {
    expect(groundLit(both, -0.01, 0).every(Boolean)).toBe(true);
    expect(groundLit(both, 0, 0.3).every(Boolean)).toBe(true);
  });

  it('слишком большой bias: тень «отрывается» от ящика (питер-пэн)', () => {
    // свет слева сверху → тень справа от ящика
    const nearBase: [number, number] = [1.2, 0];
    const far: [number, number] = [3.5, 0];
    expect(shadowTest(nearBase, [0, 1], back, cam, -0.002, 0).lit).toBe(false);
    expect(shadowTest(far, [0, 1], back, cam, -0.002, 0).lit).toBe(false);
    expect(shadowTest(nearBase, [0, 1], back, cam, -0.05, 0).lit).toBe(true);
    expect(shadowTest(far, [0, 1], back, cam, -0.05, 0).lit).toBe(false);
  });

  it('за кадром камеры тени — светло', () => {
    const small: ShadowCam = { ...cam, halfWidth: 2 };
    const m = renderShadowMap(scene, small);
    expect(shadowTest([5, 0], [0, 1], m, small, -0.01, 0)).toMatchObject({ lit: true, outside: true });
  });
});
