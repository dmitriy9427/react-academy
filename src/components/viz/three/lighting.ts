/**
 * Модель освещения для LightingViz (урок 40/03) — формулы как в шейдерах three r187
 * (`ShaderChunk`: bsdfs, common, lights_pars_begin, lights_physical_pars_fragment, shadowmap_pars_fragment).
 *
 * Всё считается для одного канала цвета (число 0…1). Свет: «цвет · intensity» — то, что three кладёт в uniform.
 * Отражённая яркость точки = irradiance · BRDF, где irradiance = max(0, n·l) · intensity.
 * Проверка формул затухания и настроек — в lighting.test.ts против настоящего three.
 */

export type V3 = [number, number, number];

export const RECIPROCAL_PI = 1 / Math.PI;
export const DEG = Math.PI / 180;

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export function normalize(a: V3): V3 {
  const len = Math.hypot(a[0], a[1], a[2]);
  return len === 0 ? [0, 0, 0] : scale(a, 1 / len);
}
const saturate = (x: number) => Math.min(1, Math.max(0, x));

/** Френель по Шлику, вариант three: exp2((−5.55473·c − 6.98316)·c) вместо (1 − c)⁵. */
export function fSchlick(f0: number, f90: number, dotVH: number): number {
  const fresnel = 2 ** ((-5.55473 * dotVH - 6.98316) * dotVH);
  return f0 * (1 - fresnel) + f90 * fresnel;
}

/** BRDF_Lambert: albedo / π. Поверхность рассеивает свет поровну во все стороны. */
export const brdfLambert = (albedo: number) => albedo * RECIPROCAL_PI;

/** BRDF_BlinnPhong: F · 0.25 · D, D = (shininess/2 + 1)/π · (n·h)^shininess. f0 — material.specular (0x111111 ≈ 0.0056 linear). */
export function brdfBlinnPhong(n: V3, l: V3, v: V3, f0: number, shininess: number): number {
  const h = normalize(add(l, v));
  const dotNH = saturate(dot(n, h));
  const dotVH = saturate(dot(v, h));
  const F = fSchlick(f0, 1, dotVH);
  const D = RECIPROCAL_PI * (shininess * 0.5 + 1) * dotNH ** shininess;
  return F * 0.25 * D;
}

/** α = roughness² (шероховатость, как её задаёт художник, → ширина распределения микрограней). */
export const alphaOf = (roughness: number) => Math.max(roughness, 0.045) ** 2;

/** D_GGX: доля микрограней, повёрнутых нормалью ровно на h. */
export function dGGX(alpha: number, dotNH: number): number {
  const a2 = alpha * alpha;
  const denom = dotNH * dotNH * (a2 - 1) + 1;
  return (RECIPROCAL_PI * a2) / (denom * denom);
}

/** V_GGX_SmithCorrelated: затенение микрограней друг другом (уже поделено на 4·(n·l)·(n·v)). */
export function vGGX(alpha: number, dotNL: number, dotNV: number): number {
  const a2 = alpha * alpha;
  const gv = dotNL * Math.sqrt(a2 + (1 - a2) * dotNV * dotNV);
  const gl = dotNV * Math.sqrt(a2 + (1 - a2) * dotNL * dotNL);
  return 0.5 / Math.max(gv + gl, 1e-6);
}

export type Pbr = { albedo: number; roughness: number; metalness: number };

/** f0 MeshStandardMaterial: 0.04 у диэлектрика, цвет у металла, между ними — смесь по metalness. */
export const f0Of = ({ albedo, metalness }: Pbr) => 0.04 * (1 - metalness) + albedo * metalness;

/** BRDF_GGX: F · V · D. */
export function brdfGGX(n: V3, l: V3, v: V3, m: Pbr): number {
  const alpha = alphaOf(m.roughness);
  const h = normalize(add(l, v));
  const dotNL = saturate(dot(n, l));
  const dotNV = saturate(dot(n, v));
  const dotNH = saturate(dot(n, h));
  const dotVH = saturate(dot(v, h));
  return fSchlick(f0Of(m), 1, dotVH) * vGGX(alpha, dotNL, dotNV) * dGGX(alpha, dotNH);
}

export type MaterialKind = 'basic' | 'lambert' | 'phong' | 'standard';
export type Mat = { kind: MaterialKind; albedo: number; shininess: number; specular: number; roughness: number; metalness: number };
export type Shade = { irradiance: number; diffuse: number; specular: number; total: number };

/**
 * Прямой свет от одного источника (RE_Direct у каждого материала). intensity — уже с учётом затухания.
 * standard: диффузная часть · (1 − F) — что отразилось бликом, не рассеивается (энергосбережение);
 * поправку на многократное рассеяние (multiScatteringCompensation) модель не учитывает.
 */
export function shadeDirect(m: Mat, n: V3, l: V3, v: V3, intensity: number): Shade {
  if (m.kind === 'basic') return { irradiance: 0, diffuse: m.albedo, specular: 0, total: m.albedo };
  const dotNL = saturate(dot(n, l));
  const irradiance = dotNL * intensity;
  let diffuse = irradiance * brdfLambert(m.albedo);
  let specular = 0;
  if (m.kind === 'phong') specular = irradiance * brdfBlinnPhong(n, l, v, m.specular, m.shininess);
  if (m.kind === 'standard') {
    const h = normalize(add(l, v));
    const F = fSchlick(f0Of(m), 1, saturate(dot(v, h)));
    diffuse = irradiance * brdfLambert(m.albedo * (1 - m.metalness)) * (1 - F);
    specular = irradiance * brdfGGX(n, l, v, m);
  }
  return { irradiance, diffuse, specular, total: diffuse + specular };
}

/** getDistanceAttenuation: 1 / max(d^decay, 0.01), при distance > 0 — ещё «окно» (1 − (d/distance)⁴)², обрезанное в [0, 1]. */
export function distanceAttenuation(d: number, distance: number, decay: number): number {
  let falloff = 1 / Math.max(d ** decay, 0.01);
  if (distance > 0) falloff *= saturate(1 - (d / distance) ** 4) ** 2;
  return falloff;
}

/** getSpotAttenuation: smoothstep(cos(angle), cos(angle·(1 − penumbra)), cos угла от оси). */
export function spotAttenuation(angleFromAxis: number, angle: number, penumbra: number): number {
  const e0 = Math.cos(angle);
  const e1 = Math.cos(angle * (1 - penumbra));
  const x = Math.cos(angleFromAxis);
  if (e0 === e1) return x >= e1 ? 1 : 0;
  const t = saturate((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/** Перевод linear → sRGB-код (outputColorSpace = SRGBColorSpace), 0…1. */
export function linearToSrgb(c: number): number {
  const x = saturate(c);
  return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
}

/* ===================== Одномерная карта теней (вид сбоку) ===================== */

export type V2 = [number, number];

/** Сцена сбоку: земля y = 0 на [−groundHalf, groundHalf] и ящик [x0, x1] × [0, h]. */
export type ShadowScene = { groundHalf: number; box: { x0: number; x1: number; h: number } };

/**
 * Направленный свет и его ортокамера. angle — угол лучей от вертикали (0 — сверху вниз, + — свет слева).
 * Камера стоит в center − dir·dist, смотрит вдоль dir; ширина кадра 2·halfWidth, mapSize текселей;
 * глубина в карте — (расстояние вдоль dir − near) / (far − near), как у three: 0 на near, 1 на far.
 */
export type ShadowCam = { angle: number; halfWidth: number; mapSize: number; near: number; far: number; dist: number };

export const lightDir = (angle: number): V2 => [Math.sin(angle * DEG), -Math.cos(angle * DEG)];
/** Ось кадра камеры тени («вправо» в её картинке): перпендикуляр к dir. */
export const lightRight = (angle: number): V2 => [Math.cos(angle * DEG), Math.sin(angle * DEG)];

/** Координаты точки в пространстве камеры тени: u — поперёк лучей (мировые единицы), depth — нормированная глубина. */
export function toLightSpace(p: V2, cam: ShadowCam): { u: number; depth: number } {
  const d = lightDir(cam.angle);
  const r = lightRight(cam.angle);
  const along = p[0] * d[0] + p[1] * d[1] + cam.dist; // от плоскости камеры
  return { u: p[0] * r[0] + p[1] * r[1], depth: (along - cam.near) / (cam.far - cam.near) };
}

export type ShadowSide = 'back' | 'front' | 'double';

/**
 * Пересечения луча o + t·d (t > 0) с землёй и ящиком: ближайшая передняя грань (смотрит навстречу лучу) и ближайшая
 * задняя. Земля односторонняя, лицом вверх: луч сверху видит её переднюю сторону. У ящика вход — передняя, выход — задняя.
 */
export function raycast(o: V2, d: V2, scene: ShadowScene): { front: number; back: number } {
  let front = Infinity;
  let back = Infinity;
  if (d[1] !== 0) {
    const t = -o[1] / d[1];
    const x = o[0] + t * d[0];
    if (t > 0 && Math.abs(x) <= scene.groundHalf) {
      if (d[1] < 0) front = t;
      else back = t;
    }
  }
  const { x0, x1, h } = scene.box;
  let tmin = -Infinity;
  let tmax = Infinity;
  const lo: V2 = [x0, 0];
  const hi: V2 = [x1, h];
  for (const k of [0, 1] as const) {
    if (Math.abs(d[k]) < 1e-12) {
      if (o[k] < lo[k] || o[k] > hi[k]) return { front, back };
    } else {
      const ta = (lo[k] - o[k]) / d[k];
      const tb = (hi[k] - o[k]) / d[k];
      tmin = Math.max(tmin, Math.min(ta, tb));
      tmax = Math.min(tmax, Math.max(ta, tb));
    }
  }
  if (tmax >= tmin && tmin > 0) {
    front = Math.min(front, tmin);
    back = Math.min(back, tmax);
  }
  return { front, back };
}

/**
 * Проход теней: из центра каждого текселя луч вдоль dir, в карту — глубина ближайшей грани нужной стороны (промах — 1).
 * side: какие грани рисуются в карту. В three по умолчанию — противоположные material.side: у FrontSide-материала
 * в карту попадают ЗАДНИЕ грани ('back'); у DoubleSide — все ('double'); material.shadowSide меняет выбор.
 */
export function renderShadowMap(scene: ShadowScene, cam: ShadowCam, side: ShadowSide = 'back'): number[] {
  const d = lightDir(cam.angle);
  const r = lightRight(cam.angle);
  const texel = (2 * cam.halfWidth) / cam.mapSize;
  const map: number[] = [];
  for (let i = 0; i < cam.mapSize; i++) {
    const u = -cam.halfWidth + (i + 0.5) * texel;
    const o: V2 = [r[0] * u - d[0] * cam.dist, r[1] * u - d[1] * cam.dist];
    const hit = raycast(o, d, scene);
    const t = side === 'front' ? hit.front : side === 'back' ? hit.back : Math.min(hit.front, hit.back);
    map.push(t === Infinity ? 1 : Math.min(1, (t - cam.near) / (cam.far - cam.near)));
  }
  return map;
}

export type ShadowTest = { lit: boolean; texel: number; depth: number; stored: number; outside: boolean };

/**
 * Проверка точки поверхности (getShadow): сдвиг по нормали на normalBias (мировые единицы), глубина + bias,
 * освещена, если depth + bias ≤ stored. Вне кадра камеры тени — освещена (как в three: inFrustum = false → 1).
 */
export function shadowTest(p: V2, n: V2, map: number[], cam: ShadowCam, bias: number, normalBias: number): ShadowTest {
  const q: V2 = [p[0] + n[0] * normalBias, p[1] + n[1] * normalBias];
  const { u, depth } = toLightSpace(q, cam);
  const texel = Math.floor(((u + cam.halfWidth) / (2 * cam.halfWidth)) * cam.mapSize);
  if (texel < 0 || texel >= cam.mapSize) return { lit: true, texel, depth, stored: 1, outside: true };
  const stored = map[texel];
  return { lit: depth + bias <= stored, texel, depth, stored, outside: false };
}
